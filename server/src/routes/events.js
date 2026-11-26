import { Router } from 'express'
import multer from 'multer'
import { z } from 'zod'
import { query, getClient } from '../lib/db.js'
import { supabaseAdmin, uploadPosterWithRetry } from '../lib/supabase.js'
import { authenticate, requireOrganizer } from '../middleware/auth.js'
import { buildEventsQuery, formatVenue, sanitizeCsvCell, formatName } from '../lib/utils.js'
import { createError } from '../middleware/error.js'
import { notify } from '../lib/notifications.js'
import { v4 as uuidv4 } from 'uuid'
import { parseIsoWithZone, computeScanWindow, formatEventTimeServer } from '../lib/dateUtils.js'

const router = Router()
const ALLOWED_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp']
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB
  fileFilter: (req, file, cb) => {
    if (ALLOWED_MIME_TYPES.includes(file.mimetype)) {
      cb(null, true)
    } else {
      cb(new Error('Invalid file type. Only JPEG, PNG, and WebP images are allowed.'))
    }
  }
})

// ── Shared event join SQL ─────────────────────────────────────
const EVENT_SELECT = `
  e.*,
  row_to_json(v.*) as venue,
  row_to_json(c.*) as club,
  json_build_object('id', o.id, 'name', o.name, 'email', o.email) as organizer
`
const EVENT_FROM = `
  FROM public.events e
  LEFT JOIN public.venues v ON e.venue_id = v.id
  LEFT JOIN public.clubs c ON e.club_id = c.id
  LEFT JOIN public.users o ON e.organizer_id = o.id
`

// GET /api/events — list with filters, search, pagination
router.get('/', async (req, res, next) => {
  try {
    const { search, category, club_id, status = 'approved', sort, limit, page, student_view } = req.query
    const { where, params, orderBy, limit: lim, offset, idx } = buildEventsQuery({
      search, category, club_id, status, sort, limit, page, student_view: student_view === 'true' || student_view === true,
    })

    const countRes = await query(
      `SELECT COUNT(*) ${EVENT_FROM} ${where}`, params
    )
    const total = parseInt(countRes.rows[0].count)

    const { rows: events } = await query(
      `SELECT ${EVENT_SELECT} ${EVENT_FROM} ${where}
       ORDER BY ${orderBy} LIMIT $${idx} OFFSET $${idx + 1}`,
      [...params, lim, offset]
    )

    res.json({ events, total, page: parseInt(page) || 1, limit: lim })
  } catch (err) { next(err) }
})

// ── Helper: Can user manage/scan attendance for this event ──────────────
export function canManageAttendance(user, event) {
  if (!user || !event) return false
  if (user.role === 'admin') return true
  if (user.role !== 'organizer') return false
  // Organizer can manage attendance if they own the event or if it is approved and not cancelled
  if (event.organizer_id === user.id) return true
  if (event.status === 'approved' && event.status !== 'cancelled') return true
  return false
}

export const canScanEvent = canManageAttendance

// GET /api/events/summary — public aggregation for counts (Home page, filters, metrics)
router.get('/summary', async (req, res, next) => {
  try {
    const summaryQuery = `
      SELECT
        COUNT(*) FILTER (
          WHERE e.status = 'approved'
            AND e.start_time >= (date_trunc('month', NOW() AT TIME ZONE 'Asia/Kolkata') AT TIME ZONE 'Asia/Kolkata')
            AND e.start_time < ((date_trunc('month', NOW() AT TIME ZONE 'Asia/Kolkata') + INTERVAL '1 month') AT TIME ZONE 'Asia/Kolkata')
        )::int as events_this_month,
        COUNT(*) FILTER (
          WHERE e.status = 'approved' 
            AND (e.end_time > NOW() OR (e.end_time IS NULL AND e.start_time > NOW()))
        )::int as upcoming_events,
        COUNT(*) FILTER (WHERE e.status = 'approved')::int as total_events,
        COALESCE(SUM(e.registered_count) FILTER (WHERE e.status = 'approved'), 0)::int as total_registrations
      FROM public.events e
    `

    const categoryQuery = `
      SELECT 
        COALESCE(NULLIF(TRIM(e.category), ''), 'other') as category,
        COUNT(*)::int as count
      FROM public.events e
      WHERE e.status = 'approved' 
        AND (e.end_time > NOW() OR (e.end_time IS NULL AND e.start_time > NOW()))
      GROUP BY COALESCE(NULLIF(TRIM(e.category), ''), 'other')
    `

    const clubsQuery = `SELECT COUNT(*)::int as count FROM public.clubs`

    const [summaryRes, categoryRes, clubsRes] = await Promise.all([
      query(summaryQuery),
      query(categoryQuery),
      query(clubsQuery),
    ])

    const byCategory = {}
    categoryRes.rows.forEach(r => {
      byCategory[r.category.toLowerCase()] = r.count
    })

    res.json({
      ...summaryRes.rows[0],
      active_clubs: clubsRes.rows[0]?.count || 0,
      by_category: byCategory,
    })
  } catch (err) { next(err) }
})

