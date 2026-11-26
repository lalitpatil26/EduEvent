import { useState, useCallback, useRef, useEffect, useMemo } from 'react'
import { Link, useSearchParams, useNavigate } from 'react-router-dom'
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion'
import { useQuery } from '@tanstack/react-query'
import {
  Search, Grid3X3, List, Calendar, MapPin,
  X, AlertCircle, Plus
} from 'lucide-react'
import Layout from '../components/layout/Layout'
import { GlassCard, EmptyState } from '../components/ui/GlassComponents'
import Skeleton from '../components/ui/Skeleton'
import Button from '../components/ui/Button'
import CustomSelect from '../components/ui/CustomSelect'
import EventCard, { formatEventDate, formatEventPrice } from '../components/events/EventCard'
import { useAuth } from '../context/AuthContext'
import { formatVenue } from '../lib/utils'
import api from '../lib/api'

// Domains
const DOMAINS = [
  { id: 'all', label: 'All Domains' },
  { id: 'hackathon', label: 'Hackathons' },
  { id: 'cultural', label: 'Cultural' },
  { id: 'workshop', label: 'Workshops' },
  { id: 'seminar', label: 'Seminars' },
  { id: 'entrepreneurship', label: 'Startups' },
  { id: 'sports', label: 'Sports' },
  { id: 'general', label: 'General' },
]

const SORT_OPTIONS = [
  { value: 'start_time', label: 'Date (Upcoming)' },
  { value: '-start_time', label: 'Date (Latest)' },
  { value: 'title', label: 'Name A–Z' },
  { value: 'registered_count', label: 'Most Popular' },
]

