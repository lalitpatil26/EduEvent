import { useState, useRef, useMemo, useEffect, useCallback } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion'
import { QRCodeSVG } from 'qrcode.react'
import {
  Calendar, Ticket, CheckCircle, Clock,
  ChevronRight, Star, Sparkles, AlertCircle,
  XCircle, ArrowUpRight, ChevronDown, ChevronUp,
  Check, CreditCard, MoreHorizontal, Download,
  RefreshCw
} from 'lucide-react'
import Layout from '../../components/layout/Layout'
import { GlassCard, Skeleton, EmptyState } from '../../components/ui/GlassComponents'
import Button from '../../components/ui/Button'
import Modal from '../../components/ui/Modal'
import StatusLabel from '../../components/ui/StatusLabel'
import { useAuth } from '../../context/AuthContext'
import { formatDateTime, getPosterUrl, formatVenue, formatName } from '../../lib/utils'
import { useCountUp } from '../../animations'
import api from '../../lib/api'
import toast from 'react-hot-toast'
import { generateTicketPDF } from '../../lib/ticketPdf'

export default function StudentDashboard() {
  const { profile } = useAuth()
  const prefersReducedMotion = useReducedMotion()
  const [searchParams, setSearchParams] = useSearchParams()
  const [selectedReg, setSelectedReg] = useState(null)
  const [showRejectedExpanded, setShowRejectedExpanded] = useState(false)
  const [showAllAttended, setShowAllAttended] = useState(false)
  const [downloadingId, setDownloadingId] = useState(null)
  const listSectionRef = useRef(null)

  const handleDownloadPDF = async (reg, e) => {
    if (e) e.stopPropagation()
    const canDownload = ['approved', 'confirmed', 'attended'].includes(reg.status)
    if (!canDownload) {
      toast.error('Available once your registration is approved.')
      return
    }

    setDownloadingId(reg.id)
    try {
      await generateTicketPDF({ reg, user: profile })
      toast.success('Ticket downloaded')
    } catch (err) {
      console.error('Ticket PDF download error:', err)
      toast.error(err?.message || 'Failed to generate ticket PDF.')
    } finally {
      setDownloadingId(null)
    }
  }

  // URL-driven status filter: ?status=attended / upcoming / pending / etc.
  const urlStatus = (searchParams.get('status') || 'all').toLowerCase()
  const activeTab = ['all', 'upcoming', 'pending', 'attended', 'rejected', 'cancelled'].includes(urlStatus)
    ? urlStatus
    : 'all'

  const setActiveTab = useCallback((newTab) => {
    setSearchParams(prev => {
      const next = new URLSearchParams(prev)
      if (newTab && newTab !== 'all') {
        next.set('status', newTab)
      } else {
        next.delete('status')
      }
      return next
    }, { replace: true })
  }, [setSearchParams])

  // Scroll smoothly to list section
  const scrollToListSection = useCallback(() => {
    if (listSectionRef.current) {
      listSectionRef.current.scrollIntoView({
        behavior: prefersReducedMotion ? 'auto' : 'smooth',
        block: 'start',
      })
    }
  }, [prefersReducedMotion])

  // Stat card click shortcut
  const handleStatCardClick = useCallback((targetTab) => {
    if (activeTab === targetTab) {
      // Clicking the active stat card returns to 'all'
      setActiveTab('all')
    } else {
      setActiveTab(targetTab)
    }
    scrollToListSection()
  }, [activeTab, setActiveTab, scrollToListSection])

  const { data: registrations, isLoading } = useQuery({
    queryKey: ['my-registrations'],
    queryFn: async () => {
      const { data } = await api.get('/api/registrations/my')
      return data
    },
  })

  // Group and classify registrations based on status and event completion
  const {
    upcoming,
    pending,
    attended,
    rejectedAndCancelled,
    rejectedOnly,
    cancelledOnly,
    totalCount,
  } = useMemo(() => {
    if (!registrations || !Array.isArray(registrations)) {
      return {
        upcoming: [],
        pending: [],
        attended: [],
        rejectedAndCancelled: [],
        rejectedOnly: [],
        cancelledOnly: [],
        totalCount: 0,
      }
    }

    const now = new Date().getTime()
    const up = []
    const pend = []
    const att = []
    const rej = []
    const canc = []

    registrations.forEach(r => {
      const status = (r.status || '').toLowerCase()
      const eventEnd = r.event?.end_time ? new Date(r.event.end_time).getTime() : null
      const eventStart = r.event?.start_time ? new Date(r.event.start_time).getTime() : 0
      const isPast = eventEnd ? eventEnd < now : eventStart < now

      if (status === 'attended') {
        att.push({ ...r, _displayCategory: 'attended' })
      } else if (status === 'approved' || status === 'confirmed') {
        if (isPast) {
          // Event date has passed but not attended -> show as Missed in past area
          att.push({ ...r, _displayCategory: 'missed' })
        } else {
          up.push({ ...r, _displayCategory: 'upcoming' })
        }
      } else if (
        status === 'pending' ||
        status === 'pending_approval' ||
        status === 'awaiting_payment' ||
        status === 'waitlisted'
      ) {
        pend.push({ ...r, _displayCategory: 'pending' })
      } else if (status === 'rejected') {
        rej.push({ ...r, _displayCategory: 'rejected' })
      } else if (status === 'cancelled') {
        canc.push({ ...r, _displayCategory: 'cancelled' })
      } else {
        // Fallback catch
        pend.push({ ...r, _displayCategory: 'pending' })
      }
    })

    // Sort upcoming by nearest start date first
    up.sort((a, b) => {
      const timeA = a.event?.start_time ? new Date(a.event.start_time).getTime() : 0
      const timeB = b.event?.start_time ? new Date(b.event.start_time).getTime() : 0
      return timeA - timeB
    })

    // Sort others by newest event date or creation first
    const sortByNewest = (a, b) => {
      const timeA = a.event?.start_time ? new Date(a.event.start_time).getTime() : new Date(a.created_at || 0).getTime()
      const timeB = b.event?.start_time ? new Date(b.event.start_time).getTime() : new Date(b.created_at || 0).getTime()
      return timeB - timeA
    }

    pend.sort(sortByNewest)
    att.sort(sortByNewest)
    rej.sort(sortByNewest)
    canc.sort(sortByNewest)

    const rejAndCanc = [...rej, ...canc].sort(sortByNewest)

    return {
      upcoming: up,
      pending: pend,
      attended: att,
      rejectedAndCancelled: rejAndCanc,
      rejectedOnly: rej,
      cancelledOnly: canc,
      totalCount: registrations.length,
    }
  }, [registrations])

  // Stats refs for count up animation
  const statUpcomingRef = useRef(null)
  const statPendingRef = useRef(null)
  const statAttendedRef = useRef(null)
  const statTotalRef = useRef(null)

  useCountUp(statUpcomingRef, upcoming.length, 1.2)
  useCountUp(statPendingRef, pending.length, 1.2)
  useCountUp(statAttendedRef, attended.length, 1.2)
  useCountUp(statTotalRef, totalCount, 1.2)

  // Filter tabs definition with dynamic counts
  const filterTabs = useMemo(() => {
    const tabs = [
      { id: 'all', label: 'All', count: totalCount },
      { id: 'upcoming', label: 'Upcoming', count: upcoming.length },
      { id: 'pending', label: 'Pending', count: pending.length },
      { id: 'attended', label: 'Attended', count: attended.length },
      { id: 'rejected', label: 'Rejected', count: rejectedOnly.length },
      { id: 'cancelled', label: 'Cancelled', count: cancelledOnly.length },
    ]
    // Hide tabs with count === 0, except 'all'
    return tabs.filter(t => t.id === 'all' || t.count > 0)
  }, [totalCount, upcoming.length, pending.length, attended.length, rejectedOnly.length, cancelledOnly.length])

  // Get items for the currently selected filter tab
  const tabItems = useMemo(() => {
    switch (activeTab) {
      case 'upcoming':
        return upcoming
      case 'pending':
        return pending
      case 'attended':
        return attended
      case 'rejected':
        return rejectedOnly
      case 'cancelled':
        return cancelledOnly
      default:
        return []
    }
  }, [activeTab, upcoming, pending, attended, rejectedOnly, cancelledOnly])

  // Card thumbnail helper (default 64px, compact 44px for past attended)
  const renderCardThumbnail = (reg, size = 64) => {
    const isSmall = size === 44
    return (
      <div
        className={`flex-shrink-0 ${
          isSmall ? 'w-11 h-11 rounded-lg' : 'w-16 h-16 rounded-xl'
        } bg-black/5 dark:bg-white/5 overflow-hidden border border-[var(--border)] relative`}
      >
        {getPosterUrl(reg.event) ? (
          <img
            src={getPosterUrl(reg.event)}
            alt={reg.event?.title || 'Event'}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
            onError={(e) => {
              e.currentTarget.style.display = 'none'
              if (e.currentTarget.nextElementSibling) {
                e.currentTarget.nextElementSibling.style.display = 'flex'
              }
            }}
          />
        ) : null}
        <div
          style={{ display: getPosterUrl(reg.event) ? 'none' : 'flex' }}
          className="w-full h-full items-center justify-center bg-gradient-to-br from-red/10 via-[var(--bg-card-hover)] to-[var(--bg-subtle)] text-muted"
        >
          <Calendar size={isSmall ? 16 : 22} className="text-red/70" />
        </div>
      </div>
    )
  }

  // Card component per status
  const renderRegistrationCard = (reg, index) => {
    const isUpcoming = reg._displayCategory === 'upcoming'
    const isAttended = reg._displayCategory === 'attended' || reg._displayCategory === 'missed'
    const isMissed = reg._displayCategory === 'missed'
    const isPending = reg._displayCategory === 'pending'
    const isRejectedOrCancelled = reg._displayCategory === 'rejected' || reg._displayCategory === 'cancelled'

    // Status pill setup
    let pillStatus = reg.status
    let pillLabel = undefined
    if (isMissed) {
      pillStatus = 'missed'
      pillLabel = 'Missed'
    } else if (reg.status === 'awaiting_payment') {
      pillStatus = 'awaiting_payment'
      pillLabel = 'Awaiting Payment'
    } else if (reg.status === 'pending_approval' || reg.status === 'pending') {
      pillStatus = 'pending_approval'
      pillLabel = 'Pending Approval'
    }

    if (isUpcoming) {
      return (
        <motion.div
          key={reg.id}
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={prefersReducedMotion ? { duration: 0 } : { duration: 0.28, delay: index * 0.05 }}
          className="h-full"
        >
          <GlassCard className="p-4 flex flex-col justify-between h-full group hover:border-[var(--border)] transition-all">
            <div>
              <div className="flex gap-3.5 items-start mb-3">
                {renderCardThumbnail(reg)}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <StatusLabel status={reg.status} label={pillLabel} />
                    <span className="text-[10px] text-[var(--text-muted)] font-mono">
                      #{reg.id.slice(0, 6).toUpperCase()}
                    </span>
                  </div>
                  <h3 className="text-[var(--text-primary)] font-serif font-bold text-sm truncate group-hover:text-red transition-colors">
                    {reg.event?.title}
                  </h3>
                  <div className="flex items-center gap-1.5 text-xs text-[var(--text-secondary)] font-medium mt-1">
                    <Calendar size={13} className="text-red flex-shrink-0" />
                    <span className="truncate">{formatDateTime(reg.event?.start_time)}</span>
                  </div>
                  {reg.event?.venue?.name && (
                    <p className="text-[11px] text-[var(--text-muted)] mt-0.5 truncate">
                      {reg.event.venue.name}
                    </p>
                  )}
                </div>
              </div>
            </div>

            <div className="pt-2 border-t border-[var(--border)] mt-2 flex items-center justify-between gap-2">
              <Button
                type="button"
                variant="primary"
                size="sm"
                onClick={() => setSelectedReg(reg)}
                leftIcon={<Ticket size={14} />}
                className="flex-1 justify-center shadow-sm"
              >
                View Ticket
              </Button>
              <button
                type="button"
                onClick={(e) => handleDownloadPDF(reg, e)}
                disabled={downloadingId === reg.id}
                title="Download Ticket PDF"
                className="p-2 rounded-xl bg-[var(--bg-card-hover)] hover:bg-[var(--bg-subtle)] border border-[var(--border)] text-[var(--text-secondary)] hover:text-red transition-colors flex items-center justify-center cursor-pointer disabled:opacity-50"
              >
                {downloadingId === reg.id ? (
                  <RefreshCw size={14} className="animate-spin text-red" />
                ) : (
                  <Download size={14} />
                )}
              </button>
            </div>
          </GlassCard>
        </motion.div>
      )
    }

    if (isPending) {
      const isAwaitingPayment = reg.status === 'awaiting_payment'
      return (
        <motion.div
          key={reg.id}
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={prefersReducedMotion ? { duration: 0 } : { duration: 0.28, delay: index * 0.05 }}
          className="h-full"
        >
          <GlassCard className="p-4 flex flex-col justify-between h-full border border-amber-500/20 group hover:border-amber-500/40 transition-all">
            <div>
              <div className="flex gap-3.5 items-start mb-3">
                {renderCardThumbnail(reg)}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <StatusLabel status={reg.status} label={pillLabel} />
                    <span className="text-[10px] text-[var(--text-muted)] font-mono">
                      #{reg.id.slice(0, 6).toUpperCase()}
                    </span>
                  </div>
                  <h3 className="text-[var(--text-primary)] font-serif font-bold text-sm truncate group-hover:text-red transition-colors">
                    {reg.event?.title}
                  </h3>
                  <div className="flex items-center gap-1.5 text-xs text-[var(--text-secondary)] mt-1">
                    <Calendar size={13} className="text-amber-500 flex-shrink-0" />
                    <span className="truncate">{formatDateTime(reg.event?.start_time)}</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="pt-2 border-t border-[var(--border)] mt-2">
              {isAwaitingPayment ? (
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] text-amber-700 dark:text-amber-400 font-medium flex items-center gap-1">
                    <CreditCard size={13} />
                    Payment pending
                  </span>
                  <Link
                    to={`/events/${reg.event?.id}`}
                    className="text-xs font-semibold text-red hover:underline flex items-center gap-0.5"
                  >
                    Pay now <ArrowUpRight size={13} />
                  </Link>
                </div>
              ) : (
                <div className="flex items-center justify-between text-[11px] text-[var(--text-muted)]">
                  <span className="flex items-center gap-1">
                    <Clock size={13} className="text-amber-500" />
                    Waiting for organizer approval
                  </span>
                  <Link
                    to={`/events/${reg.event?.id}`}
                    className="text-secondary hover:text-red transition-colors"
                  >
                    Event info
                  </Link>
                </div>
              )}
            </div>
          </GlassCard>
        </motion.div>
      )
    }

    if (isAttended) {
      return (
        <motion.div
          key={reg.id}
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={prefersReducedMotion ? { duration: 0 } : { duration: 0.28, delay: index * 0.05 }}
          className="h-full"
        >
          <div
            role="button"
            tabIndex={0}
            onClick={() => setSelectedReg(reg)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault()
                setSelectedReg(reg)
              }
            }}
            className="group block h-full w-full text-left rounded-2xl cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-red select-none transition-transform duration-200 hover:-translate-y-0.5"
          >
            <GlassCard className="p-3.5 flex items-center justify-between gap-3 h-full min-h-[72px] border border-[var(--border)] group-hover:border-[var(--text-muted)]/50 transition-colors">
              <div className="flex items-center gap-3 min-w-0 flex-1">
                {renderCardThumbnail(reg, 44)}
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 mb-0.5">
                    <h3 className="text-[var(--text-primary)] font-serif font-semibold text-xs sm:text-sm truncate group-hover:text-red transition-colors">
                      {reg.event?.title}
                    </h3>
                  </div>
                  <div className="flex items-center gap-2 flex-wrap text-[11px] text-[var(--text-secondary)]">
                    <span className="truncate">{formatDateTime(reg.event?.start_time)}</span>
                    <span className="text-[var(--text-muted)]">·</span>
                    <StatusLabel status={isMissed ? 'missed' : 'attended'} label={isMissed ? 'Missed' : 'Attended'} size="sm" />
                    {reg.checked_in_at && !isMissed && (
                      <>
                        <span className="text-[var(--text-muted)]">·</span>
                        <span className="text-[10px] text-muted">
                          {new Date(reg.checked_in_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={(e) => handleDownloadPDF(reg, e)}
                  disabled={downloadingId === reg.id}
                  title="Download Ticket PDF"
                  className="w-7 h-7 rounded-full bg-[var(--bg-card-hover)] hover:bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:text-red flex items-center justify-center transition-colors cursor-pointer disabled:opacity-50"
                >
                  {downloadingId === reg.id ? (
                    <RefreshCw size={12} className="animate-spin text-red" />
                  ) : (
                    <Download size={12} />
                  )}
                </button>
                <span
                  title={isMissed ? 'Missed event' : 'Attended & verified'}
                  className="w-7 h-7 rounded-full bg-[var(--bg-card-hover)] flex items-center justify-center text-[var(--text-secondary)] group-hover:text-red group-hover:bg-red/10 transition-colors"
                >
                  <Check size={14} style={{ color: isMissed ? undefined : 'var(--status-attended-dot, #5FBF8F)' }} />
                </span>
                {reg.event?.id && (
                  <Link
                    to={`/events/${reg.event.id}`}
                    onClick={(e) => e.stopPropagation()}
                    className="w-7 h-7 rounded-full hover:bg-[var(--bg-card-hover)] text-[var(--text-muted)] hover:text-red flex items-center justify-center transition-colors"
                    title="View event details"
                  >
                    <MoreHorizontal size={14} />
                  </Link>
                )}
              </div>
            </GlassCard>
          </div>
        </motion.div>
      )
    }

    // Rejected / Cancelled (Dimmed card, grayscale thumbnail, no ticket button, link to event)
    return (
      <motion.div
        key={reg.id}
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={prefersReducedMotion ? { duration: 0 } : { duration: 0.28, delay: index * 0.05 }}
        className="h-full"
      >
        <GlassCard className="p-4 flex flex-col justify-between h-full opacity-70 hover:opacity-85 transition-opacity border-[var(--border)]">
          <div>
            <div className="flex gap-3.5 items-start mb-3">
              <div className="grayscale filter">
                {renderCardThumbnail(reg)}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <StatusLabel
                    status={reg.status}
                    label={reg.status === 'rejected' ? 'Rejected' : 'Cancelled'}
                  />
                  <span className="text-[10px] text-[var(--text-muted)]/70 font-mono tracking-wide">
                    #{reg.id.slice(0, 6).toUpperCase()}
                  </span>
                </div>
                <h3 className="text-[var(--text-primary)] font-serif font-bold text-sm truncate">
                  {reg.event?.title}
                </h3>
                <p className="text-secondary text-xs mt-1">
                  {formatDateTime(reg.event?.start_time)}
                </p>
              </div>
            </div>
          </div>

          <div className="pt-2 border-t border-[var(--border)] mt-2 flex items-center justify-between text-xs">
            <span className="text-[11px] text-[var(--text-muted)]">
              {reg.status === 'rejected' ? 'Registration not accepted' : 'Registration cancelled'}
            </span>
            <Link
              to={`/events/${reg.event?.id}`}
              className="text-xs font-semibold text-secondary hover:text-red transition-colors flex items-center gap-1"
            >
              View event <ArrowUpRight size={13} />
            </Link>
          </div>
        </GlassCard>
      </motion.div>
    )
  }

  return (
    <Layout>
      <div className="page-container py-10">
        {/* Header */}
        <motion.div
          className="mb-8"
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={prefersReducedMotion ? { duration: 0 } : { duration: 0.35 }}
        >
          <div className="flex items-center gap-4 mb-2">
            <div className="w-14 h-14 rounded-2xl bg-accent-soft border border-accent/40 flex items-center justify-center text-accent font-serif text-2xl font-bold shadow-sm">
              {profile?.name?.[0]?.toUpperCase()}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="font-serif text-3xl font-bold text-[var(--text-primary)] tracking-tight">
                  Welcome back, {formatName(profile?.name)?.split(' ')[0] || 'Student'}
                </h1>
                <Sparkles size={16} className="text-red" />
              </div>
              <p className="text-secondary text-xs sm:text-sm mt-0.5">
                {profile?.department || 'Student'} {profile?.year ? `· Year ${profile.year}` : ''}
              </p>
            </div>
          </div>
          <span className="heading-accent-line mt-3" />
        </motion.div>

        {/* Stats Grid: Upcoming, Pending, Attended, Total Events (Interactive Shortcuts synced to tabs) */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-10">
          {[
            { id: 'upcoming', label: 'Upcoming', ref: statUpcomingRef, count: upcoming.length, icon: Calendar, color: 'text-red' },
            { id: 'pending', label: 'Pending', ref: statPendingRef, count: pending.length, icon: Clock, color: 'text-amber-500' },
            { id: 'attended', label: 'Attended', ref: statAttendedRef, count: attended.length, icon: CheckCircle, color: 'text-emerald-500' },
            { id: 'all', label: 'Total Events', ref: statTotalRef, count: totalCount, icon: Star, color: 'text-[var(--text-secondary)]' },
          ].map((stat, i) => {
            const isCardActive = activeTab === stat.id
            return (
              <motion.div
                key={stat.label}
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={prefersReducedMotion ? { duration: 0 } : { delay: i * 0.08 }}
                whileHover={prefersReducedMotion ? {} : { y: -3 }}
              >
                <div
                  role="button"
                  tabIndex={0}
                  aria-pressed={isCardActive}
                  onClick={() => handleStatCardClick(stat.id)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault()
                      handleStatCardClick(stat.id)
                    }
                  }}
                  className={`w-full text-left rounded-2xl cursor-pointer select-none outline-none focus-visible:ring-2 focus-visible:ring-red transition-all duration-200 ${
                    isCardActive
                      ? 'ring-2 ring-accent border-accent/60 shadow-sm'
                      : 'hover:border-[var(--border)]'
                  }`}
                >
                  <GlassCard
                    className={`p-5 flex items-center gap-4 transition-colors ${
                      isCardActive
                        ? 'border-red/60 bg-red/[0.03] dark:bg-red/[0.06]'
                        : ''
                    }`}
                  >
                    <div className="w-12 h-12 rounded-xl bg-[var(--bg-card-hover)] flex items-center justify-center flex-shrink-0">
                      <stat.icon size={22} className={stat.color} />
                    </div>
                    <div>
                      <div className="text-2xl font-serif font-bold text-[var(--text-primary)] leading-tight">
                        <span ref={stat.ref}>{stat.count}</span>
                      </div>
                      <p className={`text-xs mt-0.5 font-medium ${isCardActive ? 'text-red font-semibold' : 'text-secondary'}`}>
                        {stat.label}
                      </p>
                    </div>
                  </GlassCard>
                </div>
              </motion.div>
            )
          })}
        </div>

        {/* Registrations List Section */}
        <div ref={listSectionRef} className="scroll-mt-24 sm:scroll-mt-28">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
            <div>
              <h2 className="font-serif text-xl sm:text-2xl font-bold text-[var(--text-primary)]">
                My Registrations & Tickets
              </h2>
              <p className="text-xs text-secondary mt-0.5">
                Manage your passes, check attendance status, and track upcoming campus events.
              </p>
            </div>
            <Link
              to="/dashboard/tickets"
              className="text-xs text-secondary hover:text-red transition-colors flex items-center gap-1 self-start sm:self-auto"
            >
              All tickets <ChevronRight size={14} />
            </Link>
          </div>

          {/* Filter Tabs: Glass Segmented Track with Sliding Thumb */}
          <div className="mb-8 overflow-x-auto pb-2 custom-select-scrollbar">
            <div
              role="tablist"
              aria-label="Filter registrations by status"
              className="lg-segmented-track min-w-max"
            >
              {filterTabs.map((tab) => {
                const isActive = activeTab === tab.id
                return (
                  <button
                    key={tab.id}
                    role="tab"
                    id={`reg-tab-${tab.id}`}
                    aria-selected={isActive}
                    aria-controls={`reg-panel-${tab.id}`}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className="relative px-3.5 sm:px-4 py-1.5 rounded-full text-xs font-semibold transition-colors duration-200 flex items-center gap-1.5 outline-none focus-visible:ring-2 focus-visible:ring-red/50 cursor-pointer"
                  >
                    {isActive && (
                      <motion.div
                        layoutId="reg-tab-thumb"
                        className="absolute inset-0 bg-accent rounded-full z-0 overflow-hidden shadow-sm"
                        transition={
                          prefersReducedMotion
                            ? { duration: 0 }
                            : { type: 'spring', stiffness: 440, damping: 32 }
                        }
                      />
                    )}
                    <span
                      className={`relative z-10 transition-colors ${
                        isActive ? 'text-white' : 'text-secondary hover:text-primary'
                      }`}
                    >
                      {tab.label}
                    </span>
                    <span
                      className={`relative z-10 text-[10px] px-1.5 py-0.2 rounded-full font-bold transition-colors ${
                        isActive
                          ? 'bg-white/20 text-white'
                          : 'bg-black/5 dark:bg-white/10 text-muted'
                      }`}
                    >
                      {tab.count}
                    </span>
                  </button>
                )
              })}
            </div>
          </div>

          {/* Main Content Area */}
          {isLoading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {[1, 2, 3].map(i => (
                <div key={i} className="glass-strong rounded-2xl p-4 space-y-3 border border-[var(--glass-border)]">
                  <Skeleton height="60px" />
                  <Skeleton height="16px" width="60%" />
                </div>
              ))}
            </div>
          ) : totalCount === 0 ? (
            <EmptyState
              icon={Calendar}
              title="No registrations yet"
              description="Explore exciting college events and grab your passes before registrations close."
              action={
                <Button variant="primary" size="sm" as={Link} to="/events">
                  Browse Events
                </Button>
              }
            />
          ) : activeTab !== 'all' ? (
            /* Single status plain grid view */
            <div role="tabpanel" id={`reg-panel-${activeTab}`}>
              {tabItems.length === 0 ? (
                <EmptyState
                  icon={activeTab === 'attended' ? CheckCircle : activeTab === 'upcoming' ? Calendar : Ticket}
                  title={activeTab === 'attended' ? 'No attended events yet' : `No ${activeTab} registrations`}
                  description={
                    activeTab === 'attended'
                      ? 'Events you check into via QR code at the venue will appear here.'
                      : `You do not have any registrations currently categorized as ${activeTab}.`
                  }
                  action={
                    <Button variant="primary" size="sm" as={Link} to="/events">
                      Browse Events
                    </Button>
                  }
                />
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {tabItems.map((reg, i) => renderRegistrationCard(reg, i))}
                </div>
              )}
            </div>
          ) : (
            /* 'All' View: Grouped Sections */
            <div role="tabpanel" id="reg-panel-all" className="space-y-10">
              {/* Section 1: Upcoming Events */}
              {upcoming.length > 0 && (
                <motion.section
                  initial={{ opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={prefersReducedMotion ? { duration: 0 } : { duration: 0.3 }}
                >
                  <div className="flex items-center gap-2 mb-4">
                    <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                    <h3 className="font-serif font-bold text-lg text-[var(--text-primary)]">
                      Upcoming Events
                    </h3>
                    <span className="text-xs text-[var(--text-secondary)] font-semibold">
                      {upcoming.length}
                    </span>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {upcoming.map((reg, i) => renderRegistrationCard(reg, i))}
                  </div>
                </motion.section>
              )}

              {/* Section 2: Pending / Awaiting Payment */}
              {pending.length > 0 && (
                <motion.section
                  initial={{ opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={prefersReducedMotion ? { duration: 0 } : { duration: 0.3, delay: 0.05 }}
                >
                  <div className="flex items-center gap-2 mb-4">
                    <Clock size={16} className="text-amber-500" />
                    <h3 className="font-serif font-bold text-lg text-[var(--text-primary)]">
                      Pending & Awaiting Payment
                    </h3>
                    <span className="text-xs text-[var(--text-secondary)] font-semibold">
                      {pending.length}
                    </span>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {pending.map((reg, i) => renderRegistrationCard(reg, i))}
                  </div>
                </motion.section>
              )}

              {/* Section 3: Attended & Past */}
              {attended.length > 0 && (
                <motion.section
                  initial={{ opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={prefersReducedMotion ? { duration: 0 } : { duration: 0.3, delay: 0.1 }}
                >
                  <div className="flex items-center justify-between gap-2 mb-4">
                    <div className="flex items-center gap-2">
                      <h3 className="font-serif font-bold text-lg text-[var(--text-primary)]">
                        Attended & Past Passes
                      </h3>
                      <span className="text-xs text-[var(--text-secondary)] font-semibold">
                        {attended.length}
                      </span>
                    </div>

                    {attended.length > 3 && (
                      <button
                        type="button"
                        onClick={() => setShowAllAttended(prev => !prev)}
                        className="text-xs font-medium text-[var(--text-secondary)] hover:text-red transition-colors flex items-center gap-1 cursor-pointer py-1 px-2 rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-red/50"
                      >
                        <span>{showAllAttended ? 'Show less' : `Show all ${attended.length}`}</span>
                        {showAllAttended ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                      </button>
                    )}
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {(showAllAttended ? attended : attended.slice(0, 3)).map((reg, i) =>
                      renderRegistrationCard(reg, i)
                    )}
                  </div>
                </motion.section>
              )}

              {/* Section 4: Rejected & Cancelled (Collapsible) */}
              {rejectedAndCancelled.length > 0 && (
                <motion.section
                  initial={{ opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={prefersReducedMotion ? { duration: 0 } : { duration: 0.3, delay: 0.15 }}
                  className="pt-2 border-t border-[var(--border)]/60"
                >
                  <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center gap-2">
                      <h3 className="font-serif font-bold text-base text-[var(--text-primary)]">
                        Rejected & Cancelled
                      </h3>
                      <span className="text-xs text-[var(--text-secondary)] font-semibold">
                        {rejectedAndCancelled.length}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => setShowRejectedExpanded(prev => !prev)}
                      className="text-xs font-medium text-[var(--text-secondary)] hover:text-red transition-colors flex items-center gap-1 cursor-pointer py-1 px-2 rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-red/50"
                    >
                      <span>
                        {showRejectedExpanded
                          ? 'Hide'
                          : `Show ${rejectedAndCancelled.length} more`}
                      </span>
                      {showRejectedExpanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                    </button>
                  </div>

                  <AnimatePresence>
                    {showRejectedExpanded && (
                      <motion.div
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={{ opacity: 0, height: 0 }}
                        transition={{ duration: 0.24 }}
                        className="overflow-hidden"
                      >
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 pt-1">
                          {rejectedAndCancelled.map((reg, i) => renderRegistrationCard(reg, i))}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </motion.section>
              )}
            </div>
          )}
        </div>
      </div>

      {/* QR Ticket Modal */}
      <Modal
        isOpen={!!selectedReg}
        onClose={() => setSelectedReg(null)}
        title="Your Event Pass"
        size="sm"
      >
        {selectedReg && (
          <div className="text-center py-2 space-y-4">
            <div>
              <h3 className="font-serif text-xl font-bold text-[var(--text-primary)] mb-1">
                {selectedReg.event?.title}
              </h3>
              <p className="text-secondary text-xs">
                {formatDateTime(selectedReg.event?.start_time)}
              </p>
              {formatVenue(selectedReg.event) && (
                <p className="text-muted text-[11px] mt-0.5">
                  Venue: {formatVenue(selectedReg.event)}
                </p>
              )}
            </div>

            <div className="flex justify-center my-4">
              <div className="p-4 bg-white rounded-3xl shadow-[0_0_30px_rgba(42,42,42,0.1)] border border-[var(--border)]">
                <QRCodeSVG
                  value={selectedReg.qr_code || selectedReg.id}
                  size={190}
                  level="H"
                  includeMargin={false}
                />
              </div>
            </div>

            <div className="flex justify-center">
              <StatusLabel status={selectedReg.status} size="md" />
            </div>

            <p className="text-secondary text-[11px] font-mono tracking-wider">
              TICKET ID: {selectedReg.id.slice(0, 8).toUpperCase()}
            </p>

            <div className="pt-2">
              <Button
                variant="primary"
                size="md"
                className="w-full justify-center shadow-md"
                disabled={downloadingId === selectedReg.id || !['approved', 'confirmed', 'attended'].includes(selectedReg.status)}
                onClick={() => handleDownloadPDF(selectedReg)}
                leftIcon={
                  downloadingId === selectedReg.id ? (
                    <RefreshCw size={16} className="animate-spin" />
                  ) : (
                    <Download size={16} />
                  )
                }
              >
                {downloadingId === selectedReg.id
                  ? 'Preparing...'
                  : !['approved', 'confirmed', 'attended'].includes(selectedReg.status)
                  ? 'Available once approved'
                  : 'Download PDF Pass'}
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </Layout>
  )
}
