/**
 * @file notifications.js
 * In-app notifications retrieval and mark-as-read endpoints.
 * Used by navigation notification drop-down and notifications list pages.
 */

import { Router } from 'express'
import { query } from '../lib/db.js'
import { authenticate } from '../middleware/auth.js'
import { formatName } from '../lib/utils.js'

const router = Router()

/**
 * Returns latest 50 notifications for the current authenticated user.
 * GET /api/notifications
 */
router.get('/', authenticate, async (req, res, next) => {
  try {
    const { rows } = await query(
      `SELECT n.*,
              u.name AS actor_name,
              u.email AS actor_email
       FROM public.notifications n
       LEFT JOIN public.users u ON n.actor_id = u.id
       WHERE n.user_id = $1
       ORDER BY n.created_at DESC
       LIMIT 50`,
      [req.profile.id]
    )

    // Build dynamic notification sentences when actor_id is present
    const resolved = rows.map(n => {
      let title = n.title
      let body = n.body

      if (n.actor_name) {
        const liveName = formatName(n.actor_name)
        if (n.type === 'registration_new' || n.type === 'registration_pending') {
          const eventMatch = n.body ? n.body.match(/"([^"]+)"/) : null
          const eventTitle = eventMatch ? `"${eventMatch[1]}"` : 'event'
          body = `${liveName} submitted registration for ${eventTitle}.`
        } else if (n.type === 'registration_paid') {
          const eventMatch = n.body ? n.body.match(/"([^"]+)"/) : null
          const eventTitle = eventMatch ? `"${eventMatch[1]}"` : 'event'
          body = `${liveName} paid for ${eventTitle} and is waiting for approval.`
        }
      }

      return {
        ...n,
        title,
        body
      }
    })

    res.json(resolved)
  } catch (err) { next(err) }
})

/**
 * Marks a single notification as read.
 * PATCH /api/notifications/:id/read
 */
router.patch('/:id/read', authenticate, async (req, res, next) => {
  try {
    await query(
      'UPDATE public.notifications SET read = TRUE WHERE id = $1 AND user_id = $2',
      [req.params.id, req.profile.id]
    )
    res.json({ message: 'Marked as read.' })
  } catch (err) { next(err) }
})

/**
 * Marks all notifications for current user as read.
 * PATCH /api/notifications/read-all
 */
router.patch('/read-all', authenticate, async (req, res, next) => {
  try {
    await query(
      'UPDATE public.notifications SET read = TRUE WHERE user_id = $1 AND read = FALSE',
      [req.profile.id]
    )
    res.json({ message: 'All marked as read.' })
  } catch (err) { next(err) }
})

export default router
