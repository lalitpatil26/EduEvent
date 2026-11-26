import { Router } from 'express'
import QRCode from 'qrcode'
import { z } from 'zod'
import { query, getClient } from '../lib/db.js'
import { authenticate } from '../middleware/auth.js'
import { sendEmail, registrationConfirmationEmail } from '../lib/mailer.js'
import { formatDateTime } from '../lib/utils.js'
import { razorpayInstance, verifyRazorpaySignature } from '../lib/razorpay.js'

const router = Router()

// Helper to release expired held seats
async function releaseExpiredHolds() {
  try {
    await query(`
      UPDATE public.registrations
      SET status = 'expired'
      WHERE status = 'awaiting_payment'
        AND held_until IS NOT NULL
        AND held_until < NOW()
    `)
  } catch (err) {
    console.error('[registrations] Failed to release expired holds:', err.message)
  }
}

// GET /api/registrations/my — all registrations for current user
router.get('/my', authenticate, async (req, res, next) => {
  try {
    await releaseExpiredHolds()
    const { rows } = await query(`
      SELECT r.*,
        json_build_object(
          'id', e.id, 'title', e.title, 'poster_url', e.poster_url,
          'start_time', e.start_time, 'end_time', e.end_time,
          'status', e.status, 'price', e.price, 'is_free', e.is_free,
          'venue', json_build_object('id', v.id, 'name', v.name)
        ) as event
      FROM public.registrations r
      JOIN public.events e ON r.event_id = e.id
      LEFT JOIN public.venues v ON e.venue_id = v.id
      WHERE r.user_id = $1
      ORDER BY e.start_time ASC
    `, [req.profile.id])
    res.json(rows)
  } catch (err) { next(err) }
})

// GET /api/registrations/my/:eventId — single registration for event
router.get('/my/:eventId', authenticate, async (req, res, next) => {
  try {
    await releaseExpiredHolds()
    const { rows } = await query(
      'SELECT * FROM public.registrations WHERE event_id = $1 AND user_id = $2',
      [req.params.eventId, req.profile.id]
    )
    res.json(rows[0] || null)
  } catch (err) { next(err) }
})

const registrationInputSchema = z.object({
  event_id: z.string().uuid(),
  student_name: z.string().min(2, 'Full name must be at least 2 characters'),
  phone: z.string().regex(/^[0-9]{10}$/, 'Phone number must be exactly 10 digits'),
  roll_no: z.string().min(1, 'Roll / Enrollment number is required'),
  department: z.string().min(1, 'Department is required'),
  year: z.string().min(1, 'Year of study is required'),
  college_name: z.string().min(2, 'College name is required'),
  remarks: z.string().optional().nullable(),
  extra_fields: z.record(z.any()).optional().nullable(),
})

