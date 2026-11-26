/**
 * @file utils.js
 * Server-side string formatting, query builders, and CSV sanitization.
 * Used across API routes and services for event listings, venue formatting, and CSV exports.
 */

/**
 * Formats a timestamp into an Indian localized date and time string.
 * @param {string|Date} date
 * @returns {string}
 */
export function formatDateTime(date) {
  if (!date) return ''
  return new Date(date).toLocaleString('en-IN', {
    day: 'numeric', month: 'short', year: 'numeric',
    hour: '2-digit', minute: '2-digit',
  })
}

/**
 * Formats a date into an Indian localized date string.
 * @param {string|Date} date
 * @returns {string}
 */
export function formatDate(date) {
  if (!date) return ''
  return new Date(date).toLocaleDateString('en-IN', {
    day: 'numeric', month: 'long', year: 'numeric',
  })
}

/**
 * Constructs parameterized SQL WHERE and ORDER clauses for filtering events.
 * @param {object} filterParams
 * @returns {{ where: string, params: any[], orderBy: string, limitVal: number, offset: number }}
 */
export function buildEventsQuery({ search, category, club_id, status, sort, limit, page, student_view }) {
  const conditions = []
  const params = []
  let idx = 1

  if (student_view) {
    // Student view must only show approved events that are not cancelled and haven't ended yet
    conditions.push(`e.status = 'approved'`)
    conditions.push(`e.end_time > NOW()`)
  } else if (status) {
    if (Array.isArray(status)) {
      conditions.push(`e.status = ANY($${idx++})`)
      params.push(status)
    } else {
      conditions.push(`e.status = $${idx++}`)
      params.push(status)
    }
  }
  if (category) {
    conditions.push(`e.category = $${idx++}`)
    params.push(category)
  }
  if (club_id) {
    conditions.push(`e.club_id = $${idx++}`)
    params.push(club_id)
  }
  if (search) {
    conditions.push(`(e.title ILIKE $${idx} OR e.description ILIKE $${idx} OR e.venue_name ILIKE $${idx} OR e.venue_city ILIKE $${idx++})`)
    params.push(`%${search}%`)
  }

  const where = conditions.length > 0 ? 'WHERE ' + conditions.join(' AND ') : ''

  const sortMap = {
    start_time: 'e.start_time ASC',
    '-start_time': 'e.start_time DESC',
    title: 'e.title ASC',
    registered_count: 'e.registered_count DESC',
  }
  const orderBy = sortMap[sort] || 'e.start_time ASC'

  const pageNum = Math.max(1, parseInt(page) || 1)
  const limitNum = Math.min(50, parseInt(limit) || 9)
  const offset = (pageNum - 1) * limitNum

  return {
    where,
    params,
    orderBy,
    limit: limitNum,
    offset,
    idx,
  }
}

/**
 * Format venue name and city with intelligent title-casing.
 * Preserves common acronyms and short terms (AI, IT, CSE, Lab, Block, Room, etc.).
 * Normalizes all-caps ("JALGAON") or weird mixed casing ("jALGAON") to Title Case ("Jalgaon").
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

    // If matches known acronym exactly, retain it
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
 * Sanitize cell values for CSV export:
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