// GET /api/events/scannable — events available for QR scanning (organizers & admins)
router.get('/scannable', authenticate, requireOrganizer, async (req, res, next) => {
  try {
    const { rows } = await query(
      `SELECT ${EVENT_SELECT} ${EVENT_FROM} 
       WHERE e.status = 'approved' 
         AND (e.end_time >= NOW() - INTERVAL '24 hours' OR e.end_time IS NULL)
       ORDER BY e.start_time ASC`
    )
    res.json(rows)
  } catch (err) { next(err) }
})

// GET /api/events/my — organizer's own events
router.get('/my', authenticate, requireOrganizer, async (req, res, next) => {
  try {
    const { rows } = await query(
      `SELECT ${EVENT_SELECT} ${EVENT_FROM} WHERE e.organizer_id = $1 ORDER BY e.created_at DESC`,
      [req.profile.id]
    )
    res.json(rows)
  } catch (err) { next(err) }
})

// GET /api/events/:id
router.get('/:id', async (req, res, next) => {
  try {
    const { rows } = await query(
      `SELECT ${EVENT_SELECT} ${EVENT_FROM} WHERE e.id = $1`,
      [req.params.id]
    )
    if (!rows.length) return res.status(404).json({ message: 'Event not found.' })
    const ev = rows[0]
    const scanWin = computeScanWindow(ev)
    res.json({
      ...ev,
      opens_at: scanWin.opens_at,
      closes_at: scanWin.closes_at,
      formatted_opens_at: scanWin.formatted_opens_at,
      formatted_start_at: scanWin.formatted_start_at,
    })
  } catch (err) { next(err) }
})