// POST /api/registrations — initiate registration or submit free registration
router.post('/', authenticate, async (req, res, next) => {
  const client = await getClient()
  try {
    await releaseExpiredHolds()
    const data = registrationInputSchema.parse(req.body)

    await client.query('BEGIN')

    // Lock event row
    const { rows: events } = await client.query(
      `SELECT * FROM public.events WHERE id = $1 FOR UPDATE`,
      [data.event_id]
    )
    if (!events.length) {
      await client.query('ROLLBACK')
      return res.status(404).json({ message: 'Event not found.' })
    }

    const event = events[0]

    if (event.status !== 'approved') {
      await client.query('ROLLBACK')
      return res.status(400).json({ message: 'This event is not open for registration.' })
    }

    if (new Date(event.end_time) < new Date()) {
      await client.query('ROLLBACK')
      return res.status(400).json({ message: 'This event has already ended.' })
    }

    if (event.registration_deadline && new Date(event.registration_deadline) < new Date()) {
      await client.query('ROLLBACK')
      return res.status(400).json({ message: 'The registration deadline for this event has passed.' })
    }

    // Check existing registration
    const { rows: existing } = await client.query(
      `SELECT * FROM public.registrations WHERE event_id = $1 AND user_id = $2 FOR UPDATE`,
      [data.event_id, req.profile.id]
    )

    if (existing.length) {
      const prev = existing[0]

      // If active approved or pending approval
      if (['approved', 'confirmed', 'pending_approval', 'pending'].includes(prev.status)) {
        await client.query('ROLLBACK')
        return res.status(409).json({ message: 'You already have an active registration for this event.' })
      }

      // If awaiting payment and held seat is still valid, resume it!
      if (prev.status === 'awaiting_payment' && prev.held_until && new Date(prev.held_until) > new Date()) {
        const { rows: updated } = await client.query(`
          UPDATE public.registrations
          SET student_name = $1, phone = $2, roll_no = $3, department = $4,
              year = $5, college_name = $6, remarks = $7, extra_fields = $8
          WHERE id = $9 RETURNING *
        `, [
          data.student_name, data.phone, data.roll_no, data.department,
          data.year, data.college_name, data.remarks || '', JSON.stringify(data.extra_fields || {}),
          prev.id
        ])
        await client.query('COMMIT')
        return res.json(updated[0])
      }
    }

    // Check capacity: count approved + active held seats
    const { rows: capCheck } = await client.query(`
      SELECT COUNT(*)::int as active_seats
      FROM public.registrations
      WHERE event_id = $1 AND (
        status IN ('approved', 'confirmed') OR
        (status = 'awaiting_payment' AND held_until > NOW())
      )
    `, [data.event_id])

    const activeSeats = capCheck[0].active_seats
    const isFull = activeSeats >= event.capacity

    const isPaid = !event.is_free && Number(event.price) > 0
    let status = isFull ? 'waitlisted' : isPaid ? 'awaiting_payment' : 'pending_approval'
    let waitlist_pos = null

    if (isFull) {
      const { rows: wl } = await client.query(
        `SELECT MAX(waitlist_pos) as max_pos FROM public.registrations WHERE event_id = $1 AND status = 'waitlisted'`,
        [data.event_id]
      )
      waitlist_pos = (wl[0].max_pos || 0) + 1
    }

    // 10-minute seat hold if entering awaiting_payment
    const held_until = status === 'awaiting_payment'
      ? new Date(Date.now() + 10 * 60 * 1000)
      : null

    const qr_code = `EVT-${event.id.slice(0, 8)}-${req.profile.id.slice(0, 8)}-${Date.now()}`

    let reg
    if (existing.length) {
      // Overwrite previous expired/cancelled registration
      const { rows } = await client.query(`
        UPDATE public.registrations SET
          status = $1,
          qr_code = $2,
          waitlist_pos = $3,
          student_name = $4,
          roll_no = $5,
          department = $6,
          year = $7,
          phone = $8,
          college_name = $9,
          remarks = $10,
          extra_fields = $11,
          amount = $12,
          payment_status = $13,
          held_until = $14,
          registered_at = NOW(),
          cancelled_at = NULL
        WHERE id = $15
        RETURNING *
      `, [
        status, qr_code, waitlist_pos, data.student_name, data.roll_no,
        data.department, data.year, data.phone, data.college_name,
        data.remarks || '', JSON.stringify(data.extra_fields || {}),
        isPaid ? event.price : 0,
        isPaid ? 'unpaid' : 'free',
        held_until,
        existing[0].id
      ])
      reg = rows[0]
    } else {
      const { rows } = await client.query(`
        INSERT INTO public.registrations (
          event_id, user_id, status, qr_code, waitlist_pos,
          student_name, roll_no, department, year, phone, college_name, remarks, extra_fields,
          amount, payment_status, held_until
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16)
        RETURNING *
      `, [
        data.event_id, req.profile.id, status, qr_code, waitlist_pos,
        data.student_name, data.roll_no, data.department, data.year, data.phone,
        data.college_name, data.remarks || '', JSON.stringify(data.extra_fields || {}),
        isPaid ? event.price : 0,
        isPaid ? 'unpaid' : 'free',
        held_until
      ])
      reg = rows[0]
    }

    // If free submission, notify organizer
    if (status === 'pending_approval') {
      await client.query(`
        INSERT INTO public.notifications (user_id, title, body, type, actor_id, entity_type, entity_id, created_date)
        VALUES ($1, $2, $3, $4, $5, $6, $7, CURRENT_DATE)
      `, [
        event.organizer_id,
        'New Registration Request (Free)',
        `A student submitted registration for "${event.title}".`,
        'registration_new',
        req.profile.id,
        'registration',
        reg.id
      ])

      // Confirmation email to student
      setImmediate(async () => {
        try {
          await sendEmail({
            to: req.profile.email,
            subject: `Registration Submitted: ${event.title}`,
            html: `
              <div style="font-family: sans-serif; background: #0F172A; color: #F1F5F9; padding: 24px; border-radius: 12px;">
                <h2 style="color: #2563EB;">Registration Submitted</h2>
                <p>Hi ${data.student_name}, your application for <strong>${event.title}</strong> has been received and is waiting for admin approval.</p>
              </div>
            `,
          })
        } catch {}
      })
    }

    await client.query('COMMIT')
    res.status(201).json(reg)
  } catch (err) {
    await client.query('ROLLBACK')
    next(err)
  } finally {
    client.release()
  }
})

