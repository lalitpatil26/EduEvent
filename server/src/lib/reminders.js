/**
 * @file reminders.js
 * Scheduled background job for 24-hour event reminder emails.
 * Invoked by server cron scheduler to notify confirmed event attendees.
 */

import { query } from './db.js'
import { sendEmail, eventReminderEmail } from './mailer.js'
import { formatDateTime, formatVenue } from './utils.js'

/**
 * Finds upcoming events within 24 hours and delivers reminder emails to confirmed registrants.
 * @returns {Promise<void>}
 */
export async function sendEventReminders() {
  const { rows: events } = await query(`
    SELECT e.id, e.title, e.start_time, e.venue_name, e.venue_city, v.name AS fallback_venue_name, v.address AS fallback_venue_city
    FROM public.events e
    LEFT JOIN public.venues v ON e.venue_id = v.id
    WHERE e.status = 'approved'
      AND e.reminder_sent = FALSE
      AND e.start_time BETWEEN NOW() AND NOW() + INTERVAL '25 hours'
  `)

  console.log(`[reminders] Found ${events.length} events to remind`)

  for (const event of events) {
    const formattedVenue = formatVenue(
      event.venue_name || event.fallback_venue_name,
      event.venue_city || event.fallback_venue_city
    )
    const { rows: registrants } = await query(`
      SELECT r.id, u.email, u.name
      FROM public.registrations r
      JOIN public.users u ON r.user_id = u.id
      WHERE r.event_id = $1 AND r.status = 'confirmed'
    `, [event.id])

    for (const reg of registrants) {
      await sendEmail({
        to: reg.email,
        subject: `Reminder: ${event.title} is tomorrow!`,
        html: eventReminderEmail({
          userName: reg.name,
          eventTitle: event.title,
          eventDate: formatDateTime(event.start_time),
          eventVenue: formattedVenue,
        }),
      })
    }

    // Mark reminder as sent
    await query(
      'UPDATE public.events SET reminder_sent = TRUE WHERE id = $1',
      [event.id]
    )

    console.log(`[reminders] Sent ${registrants.length} reminders for "${event.title}"`)
  }
}