// POST /api/events — create event (organizer+)
router.post('/', authenticate, requireOrganizer, upload.single('poster'), async (req, res, next) => {
  let client
  try {
    const schema = z.object({
      title: z.string().min(3, 'Title must be at least 3 characters'),
      description: z.string().min(5, 'Description must be at least 5 characters'),
      category: z.string().min(1, 'Category is required'),
      start_time: z.string().min(1, 'Start time is required'),
      end_time: z.string().min(1, 'End time is required'),
      capacity: z.coerce.number().int().positive('Capacity must be a positive number'),
      venue_id: z.string().optional().nullable(),
      venue_name: z.string({ required_error: 'Enter the venue.' }),
      venue_city: z.string().optional().nullable(),
      club_id: z.string().optional().nullable(),
      tags: z.string().optional(),
      schedule: z.string().optional(),
      price: z.coerce.number().min(0).catch(0),
      is_free: z.union([z.boolean(), z.string().transform(val => val === 'true')]).optional().default(true),
      registration_deadline: z.string().optional().nullable(),
      extra_fields: z.string().optional().nullable(),
    })

    const data = schema.parse(req.body)

    // Check for duplicate submission within short timeframe (idempotency guard)
    const idempotencyKey = req.headers['x-idempotency-key'] || req.body.idempotency_key
    const existingRecent = await query(`
      SELECT * FROM public.events 
      WHERE organizer_id = $1 
        AND LOWER(title) = LOWER($2) 
        AND start_time = $3
        AND status != 'cancelled'
        AND created_at > NOW() - INTERVAL '30 seconds'
      LIMIT 1
    `, [req.profile.id, data.title.trim(), new Date(data.start_time).toISOString()])

    if (existingRecent.rows.length > 0) {
      console.log(`[events POST] Duplicate submission caught for organizer ${req.profile.id}, returning existing event ${existingRecent.rows[0].id}`)
      return res.status(201).json(existingRecent.rows[0])
    }

    // Parse and strictly validate start and end times with explicit time zone
    let startDate
    let endDate
    try {
      startDate = parseIsoWithZone(data.start_time, 'Start time')
    } catch (err) {
      return res.status(400).json({ message: err.message })
    }

    try {
      endDate = parseIsoWithZone(data.end_time, 'End time')
    } catch (err) {
      return res.status(400).json({ message: err.message })
    }

    if (endDate.getTime() <= startDate.getTime()) {
      return res.status(400).json({ message: 'End time must be after start time.' })
    }

    // For new events, reject start times in the past (admins may override)
    if (req.profile.role !== 'admin') {
      const nowMs = Date.now()
      if (startDate.getTime() < nowMs - 5 * 60 * 1000) {
        return res.status(400).json({ message: 'Event start time cannot be in the past.' })
      }
    }

    let regDeadline = null
    if (data.registration_deadline) {
      try {
        const d = parseIsoWithZone(data.registration_deadline, 'Registration deadline')
        regDeadline = d.toISOString()
      } catch (err) {
        return res.status(400).json({ message: err.message })
      }
    }

    let extraFieldsJson = []
    if (data.extra_fields) {
      try {
        extraFieldsJson = typeof data.extra_fields === 'string' ? JSON.parse(data.extra_fields) : data.extra_fields
      } catch {}
    }

    // Clean and validate venue_name
    let cleanVenueName = (data.venue_name || '').replace(/<[^>]*>/g, '').replace(/[\x00-\x1F\x7F]/g, '').replace(/\s+/g, ' ').trim()
    if (!cleanVenueName) {
      return res.status(400).json({ message: 'Enter the venue.' })
    }
    if (cleanVenueName.length > 100) {
      return res.status(400).json({ message: 'Venue name must be 100 characters or fewer.' })
    }
    // Reject if only symbols or only digits
    if (/^[^\p{L}\p{N}]+$/u.test(cleanVenueName) || /^\d+$/.test(cleanVenueName)) {
      return res.status(400).json({ message: 'Please enter a valid venue name with letters.' })
    }

    // Clean optional venue_city
    let cleanVenueCity = data.venue_city ? String(data.venue_city).replace(/<[^>]*>/g, '').replace(/[\x00-\x1F\x7F]/g, '').replace(/\s+/g, ' ').trim() : null
    if (cleanVenueCity && cleanVenueCity.length > 60) {
      return res.status(400).json({ message: 'City name must be 60 characters or fewer.' })
    }
    if (!cleanVenueCity) cleanVenueCity = null

    // Optional legacy venue_id linkage
    let venueId = (data.venue_id && data.venue_id.trim() !== '') ? data.venue_id.trim() : null
    if (!venueId && cleanVenueName) {
      const { rows: existingV } = await query(
        'SELECT id FROM public.venues WHERE LOWER(name) = LOWER($1)',
        [cleanVenueName]
      )
      if (existingV.length > 0) {
        venueId = existingV[0].id
      } else {
        const { rows: newV } = await query(
          'INSERT INTO public.venues (name, address, capacity) VALUES ($1, $2, $3) RETURNING id',
          [cleanVenueName, cleanVenueCity || 'Campus', data.capacity || 100]
        )
        venueId = newV[0].id
      }
    }

    // Resolve club_id (treat empty strings as null)
    const clubId = (data.club_id && data.club_id.trim() !== '') ? data.club_id.trim() : null

    // Upload poster if provided
    let poster_url = null
    if (req.file) {
      const ext = req.file.originalname.split('.').pop()
      const path = `events/${uuidv4()}.${ext}`
      const { error: uploadError } = await uploadPosterWithRetry(path, req.file.buffer, req.file.mimetype, 3)
      if (uploadError) {
        console.error('[events POST] Poster upload failed:', uploadError)
        const reason = uploadError.statusCode === '413' || uploadError.message?.includes('exceeded')
          ? 'Poster file exceeds storage size limit (5MB).'
          : (uploadError.message || 'Failed to upload event poster.')
        return res.status(400).json({ message: reason })
      }
      const { data: pub } = supabaseAdmin.storage.from('posters').getPublicUrl(path)
      poster_url = pub.publicUrl
    }

    const schedule = data.schedule ? JSON.parse(data.schedule) : []
    const tags = data.tags ? data.tags.split(',').map(t => t.trim()).filter(Boolean) : []

    const isAdmin = req.profile.role === 'admin'
    const initialStatus = isAdmin ? 'approved' : 'pending'

    const price = Number(data.price) || 0
    const isFree = data.is_free === true || data.is_free === 'true' || price === 0

    client = await getClient()
    await client.query('BEGIN')

    const { rows } = await client.query(`
      INSERT INTO public.events 
        (title, description, category, organizer_id, club_id, venue_id, venue_name, venue_city, start_time, end_time,
         capacity, poster_url, schedule, tags, status, price, is_free, registration_deadline, extra_fields)
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19)
      RETURNING *
    `, [
      data.title, data.description, data.category,
      req.profile.id, clubId, venueId, cleanVenueName, cleanVenueCity,
      startDate.toISOString(), endDate.toISOString(), data.capacity,
      poster_url, JSON.stringify(schedule), tags, initialStatus,
      price, isFree, regDeadline, JSON.stringify(extraFieldsJson),
    ])

    await client.query('COMMIT')
    client.release()
    client = null

    const createdEvent = rows[0]

    // Decoupled notification dispatch: if organizer created event, notify admins asynchronously
    // Notice: Run completely decoupled from response cycle so notification errors NEVER affect event creation
    if (!isAdmin) {
      query("SELECT id FROM public.users WHERE role = 'admin'").then(({ rows: admins }) => {
        if (admins && admins.length > 0) {
          notify({
            recipients: admins.map(a => a.id),
            type: 'event_pending',
            title: 'New Event Pending Approval',
            body: `Organizer submitted "${createdEvent.title}" for review.`,
            link: '/admin',
            entity_type: 'event',
            entity_id: createdEvent.id,
            actor_id: req.profile.id,
          }).catch(notifErr => console.error('[events POST] Admin notification error:', notifErr.message))
        }
      }).catch(err => console.error('[events POST] Admin fetch for notifications error:', err.message))
    }

    return res.status(201).json(createdEvent)
  } catch (err) {
    if (client) {
      await client.query('ROLLBACK').catch(() => {})
      client.release()
    }
    next(err)
  }
})

