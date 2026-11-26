/**
 * Centralized Date & Time Utility for Asia/Kolkata (IST, UTC+05:30)
 * 
 * Rules:
 * 1. All events in the database are stored as UTC instants (timestamptz).
 * 2. All user entry in datetime-local represents local time in Asia/Kolkata.
 * 3. All display across all cards, dashboards, tickets, scanners, and PDFs renders in Asia/Kolkata.
 * 4. Conversions never depend on the viewer's machine or browser time zone.
 */

const KOLKATA_TIMEZONE = 'Asia/Kolkata'
const KOLKATA_OFFSET_MS = 5.5 * 60 * 60 * 1000 // UTC+5:30 in ms

/**
 * Converts a datetime-local input string ("YYYY-MM-DDTHH:mm") from Asia/Kolkata time
 * into an absolute UTC ISO string (e.g. "2026-11-19T16:30:00.000Z").
 * 
 * Never relies on the browser's local time zone offset.
 */
export function kolkataToUtcIso(datetimeLocalStr) {
  if (!datetimeLocalStr) return null
  const str = String(datetimeLocalStr).trim()
  
  // If it already contains 'Z' or offset, it is already an explicit instant
  if (str.endsWith('Z') || /[+-]\d{2}:\d{2}$/.test(str)) {
    const d = new Date(str)
    return isNaN(d.getTime()) ? null : d.toISOString()
  }

  // Parse YYYY-MM-DDTHH:mm or YYYY-MM-DDTHH:mm:ss
  const match = str.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?/)
  if (!match) {
    const fallback = new Date(str)
    return isNaN(fallback.getTime()) ? null : fallback.toISOString()
  }

  const [, year, month, day, hour, minute, second = '0'] = match
  // Compute epoch UTC milliseconds for the Kolkata timestamp
  const utcEpochMs = Date.UTC(
    Number(year),
    Number(month) - 1,
    Number(day),
    Number(hour),
    Number(minute),
    Number(second)
  ) - KOLKATA_OFFSET_MS

  return new Date(utcEpochMs).toISOString()
}

/**
 * Converts a stored UTC ISO string into a "YYYY-MM-DDTHH:mm" string
 * formatted specifically in Asia/Kolkata for filling <input type="datetime-local">.
 * 
 * Never relies on browser time zone.
 */
export function utcIsoToKolkataDatetimeLocal(utcIsoStr) {
  if (!utcIsoStr) return ''
  const d = new Date(utcIsoStr)
  if (isNaN(d.getTime())) return ''

  // Shift UTC time by +5:30 to get local Kolkata components
  const istTimeMs = d.getTime() + KOLKATA_OFFSET_MS
  const istDate = new Date(istTimeMs)

  const pad = (n) => String(n).padStart(2, '0')
  const y = istDate.getUTCFullYear()
  const m = pad(istDate.getUTCMonth() + 1)
  const day = pad(istDate.getUTCDate())
  const h = pad(istDate.getUTCHours())
  const min = pad(istDate.getUTCMinutes())

  return `${y}-${m}-${day}T${h}:${min}`
}

/**
 * One shared formatter for display everywhere:
 * "Thu, 19 Nov 2026 · 10:00 pm IST"
 */
export function formatEventTime(isoString, { showSeconds = false, includeTzLabel = true } = {}) {
  if (!isoString) return ''
  const d = new Date(isoString)
  if (isNaN(d.getTime())) return ''

  // Format date part in Asia/Kolkata
  const dateFormatted = d.toLocaleDateString('en-IN', {
    timeZone: KOLKATA_TIMEZONE,
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })

  // Format time part in Asia/Kolkata
  const timeFormatted = d.toLocaleTimeString('en-IN', {
    timeZone: KOLKATA_TIMEZONE,
    hour: 'numeric',
    minute: '2-digit',
    second: showSeconds ? '2-digit' : undefined,
    hour12: true,
  }).toLowerCase()

  const tz = includeTzLabel ? ' IST' : ''
  return `${dateFormatted} · ${timeFormatted}${tz}`
}

/**
 * Format compact event date for cards:
 * "Thu, 19 Nov · 10:00 pm IST"
 */
export function formatEventDate(isoString) {
  return formatEventTime(isoString, { showSeconds: false, includeTzLabel: true })
}

/**
 * Format only the date portion in Asia/Kolkata:
 * "19 November 2026"
 */
export function formatKolkataDate(isoString, { weekday = false, shortMonth = false } = {}) {
  if (!isoString) return ''
  const d = new Date(isoString)
  if (isNaN(d.getTime())) return ''
  return d.toLocaleDateString('en-IN', {
    timeZone: KOLKATA_TIMEZONE,
    weekday: weekday ? 'short' : undefined,
    day: 'numeric',
    month: shortMonth ? 'short' : 'long',
    year: 'numeric',
  })
}

/**
 * Format only the time portion in Asia/Kolkata:
 * "10:00 pm IST"
 */
export function formatKolkataTime(isoString, { includeTzLabel = true } = {}) {
  if (!isoString) return ''
  const d = new Date(isoString)
  if (isNaN(d.getTime())) return ''
  const t = d.toLocaleTimeString('en-IN', {
    timeZone: KOLKATA_TIMEZONE,
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  }).toLowerCase()
  return `${t}${includeTzLabel ? ' IST' : ''}`
}