export default function Events() {
  const { user, profile } = useAuth()
  const navigate = useNavigate()
  const prefersReducedMotion = useReducedMotion()
  const [searchParams, setSearchParams] = useSearchParams()

  // Remember viewMode in localStorage (wrapped in try/catch)
  const [viewMode, setViewMode] = useState(() => {
    try {
      return localStorage.getItem('events_view_mode') || 'grid'
    } catch {
      return 'grid'
    }
  })

  const handleSetViewMode = (mode) => {
    setViewMode(mode)
    try {
      localStorage.setItem('events_view_mode', mode)
    } catch {
      // ignore
    }
  }

  // URL state
  const rawSearch = searchParams.get('search') || ''
  const category = searchParams.get('category') || 'all'
  const club_id = searchParams.get('club_id') || ''
  const sort = searchParams.get('sort') || 'start_time'
  const tab = searchParams.get('tab') || 'upcoming' // 'upcoming' | 'past'
  const page = parseInt(searchParams.get('page') || '1')

  // Search local state with debounce (250ms)
  const [searchInput, setSearchInput] = useState(rawSearch)

  useEffect(() => {
    setSearchInput(rawSearch)
  }, [rawSearch])

  useEffect(() => {
    const timer = setTimeout(() => {
      if (searchInput !== rawSearch) {
        setSearchParams(prev => {
          const next = new URLSearchParams(prev)
          if (searchInput.trim()) next.set('search', searchInput.trim())
          else next.delete('search')
          next.set('page', '1')
          return next
        }, { replace: true })
      }
    }, 250)
    return () => clearTimeout(timer)
  }, [searchInput, rawSearch, setSearchParams])

  const updateParam = useCallback((key, value) => {
    setSearchParams(prev => {
      const next = new URLSearchParams(prev)
      if (value && value !== 'all' && value !== 'upcoming') next.set(key, value)
      else next.delete(key)
      next.set('page', '1')
      return next
    })
  }, [setSearchParams])

  const clearAllFilters = useCallback(() => {
    setSearchInput('')
    setSearchParams({})
  }, [setSearchParams])

  const isAnyFilterActive = Boolean(
    (rawSearch && rawSearch.trim()) ||
    (category && category !== 'all') ||
    club_id ||
    tab === 'past'
  )

  // Fetch Clubs for filter
  const { data: clubs } = useQuery({
    queryKey: ['clubs'],
    queryFn: async () => (await api.get('/api/clubs')).data,
    staleTime: 1000 * 60 * 10,
  })

  // Fetch summary counts for tabs
  const { data: summary } = useQuery({
    queryKey: ['events', 'summary'],
    queryFn: async () => (await api.get('/api/events/summary')).data,
    staleTime: 1000 * 30,
  })

  // Fetch Events query
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['events', { search: rawSearch, category, club_id, sort, tab, page }],
    queryFn: async () => {
      const params = new URLSearchParams()
      params.set('status', 'approved')
      if (tab === 'upcoming') {
        params.set('student_view', 'true')
      }
      params.set('limit', '12')
      params.set('page', page)
      if (rawSearch) params.set('search', rawSearch)
      if (category && category !== 'all') params.set('category', category)
      if (club_id) params.set('club_id', club_id)
      if (sort) params.set('sort', sort)

      const res = await api.get(`/api/events?${params}`)
      return res.data
    },
    staleTime: 1000 * 30,
  })

  const rawEvents = data?.events || []
  const totalCount = data?.total ?? rawEvents.length

  // Filter client-side for past tab if API returned all approved events
  const events = useMemo(() => {
    if (tab === 'past') {
      const now = new Date()
      return rawEvents.filter(e => e.end_time && new Date(e.end_time) < now)
    }
    return rawEvents
  }, [rawEvents, tab])

  const totalPages = Math.ceil(totalCount / 12) || 1
  const selectedClub = clubs?.find(c => c.id === club_id)

  const isAdminOrOrganizer = profile?.role === 'admin' || profile?.role === 'organizer'

  return (
    <Layout>
      <div className="page-container py-10 space-y-8">
        
        {/* ── Page Header ── */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="font-serif text-3xl sm:text-4xl font-bold text-[var(--text-primary)] tracking-tight">
              Campus Events Directory
            </h1>
            <div className="w-8 h-1 bg-accent rounded-full mt-2" />
            <p className="text-[var(--text-secondary)] text-xs sm:text-sm mt-2">
              Discover, filter, and register for student initiatives and activities.
            </p>
          </div>

          <div className="flex items-center gap-3">
            {/* Upcoming / Past Segmented Control */}
            <div className="lg-segmented-track flex items-center p-1 bg-black/10 dark:bg-white/5 rounded-full border border-[var(--glass-border)]">
              <button
                type="button"
                onClick={() => updateParam('tab', 'upcoming')}
                className={`px-3.5 py-1.5 rounded-full text-xs font-medium transition-all ${
                  tab !== 'past'
                    ? 'bg-accent text-white shadow-sm'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                Upcoming
              </button>
              <button
                type="button"
                onClick={() => updateParam('tab', 'past')}
                className={`px-3.5 py-1.5 rounded-full text-xs font-medium transition-all ${
                  tab === 'past'
                    ? 'bg-accent text-white shadow-sm'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                Past
              </button>
            </div>

            {/* View Switcher: Grid vs List */}
            <div className="lg-segmented-track flex items-center p-1 bg-black/10 dark:bg-white/5 rounded-full border border-[var(--glass-border)]">
              <button
                type="button"
                onClick={() => handleSetViewMode('grid')}
                className={`p-1.5 rounded-full text-xs transition-colors cursor-pointer ${
                  viewMode === 'grid' ? 'bg-accent text-white' : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
                title="Grid View"
                aria-label="Grid View"
              >
                <Grid3X3 size={15} />
              </button>
              <button
                type="button"
                onClick={() => handleSetViewMode('list')}
                className={`p-1.5 rounded-full text-xs transition-colors cursor-pointer ${
                  viewMode === 'list' ? 'bg-accent text-white' : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
                title="List View"
                aria-label="List View"
              >
                <List size={15} />
              </button>
            </div>
          </div>
        </div>

        {/* ── Filter Bar: Search + Club + Sort ── */}
        <div className="glass-strong rounded-2xl p-3 border border-[var(--glass-border)] shadow-[var(--glass-shadow)] flex flex-col md:flex-row items-center gap-3">
          {/* Search Input with Clear Button */}
          <div className="relative flex-1 w-full min-w-[220px]">
            <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
            <input
              type="text"
              placeholder="Search by event title, club or topic..."
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              className="glass-input w-full pl-9 pr-9 py-2 text-xs text-[var(--text-primary)] placeholder-[var(--text-muted)] border border-[var(--glass-border)] rounded-xl"
            />
            {searchInput && (
              <button
                type="button"
                onClick={() => setSearchInput('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors p-0.5"
                aria-label="Clear search"
              >
                <X size={14} />
              </button>
            )}
          </div>

          {/* All Clubs dropdown with CustomSelect */}
          <div className="w-full md:w-52">
            <CustomSelect
              size="sm"
              placeholder="All Clubs"
              options={[
                { value: '', label: 'All Clubs' },
                ...(clubs?.map(c => ({ value: c.id, label: c.name })) || [])
              ]}
              value={club_id}
              onChange={(val) => updateParam('club_id', val)}
            />
          </div>

          {/* Sort dropdown with CustomSelect */}
          <div className="w-full md:w-52">
            <CustomSelect
              size="sm"
              placeholder="Sort by"
              options={SORT_OPTIONS}
              value={sort}
              onChange={(val) => updateParam('sort', val)}
            />
          </div>
        </div>

        {/* ── Domain Filter Tabs: No pills, 15px text, sliding Signal Red underline ── */}
        <div className="relative border-b border-[var(--glass-border)]">
          <div
            role="tablist"
            className="flex items-center gap-6 overflow-x-auto scrollbar-hide py-1 text-[15px]"
          >
            {DOMAINS.map((dom) => {
              const isSelected = category === dom.id || (dom.id === 'all' && !category)
              const count = dom.id === 'all'
                ? summary?.upcoming_events
                : summary?.by_category?.[dom.id]

              return (
                <button
                  key={dom.id}
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => updateParam('category', dom.id)}
                  className={`relative py-3 font-medium whitespace-nowrap transition-colors flex items-center gap-1.5 cursor-pointer ${
                    isSelected
                      ? 'text-[var(--text-primary)]'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <span>{dom.label}</span>
                  {count !== undefined && count !== null && count > 0 && (
                    <span className="text-xs text-[var(--text-muted)] font-normal">
                      {count}
                    </span>
                  )}

                  {isSelected && (
                    <motion.div
                      layoutId="domain-active-underline"
                      className="absolute bottom-0 inset-x-0 h-[2px] bg-accent"
                      transition={prefersReducedMotion ? { duration: 0 } : { type: 'spring', stiffness: 380, damping: 30 }}
                    />
                  )}
                </button>
              )
            })}
          </div>
        </div>

        {/* ── Results Info Line ── */}
        <div className="flex items-center justify-between text-xs text-[var(--text-secondary)]">
          <div>
            Showing <span className="font-semibold text-[var(--text-primary)]">{events.length}</span> {events.length === 1 ? 'event' : 'events'}
            {totalCount > events.length && ` of ${totalCount}`}
            {selectedClub && ` in ${selectedClub.name}`}
          </div>

          {isAnyFilterActive && (
            <button
              type="button"
              onClick={clearAllFilters}
              className="text-accent hover:underline font-medium cursor-pointer"
            >
              Clear filters
            </button>
          )}
        </div>

        {/* ── Content States ── */}
        {isLoading ? (
          <div className={viewMode === 'grid' ? 'grid grid-cols-[repeat(auto-fill,minmax(300px,1fr))] gap-5' : 'flex flex-col gap-3'}>
            {[1, 2, 3, 4, 5, 6].map(i => (
              <Skeleton key={i} variant="card" height={viewMode === 'grid' ? '320px' : '88px'} />
            ))}
          </div>
        ) : isError ? (
          <div className="glass-strong rounded-2xl p-10 text-center border border-[var(--glass-border)] max-w-lg mx-auto space-y-4">
            <AlertCircle size={40} className="text-danger mx-auto" />
            <h3 className="font-serif text-lg font-bold text-[var(--text-primary)]">
              Unable to load events
            </h3>
            <p className="text-xs text-[var(--text-secondary)]">
              An error occurred while communicating with the campus server. Please try again.
            </p>
            <Button variant="primary" size="sm" onClick={() => refetch()}>
              Retry
            </Button>
          </div>
        ) : events.length === 0 ? (
          isAnyFilterActive ? (
            <EmptyState
              icon={Calendar}
              title="No events match your filters"
              description="Try adjusting your keywords, choosing another domain, or resetting all filters."
              action={
                <Button variant="secondary" size="sm" onClick={clearAllFilters}>
                  Clear filters
                </Button>
              }
            />
          ) : (
            <EmptyState
              icon={Calendar}
              title="No events yet"
              description="There are currently no events listed in this directory. Check back soon!"
              action={
                isAdminOrOrganizer ? (
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => navigate('/organizer/events/new')}
                    className="flex items-center gap-1.5"
                  >
                    <Plus size={14} /> Create an event
                  </Button>
                ) : null
              }
            />
          )
        ) : (
          <AnimatePresence mode="wait">
            <motion.div
              key={`${viewMode}-${page}-${tab}-${category}-${club_id}`}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className={viewMode === 'grid' ? 'grid grid-cols-[repeat(auto-fill,minmax(300px,1fr))] gap-5' : 'flex flex-col gap-3'}
            >
              {events.map((event, i) => (
                viewMode === 'grid' ? (
                  <EventCard
                    key={event.id}
                    event={event}
                    index={i}
                    currentUser={profile || user}
                  />
                ) : (
                  <EventListRow
                    key={event.id}
                    event={event}
                    currentUser={profile || user}
                  />
                )
              ))}
            </motion.div>
          </AnimatePresence>
        )}

        {/* ── Pagination ── */}
        {totalPages > 1 && (
          <div className="flex items-center justify-center gap-2 pt-6">
            <Button
              variant="secondary"
              size="sm"
              disabled={page <= 1}
              onClick={() => updateParam('page', page - 1)}
            >
              Previous
            </Button>
            <div className="flex items-center gap-1">
              {Array.from({ length: totalPages }, (_, i) => i + 1).map(p => (
                <button
                  key={p}
                  onClick={() => updateParam('page', p)}
                  className={`w-8 h-8 rounded-xl text-xs font-medium transition-all cursor-pointer ${
                    p === page
                      ? 'bg-accent text-white shadow-sm'
                      : 'bg-[var(--bg-card)] border border-[var(--glass-border)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {p}
                </button>
              ))}
            </div>
            <Button
              variant="secondary"
              size="sm"
              disabled={page >= totalPages}
              onClick={() => updateParam('page', page + 1)}
            >
              Next
            </Button>
          </div>
        )}

      </div>
    </Layout>
  )
}

/**
 * Shared List-View Row Component (matches Card rules, typography, and actions)
 * Height approx 88px, 120px wide poster thumbnail
 */
function EventListRow({ event, currentUser }) {
  const navigate = useNavigate()
  const capacity = event.capacity ? Number(event.capacity) : 0
  const registered = Number(event.registered_count) || 0
  const seatsLeft = capacity > 0 ? Math.max(0, capacity - registered) : null
  const isSoldOut = capacity > 0 && seatsLeft === 0
  const isEnded = event.end_time && new Date(event.end_time) < new Date()

  return (
    <GlassCard
      onClick={() => navigate(`/events/${event.id}`)}
      className="p-3.5 min-h-[88px] flex flex-col sm:flex-row gap-3.5 items-start sm:items-center justify-between cursor-pointer group hover:border-accent/40 transition-colors"
    >
      <div className="flex items-center gap-3.5 flex-1 min-w-0">
        <div className="w-[120px] h-[64px] rounded-lg overflow-hidden bg-black/40 shrink-0">
          {event.poster_url ? (
            <img src={event.poster_url} alt={event.title} className="w-full h-full object-cover group-hover:scale-105 transition-transform" />
          ) : (
            <div className="w-full h-full flex items-center justify-center bg-white/[0.03]">
              <Calendar size={20} className="text-[var(--text-muted)]" />
            </div>
          )}
        </div>

        <div className="min-w-0 flex-1">
          <p className="text-[12px] uppercase tracking-[0.04em] text-[var(--text-secondary)] font-medium truncate">
            {event.club?.name || event.club_name || event.category}
          </p>
          <h3 className="font-serif text-[18px] font-semibold text-[var(--text-primary)] group-hover:text-accent transition-colors truncate">
            {event.title}
          </h3>
          <div className="flex flex-wrap items-center gap-2 text-[14px] text-[var(--text-secondary)] mt-0.5">
            <span>{formatEventDate(event.start_time)}</span>
            <span>·</span>
            <span>{formatVenue(event) || 'Campus Venue'}</span>
          </div>
        </div>
      </div>

      <div className="flex items-center gap-4 w-full sm:w-auto justify-between sm:justify-end pt-2 sm:pt-0 border-t sm:border-0 border-[var(--glass-border)]">
        <div className="text-right">
          <p className="font-medium text-sm text-[var(--text-primary)]">
            {formatEventPrice(event)}
          </p>
          {capacity > 0 && (
            <p className="text-xs text-[var(--text-secondary)]">
              {isSoldOut ? <span className="text-danger">Sold out</span> : `${seatsLeft} seats left`}
            </p>
          )}
        </div>

        <Button
          as={Link}
          to={`/events/${event.id}`}
          size="sm"
          variant={isSoldOut ? 'secondary' : 'primary'}
          disabled={isSoldOut}
          className="h-[36px] px-4 rounded-[8px] text-xs font-medium justify-center"
          onClick={(e) => e.stopPropagation()}
        >
          {isEnded ? 'View event' : isSoldOut ? 'Sold out' : 'View details'}
        </Button>
      </div>
    </GlassCard>
  )
}