// PATCH /api/events/:id — update event
router.patch('/:id', authenticate, requireOrganizer, upload.single('poster'), async (req, res, next) => {
  try {
    // Verify ownership (or admin)
    const { rows: existing } = await query('SELECT * FROM public.events WHERE id = $1', [req.params.id])
    if (!existing.length) return res.status(404).json({ message: 'Event not found.' })

    const event = existing[0]
    if (event.organizer_id !== req.profile.id && req.profile.role !== 'admin') {
      return res.status(403).json({ message: 'You can only edit your own events.' })
    }

    const { title, description, category, start_time, end_time, capacity, venue_id, venue_name, venue_city, tags, price, is_free, registration_deadline, extra_fields } = req.body

    // Validate and clean venue_name & venue_city if provided
    let cleanVenueName = undefined
    let cleanVenueCity = undefined
    let resolvedVenueId = venue_id !== undefined ? ((venue_id && venue_id.trim() !== '') ? venue_id.trim() : null) : undefined

    if (venue_name !== undefined) {
      cleanVenueName = (venue_name || '').replace(/<[^>]*>/g, '').replace(/[\x00-\x1F\x7F]/g, '').replace(/\s+/g, ' ').trim()
      if (!cleanVenueName) {
        return res.status(400).json({ message: 'Enter the venue.' })
      }
      if (cleanVenueName.length > 100) {
        return res.status(400).json({ message: 'Venue name must be 100 characters or fewer.' })
      }
      if (/^[^\p{L}\p{N}]+$/u.test(cleanVenueName) || /^\d+$/.test(cleanVenueName)) {
        return res.status(400).json({ message: 'Please enter a valid venue name with letters.' })
      }

      // Legacy fallback: ensure venues table has row
      if (resolvedVenueId === undefined || resolvedVenueId === null) {
        const { rows: existingV } = await query(
          'SELECT id FROM public.venues WHERE LOWER(name) = LOWER($1)',
          [cleanVenueName]
        )
        if (existingV.length > 0) {
          resolvedVenueId = existingV[0].id
        } else {
          const { rows: newV } = await query(
            'INSERT INTO public.venues (name, address, capacity) VALUES ($1, $2, $3) RETURNING id',
            [cleanVenueName, venue_city?.trim() || 'Campus', capacity || event.capacity || 100]
          )
          resolvedVenueId = newV[0].id
        }
      }
    }

    if (venue_city !== undefined) {
      cleanVenueCity = venue_city ? String(venue_city).replace(/<[^>]*>/g, '').replace(/[\x00-\x1F\x7F]/g, '').replace(/\s+/g, ' ').trim() : null
      if (cleanVenueCity && cleanVenueCity.length > 60) {
        return res.status(400).json({ message: 'City name must be 60 characters or fewer.' })
      }
      if (!cleanVenueCity) cleanVenueCity = null
    }

    // Validate capacity doesn't go below approved registrations
    if (capacity && parseInt(capacity) < event.registered_count) {
      return res.status(400).json({
        message: `Capacity cannot be less than current approved registrations (${event.registered_count}).`
      })
    }

    const tagsArr = tags ? tags.split(',').map(t => t.trim()).filter(Boolean) : event.tags

    // Handle price/is_free
    let newPrice = event.price
    let newIsFree = event.is_free
    if (price !== undefined) {
      newPrice = Number(price) || 0
      newIsFree = is_free !== undefined ? (is_free === 'true' || is_free === true) : (newPrice === 0)
    }
    if (is_free !== undefined && price === undefined) {
      newIsFree = is_free === 'true' || is_free === true
    }

    // Validate start and end times if provided with explicit time zone
    let validStartTime = undefined
    let validEndTime = undefined

    if (start_time !== undefined) {
      try {
        const parsed = parseIsoWithZone(start_time, 'Start time')
        validStartTime = parsed.toISOString()
      } catch (err) {
        return res.status(400).json({ message: err.message })
      }
    }

    if (end_time !== undefined) {
      try {
        const parsed = parseIsoWithZone(end_time, 'End time')
        validEndTime = parsed.toISOString()
      } catch (err) {
        return res.status(400).json({ message: err.message })
      }
    }

    const effectiveStart = new Date(validStartTime || event.start_time).getTime()
    const effectiveEnd = new Date(validEndTime || event.end_time).getTime()
    if (effectiveEnd <= effectiveStart) {
      return res.status(400).json({ message: 'End time must be after start time.' })
    }

    // Handle registration_deadline
    let newDeadline = event.registration_deadline
    if (registration_deadline !== undefined) {
      if (!registration_deadline || registration_deadline === '') {
        newDeadline = null
      } else {
        try {
          const d = parseIsoWithZone(registration_deadline, 'Registration deadline')
          newDeadline = d.toISOString()
        } catch (err) {
          return res.status(400).json({ message: err.message })
        }
      }
    }

    // Handle extra_fields
    let newExtraFields = event.extra_fields || []
    if (extra_fields !== undefined) {
      try {
        newExtraFields = typeof extra_fields === 'string' ? JSON.parse(extra_fields) : extra_fields
      } catch { newExtraFields = [] }
    }

    // Handle poster replacement
    let poster_url = event.poster_url
    let oldPosterPathToDelete = null

    if (req.file) {
      const ext = req.file.originalname.split('.').pop()
      const path = `events/${uuidv4()}.${ext}`
      const { error: uploadError } = await uploadPosterWithRetry(path, req.file.buffer, req.file.mimetype, 3)
      
      if (uploadError) {
        console.error('[events PATCH] Poster upload failed:', uploadError)
        const reason = uploadError.statusCode === '413' || uploadError.message?.includes('exceeded')
          ? 'Poster file exceeds storage size limit (5MB).'
          : (uploadError.message || 'Failed to upload event poster.')
        return res.status(400).json({ message: reason })
      }

      const { data: pub } = supabaseAdmin.storage.from('posters').getPublicUrl(path)
      poster_url = pub.publicUrl

      // If there was an existing poster in Supabase storage, identify its path for cleanup
      if (event.poster_url && event.poster_url.includes('/storage/v1/object/public/posters/')) {
        const parts = event.poster_url.split('/storage/v1/object/public/posters/')
        if (parts[1]) {
          oldPosterPathToDelete = parts[1].split('?')[0]
        }
      }
    }

    const { rows } = await query(`
      UPDATE public.events SET
        title = COALESCE($1, title),
        description = COALESCE($2, description),
        category = COALESCE($3, category),
        start_time = COALESCE($4, start_time),
        end_time = COALESCE($5, end_time),
        capacity = COALESCE($6, capacity),
        venue_id = COALESCE($7, venue_id),
        venue_name = COALESCE($8, venue_name),
        venue_city = COALESCE($9, venue_city),
        tags = $10,
        price = $11,
        is_free = $12,
        registration_deadline = $13,
        extra_fields = $14,
        poster_url = $15,
        updated_at = NOW()
      WHERE id = $16 RETURNING *
    `, [title, description, category, validStartTime, validEndTime, capacity, resolvedVenueId, cleanVenueName, cleanVenueCity, tagsArr,
        newPrice, newIsFree, newDeadline, JSON.stringify(newExtraFields), poster_url, req.params.id])

    // Cleanup old poster in background only after database update succeeds
    if (oldPosterPathToDelete) {
      supabaseAdmin.storage
        .from('posters')
        .remove([oldPosterPathToDelete])
        .catch(err => console.warn('[events PATCH] Failed to remove old poster:', err.message))
    }

    res.json(rows[0])
  } catch (err) { next(err) }
})

