import { Router } from 'express'
import { query } from '../lib/db.js'
import { supabaseAdmin } from '../lib/supabase.js'
import { authenticate, requireAdmin } from '../middleware/auth.js'

const router = Router()

// All admin routes require authentication + admin role
router.use(authenticate, requireAdmin)

// ─── Stats ───────────────────────────────────────────────────
router.get('/stats', async (req, res, next) => {
  try {
    const [users, events, regs, pending, newWeek] = await Promise.all([
      query('SELECT COUNT(*) FROM public.users'),
      query('SELECT COUNT(*) FROM public.events'),
      query('SELECT COUNT(*) FROM public.registrations'),
      query("SELECT COUNT(*) FROM public.events WHERE status = 'pending'"),
      query("SELECT COUNT(*) FROM public.users WHERE created_at > NOW() - INTERVAL '7 days'"),
    ])
    res.json({
      total_users: parseInt(users.rows[0].count),
      total_events: parseInt(events.rows[0].count),
      total_registrations: parseInt(regs.rows[0].count),
      pending_events: parseInt(pending.rows[0].count),
      new_this_week: parseInt(newWeek.rows[0].count),
    })
  } catch (err) { next(err) }
})

// ─── Analytics ───────────────────────────────────────────────
router.get('/analytics', async (req, res, next) => {
  try {
    const [byCat, regStatus] = await Promise.all([
      query(`SELECT category, COUNT(*)::int as count FROM public.events GROUP BY category ORDER BY count DESC`),
      query(`SELECT status, COUNT(*)::int as count FROM public.registrations GROUP BY status`),
    ])
    res.json({
      by_category: byCat.rows,
      registration_status: regStatus.rows,
    })
  } catch (err) { next(err) }
})

// ─── Pending Events ─────────────────────────────────────────
router.get('/events/pending', async (req, res, next) => {
  try {
    const { rows } = await query(`
      SELECT e.*,
        json_build_object('id', u.id, 'name', u.name, 'email', u.email) as organizer
      FROM public.events e
      JOIN public.users u ON e.organizer_id = u.id
      WHERE e.status = 'pending'
      ORDER BY e.created_at ASC
    `)
    res.json(rows)
  } catch (err) { next(err) }
})

// PATCH /api/admin/events/:id/status — approve or reject
router.patch('/events/:id/status', async (req, res, next) => {
  try {
    const { status, reason } = req.body
    if (!['approved', 'rejected'].includes(status)) {
      return res.status(400).json({ message: 'Status must be approved or rejected.' })
    }
    const { rows } = await query(
      'UPDATE public.events SET status = $1, updated_at = NOW() WHERE id = $2 RETURNING *',
      [status, req.params.id]
    )
    if (!rows.length) return res.status(404).json({ message: 'Event not found.' })

    // Notify organizer
    await query(`
      INSERT INTO public.notifications (user_id, title, body)
      VALUES ($1, $2, $3)
    `, [
      rows[0].organizer_id,
      `Event ${status}`,
      `Your event "${rows[0].title}" has been ${status}.${reason ? ' Reason: ' + reason : ''}`,
    ])

    res.json(rows[0])
  } catch (err) { next(err) }
})

// ─── User Management ────────────────────────────────────────
router.get('/users', async (req, res, next) => {
  try {
    const { search } = req.query
    let q = 'SELECT * FROM public.users'
    const params = []
    if (search) {
      q += ' WHERE name ILIKE $1 OR email ILIKE $1'
      params.push(`%${search}%`)
    }
    q += ' ORDER BY created_at DESC LIMIT 100'
    const { rows } = await query(q, params)
    res.json(rows)
  } catch (err) { next(err) }
})

router.patch('/users/:id/role', async (req, res, next) => {
  try {
    const { role } = req.body
    if (!['student', 'organizer', 'admin'].includes(role)) {
      return res.status(400).json({ message: 'Invalid role.' })
    }

    // Also sync Supabase app_metadata/user_metadata if needed, and update database
    const { rows } = await query(
      'UPDATE public.users SET role = $1, updated_at = NOW() WHERE id = $2 RETURNING *',
      [role, req.params.id]
    )
    if (!rows.length) return res.status(404).json({ message: 'User not found.' })

    try {
      await supabaseAdmin.auth.admin.updateUserById(req.params.id, {
        user_metadata: { role },
        app_metadata: { role }
      })
    } catch (e) {
      console.warn('Could not sync role to supabase auth metadata:', e.message)
    }

    res.json(rows[0])
  } catch (err) {
    console.error('[Admin] Error updating role:', err)
    next(err)
  }
})

// ─── Club Management ────────────────────────────────────────
router.post('/clubs', async (req, res, next) => {
  try {
    const { name, description } = req.body
    if (!name) return res.status(400).json({ message: 'Name is required.' })
    const { rows } = await query(
      'INSERT INTO public.clubs (name, description) VALUES ($1, $2) RETURNING *',
      [name, description || '']
    )
    res.status(201).json(rows[0])
  } catch (err) { next(err) }
})

