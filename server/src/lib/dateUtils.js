/**
 * @file dateUtils.js
 * Date and time helpers configured for Asia/Kolkata (IST, UTC+05:30).
 * Used by event and attendance routes to parse, validate, and format timestamps.
 */

export const KOLKATA_TIMEZONE = 'Asia/Kolkata'
export const EARLY_CHECKIN_MINUTES = 30
export const DEFAULT_EVENT_DURATION_HOURS = 3

/**
 * Checks whether an incoming date string contains an explicit timezone designator.
 * @param {string} str
 * @returns {boolean}
 */
export function hasExplicitTimezone(str) {
  if (!str || typeof str !== 'string') return false
  const s = str.trim()
  return s.endsWith('Z') || /[+-]\d{2}:\d{2}$/.test(s)
}

/**
 * Validates and parses an incoming ISO date string with mandatory timezone.
 * @param {string} str
 * @param {string} [fieldName='date']
 * @returns {Date}
 */
export function parseIsoWithZone(str, fieldName = 'date') {
  if (!str) throw new Error(`${fieldName} is required`)
  if (!hasExplicitTimezone(str)) {
    throw new Error(`${fieldName} must be an ISO string with an explicit time zone (e.g. 2026-11-19T16:30:00.000Z or +05:30)`)
  }
  const d = new Date(str)
  if (isNaN(d.getTime())) {
    throw new Error(`Invalid ${fieldName} format`)
  }
  return d
}

/**
 * Formats a timestamp into an IST display string.
 * @param {string|Date} isoString
 * @param {object} [options]
 * @returns {string}
 */
export function formatEventTimeServer(isoString, { showSeconds = false, includeTzLabel = true } = {}) {
  if (!isoString) return ''
  const d = new Date(isoString)
  if (isNaN(d.getTime())) return ''

  const dateFormatted = d.toLocaleDateString('en-IN', {
    timeZone: KOLKATA_TIMEZONE,
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })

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
 * Computes check-in window opening and closing timestamps.
 * Opens 30 minutes before event start and closes at event end.
 * @param {object} event - Event record containing start_time and optional end_time
 * @returns {{ opensAtUtc: number, closesAtUtc: number }}
 */
export function computeScanWindow(event) {
  const startUtc = new Date(event.start_time).getTime()
  const endUtc = event.end_time
    ? new Date(event.end_time).getTime()
    : startUtc + (DEFAULT_EVENT_DURATION_HOURS * 60 * 60 * 1000)
  const opensAtUtc = startUtc - (EARLY_CHECKIN_MINUTES * 60 * 1000)

  return {
    start_time: new Date(startUtc).toISOString(),
    end_time: new Date(endUtc).toISOString(),
    opens_at: new Date(opensAtUtc).toISOString(),
    closes_at: new Date(endUtc).toISOString(),
    formatted_opens_at: formatEventTimeServer(opensAtUtc),
    formatted_start_at: formatEventTimeServer(startUtc),
  }
}