// DELETE /api/events/:id
router.delete('/:id', authenticate, requireOrganizer, async (req, res, next) => {
  try {
    const { rows: evRows } = await query('SELECT * FROM public.events WHERE id = $1', [req.params.id])
    if (!evRows.length) return res.status(404).json({ message: 'Not found.' })
    const ev = evRows[0]
    if (ev.organizer_id !== req.profile.id && req.profile.role !== 'admin') {
      return res.status(403).json({ message: 'Unauthorized.' })
    }

    // Check if there are active (non-cancelled/expired) registrations
    const { rows: regCount } = await query(
      `SELECT COUNT(*)::int as cnt FROM public.registrations
       WHERE event_id = $1 AND status NOT IN ('cancelled','expired','rejected')`,
      [req.params.id]
    )

    if (regCount[0].cnt > 0) {
      // Soft-cancel: mark event as cancelled, notify students, flag paid regs for refund
      await query(`UPDATE public.events SET status = 'cancelled', updated_at = NOW() WHERE id = $1`, [req.params.id])

      // Flag paid registrations for refund, cancel all active registrations
      const { rows: regs } = await query(
        `SELECT r.*, u.id as user_id FROM public.registrations r
         JOIN public.users u ON r.user_id = u.id
         WHERE r.event_id = $1 AND r.status NOT IN ('cancelled','expired','rejected')`,
        [req.params.id]
      )

      for (const reg of regs) {
        const newRefund = reg.payment_status === 'paid' ? 'refund_pending' : 'none'
        await query(
          `UPDATE public.registrations SET status = 'cancelled', refund_status = $1 WHERE id = $2`,
          [newRefund, reg.id]
        )
        // In-app notification
        await query(
          `INSERT INTO public.notifications (user_id, title, body) VALUES ($1, $2, $3)`,
          [
            reg.user_id,
            'Event Cancelled',
            `"${ev.title}" has been cancelled. ${newRefund === 'refund_pending' ? 'Your payment will be refunded.' : 'We apologize for the inconvenience.'}`
          ]
        )
      }

      return res.json({ message: 'Event cancelled (has registrations). Students have been notified.', cancelled: true })
    }

    // Hard delete: no registrations
    await query('DELETE FROM public.events WHERE id = $1', [req.params.id])
    res.json({ message: 'Event deleted.', deleted: true })
  } catch (err) { next(err) }
})