// POST /api/registrations/:id/create-razorpay-order — create Razorpay order for paid event
router.post('/:id/create-razorpay-order', authenticate, async (req, res, next) => {
  try {
    await releaseExpiredHolds()
    const { rows: regs } = await query(`
      SELECT r.*, e.title as event_title, e.price, e.is_free, e.capacity
      FROM public.registrations r
      JOIN public.events e ON r.event_id = e.id
      WHERE r.id = $1 AND r.user_id = $2
    `, [req.params.id, req.profile.id])

    if (!regs.length) return res.status(404).json({ message: 'Registration not found.' })

    const reg = regs[0]
    if (reg.is_free || Number(reg.price) <= 0) {
      return res.status(400).json({ message: 'This event is free. No payment required.' })
    }

    if (reg.status !== 'awaiting_payment') {
      return res.status(400).json({ message: `Cannot create payment order in status: ${reg.status}` })
    }

    // Refresh seat hold to 10 minutes from now
    const held_until = new Date(Date.now() + 10 * 60 * 1000)

    const amountInPaise = Math.round(Number(reg.price) * 100)
    let order
    try {
      order = await razorpayInstance.orders.create({
        amount: amountInPaise,
        currency: 'INR',
        receipt: `rcpt_${reg.id.slice(0, 8)}_${Date.now()}`,
        notes: {
          registration_id: reg.id,
          event_id: reg.event_id,
          student_email: req.profile.email,
        },
      })
    } catch (rzpErr) {
      // Mock order fallback in dev mode if test keys are dummy placeholders
      if (process.env.RAZORPAY_KEY_ID?.startsWith('rzp_test')) {
        order = {
          id: `order_dev_${reg.id.slice(0, 12)}_${Date.now()}`,
          amount: amountInPaise,
          currency: 'INR',
          status: 'created',
        }
      } else {
        throw rzpErr
      }
    }

    await query(`
      UPDATE public.registrations
      SET razorpay_order_id = $1, amount = $2, held_until = $3
      WHERE id = $4
    `, [order.id, reg.price, held_until, reg.id])

    res.json({
      order_id: order.id,
      amount: order.amount,
      currency: order.currency,
      key_id: process.env.RAZORPAY_KEY_ID || 'rzp_test_placeholder',
      held_until,
      event_title: reg.event_title,
    })
  } catch (err) { next(err) }
})

