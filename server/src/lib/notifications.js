/**
 * @file notifications.js
 * In-app notification creation and broadcast service.
 * Used by event, registration, and attendance routes to alert users and admins.
 */

import { query, getClient } from './db.js'

/**
 * Creates in-app notifications with deduplication.
 * @param {object} options
 * @param {string[]|string} options.recipients - Target user UUIDs
 * @param {string} options.type - Notification category identifier
 * @param {string} options.title - Notification title
 * @param {string} options.body - Notification message body
 * @param {string} [options.link] - Target in-app route
 * @param {string} [options.entity_type] - Referenced entity type ('event' | 'registration')
 * @param {string} [options.entity_id] - Referenced entity UUID
 * @param {string} [options.actor_id] - User initiating the action (excluded from recipients)
 * @param {import('pg').PoolClient} [options.client] - Optional active transaction client
 * @returns {Promise<any[]>} Created notification records
 */
export async function notify({
  recipients = [],
  type,
  title,
  body,
  link = null,
  entity_type = null,
  entity_id = null,
  actor_id = null,
  client = null
}) {
  const runner = client ? client.query.bind(client) : query

  const targetIds = (Array.isArray(recipients) ? recipients : [recipients])
    .filter(Boolean)
    .filter(id => id !== actor_id) // Exclude initiating actor from receiving their own action notification

  if (!targetIds.length) return []

  try {
    // High-performance single bulk insert using unnest
    const res = await runner(`
      INSERT INTO public.notifications (
        user_id, type, title, body, link, entity_type, entity_id, actor_id, is_read, read, created_at, created_date
      )
      SELECT 
        u_id, $2, $3, $4, $5, $6, $7, $8, FALSE, FALSE, NOW(), CURRENT_DATE
      FROM unnest($1::uuid[]) AS u_id
      ON CONFLICT (user_id, type, entity_id, created_date)
      WHERE entity_id IS NOT NULL
      DO NOTHING
      RETURNING *
    `, [targetIds, type, title, body, link, entity_type, entity_id, actor_id])

    return res.rows || []
  } catch (err) {
    console.error('[notifications.notify] Bulk insert failed:', err.message)
    return []
  }
}

/**
 * Helper to fetch all admin user IDs
 */
export async function getAdminUserIds(excludeId = null, client = null) {
  const runner = client ? client.query.bind(client) : query
  const params = excludeId ? [excludeId] : []
  const res = await runner(
    `SELECT id FROM public.users WHERE role = 'admin' ${excludeId ? 'AND id != $1' : ''}`,
    params
  )
  return res.rows.map(r => r.id)
}

/**
 * When a registration or event is handled by an admin or organizer,
 * mark the pending notification of OTHER admins as read / handled.
 */
export async function markHandledNotifications({
  entity_type,
  entity_id,
  type,
  handledByActorName = null,
  client = null
}) {
  const runner = client ? client.query.bind(client) : query
  try {
    const updateBody = handledByActorName
      ? `Handled by ${handledByActorName}`
      : undefined

    if (updateBody) {
      await runner(`
        UPDATE public.notifications
        SET is_read = TRUE, read = TRUE, read_at = NOW(),
            body = body || ' (' || $1 || ')'
        WHERE entity_type = $2 AND entity_id = $3 AND type = $4 AND is_read = FALSE
      `, [updateBody, entity_type, entity_id, type])
    } else {
      await runner(`
        UPDATE public.notifications
        SET is_read = TRUE, read = TRUE, read_at = NOW()
        WHERE entity_type = $1 AND entity_id = $2 AND type = $3 AND is_read = FALSE
      `, [entity_type, entity_id, type])
    }
  } catch (err) {
    console.warn('[notifications.markHandledNotifications] Warning:', err.message)
  }
}