// GET /api/events/:id/registrations — organizer view registrations
router.get('/:id/registrations', authenticate, requireOrganizer, async (req, res, next) => {
  try {
    // Organizers can only see registrations for their own events; admins can view all
    const { rows: ev } = await query('SELECT organizer_id FROM public.events WHERE id = $1', [req.params.id])
    if (!ev.length) return res.status(404).json({ message: 'Event not found.' })
    if (ev[0].organizer_id !== req.profile.id && req.profile.role !== 'admin') {
      return res.status(403).json({ message: 'Unauthorized. You can only view registrations for your own events.' })
    }

    const { rows } = await query(`
      SELECT r.*, 
             u.name as name,
             u.email,
             COALESCE(r.department, u.department) as department,
             COALESCE(r.year, u.year::text) as year,
             COALESCE(r.college_name, 'Campus') as college_name,
             r.roll_no,
             r.phone,
             r.remarks
      FROM public.registrations r
      JOIN public.users u ON r.user_id = u.id
      WHERE r.event_id = $1 AND r.status <> 'awaiting_payment'
      ORDER BY r.registered_at DESC
    `, [req.params.id])
    res.json(rows)
  } catch (err) { next(err) }
})

// GET /api/events/:id/registrations/export — CSV export
router.get('/:id/registrations/export', authenticate, requireOrganizer, async (req, res, next) => {
  try {
    const { rows: ev } = await query('SELECT organizer_id FROM public.events WHERE id = $1', [req.params.id])
    if (!ev.length) return res.status(404).json({ message: 'Event not found.' })
    if (ev[0].organizer_id !== req.profile.id && req.profile.role !== 'admin') {
      return res.status(403).json({ message: 'Unauthorized. You can only export registrations for your own events.' })
    }

    const { rows } = await query(`
      SELECT u.name as name,
             u.email,
             r.roll_no,
             COALESCE(r.department, u.department) as department,
             COALESCE(r.year, u.year::text) as year,
             COALESCE(r.college_name, 'Campus') as college_name,
             r.phone,
             r.amount,
             r.payment_status,
             r.refund_status,
             r.status,
             r.registered_at,
             r.waitlist_pos
      FROM public.registrations r
      JOIN public.users u ON r.user_id = u.id
      WHERE r.event_id = $1 AND r.status <> 'awaiting_payment'
      ORDER BY r.registered_at ASC
    `, [req.params.id])

    const csvHeaders = [
      'Name', 'Email', 'Roll No', 'Department', 'Year', 'College',
      'Phone', 'Amount', 'Payment Status', 'Refund Status',
      'Registration Status', 'Registered At (IST)', 'Registered At (UTC ISO)', 'Waitlist Position'
    ]

    const csvLines = [
      csvHeaders.join(','),
      ...rows.map(r => [
        sanitizeCsvCell(r.name),
        sanitizeCsvCell(r.email),
        sanitizeCsvCell(r.roll_no),
        sanitizeCsvCell(r.department),
        sanitizeCsvCell(r.year),
        sanitizeCsvCell(r.college_name),
        sanitizeCsvCell(r.phone),
        sanitizeCsvCell(r.amount || 0),
        sanitizeCsvCell(r.payment_status),
        sanitizeCsvCell(r.refund_status),
        sanitizeCsvCell(r.status),
        sanitizeCsvCell(r.registered_at ? formatEventTimeServer(r.registered_at) : ''),
        sanitizeCsvCell(r.registered_at ? new Date(r.registered_at).toISOString() : ''),
        sanitizeCsvCell(r.waitlist_pos || '')
      ].join(','))
    ].join('\n')

    res.setHeader('Content-Type', 'text/csv')
    res.setHeader('Content-Disposition', `attachment; filename="registrations-${req.params.id}.csv"`)
    res.send(csvLines)
  } catch (err) { next(err) }
})

// GET /api/events/:id/attendance — list checked-in attendees
router.get('/:id/attendance', authenticate, requireOrganizer, async (req, res, next) => {
  try {
    const { rows: eventRows } = await query('SELECT * FROM public.events WHERE id = $1', [req.params.id])
    if (!eventRows.length) return res.status(404).json({ message: 'Event not found.' })
    const event = eventRows[0]

    if (!canManageAttendance(req.profile, event)) {
      return res.status(403).json({ message: "You don't have access to this event's attendance." })
    }

    const { rows } = await query(`
      SELECT a.*, 
             json_build_object('name', u.name, 'email', u.email, 'department', u.department, 'year', u.year) as user,
             u.name, u.email, u.department
      FROM public.attendance a
      JOIN public.users u ON a.user_id = u.id
      WHERE a.event_id = $1
      ORDER BY COALESCE(a.scanned_at, a.checked_in_at) DESC
    `, [req.params.id])
    res.json(rows)
  } catch (err) { next(err) }
})