// POST /api/registrations/:id/verify-payment — verify signature server-side
router.post('/:id/verify-payment', authenticate, async (req, res, next) => {
  const client = await getClient()
  try {
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body

    await client.query('BEGIN')

    const { rows: regs } = await client.query(`
      SELECT r.*, e.title as event_title, e.organizer_id
      FROM public.registrations r
      JOIN public.events e ON r.event_id = e.id
      WHERE r.id = $1 AND r.user_id = $2 FOR UPDATE
    `, [req.params.id, req.profile.id])

    if (!regs.length) {
      await client.query('ROLLBACK')
      return res.status(404).json({ message: 'Registration not found.' })
    }

    const reg = regs[0]

    // Verify signature
    let isValid = false
    if (process.env.RAZORPAY_KEY_ID?.startsWith('rzp_test') && razorpay_order_id?.startsWith('order_dev_')) {
      // Dev mock test pass
      isValid = true
    } else {
      isValid = verifyRazorpaySignature(razorpay_order_id, razorpay_payment_id, razorpay_signature)
    }

    if (!isValid) {
      await client.query(`
        UPDATE public.registrations SET payment_status = 'failed' WHERE id = $1
      `, [reg.id])
      await client.query('COMMIT')
      return res.status(400).json({ message: 'Payment verification failed. Please try again.' })
    }

    // Payment Verified: set status = pending_approval
    const { rows: updated } = await client.query(`
      UPDATE public.registrations
      SET payment_status = 'paid',
          razorpay_payment_id = $1,
          razorpay_order_id = COALESCE($2, razorpay_order_id),
          paid_at = NOW(),
          status = 'pending_approval',
          held_until = NULL
      WHERE id = $3
      RETURNING *
    `, [razorpay_payment_id, razorpay_order_id, reg.id])

    // In-app notification to organizer
    await client.query(`
      INSERT INTO public.notifications (user_id, title, body, type, actor_id, entity_type, entity_id, created_date)
      VALUES ($1, $2, $3, $4, $5, $6, $7, CURRENT_DATE)
    `, [
      reg.organizer_id,
      'Paid Registration Pending Approval',
      `A student paid for "${reg.event_title}" and is waiting for approval.`,
      'registration_paid',
      reg.user_id,
      'registration',
      reg.id
    ])

    // Student notification
    await client.query(`
      INSERT INTO public.notifications (user_id, title, body)
      VALUES ($1, $2, $3)
    `, [
      reg.user_id,
      'Payment Received — Awaiting Approval',
      `Payment of ₹${reg.amount} for "${reg.event_title}" received. Awaiting admin approval.`
    ])

    await client.query('COMMIT')

    // Email to student
    setImmediate(async () => {
      try {
        await sendEmail({
          to: req.profile.email,
          subject: `Payment Successful (Awaiting Approval): ${reg.event_title}`,
          html: `
            <div style="font-family: sans-serif; background: #0F172A; color: #F1F5F9; padding: 24px; border-radius: 12px;">
              <h2 style="color: #2563EB;">Payment Successful</h2>
              <p>Hi ${reg.student_name}, we have received your payment of ₹${reg.amount} for <strong>${reg.event_title}</strong>.</p>
              <p style="color: #C0C0C0;">Registration submitted. Waiting for admin approval. You will receive your QR ticket once approved.</p>
            </div>
          `,
        })
      } catch {}
    })

    res.json(updated[0])
  } catch (err) {
    await client.query('ROLLBACK')
    next(err)
  } finally {
    client.release()
  }
})

// PATCH /api/registrations/:id/cancel — cancel a registration
router.patch('/:id/cancel', authenticate, async (req, res, next) => {
  const client = await getClient()
  try {
    await client.query('BEGIN')

    const { rows: regs } = await client.query(
      `SELECT r.*, e.id as event_id FROM public.registrations r
       JOIN public.events e ON r.event_id = e.id
       WHERE r.id = $1 AND r.user_id = $2 FOR UPDATE`,
      [req.params.id, req.profile.id]
    )

    if (!regs.length) {
      await client.query('ROLLBACK')
      return res.status(404).json({ message: 'Registration not found.' })
    }

    const reg = regs[0]
    if (['cancelled', 'expired'].includes(reg.status)) {
      await client.query('ROLLBACK')
      return res.status(400).json({ message: 'Registration is already cancelled or expired.' })
    }

    // If paid registration is cancelled by student, mark refund_pending
    const newRefundStatus = reg.payment_status === 'paid' ? 'refund_pending' : 'none'

    await client.query(
      `UPDATE public.registrations SET status = 'cancelled', refund_status = $1, cancelled_at = NOW(), held_until = NULL WHERE id = $2`,
      [newRefundStatus, reg.id]
    )

    // Promote next waitlisted person if this was an approved/confirmed spot
    if (['confirmed', 'approved'].includes(reg.status)) {
      const { rows: nextWl } = await client.query(
        `SELECT r.*, u.email, u.name as user_name
         FROM public.registrations r
         JOIN public.users u ON r.user_id = u.id
         WHERE r.event_id = $1 AND r.status = 'waitlisted'
         ORDER BY r.waitlist_pos ASC LIMIT 1 FOR UPDATE`,
        [reg.event_id]
      )

      if (nextWl.length) {
        await client.query(
          `UPDATE public.registrations SET status = 'pending_approval', waitlist_pos = NULL WHERE id = $1`,
          [nextWl[0].id]
        )
      }
    }

    await client.query('COMMIT')
    res.json({ message: 'Registration cancelled.' })
  } catch (err) {
    await client.query('ROLLBACK')
    next(err)
  } finally {
    client.release()
  }
})