router.patch('/clubs/:id', async (req, res, next) => {
  try {
    const { name, description } = req.body
    const { rows } = await query(
      `UPDATE public.clubs SET name = COALESCE($1, name), description = COALESCE($2, description)
       WHERE id = $3 RETURNING *`,
      [name, description, req.params.id]
    )
    if (!rows.length) return res.status(404).json({ message: 'Club not found.' })
    res.json(rows[0])
  } catch (err) { next(err) }
})

// ─── All Registrations Across Events (Admin) with Filtering ────────
router.get('/registrations', async (req, res, next) => {
  try {
    const { event_id, status, payment_status, search } = req.query
    const conditions = ["r.status <> 'awaiting_payment'"] // awaiting_payment must NOT appear in admin approval list
    const params = []
    let idx = 1

    if (event_id && event_id !== 'all') {
      conditions.push(`r.event_id = $${idx++}`)
      params.push(event_id)
    }

    if (status && status !== 'all') {
      if (status === 'pending_approval') {
        conditions.push(`r.status IN ('pending_approval', 'pending')`)
      } else {
        conditions.push(`r.status = $${idx++}`)
        params.push(status)
      }
    }

    if (payment_status && payment_status !== 'all') {
      conditions.push(`r.payment_status = $${idx++}`)
      params.push(payment_status)
    }

    if (search) {
      conditions.push(`(u.name ILIKE $${idx} OR u.email ILIKE $${idx} OR r.roll_no ILIKE $${idx++})`)
      params.push(`%${search}%`)
    }

    const where = conditions.length ? 'WHERE ' + conditions.join(' AND ') : ''

    const { rows } = await query(`
      SELECT r.*,
             u.name as name,
             u.email,
             COALESCE(r.department, u.department) as department,
             COALESCE(r.year, u.year::text) as year,
             COALESCE(r.college_name, 'Campus') as college_name,
             e.title as event_title,
             e.price as event_price,
             e.is_free as event_is_free,
             e.start_time as event_start_time
      FROM public.registrations r
      JOIN public.events e ON r.event_id = e.id
      JOIN public.users u ON r.user_id = u.id
      ${where}
      ORDER BY r.registered_at DESC
    `, params)

    res.json(rows)
  } catch (err) { next(err) }
})

// POST /api/admin/registrations/bulk-status — Accept or Reject in bulk
router.post('/registrations/bulk-status', async (req, res, next) => {
  try {
    const { registration_ids, status, reason } = req.body
    if (!Array.isArray(registration_ids) || !registration_ids.length) {
      return res.status(400).json({ message: 'registration_ids array is required.' })
    }
    if (!['approved', 'rejected'].includes(status)) {
      return res.status(400).json({ message: 'Status must be approved or rejected.' })
    }

    const updated = []
    for (const regId of registration_ids) {
      const { rows: regs } = await query(`
        SELECT r.*, e.title as event_title, e.capacity, e.registered_count, u.email, u.name as user_name
        FROM public.registrations r
        JOIN public.events e ON r.event_id = e.id
        JOIN public.users u ON r.user_id = u.id
        WHERE r.id = $1
      `, [regId])

      if (!regs.length) continue
      const reg = regs[0]
      if (reg.status === 'awaiting_payment') continue

      let newRefundStatus = reg.refund_status
      if (status === 'rejected' && reg.payment_status === 'paid') {
        newRefundStatus = 'refund_pending'
      }

      const { rows: up } = await query(`
        UPDATE public.registrations
        SET status = $1, waitlist_pos = NULL, refund_status = $2
        WHERE id = $3 RETURNING *
      `, [status, newRefundStatus, reg.id])

      if (up.length) {
        updated.push(up[0])

        // Student notification
        await query(`
          INSERT INTO public.notifications (user_id, title, body)
          VALUES ($1, $2, $3)
        `, [
          reg.user_id,
          status === 'approved' ? 'Registration Approved! 🎉' : 'Registration Rejected',
          status === 'approved'
            ? `Your registration for "${reg.event_title}" has been approved! QR ticket is ready.`
            : `Your registration for "${reg.event_title}" was rejected.${reason ? ' Reason: ' + reason : ''}`
        ])
      }
    }

    res.json({ message: `Successfully updated ${updated.length} registrations.`, updatedCount: updated.length })
  } catch (err) { next(err) }
})

// ─── All Pending Registrations Across Events (Admin) [Legacy compatibility] ────────
router.get('/registrations/pending', async (req, res, next) => {
  try {
    const { rows } = await query(`
      SELECT r.*,
             u.name as name,
             u.email,
             COALESCE(r.department, u.department) as department,
             COALESCE(r.year, u.year::text) as year,
             COALESCE(r.college_name, 'Campus') as college_name,
             e.title as event_title,
             e.start_time as event_start_time
      FROM public.registrations r
      JOIN public.events e ON r.event_id = e.id
      JOIN public.users u ON r.user_id = u.id
      WHERE r.status IN ('pending', 'pending_approval')
      ORDER BY r.registered_at ASC
    `)
    res.json(rows)
  } catch (err) { next(err) }
})

router.delete('/clubs/:id', async (req, res, next) => {
  try {
    await query('DELETE FROM public.clubs WHERE id = $1', [req.params.id])
    res.json({ message: 'Club deleted.' })
  } catch (err) { next(err) }
})

export default router
