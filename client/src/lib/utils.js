import { clsx } from 'clsx'
import { twMerge } from 'tailwind-merge'
import { formatEventTime, formatEventDate, formatKolkataDate, formatKolkataTime } from './dateUtils'

export function cn(...inputs) {
  return twMerge(clsx(inputs))
}

/**
 * Shared date & time formatters strictly pinned to Asia/Kolkata (IST).
 */
export function formatDate(date) {
  if (!date) return ''
  return formatKolkataDate(date)
}

export function formatDateTime(date) {
  if (!date) return ''
  return formatEventTime(date)
}

export function formatTime(date) {
  if (!date) return ''
  return formatKolkataTime(date)
}

export function getSeatsLeft(capacity, registered) {
  return Math.max(0, capacity - registered)
}

/**
 * Check if the user is an organizer who can manage organizer-level tools (Scan, Registrations) for an event.
 * Admins are deliberately excluded to keep admin tools separate and clean.
 * Students never see organizer tools.
 */
export function canShowOrganizerTools(user, event) {
  if (!user || !event) return false
  const role = user.role || user.user_metadata?.role
  // Only organizers who own the event see organizer tools (Scanner & Registrations)
  if (role === 'organizer') {
    const ownerId = event.organizer_id || event.organizer?.id
    const currentUserId = user.id
    return Boolean(ownerId && currentUserId && ownerId === currentUserId)
  }
  return false
}

export function getEventStatus(event) {
  const now = new Date()
  const start = new Date(event.start_time)
  if (event.status === 'cancelled') return 'cancelled'
  if (event.registered_count >= event.capacity) return 'full'
  if (now > start) return 'past'
  return event.status
}

export function getCategoryColor(category) {
  const map = {
    hackathon: 'text-red',
    cultural: 'text-primary',
    sports: 'text-secondary',
    entrepreneurship: 'text-red',
    seminar: 'text-secondary',
    workshop: 'text-secondary',
    general: 'text-secondary',
  }
  return map[category] || map.general
}

export function truncate(str, n = 120) {
  if (!str) return ''
  return str.length > n ? str.slice(0, n) + '...' : str
}

/**
 * Safely extracts and formats the poster URL with cache-busting.
 * Accepts either:
 *   - an event object (e.g. getPosterUrl(event))
 *   - a string URL and optional updatedAt (e.g. getPosterUrl(url, updatedAt))
 *   - an object with url / poster_url / poster
 * Never throws "Cannot convert object to primitive value".
 */
export function getPosterUrl(input, maybeUpdatedAt) {
  if (!input) return null

  let rawUrl = null
  let rawDate = maybeUpdatedAt

  if (typeof input === 'string') {
    rawUrl = input
  } else if (typeof input === 'object') {
    // If input is an event object
    rawUrl = input.poster_url || input.poster || input.url || null
    if (!rawDate) {
      rawDate = input.updated_at || input.updatedAt || null
    }
  }

  // If still not a valid string or empty string or "[object Object]"
  if (typeof rawUrl !== 'string' || !rawUrl.trim() || rawUrl === '[object Object]') {
    return null
  }

  const cleanUrl = rawUrl.trim()
  if (cleanUrl.startsWith('blob:') || cleanUrl.startsWith('data:')) {
    return cleanUrl
  }

  // Safely compute cache-busting version
  let version = Date.now()
  if (rawDate) {
    try {
      if (typeof rawDate === 'number' && !isNaN(rawDate)) {
        version = rawDate
      } else if (typeof rawDate === 'string' && rawDate.trim()) {
        const parsed = new Date(rawDate).getTime()
        if (!isNaN(parsed)) version = parsed
      } else if (rawDate instanceof Date && !isNaN(rawDate.getTime())) {
        version = rawDate.getTime()
      }
    } catch {
      version = Date.now()
    }
  }

  const sep = cleanUrl.includes('?') ? '&' : '?'
  return `${cleanUrl}${sep}v=${version}`
}

/**
 * Format venue name and city with intelligent title-casing.
 * Preserves common acronyms and short terms (AI, IT, CSE, Lab, Block, Room, etc.).
 * Normalizes all-caps ("JALGAON") or weird mixed casing ("jALGAON") to Title Case ("Jalgaon").
 * If passed an event object (e.g. formatVenue(event)), automatically extracts venue_name, venue_city, or falls back to venue.
 */
export function formatVenue(venueNameOrEvent, maybeCity) {
  let vName = ''
  let vCity = ''

  if (venueNameOrEvent && typeof venueNameOrEvent === 'object') {
    const ev = venueNameOrEvent
    vName = ev.venue_name || ev.venue?.name || ''
    vCity = ev.venue_city || ev.venue?.city || ev.venue?.address || ''
  } else {
    vName = venueNameOrEvent || ''
    vCity = maybeCity || ''
  }

  const cleanWord = (word) => {
    if (!word) return ''
    const trimmed = word.trim()
    if (!trimmed) return ''

    // Preserved uppercase acronyms & tokens
    const acronyms = new Set([
      'AI', 'IT', 'CSE', 'ECE', 'EE', 'ME', 'CE', 'ENTC', 'MCA', 'BCA', 'MBA',
      'IIT', 'NIT', 'IIIT', 'COEP', 'VJTI', 'MIT', 'VJ', 'PC', 'AV', 'SAC',
      'LH', 'CR', 'Audi', 'Auditorium'
    ])

    const upper = trimmed.toUpperCase()
    if (acronyms.has(upper)) return upper

    // Block B, Room 101, Lab 3, etc.
    if (/^[A-Z]\d*$/i.test(trimmed) && trimmed.length <= 3) {
      return trimmed.toUpperCase()
    }

    // If word is all caps (length > 1) or has irregular casing like "jALGAON"
    const isAllUpper = /^[A-Z]+$/.test(trimmed) && trimmed.length > 1
    const isIrregular = /[a-z][A-Z]/.test(trimmed) || /^[a-z]+[A-Z]+/.test(trimmed)

    if (isAllUpper || isIrregular) {
      return trimmed.charAt(0).toUpperCase() + trimmed.slice(1).toLowerCase()
    }

    // Default title case for words starting lowercase
    if (/^[a-z]/.test(trimmed)) {
      return trimmed.charAt(0).toUpperCase() + trimmed.slice(1)
    }

    return trimmed
  }

  const formatText = (text) => {
    if (!text) return ''
    return String(text)
      .split(/\s+/)
      .map(cleanWord)
      .join(' ')
      .trim()
  }

  const nameFormatted = formatText(vName)
  const cityFormatted = formatText(vCity)

  if (nameFormatted && cityFormatted) {
    if (nameFormatted.toLowerCase().endsWith(cityFormatted.toLowerCase())) {
      return nameFormatted
    }
    return `${nameFormatted}, ${cityFormatted}`
  }

  return nameFormatted || cityFormatted || ''
}

/**
 * Format user display name:
 * - Trims leading and trailing whitespace
 * - Collapses consecutive spaces into a single space
 * - Retains original capitalization typed by the user (no forced Title Case)
 */
export function formatName(name) {
  if (name === null || name === undefined) return ''
  return String(name)
    .trim()
    .replace(/\s+/g, ' ')
}

/**
 * Sanitize cell values for client-side CSV export:
 * - Handles quotes escaping
 * - Formula injection mitigation: prefix with single quote if starting with =, +, -, @, \t, or \r
 */
export function sanitizeCsvCell(val) {
  if (val === null || val === undefined) return '""'
  let str = formatName(String(val))
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`
  }
  return `"${str.replace(/"/g, '""')}"`
}