// PATCH /api/registrations/:id/status — admin or event organizer approve/reject registration
router.patch('/:id/status', authenticate, async (req, res, next) => {
  const client = await getClient()
  try {
    await client.query('BEGIN')

    const { status, reason } = req.body
    if (!['approved', 'confirmed', 'rejected'].includes(status)) {
      await client.query('ROLLBACK')
      return res.status(400).json({ message: 'Status must be approved or rejected.' })
    }

    const finalStatus = status === 'confirmed' ? 'approved' : status

    // Fetch registration with event and user
    const { rows: regs } = await client.query(`
      SELECT r.*, e.title as event_title, e.organizer_id, e.start_time, e.capacity, e.registered_count,
             u.email, u.name as user_name
      FROM public.registrations r
      JOIN public.events e ON r.event_id = e.id
      JOIN public.users u ON r.user_id = u.id
      WHERE r.id = $1 FOR UPDATE
    `, [req.params.id])

    if (!regs.length) {
      await client.query('ROLLBACK')
      return res.status(404).json({ message: 'Registration not found.' })
    }

    const reg = regs[0]

    // Verify organizer or admin permission
    if (reg.organizer_id !== req.profile.id && req.profile.role !== 'admin') {
      await client.query('ROLLBACK')
      return res.status(403).json({ message: 'You do not have permission to manage this registration.' })
    }

    // Must not approve registrations that are still awaiting_payment
    if (reg.status === 'awaiting_payment') {
      await client.query('ROLLBACK')
      return res.status(400).json({ message: 'Cannot approve registration that is still awaiting payment.' })
    }

    // If approving, check capacity
    if (finalStatus === 'approved' && !['approved', 'confirmed'].includes(reg.status)) {
      if (reg.registered_count >= reg.capacity) {
        await client.query('ROLLBACK')
        return res.status(400).json({ message: 'Event is already at full capacity.' })
      }
    }

    // If rejected and was paid, flag for refund
    let newRefundStatus = reg.refund_status
    if (finalStatus === 'rejected' && reg.payment_status === 'paid') {
      newRefundStatus = 'refund_pending'
    }

    const { rows: updated } = await client.query(`
      UPDATE public.registrations
      SET status = $1, waitlist_pos = NULL, refund_status = $2
      WHERE id = $3 RETURNING *
    `, [finalStatus, newRefundStatus, reg.id])

    // Create student notification
    await client.query(`
      INSERT INTO public.notifications (user_id, title, body)
      VALUES ($1, $2, $3)
    `, [
      reg.user_id,
      finalStatus === 'approved' ? 'Registration Approved! 🎉' : 'Registration Rejected',
      finalStatus === 'approved'
        ? `Your registration for "${reg.event_title}" has been approved! You can now view your QR ticket.`
        : `Your registration for "${reg.event_title}" was rejected.${reason ? ' Reason: ' + reason : ''}${newRefundStatus === 'refund_pending' ? ' A refund has been flagged for processing.' : ''}`
    ])

    await client.query('COMMIT')

    // Send email notification (non-blocking)
    setImmediate(async () => {
      try {
        if (finalStatus === 'approved') {
          await sendEmail({
            to: reg.email,
            subject: `Approved: ${reg.event_title}`,
            html: registrationConfirmationEmail({
              userName: reg.user_name || reg.student_name,
              eventTitle: reg.event_title,
              eventDate: formatDateTime(reg.start_time),
              eventVenue: null,
              qrCode: reg.qr_code,
            }),
          })
        } else {
          await sendEmail({
            to: reg.email,
            subject: `Registration Update: ${reg.event_title}`,
            html: `
              <div style="font-family: sans-serif; background: #0F172A; color: #F1F5F9; padding: 24px; border-radius: 12px;">
                <h2 style="color: #DC2626;">Registration Update</h2>
                <p>Hi ${reg.user_name || reg.student_name},</p>
                <p>Your registration request for <strong>${reg.event_title}</strong> was not approved.${reason ? ' Reason: ' + reason : ''}</p>
                ${newRefundStatus === 'refund_pending' ? '<p style="color: #C0C0C0;">Your payment is queued for refund.</p>' : ''}
              </div>
            `,
          })
        }
      } catch {}
    })

    res.json(updated[0])
  } catch (err) {
    await client.query('ROLLBACK')
    next(err)
  } finally {
    client.release()
  }
})

export default router
