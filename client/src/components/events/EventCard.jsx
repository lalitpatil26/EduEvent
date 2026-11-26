import React, { useRef, useState, useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { motion, useReducedMotion } from 'framer-motion'
import { Calendar, MapPin, MoreVertical, Edit3, QrCode, Users } from 'lucide-react'
import Button from '../ui/Button'
import { getPosterUrl, formatVenue, canShowOrganizerTools } from '../../lib/utils'
import { formatEventDate, formatEventTime } from '../../lib/dateUtils'

export { formatEventDate, formatEventTime }

/**
 * Format event price: "Free", "₹100" or "₹99.50"
 */
export function formatEventPrice(event) {
  if (event.is_free || !event.price || Number(event.price) === 0) return 'Free'
  const p = Number(event.price)
  return Number.isInteger(p) ? `₹${p}` : `₹${p.toFixed(2)}`
}

/**
 * Compact Shared EventCard Component (~320px height at 1366px desktop)
 * - Fixed 140px poster
 * - 16px padding, 8px vertical gaps
 * - Row 1: Club name (12px uppercase) + "..." button (32px)
 * - Row 2: Title (18px serif, 1 line ellipsis + title tooltip)
 * - Row 3: Date & time with calendar icon (14px)
 * - Row 4: Venue in one line with pin icon (14px)
 * - Row 5: Seats left ("49 seats left", amber >= 80%, "Sold out" 100%) + 3px progress bar
 * - Footer: Price on left ("Free" or "₹100") + 36px "View details" button on right
 * - Admin permissions: NEVER sees Scan or Registrations options. Organizers see them only for their own events.
 */
export default function EventCard({ event, index = 0, currentUser = null }) {
  const cardRef = useRef(null)
  const menuRef = useRef(null)
  const navigate = useNavigate()
  const prefersReducedMotion = useReducedMotion()
  const [menuOpen, setMenuOpen] = useState(false)

  const capacity = event.capacity ? Number(event.capacity) : 0
  const registered = Number(event.registered_count) || 0
  const seatsLeft = capacity > 0 ? Math.max(0, capacity - registered) : null
  const isSoldOut = capacity > 0 && seatsLeft === 0
  const fillPercent = capacity > 0 ? Math.min(100, Math.round((registered / capacity) * 100)) : 0

  const isEnded = event.end_time && new Date(event.end_time) < new Date()
  const isCancelled = event.status === 'cancelled'
  const isPending = event.status === 'pending'
  const isRejected = event.status === 'rejected'

  // Determine user roles
  const role = currentUser?.role || currentUser?.user_metadata?.role
  const isAdmin = role === 'admin'
  const isOwner = Boolean(
    currentUser?.id &&
    (event.organizer_id === currentUser.id || event.organizer?.id === currentUser.id)
  )

  // Can view "..." menu: Admin can edit any event; Organizer can edit their own
  const canEdit = isAdmin || isOwner
  // Organizer tools (Scan, Registrations): ONLY for the organizer who owns the event (NEVER for admin)
  const showOrganizerTools = canShowOrganizerTools(currentUser, event)

  // Show "..." menu if canEdit is true
  const showMenuButton = canEdit

  // Close dropdown on click outside or escape
  useEffect(() => {
    if (!menuOpen) return
    const handleClickOutside = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setMenuOpen(false)
      }
    }
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') setMenuOpen(false)
    }
    document.addEventListener('mousedown', handleClickOutside)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [menuOpen])

  const handleCardClick = (e) => {
    if (e.target.closest('[data-card-action]')) return
    navigate(`/events/${event.id}`)
  }

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      if (!e.target.closest('[data-card-action]')) {
        e.preventDefault()
        navigate(`/events/${event.id}`)
      }
    }
  }

  // Seats bar text & color
  let seatsText = ''
  let barColorClass = 'bg-[var(--text-muted)]'
  if (capacity > 0) {
    if (isSoldOut) {
      seatsText = 'Sold out'
      barColorClass = 'bg-danger'
    } else if (fillPercent >= 80) {
      seatsText = `Only ${seatsLeft} seats left`
      barColorClass = 'bg-amber-500'
    } else {
      seatsText = `${seatsLeft} seats left`
      barColorClass = 'bg-[var(--text-secondary)]'
    }
  }

  // Primary button label
  let primaryButtonLabel = 'View details'
  if (isEnded) {
    primaryButtonLabel = 'View event'
  } else if (isSoldOut) {
    primaryButtonLabel = 'Sold out'
  }

  const formattedVenueStr = formatVenue(event) || 'Campus Venue'

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={prefersReducedMotion ? { duration: 0 } : { delay: index * 0.03 }}
      className="event-card-wrapper h-full"
    >
      <div
        ref={cardRef}
        role="article"
        tabIndex={0}
        onClick={handleCardClick}
        onKeyDown={handleKeyDown}
        aria-label={`Event: ${event.title}`}
        className="event-card-pop glass glass-highlight rounded-2xl overflow-hidden group flex flex-col h-full border border-[var(--glass-border)] cursor-pointer select-none focus:outline-none focus:ring-2 focus:ring-accent/60 transition-shadow"
      >
        {/* Poster Frame: fixed 140px height, object-fit cover, center, no overlay */}
        <div className="event-card-image-frame relative h-[140px] bg-black/10 dark:bg-black/40 overflow-hidden block border-b border-[var(--glass-border)] shrink-0 rounded-t-[12px]">
          {getPosterUrl(event) ? (
            <img
              src={getPosterUrl(event)}
              alt={event.title || 'Event poster'}
              width="400"
              height="140"
              loading={index < 3 ? 'eager' : 'lazy'}
              className="event-card-banner w-full h-full object-cover object-center opacity-95 group-hover:opacity-100 transition-transform duration-500"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center bg-[var(--highlight)]/30">
              <Calendar size={32} className="text-[var(--text-muted)]" />
            </div>
          )}
        </div>

        {/* Card Body: 16px padding, 8px vertical gaps, no divider */}
        <div className="p-4 flex-1 flex flex-col justify-between space-y-2 relative">
          <div className="space-y-2">
            
            {/* Row 1: Club name (12px uppercase) on left, and "..." button (32px) on right */}
            <div className="flex items-center justify-between min-h-[32px]">
              <div className="flex items-center gap-2 min-w-0 flex-1 pr-2">
                {/* Non-approved status indicator (only for owner/admin) */}
                {event.status !== 'approved' && canEdit ? (
                  <div className="flex items-center gap-1.5 text-xs font-medium shrink-0">
                    <span
                      className={`w-2 h-2 rounded-full ${
                        isCancelled || isRejected ? 'bg-danger' : 'bg-amber-400 animate-pulse'
                      }`}
                    />
                    <span className="text-[var(--text-secondary)]">
                      {isCancelled ? 'Cancelled' : isRejected ? 'Rejected' : isPending ? 'Pending approval' : event.status}
                    </span>
                  </div>
                ) : (
                  <p className="text-[12px] uppercase tracking-[0.04em] text-[var(--text-secondary)] font-medium truncate">
                    {event.club?.name || event.club_name || event.category}
                  </p>
                )}
              </div>

              {/* 32px "..." Action button for owner or admin */}
              {showMenuButton && (
                <div className="relative shrink-0" ref={menuRef} data-card-action>
                  <button
                    type="button"
                    aria-label="Event options"
                    onClick={(e) => {
                      e.stopPropagation()
                      setMenuOpen(!menuOpen)
                    }}
                    className="w-8 h-8 rounded-lg flex items-center justify-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-white/10 active:scale-95 transition-all cursor-pointer"
                  >
                    <MoreVertical size={16} />
                  </button>

                  {menuOpen && (
                    <div
                      data-lenis-prevent
                      className="absolute right-0 top-9 w-44 rounded-xl glass-strong border border-[var(--glass-border)] shadow-2xl py-1 z-50 overflow-y-auto max-h-48 text-xs select-none"
                    >
                      {/* Normal Edit option for Admin and Event Owner */}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation()
                          setMenuOpen(false)
                          navigate(`/organizer/events/${event.id}/edit`)
                        }}
                        className="w-full px-3 py-2 text-left flex items-center gap-2 text-[var(--text-primary)] hover:bg-accent-soft hover:text-accent transition-colors"
                      >
                        <Edit3 size={14} />
                        <span>Edit event</span>
                      </button>

                      {/* Organizer-only tools: HIDDEN FOR ADMIN */}
                      {showOrganizerTools && (
                        <>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation()
                              setMenuOpen(false)
                              navigate(`/organizer/scanner?event=${event.id}`)
                            }}
                            className="w-full px-3 py-2 text-left flex items-center gap-2 text-[var(--text-primary)] hover:bg-accent-soft hover:text-accent transition-colors"
                          >
                            <QrCode size={14} />
                            <span>Scan attendance</span>
                          </button>

                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation()
                              setMenuOpen(false)
                              navigate(`/organizer?event=${event.id}`)
                            }}
                            className="w-full px-3 py-2 text-left flex items-center gap-2 text-[var(--text-primary)] hover:bg-accent-soft hover:text-accent transition-colors"
                          >
                            <Users size={14} />
                            <span>Registrations</span>
                          </button>
                        </>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Row 2: Event Title (18px serif, 1 line ellipsis, title tooltip) */}
            <h3
              title={event.title}
              className="font-serif text-[18px] font-semibold text-[var(--text-primary)] group-hover:text-accent transition-colors truncate leading-snug"
            >
              {event.title}
            </h3>

            {/* Row 3: Date and time in one line with small neutral calendar icon */}
            <div className="flex items-center gap-1.5 text-[14px] text-[var(--text-secondary)]">
              <Calendar size={14} className="text-[var(--text-muted)] shrink-0" />
              <span className="truncate">{formatEventDate(event.start_time)}</span>
            </div>

            {/* Row 4: Venue in one line with small neutral pin icon */}
            <div className="flex items-center gap-1.5 text-[14px] text-[var(--text-secondary)]" title={formattedVenueStr}>
              <MapPin size={14} className="text-[var(--text-muted)] shrink-0" />
              <span className="truncate">{formattedVenueStr}</span>
            </div>

            {/* Row 5: Seats: 13px text on left, nothing on right, 3px progress bar under */}
            {capacity > 0 && (
              <div className="pt-0.5">
                <div className="flex items-center justify-between text-[13px] text-[var(--text-secondary)] mb-1">
                  <span className={isSoldOut ? 'text-danger font-medium' : ''}>{seatsText}</span>
                </div>
                <div
                  role="progressbar"
                  aria-valuenow={registered}
                  aria-valuemin={0}
                  aria-valuemax={capacity}
                  aria-label={`${registered} of ${capacity} seats taken`}
                  className="w-full h-[3px] bg-neutral-200 dark:bg-white/10 rounded-full overflow-hidden"
                >
                  <div
                    className={`h-full ${barColorClass} rounded-full transition-all duration-500`}
                    style={{ width: `${fillPercent}%` }}
                  />
                </div>
              </div>
            )}

          </div>

          {/* Footer Row (no divider line, 12px space above): Price on left + compact 36px button on right */}
          <div className="pt-3 flex items-center justify-between gap-3 text-[14px]">
            <span className="font-medium text-[var(--text-primary)] shrink-0">
              {formatEventPrice(event)}
            </span>

            <div data-card-action className="shrink-0">
              <Button
                as={Link}
                to={`/events/${event.id}`}
                size="sm"
                variant={isSoldOut ? 'secondary' : 'primary'}
                disabled={isSoldOut}
                className="h-[36px] px-4 rounded-[8px] text-xs font-medium justify-center"
                onClick={(e) => e.stopPropagation()}
              >
                {primaryButtonLabel}
              </Button>
            </div>
          </div>

        </div>
      </div>
    </motion.div>
  )
}
