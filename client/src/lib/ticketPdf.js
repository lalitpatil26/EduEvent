import { formatVenue, formatName } from './utils.js'
import { formatKolkataDate, formatKolkataTime } from './dateUtils.js'

/**
 * Lazy ticket PDF generator for student event passes.
 * Uses jsPDF and qrcode to build a print-friendly A5 portrait PDF pass.
 *
 * Professional Pass Features:
 * - A5 portrait (148mm x 210mm), 12mm page margins.
 * - Accent Blue (#2563EB) header band flush to top and sides (0 to 148mm, 16mm high, no dark strip).
 * - White EduEvents brandmark & "EVENT PASS" header text.
 * - Normalized titles, dates ("Wed, 4 Nov 2026"), times ("05:56 pm IST"), venue with title-case normalization.
 * - Perforation line with semicircle notch cuts on both edges.
 * - Two-column body: Attendee info + Short Ticket ID (#XXXXXXXX) on left; crisp 45mm QR on right.
 * - Embedded Noto Sans Devanagari font for Marathi/Hindi support.
 * - NO attendance or status marks of any kind.
 * - Pinned clean footer with support info & college ID disclaimer.
 */

function toTitleCase(str) {
  if (!str) return '—'
  return String(str)
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .map(word => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ')
}

export async function generateTicketPDF({ reg, user }) {
  if (!reg) throw new Error('Registration details not provided.')

  // Dynamically import jsPDF, QRCode, and Devanagari font base64
  const [{ default: jsPDF }, QRCode, { devanagariFontBase64 }] = await Promise.all([
    import('jspdf'),
    import('qrcode'),
    import('../assets/devanagariFontBase64.js')
  ])

  // A5 dimensions in mm: 148 x 210
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a5',
  })

  // Register Devanagari font
  const hasDevanagari = (text) => /[\u0900-\u097F]/.test(text || '')
  doc.addFileToVFS('NotoSansDevanagari-Regular.ttf', devanagariFontBase64)
  doc.addFont('NotoSansDevanagari-Regular.ttf', 'NotoDevanagari', 'normal')

  const pageWidth = doc.internal.pageSize.getWidth() // 148
  const pageHeight = doc.internal.pageSize.getHeight() // 210
  const margin = 12
  const contentWidth = pageWidth - (margin * 2) // 124

  // Set default text color
  const COLOR_PRIMARY = [15, 23, 42] // #0F172A
  const COLOR_SECONDARY = [71, 85, 105] // #475569
  const COLOR_HAIRLINE = [226, 232, 240] // #E2E8F0
  const COLOR_ACCENT = [37, 99, 235] // #2563EB
  const COLOR_RED = COLOR_ACCENT

  // ── 1. Top Header Band Flush to Top & Side Edges (16mm high) ──
  // y = 0 to 16mm, x = 0 to 148mm
  doc.setFillColor(COLOR_ACCENT[0], COLOR_ACCENT[1], COLOR_ACCENT[2])
  doc.rect(0, 0, pageWidth, 16, 'F')

  // Left Brand: Logo mark (minimal white ticket badge icon) + EduEvents
  doc.setFillColor(255, 255, 255)
  // small white rounded badge icon
  doc.roundedRect(margin, 4.5, 7, 7, 1.2, 1.2, 'F')
  doc.setFillColor(COLOR_ACCENT[0], COLOR_ACCENT[1], COLOR_ACCENT[2])
  doc.circle(margin + 3.5, 8, 1.2, 'F') // inner dot

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(13)
  doc.setTextColor(255, 255, 255)
  doc.text('EduEvents', margin + 9.5, 9.8)

  // Right Tag: "EVENT PASS" letter-spaced
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(8.5)
  doc.setTextColor(255, 255, 255)
  doc.text('E V E N T   P A S S', pageWidth - margin, 9.8, { align: 'right' })

  // ── 2. Event Block ────────────────────────────────────────────
  let curY = 28

  // Event Title: bold 20-22pt, wrap up to 2 lines, ellipsis if needed
  const rawTitle = reg.event?.title || 'Event Pass'
  const isTitleDevanagari = hasDevanagari(rawTitle)

  if (isTitleDevanagari) {
    doc.setFont('NotoDevanagari', 'normal')
  } else {
    doc.setFont('helvetica', 'bold')
  }
  doc.setFontSize(20)
  doc.setTextColor(COLOR_PRIMARY[0], COLOR_PRIMARY[1], COLOR_PRIMARY[2])

  let titleLines = doc.splitTextToSize(rawTitle, contentWidth)
  if (titleLines.length > 2) {
    titleLines = [titleLines[0], titleLines[1].replace(/(\.\.\.)?$/, '...')]
  }
  doc.text(titleLines, margin, curY)
  curY += (titleLines.length * 7.5) + 3

  // Organizer / Club subtitle if present
  const organizerOrClub = reg.event?.club?.name || reg.event?.organizer?.name || ''
  if (organizerOrClub) {
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(8.5)
    doc.setTextColor(COLOR_SECONDARY[0], COLOR_SECONDARY[1], COLOR_SECONDARY[2])
    doc.text(`Presented by ${toTitleCase(organizerOrClub)}`, margin, curY)
    curY += 6
  } else {
    curY += 2
  }

  // 3-Column Row: DATE, TIME, VENUE
  // Date & Time formatting in Asia/Kolkata
  let dateStr = '—'
  let timeStr = '—'
  if (reg.event?.start_time) {
    try {
      dateStr = formatKolkataDate(reg.event.start_time, { weekday: true, shortMonth: true })
      timeStr = formatKolkataTime(reg.event.start_time, { includeTzLabel: true })
    } catch {
      dateStr = String(reg.event.start_time)
    }
  }

  // Venue capitalization normalization using formatVenue
  const venueStr = formatVenue(reg.event) || 'Main Campus Hall'

  const colWidth = contentWidth / 3

  // Helper to draw metadata cell
  const drawMetaColumn = (label, value, xPos, maxWidth) => {
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(7.5)
    doc.setTextColor(COLOR_SECONDARY[0], COLOR_SECONDARY[1], COLOR_SECONDARY[2])
    doc.text(label, xPos, curY)

    doc.setFont('helvetica', 'bold')
    doc.setFontSize(10.5)
    doc.setTextColor(COLOR_PRIMARY[0], COLOR_PRIMARY[1], COLOR_PRIMARY[2])
    const valLines = doc.splitTextToSize(value, maxWidth)
    doc.text(valLines[0] || '—', xPos, curY + 5)
    if (valLines[1]) {
      doc.setFont('helvetica', 'normal')
      doc.setFontSize(9)
      doc.text(valLines[1], xPos, curY + 9)
    }
  }

  drawMetaColumn('DATE', dateStr, margin, colWidth - 4)
  drawMetaColumn('TIME', timeStr, margin + colWidth, colWidth - 4)
  drawMetaColumn('VENUE', venueStr, margin + (colWidth * 2), colWidth)

  curY += 18

  // ── 3. Perforation Line with Semicircle Notches ───────────────
  // Dashed horizontal hairline across page
  doc.setDrawColor(COLOR_HAIRLINE[0], COLOR_HAIRLINE[1], COLOR_HAIRLINE[2])
  doc.setLineWidth(0.4)
  doc.setLineDashPattern([2, 1.5], 0)
  doc.line(margin - 4, curY, pageWidth - margin + 4, curY)
  doc.setLineDashPattern([], 0) // reset dash

  // Left & Right semicircle notches (radius 3.5mm, white fill with hairline border)
  doc.setFillColor(255, 255, 255)
  doc.setDrawColor(COLOR_HAIRLINE[0], COLOR_HAIRLINE[1], COLOR_HAIRLINE[2])
  doc.circle(0, curY, 3.5, 'FD')
  doc.circle(pageWidth, curY, 3.5, 'FD')

  curY += 12

  // ── 4. Attendee & QR Block (Two Columns) ──────────────────────
  const blockTop = curY
  const colLeftWidth = 66
  const qrColX = margin + colLeftWidth + 6

  // Left Column: ATTENDEE & TICKET ID
  // Attendee label
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(7.5)
  doc.setTextColor(COLOR_SECONDARY[0], COLOR_SECONDARY[1], COLOR_SECONDARY[2])
  doc.text('ATTENDEE', margin, curY)
  curY += 5.5

  // Student Name
  const rawStudentName = formatName(user?.name || reg.student_name || 'Student')
  if (hasDevanagari(rawStudentName)) {
    doc.setFont('NotoDevanagari', 'normal')
  } else {
    doc.setFont('helvetica', 'bold')
  }
  doc.setFontSize(13.5)
  doc.setTextColor(COLOR_PRIMARY[0], COLOR_PRIMARY[1], COLOR_PRIMARY[2])
  const nameLines = doc.splitTextToSize(rawStudentName, colLeftWidth)
  doc.text(nameLines, margin, curY)
  curY += (nameLines.length * 5.5) + 1.5

  // Department & Year (Consistent with dashboard user profile)
  const studentDept = reg.department || user?.department || 'Department'
  const studentYear = user?.year || reg.year ? `Year ${user?.year || reg.year}` : ''
  const deptYearStr = studentYear ? `${toTitleCase(studentDept)} · ${studentYear}` : toTitleCase(studentDept)

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(9.5)
  doc.setTextColor(COLOR_SECONDARY[0], COLOR_SECONDARY[1], COLOR_SECONDARY[2])
  const deptLines = doc.splitTextToSize(deptYearStr, colLeftWidth)
  doc.text(deptLines, margin, curY)
  curY += (deptLines.length * 4.5) + 6

  // Ticket ID (Short 8-char uppercase hex with monospace font)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(7.5)
  doc.setTextColor(COLOR_SECONDARY[0], COLOR_SECONDARY[1], COLOR_SECONDARY[2])
  doc.text('TICKET ID', margin, curY)
  curY += 5

  const rawId = String(reg.id || '')
  const shortId = (rawId.replace(/-/g, '').slice(0, 8) || 'PASS').toUpperCase()
  doc.setFont('courier', 'bold')
  doc.setFontSize(12)
  doc.setTextColor(COLOR_PRIMARY[0], COLOR_PRIMARY[1], COLOR_PRIMARY[2])
  doc.text(`#${shortId}`, margin, curY)
  curY += 6

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(8)
  doc.setTextColor(COLOR_SECONDARY[0], COLOR_SECONDARY[1], COLOR_SECONDARY[2])
  doc.text('Single-entry student pass', margin, curY)

  // Right Column: QR Code at 45mm inside a thin rounded frame with 4mm quiet margin
  const qrBoxSize = 52
  const qrActualSize = 44
  const qrBoxY = blockTop - 2

  // Rounded outer frame for QR with quiet margin
  doc.setFillColor(255, 255, 255)
  doc.setDrawColor(COLOR_HAIRLINE[0], COLOR_HAIRLINE[1], COLOR_HAIRLINE[2])
  doc.roundedRect(qrColX, qrBoxY, qrBoxSize, qrBoxSize, 3, 3, 'FD')

  // Generate QR code data URL (identical value to on-screen pass)
  const qrRawValue = String(reg.qr_code || reg.id)
  const qrDataUrl = await QRCode.toDataURL(qrRawValue, {
    errorCorrectionLevel: 'H',
    margin: 1,
    width: 380,
    color: {
      dark: '#111111',
      light: '#FFFFFF'
    }
  })

  // Center QR inside frame
  const qrInnerOffset = (qrBoxSize - qrActualSize) / 2
  doc.addImage(qrDataUrl, 'PNG', qrColX + qrInnerOffset, qrBoxY + qrInnerOffset, qrActualSize, qrActualSize)

  // Helper text under QR
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(8)
  doc.setTextColor(COLOR_SECONDARY[0], COLOR_SECONDARY[1], COLOR_SECONDARY[2])
  doc.text('Scan at entrance', qrColX + (qrBoxSize / 2), qrBoxY + qrBoxSize + 4.5, { align: 'center' })

  // ── 5. Pinned Clean Footer ────────────────────────────────────
  const footerY = pageHeight - 14
  doc.setDrawColor(COLOR_HAIRLINE[0], COLOR_HAIRLINE[1], COLOR_HAIRLINE[2])
  doc.setLineWidth(0.3)
  doc.line(margin, footerY - 4, pageWidth - margin, footerY - 4)

  const todayStr = new Date().toLocaleDateString('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: 'numeric',
    month: 'short',
    year: 'numeric'
  })

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(7.8)
  doc.setTextColor(COLOR_SECONDARY[0], COLOR_SECONDARY[1], COLOR_SECONDARY[2])
  doc.text('One ticket per student. A valid college ID may be requested at entry.', margin, footerY)

  doc.setFontSize(7.2)
  doc.setTextColor(140, 140, 140)
  doc.text(`Generated on ${todayStr} · EduEvents Campus Portal`, margin, footerY + 4)
  doc.text('support@eduevents.edu', pageWidth - margin, footerY + 4, { align: 'right' })

  // Clean filename: <event-title>-ticket-<short-id>.pdf
  const safeTitle = (reg.event?.title || 'event')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || 'event'
  const filename = `${safeTitle}-ticket-${shortId.toLowerCase()}.pdf`

  doc.save(filename)
}