// GET /api/events/:id/attendance/export — CSV export for attendance
router.get('/:id/attendance/export', authenticate, requireOrganizer, async (req, res, next) => {
  try {
    const { rows: eventRows } = await query('SELECT * FROM public.events WHERE id = $1', [req.params.id])
    if (!eventRows.length) return res.status(404).json({ message: 'Event not found.' })
    const event = eventRows[0]

    // Verify attendance permission: admin, owner, or scannable event organizer
    if (!canManageAttendance(req.profile, event)) {
      return res.status(403).json({ message: "You don't have access to this event's attendance." })
    }

    // Query all registrations for this event joined with users, attendance, and scanner info
    const { rows } = await query(`
      SELECT 
        r.id AS ticket_id,
        u.name AS student_name,
        u.email,
        COALESCE(r.department, u.department) AS department,
        COALESCE(r.year, u.year::text) AS year,
        r.status AS reg_status,
        a.id AS attendance_id,
        COALESCE(a.scanned_at, a.checked_in_at) AS checkin_time,
        scanner.name AS scanned_by_name
      FROM public.registrations r
      JOIN public.users u ON r.user_id = u.id
      LEFT JOIN public.attendance a ON a.registration_id = r.id
      LEFT JOIN public.users scanner ON a.scanned_by = scanner.id
      WHERE r.event_id = $1
      ORDER BY r.registered_at ASC
    `, [req.params.id])

    // Format safe CSV cells with formula injection protection and quote escaping
    const sanitizeCsvCell = (val) => {
      if (val === null || val === undefined) return '""'
      let str = String(val).trim()
      // Formula injection mitigation: prefix dangerous symbols with a single quote
      if (/^[=+\-@\t\r]/.test(str)) {
        str = `'${str}`
      }
      return `"${str.replace(/"/g, '""')}"`
    }

    // Format timestamp in Asia/Kolkata
    const formatKolkataTime = (isoString) => {
      if (!isoString) return ''
      try {
        const d = new Date(isoString)
        if (isNaN(d.getTime())) return ''
        return d.toLocaleString('en-IN', {
          timeZone: 'Asia/Kolkata',
          day: '2-digit',
          month: 'short',
          year: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
          hour12: true
        })
      } catch {
        return ''
      }
    }

    const headers = [
      'Ticket ID',
      'Student Name',
      'Email',
      'Department',
      'Year',
      'Registration Status',
      'Checked In',
      'Check-in Time (IST)',
      'Check-in Time (UTC ISO)',
      'Scanned By'
    ]

    const csvLines = [headers.join(',')]

    for (const r of rows) {
      const isCheckedIn = Boolean(r.attendance_id || r.reg_status === 'attended')
      const formattedTime = isCheckedIn ? formatEventTimeServer(r.checkin_time, { showSeconds: true }) : ''
      const utcIso = isCheckedIn && r.checkin_time ? new Date(r.checkin_time).toISOString() : ''
      const line = [
        sanitizeCsvCell(r.ticket_id),
        sanitizeCsvCell(r.student_name),
        sanitizeCsvCell(r.email),
        sanitizeCsvCell(r.department),
        sanitizeCsvCell(r.year),
        sanitizeCsvCell(r.reg_status),
        sanitizeCsvCell(isCheckedIn ? 'Yes' : 'No'),
        sanitizeCsvCell(formattedTime),
        sanitizeCsvCell(utcIso),
        sanitizeCsvCell(isCheckedIn ? (r.scanned_by_name || 'System / Auto') : '')
      ].join(',')
      csvLines.push(line)
    }

    // Filename: <event-slug>-attendance-<yyyy-mm-dd>.csv
    const safeTitle = (event.title || 'event')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'event'
    const today = new Date().toISOString().slice(0, 10)
    const filename = `${safeTitle}-attendance-${today}.csv`

    // Prepend UTF-8 BOM (\uFEFF) for Excel compatibility
    const csvContent = '\uFEFF' + csvLines.join('\r\n')

    res.setHeader('Content-Type', 'text/csv; charset=utf-8')
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`)
    res.send(csvContent)
  } catch (err) { next(err) }
})

// ── Early Check-in & Event Window Rules ──────────────────────────
export const EARLY_CHECKIN_MINUTES = 30
export const DEFAULT_EVENT_DURATION_HOURS = 3

// POST /api/events/:id/checkin — QR scan check-in
router.post('/:id/checkin', authenticate, requireOrganizer, async (req, res, next) => {
  const client = await getClient()
  try {
    const { rows: eventRows } = await client.query('SELECT * FROM public.events WHERE id = $1', [req.params.id])
    if (!eventRows.length) return res.status(404).json({ message: 'Event not found.' })
    const event = eventRows[0]

    if (!canManageAttendance(req.profile, event)) {
      return res.status(403).json({ message: "You don't have access to this event's attendance." })
    }

    // ── Check Event Running Time Window (Server UTC) ───────────────────
    // Admins may override check-in time windows
    if (req.profile.role !== 'admin') {
      const nowUtc = new Date().getTime()
      const startUtc = new Date(event.start_time).getTime()
      const endUtc = event.end_time
        ? new Date(event.end_time).getTime()
        : startUtc + (DEFAULT_EVENT_DURATION_HOURS * 60 * 60 * 1000)

      const opensAtUtc = startUtc - (EARLY_CHECKIN_MINUTES * 60 * 1000)

      if (nowUtc < opensAtUtc) {
        const scanWin = computeScanWindow(event)
        return res.status(403).json({
          code: 'EVENT_NOT_STARTED',
          message: `Check-in opens on ${scanWin.formatted_opens_at}`,
          opens_at: scanWin.opens_at,
          closes_at: scanWin.closes_at,
          formatted_opens_at: scanWin.formatted_opens_at,
          formatted_start_at: scanWin.formatted_start_at,
        })
      }

      if (nowUtc > endUtc) {
        return res.status(403).json({
          code: 'EVENT_ENDED',
          message: 'This event has ended.',
        })
      }
    }

    const rawCode = req.body?.qr_code?.trim()
    if (!rawCode) return res.status(400).json({ message: 'QR code is required.' })

    console.log(`[checkin] Event ${req.params.id} scanning code: "${rawCode}"`)

    const cleanCode = rawCode.replace(/^#/, '')

    // Step 1: Find matching registration specifically for this event
    // Look up by: qr_code, full registration UUID, 8-char registration prefix,
    // or fallback legacy user UUID (resolving that user's registration for THIS event)
    const { rows: regs } = await client.query(`
      SELECT r.*, u.name as user_name, u.email, e.title as event_title
      FROM public.registrations r
      JOIN public.users u ON r.user_id = u.id
      JOIN public.events e ON r.event_id = e.id
      WHERE r.event_id = $1 
        AND (
          LOWER(r.qr_code) = LOWER($2) 
          OR LOWER(r.id::text) = LOWER($2)
          OR LOWER(LEFT(r.id::text, 8)) = LOWER($3)
          OR LOWER(r.user_id::text) = LOWER($2)
        )
      LIMIT 1
    `, [req.params.id, rawCode, cleanCode])

    if (!regs.length) {
      // Step 2: Check if this ticket belongs to a DIFFERENT event
      const { rows: otherEvents } = await client.query(`
        SELECT r.id, r.event_id, e.title as event_title, u.name as user_name
        FROM public.registrations r
        JOIN public.events e ON r.event_id = e.id
        JOIN public.users u ON r.user_id = u.id
        WHERE LOWER(r.qr_code) = LOWER($1) 
           OR LOWER(r.id::text) = LOWER($1)
           OR LOWER(LEFT(r.id::text, 8)) = LOWER($2)
           OR LOWER(r.user_id::text) = LOWER($1)
        LIMIT 1
      `, [rawCode, cleanCode])

      if (otherEvents.length) {
        return res.status(400).json({ 
          message: `This ticket is for a different event: ${otherEvents[0].event_title}.` 
        })
      }

      return res.status(404).json({ message: 'Ticket not found for this event.' })
    }

    const reg = regs[0]

    // Step 3: Transactional atomic duplicate check and check-in
    await client.query('BEGIN')

    // Lock registration row to serialize concurrent scans
    const { rows: lockedRegs } = await client.query(
      'SELECT id, status FROM public.registrations WHERE id = $1 FOR UPDATE',
      [reg.id]
    )
    const currentRegStatus = lockedRegs[0]?.status || reg.status

    // Check duplicate in attendance table for THIS registration
    const { rows: existingAtt } = await client.query(
      'SELECT id, checked_in_at, scanned_at FROM public.attendance WHERE registration_id = $1',
      [reg.id]
    )

    if (existingAtt.length || currentRegStatus === 'attended') {
      await client.query('ROLLBACK')
      const checkinTime = existingAtt[0]?.scanned_at || existingAtt[0]?.checked_in_at || new Date().toISOString()
      const timeStr = new Date(checkinTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      return res.status(409).json({ 
        message: `${reg.user_name} already checked in to ${reg.event_title} at ${timeStr}.`,
        user_name: reg.user_name,
        event_title: reg.event_title,
        checkin_time: timeStr
      })
    }

    // Step 4: Validate status (only approved or confirmed)
    if (!['confirmed', 'approved'].includes(currentRegStatus)) {
      await client.query('ROLLBACK')
      return res.status(400).json({ 
        message: `Ticket status is "${currentRegStatus}". Only approved tickets can check in.` 
      })
    }

    // Step 5: Insert attendance record with registration_id, event_id, user_id, scanned_by, scanned_at
    await client.query(`
      INSERT INTO public.attendance (
        registration_id, event_id, user_id, checked_in_by, scanned_by, scanned_at, checked_in_at
      )
      VALUES ($1, $2, $3, $4, $4, NOW(), NOW())
      ON CONFLICT (registration_id) DO NOTHING
    `, [reg.id, req.params.id, reg.user_id, req.profile.id])

    // Update registration status to attended
    await client.query(
      "UPDATE public.registrations SET status = 'attended' WHERE id = $1",
      [reg.id]
    )

    await client.query('COMMIT')

    res.json({
      message: 'Checked in!',
      user_name: reg.user_name,
      event_title: reg.event_title,
      scanned_at: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    })
  } catch (err) {
    try { await client.query('ROLLBACK') } catch (_) {}
    next(err)
  } finally {
    client.release()
  }
})

export default router
