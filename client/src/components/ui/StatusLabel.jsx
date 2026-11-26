import React from 'react'
import { Check, Clock, X, Minus } from 'lucide-react'
import { cn } from '../../lib/utils'

/**
 * Professional, consistent StatusLabel.
 * Replaces all rounded pill status badges across the application.
 *
 * Props:
 * - status: raw status string (e.g. 'attended', 'approved', 'pending', etc.)
 * - size: 'sm' (12px) | 'md' (13px, default)
 * - variant: 'inline' (default, marker + text, no background/border) | 'tag' (rect with 6px radius, 10% tint bg, for dense tables)
 * - label: optional override text
 * - className: optional additional class names
 */

// Normalized label map in clean sentence case
const STATUS_LABELS = {
  attended: 'Attended',
  approved: 'Approved',
  confirmed: 'Confirmed',
  verified: 'Verified',
  checked_in: 'Checked in',
  pending: 'Pending',
  pending_approval: 'Pending approval',
  awaiting_payment: 'Awaiting payment',
  rejected: 'Rejected',
  failed: 'Failed',
  cancelled: 'Cancelled',
  missed: 'Missed',
  ended: 'Ended',
  draft: 'Draft',
  waitlisted: 'Waitlisted',
  live: 'Live',
  scanning_open: 'Scanning open',
  open: 'Open',
  upcoming: 'Upcoming',
  full: 'Full',
  free: 'Free',
  paid: 'Paid',
  student: 'Student',
  organizer: 'Organizer',
  admin: 'Admin',
}

// Color palettes: Dark theme / Light theme
// Contrast: markers >= 3:1, text >= 4.5:1
const STATUS_CONFIGS = {
  // Success / Verified
  attended:   { type: 'check', colorDark: '#5FBF8F', colorLight: '#1F8A5B', bgDark: 'rgba(95,191,143,0.12)', bgLight: 'rgba(31,138,91,0.10)' },
  approved:   { type: 'check', colorDark: '#5FBF8F', colorLight: '#1F8A5B', bgDark: 'rgba(95,191,143,0.12)', bgLight: 'rgba(31,138,91,0.10)' },
  confirmed:  { type: 'check', colorDark: '#5FBF8F', colorLight: '#1F8A5B', bgDark: 'rgba(95,191,143,0.12)', bgLight: 'rgba(31,138,91,0.10)' },
  verified:   { type: 'check', colorDark: '#5FBF8F', colorLight: '#1F8A5B', bgDark: 'rgba(95,191,143,0.12)', bgLight: 'rgba(31,138,91,0.10)' },
  checked_in: { type: 'check', colorDark: '#5FBF8F', colorLight: '#1F8A5B', bgDark: 'rgba(95,191,143,0.12)', bgLight: 'rgba(31,138,91,0.10)' },
  free:       { type: 'check', colorDark: '#5FBF8F', colorLight: '#1F8A5B', bgDark: 'rgba(95,191,143,0.12)', bgLight: 'rgba(31,138,91,0.10)' },
  paid:       { type: 'check', colorDark: '#5FBF8F', colorLight: '#1F8A5B', bgDark: 'rgba(95,191,143,0.12)', bgLight: 'rgba(31,138,91,0.10)' },

  // Pending / Awaiting
  pending:          { type: 'clock', colorDark: '#E0A84F', colorLight: '#B7791F', bgDark: 'rgba(224,168,79,0.14)', bgLight: 'rgba(183,121,31,0.10)' },
  pending_approval: { type: 'clock', colorDark: '#E0A84F', colorLight: '#B7791F', bgDark: 'rgba(224,168,79,0.14)', bgLight: 'rgba(183,121,31,0.10)' },
  awaiting_payment: { type: 'clock', colorDark: '#E0A84F', colorLight: '#B7791F', bgDark: 'rgba(224,168,79,0.14)', bgLight: 'rgba(183,121,31,0.10)' },

  // Rejected / Failed
  rejected: { type: 'x', colorDark: '#E5534B', colorLight: '#C0392B', bgDark: 'rgba(229,83,75,0.14)', bgLight: 'rgba(192,57,43,0.10)' },
  failed:   { type: 'x', colorDark: '#E5534B', colorLight: '#C0392B', bgDark: 'rgba(229,83,75,0.14)', bgLight: 'rgba(192,57,43,0.10)' },
  full:     { type: 'x', colorDark: '#E5534B', colorLight: '#C0392B', bgDark: 'rgba(229,83,75,0.14)', bgLight: 'rgba(192,57,43,0.10)' },

  // Cancelled / Missed / Ended / Neutral
  cancelled: { type: 'dash', colorDark: '#8A857B', colorLight: '#726C62', bgDark: 'rgba(138,133,123,0.12)', bgLight: 'rgba(114,108,98,0.10)' },
  missed:    { type: 'dash', colorDark: '#8A857B', colorLight: '#726C62', bgDark: 'rgba(138,133,123,0.12)', bgLight: 'rgba(114,108,98,0.10)' },
  ended:     { type: 'dash', colorDark: '#8A857B', colorLight: '#726C62', bgDark: 'rgba(138,133,123,0.12)', bgLight: 'rgba(114,108,98,0.10)' },
  draft:     { type: 'dash', colorDark: '#8A857B', colorLight: '#726C62', bgDark: 'rgba(138,133,123,0.12)', bgLight: 'rgba(114,108,98,0.10)' },

  // Waitlisted
  waitlisted: { type: 'dot', colorDark: '#7C93B8', colorLight: '#4F6A94', bgDark: 'rgba(124,147,184,0.14)', bgLight: 'rgba(79,106,148,0.10)' },

  // Live / Scanning open
  live:          { type: 'pulse', colorDark: '#5FBF8F', colorLight: '#1F8A5B', bgDark: 'rgba(95,191,143,0.14)', bgLight: 'rgba(31,138,91,0.10)' },
  scanning_open: { type: 'pulse', colorDark: '#5FBF8F', colorLight: '#1F8A5B', bgDark: 'rgba(95,191,143,0.14)', bgLight: 'rgba(31,138,91,0.10)' },
  open:          { type: 'pulse', colorDark: '#5FBF8F', colorLight: '#1F8A5B', bgDark: 'rgba(95,191,143,0.14)', bgLight: 'rgba(31,138,91,0.10)' },

  // Upcoming / Default Neutral
  upcoming: { type: 'dot', colorDark: '#9A9A9A', colorLight: '#726C62', bgDark: 'rgba(154,154,154,0.12)', bgLight: 'rgba(114,108,98,0.08)' },
  default:  { type: 'dot', colorDark: '#9A9A9A', colorLight: '#726C62', bgDark: 'rgba(154,154,154,0.12)', bgLight: 'rgba(114,108,98,0.08)' },
}

export default function StatusLabel({
  status,
  size = 'md',
  variant = 'inline',
  label,
  className,
  role,
}) {
  const norm = (status || '').toLowerCase().trim()
  const config = STATUS_CONFIGS[norm] || STATUS_CONFIGS.default

  // Display label formatting
  const displayLabel = label || STATUS_LABELS[norm] || (
    norm ? norm.charAt(0).toUpperCase() + norm.slice(1).replace(/_/g, ' ') : '—'
  )

  const isSmall = size === 'sm'
  const iconSize = isSmall ? 12 : 14

  // Render Marker Icon / Dot
  const renderMarker = () => {
    switch (config.type) {
      case 'check':
        return (
          <Check
            size={iconSize}
            strokeWidth={2.5}
            className="shrink-0 text-[var(--status-color-light)] dark:text-[var(--status-color-dark)]"
          />
        )
      case 'clock':
        return (
          <Clock
            size={iconSize}
            strokeWidth={2.2}
            className="shrink-0 text-[var(--status-color-light)] dark:text-[var(--status-color-dark)]"
          />
        )
      case 'x':
        return (
          <X
            size={iconSize}
            strokeWidth={2.5}
            className="shrink-0 text-[var(--status-color-light)] dark:text-[var(--status-color-dark)]"
          />
        )
      case 'dash':
        return (
          <Minus
            size={iconSize}
            strokeWidth={2.8}
            className="shrink-0 text-[var(--status-color-light)] dark:text-[var(--status-color-dark)]"
          />
        )
      case 'pulse':
        return (
          <span
            className={cn(
              'w-2 h-2 rounded-full shrink-0 bg-[var(--status-color-light)] dark:bg-[var(--status-color-dark)]',
              'motion-safe:animate-[pulse_2s_cubic-bezier(0.4,0,0.6,1)_infinite]'
            )}
          />
        )
      case 'dot':
      default:
        return (
          <span
            className="w-2 h-2 rounded-full shrink-0 bg-[var(--status-color-light)] dark:bg-[var(--status-color-dark)]"
          />
        )
    }
  }

  // CSS variables for inline styling respecting theme
  const styleVars = {
    '--status-color-dark': config.colorDark,
    '--status-color-light': config.colorLight,
    '--status-bg-dark': config.bgDark,
    '--status-bg-light': config.bgLight,
  }

  if (variant === 'tag') {
    // Dense table tag: 6px radius, ~10% status bg, normal text color, NO border, never fully rounded
    return (
      <span
        style={styleVars}
        role={role}
        className={cn(
          'inline-flex items-center gap-1.5 rounded-[6px] px-2 py-0.5 select-none font-medium',
          isSmall ? 'text-[11px]' : 'text-xs',
          'bg-[var(--status-bg-light)] dark:bg-[var(--status-bg-dark)]',
          'text-[var(--text-primary)]',
          className
        )}
      >
        {renderMarker()}
        <span>{displayLabel}</span>
      </span>
    )
  }

  // Default "inline" variant: marker + text, NO background, NO border, NO rounded container
  return (
    <span
      style={styleVars}
      role={role}
      className={cn(
        'inline-flex items-center gap-1.5 select-none whitespace-nowrap',
        isSmall ? 'text-[12px]' : 'text-[13px]',
        'font-medium text-[var(--text-secondary)]',
        className
      )}
    >
      {renderMarker()}
      <span>{displayLabel}</span>
    </span>
  )
}

