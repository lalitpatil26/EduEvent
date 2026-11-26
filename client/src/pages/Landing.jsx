import { useState, useRef, useMemo } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { motion, useReducedMotion } from 'framer-motion'
import {
  Search, Calendar, MapPin,
  Zap, Music, Trophy, BookOpen, Lightbulb, Wrench, Folder, ChevronRight, HelpCircle
} from 'lucide-react'
import { useQuery } from '@tanstack/react-query'
import Layout from '../components/layout/Layout'
import { GlassCard } from '../components/ui/GlassComponents'
import { formatDateTime, getPosterUrl, formatVenue } from '../lib/utils'
import { useCountUp } from '../animations'
import { useAuth } from '../context/AuthContext'
import api from '../lib/api'

// Domains with icons and matching categories in database
const DOMAINS = [
  { id: 'hackathon', label: 'Hackathons', icon: Zap },
  { id: 'cultural', label: 'Cultural', icon: Music },
  { id: 'workshop', label: 'Workshops', icon: Wrench },
  { id: 'seminar', label: 'Seminars', icon: BookOpen },
  { id: 'entrepreneurship', label: 'Startups', icon: Lightbulb },
  { id: 'sports', label: 'Sports', icon: Trophy },
]

export default function Landing() {
  const navigate = useNavigate()
  const { user, profile } = useAuth()
  const prefersReducedMotion = useReducedMotion()
  const [search, setSearch] = useState('')

  // Mouse tilt / parallax state for hero cards
  const [mousePos, setMousePos] = useState({ x: 0, y: 0 })

  // Stat refs for count up
  const statUpcomingRef = useRef(null)
  const statMonthRef = useRef(null)
  const statClubsRef = useRef(null)
  const statRegsRef = useRef(null)

  // Fetch verified single source of truth counts from /api/events/summary
  const { data: summary } = useQuery({
    queryKey: ['events', 'summary'],
    queryFn: async () => {
      const { data } = await api.get('/api/events/summary')
      return data
    },
    staleTime: 1000 * 30, // 30 seconds
    refetchOnWindowFocus: true,
  })

  // Fetch approved events list for cards display
  const { data: eventsData } = useQuery({
    queryKey: ['events', 'landing-list'],
    queryFn: async () => {
      const { data } = await api.get('/api/events?status=approved&student_view=true&limit=10&sort=start_time')
      return data.events || []
    },
    staleTime: 1000 * 30,
    refetchOnWindowFocus: true,
  })

  const events = eventsData || []

  // Top 3 upcoming events for Hero Stack and Featured Highlights
  const upcomingThree = useMemo(() => {
    return events.slice(0, 3)
  }, [events])

  // Trending: top 4 upcoming events with most registrations (or next upcoming)
  const trendingEvents = useMemo(() => {
    if (!events.length) return []
    const sorted = [...events].sort((a, b) => (b.registered_count || 0) - (a.registered_count || 0))
    return sorted.slice(0, 4)
  }, [events])

  // Real Counts from DB query
  const upcomingCount = summary?.upcoming_events ?? 0
  const monthCount = summary?.events_this_month ?? 0
  const activeClubsCount = summary?.active_clubs ?? 0
  const registrationsCount = summary?.total_registrations ?? 0
  const categoryCounts = summary?.by_category ?? {}

  // Count up triggers
  useCountUp(statUpcomingRef, upcomingCount, 0.8)
  useCountUp(statMonthRef, monthCount, 0.8)
  useCountUp(statRegsRef, registrationsCount, 0.8)
  useCountUp(statClubsRef, activeClubsCount, 0.8)

  // Primary action button based on auth role
  const primaryAction = useMemo(() => {
    if (!user) {
      return { label: 'Get started', link: '/signup' }
    }
    const role = profile?.role || 'student'
    if (role === 'admin') {
      return { label: 'Review approvals', link: '/admin' }
    }
    if (role === 'organizer') {
      return { label: 'Create an event', link: '/organizer/events/new' }
    }
    return { label: 'Browse events', link: '/events' }
  }, [user, profile])

  const handleSearchSubmit = (e) => {
    e.preventDefault()
    if (search.trim()) {
      navigate(`/events?search=${encodeURIComponent(search.trim())}`)
    } else {
      navigate('/events')
    }
  }

  const handleMouseMove = (e) => {
    if (prefersReducedMotion) return
    const { currentTarget, clientX, clientY } = e
    const rect = currentTarget.getBoundingClientRect()
    const x = (clientX - rect.left) / rect.width - 0.5
    const y = (clientY - rect.top) / rect.height - 0.5
    setMousePos({ x, y })
  }

  const handleMouseLeave = () => {
    setMousePos({ x: 0, y: 0 })
  }

  return (
    <Layout>
      <div className="page-container space-y-16 md:space-y-24 py-12 md:py-16">
        
        {/* ── 1. HERO SECTION ── */}
        <section className="relative">
          <div className="grid lg:grid-cols-12 gap-12 lg:gap-8 items-center">
            
            {/* Left Column: Text & Search */}
            <div className="lg:col-span-7 space-y-6">
              
              {/* Eyebrow: Plain text with small red dot */}
              <div className="flex items-center gap-2.5 text-xs sm:text-sm font-medium text-[var(--text-secondary)]">
                <span className="w-2 h-2 rounded-full bg-[var(--accent)] inline-block shrink-0" />
                <span>Discover what's happening on campus</span>
              </div>

              {/* Headline */}
              <h1 className="font-serif text-4xl sm:text-6xl lg:text-[68px] font-bold tracking-tight text-[var(--text-primary)] leading-[1.08]">
                Every Moment <br />
                <span className="text-[var(--accent)]">Unforgettable.</span>
              </h1>

              {/* Original Paragraph */}
              <p className="text-[var(--text-secondary)] text-sm sm:text-base max-w-xl leading-relaxed">
                Connect with student clubs, participate in competitive hackathons, book seats for cultural nights, and scan your digital tickets at the door.
              </p>

              {/* Action Buttons: Primary + How it works */}
              <div className="pt-1 flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  onClick={() => navigate(primaryAction.link)}
                  className="px-6 py-3 bg-[var(--accent)] hover:bg-[var(--accent-hover)] active:scale-[0.98] text-white font-medium text-sm rounded-[10px] transition-all shadow-md hover:shadow-lg"
                >
                  {primaryAction.label}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const el = document.getElementById('how-it-works')
                    if (el) el.scrollIntoView({ behavior: 'smooth' })
                  }}
                  className="px-4 py-3 text-sm font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
                >
                  How it works →
                </button>
              </div>

              {/* Search Bar: Rounded rectangle 12px, explore 8px */}
              <form onSubmit={handleSearchSubmit} className="pt-2 max-w-lg">
                <div className="relative glass-strong rounded-[12px] p-1.5 flex items-center gap-2 border border-[var(--glass-border)] focus-within:border-[var(--accent)] focus-within:ring-2 focus-within:ring-[var(--accent)]/20 shadow-sm transition-all">
                  <div className="pl-3 text-[var(--text-muted)] shrink-0">
                    <Search size={18} />
                  </div>
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search by event title, club or topic..."
                    className="w-full bg-transparent px-2 py-2 text-sm text-[var(--text-primary)] placeholder-[var(--text-muted)] focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="shrink-0 px-4 py-2 bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white text-xs font-medium rounded-[8px] transition-colors"
                  >
                    Explore
                  </button>
                </div>
              </form>

              {/* Trending: Plain text links separated by middle dot */}
              {trendingEvents.length > 0 && (
                <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-secondary)] pt-1">
                  <span className="text-[var(--text-muted)] font-medium">Trending:</span>
                  {trendingEvents.map((ev, i) => (
                    <span key={ev.id} className="inline-flex items-center">
                      <button
                        type="button"
                        onClick={() => navigate(`/events/${ev.id}`)}
                        className="hover:text-[var(--accent)] transition-colors underline-offset-4 hover:underline"
                      >
                        {ev.title}
                      </button>
                      {i < trendingEvents.length - 1 && (
                        <span className="mx-2 text-[var(--text-muted)]">·</span>
                      )}
                    </span>
                  ))}
                </div>
              )}
            </div>

            {/* Right Column: Hero Visual Stack of Next 3 Events */}
            <div
              className="lg:col-span-5 relative flex justify-center items-center py-6 select-none"
              onMouseMove={handleMouseMove}
              onMouseLeave={handleMouseLeave}
            >
              {/* Background soft Signal Red radial glow */}
              <div
                className="absolute inset-0 pointer-events-none rounded-full blur-3xl"
                style={{
                  background: 'radial-gradient(circle, var(--accent-soft) 0%, transparent 70%)',
                }}
              />

              {/* Faint dot grid background */}
              <div
                className="absolute inset-0 pointer-events-none opacity-[0.06]"
                style={{
                  backgroundImage: 'radial-gradient(var(--text-primary) 1px, transparent 1px)',
                  backgroundSize: '16px 16px',
                }}
              />

              {/* Cards Stack Container */}
              <div className="relative w-full max-w-[380px] aspect-[16/11]">
                {upcomingThree.length === 0 ? (
                  /* Fallback if no upcoming events */
                  <div className="w-full h-full glass-strong rounded-2xl border border-[var(--glass-border)] flex flex-col items-center justify-center p-6 text-center shadow-xl">
                    <Calendar size={48} className="text-[var(--text-muted)] mb-3" />
                    <p className="font-serif text-lg font-semibold text-[var(--text-primary)]">New Events Coming Soon</p>
                    <p className="text-xs text-[var(--text-secondary)] mt-1">Check back for upcoming campus announcements.</p>
                  </div>
                ) : (
                  <>
                    {/* Back Left Card (Index 2 if available) */}
                    {upcomingThree[2] && (
                      <motion.div
                        animate={
                          prefersReducedMotion
                            ? {}
                            : {
                                x: mousePos.x * -14,
                                y: mousePos.y * -14,
                                rotate: -4,
                              }
                        }
                        transition={{ type: 'spring', stiffness: 120, damping: 20 }}
                        onClick={() => navigate(`/events/${upcomingThree[2].id}`)}
                        className="absolute inset-0 rounded-2xl overflow-hidden glass border border-[var(--glass-border)] shadow-lg cursor-pointer transform -rotate-4 origin-bottom-left hover:border-[var(--accent)]/40 transition-colors opacity-75"
                        style={{ transform: 'rotate(-4deg)' }}
                      >
                        <img
                          src={getPosterUrl(upcomingThree[2])}
                          alt={upcomingThree[2].title}
                          className="w-full h-full object-cover"
                        />
                        <div className="absolute inset-0 bg-black/40" />
                      </motion.div>
                    )}

                    {/* Back Right Card (Index 1 if available) */}
                    {upcomingThree[1] && (
                      <motion.div
                        animate={
                          prefersReducedMotion
                            ? {}
                            : {
                                x: mousePos.x * 14,
                                y: mousePos.y * 14,
                                rotate: 4,
                              }
                        }
                        transition={{ type: 'spring', stiffness: 120, damping: 20 }}
                        onClick={() => navigate(`/events/${upcomingThree[1].id}`)}
                        className="absolute inset-0 rounded-2xl overflow-hidden glass border border-[var(--glass-border)] shadow-lg cursor-pointer transform rotate-4 origin-bottom-right hover:border-[var(--accent)]/40 transition-colors opacity-85"
                        style={{ transform: 'rotate(4deg)' }}
                      >
                        <img
                          src={getPosterUrl(upcomingThree[1])}
                          alt={upcomingThree[1].title}
                          className="w-full h-full object-cover"
                        />
                        <div className="absolute inset-0 bg-black/30" />
                      </motion.div>
                    )}

                    {/* Front Straight Card (Index 0) */}
                    {upcomingThree[0] && (
                      <motion.div
                        animate={
                          prefersReducedMotion
                            ? {}
                            : {
                                x: mousePos.x * 8,
                                y: mousePos.y * 8,
                              }
                        }
                        transition={{ type: 'spring', stiffness: 150, damping: 25 }}
                        onClick={() => navigate(`/events/${upcomingThree[0].id}`)}
                        className="relative z-10 w-full h-full rounded-2xl overflow-hidden glass-strong border border-[var(--glass-border)] shadow-2xl cursor-pointer group hover:border-[var(--accent)]/50 transition-all"
                      >
                        <img
                          src={getPosterUrl(upcomingThree[0])}
                          alt={upcomingThree[0].title}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                        />
                        {/* Dark gradient info strip at bottom */}
                        <div className="absolute inset-x-0 bottom-0 p-4 bg-gradient-to-t from-black/90 via-black/60 to-transparent text-white">
                          <p className="text-xs text-white/70 font-medium">
                            {formatDateTime(upcomingThree[0].start_time)}
                          </p>
                          <h3 className="font-serif text-base sm:text-lg font-bold text-white line-clamp-1 group-hover:text-[var(--accent)] transition-colors">
                            {upcomingThree[0].title}
                          </h3>
                          <div className="flex items-center gap-1.5 text-xs text-white/80 mt-0.5">
                            <MapPin size={12} className="text-[var(--accent)] shrink-0" />
                            <span className="truncate">{formatVenue(upcomingThree[0]) || 'Campus Venue'}</span>
                          </div>
                        </div>
                      </motion.div>
                    )}
                  </>
                )}
              </div>
            </div>

          </div>
        </section>

        {/* ── 2. HONEST STATS ROW ── */}
        <section className="border-y border-[var(--glass-border)] py-8">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-6 divide-y md:divide-y-0 md:divide-x divide-[var(--glass-border)] text-center">
            
            {/* Stat 1: Upcoming Events */}
            <div className="py-2 md:py-0 px-2">
              <div className="text-3xl sm:text-4xl font-serif font-bold text-[var(--text-primary)]">
                <span ref={statUpcomingRef}>{upcomingCount}</span>
              </div>
              <p className="text-xs text-[var(--text-secondary)] font-medium mt-1">Upcoming events</p>
              <span className="text-[10px] text-[var(--text-muted)] block mt-0.5">Approved upcoming</span>
            </div>

            {/* Stat 2: Events this month */}
            <div className="py-2 md:py-0 px-2">
              <div className="text-3xl sm:text-4xl font-serif font-bold text-[var(--text-primary)]">
                <span ref={statMonthRef}>{monthCount}</span>
              </div>
              <p className="text-xs text-[var(--text-secondary)] font-medium mt-1">Events this month</p>
              <span className="text-[10px] text-[var(--text-muted)] block mt-0.5">In current month (IST)</span>
            </div>

            {/* Stat 3: Students registered */}
            <div className="py-2 md:py-0 px-2">
              <div className="text-3xl sm:text-4xl font-serif font-bold text-[var(--text-primary)]">
                <span ref={statRegsRef}>{registrationsCount}</span>
              </div>
              <p className="text-xs text-[var(--text-secondary)] font-medium mt-1">Students registered</p>
              <span className="text-[10px] text-[var(--text-muted)] block mt-0.5">Across approved events</span>
            </div>

            {/* Stat 4: Active clubs */}
            <div className="py-2 md:py-0 px-2">
              <div className="text-3xl sm:text-4xl font-serif font-bold text-[var(--text-primary)]">
                <span ref={statClubsRef}>{activeClubsCount}</span>
              </div>
              <p className="text-xs text-[var(--text-secondary)] font-medium mt-1">Active clubs</p>
              <span className="text-[10px] text-[var(--text-muted)] block mt-0.5">Official student clubs</span>
            </div>

          </div>
        </section>

        {/* ── 3. EXPLORE BY DOMAIN ── */}
        <section>
          {/* Section Header */}
          <div className="flex items-center justify-between mb-8">
            <div>
              <h2 className="font-serif text-2xl sm:text-[28px] font-bold text-[var(--text-primary)]">
                Explore by Domain
              </h2>
              <div className="w-8 h-1 bg-[var(--accent)] rounded-full mt-2" />
            </div>
            <Link
              to="/events"
              className="text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--accent)] flex items-center gap-1 transition-colors"
            >
              View all <ChevronRight size={14} />
            </Link>
          </div>

          {/* Equal Tiles */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
            {DOMAINS.map((cat) => {
              const Icon = cat.icon
              const count = categoryCounts[cat.id] || 0
              return (
                <GlassCard
                  key={cat.id}
                  onClick={() => navigate(`/events?category=${cat.id}`)}
                  className="p-5 min-h-[120px] flex flex-col items-center justify-center text-center cursor-pointer group hover:border-[var(--accent)]/40 transition-all duration-300"
                >
                  <Icon size={26} className="text-[var(--text-secondary)] group-hover:text-[var(--accent)] group-hover:scale-110 transition-all duration-300 mb-2.5" />
                  <h3 className="font-semibold text-sm text-[var(--text-primary)] group-hover:text-[var(--accent)] transition-colors">
                    {cat.label}
                  </h3>
                  <p className="text-[11px] text-[var(--text-secondary)] mt-1">
                    {count > 0 ? `${count} upcoming` : 'No events yet'}
                  </p>
                </GlassCard>
              )
            })}
          </div>
        </section>

        {/* ── 4. FEATURED HIGHLIGHTS ── */}
        {upcomingThree.length > 0 && (
          <section>
            {/* Section Header */}
            <div className="flex items-center justify-between mb-8">
              <div>
                <h2 className="font-serif text-2xl sm:text-[28px] font-bold text-[var(--text-primary)]">
                  Featured Highlights
                </h2>
                <div className="w-8 h-1 bg-[var(--accent)] rounded-full mt-2" />
              </div>
              <Link
                to="/events"
                className="text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--accent)] flex items-center gap-1 transition-colors"
              >
                View all <ChevronRight size={14} />
              </Link>
            </div>

            {/* 3 Real Event Cards in a 3-Col Grid */}
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {upcomingThree.map((ev) => (
                <GlassCard
                  key={ev.id}
                  onClick={() => navigate(`/events/${ev.id}`)}
                  className="p-0 overflow-hidden cursor-pointer group flex flex-col h-full hover:border-[var(--accent)]/40 transition-all duration-300"
                >
                  <div className="relative h-48 overflow-hidden bg-black/40">
                    {getPosterUrl(ev) ? (
                      <img
                        src={getPosterUrl(ev)}
                        alt={ev.title || 'Event poster'}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center bg-white/[0.03]">
                        <Calendar size={32} className="text-[var(--text-muted)]" />
                      </div>
                    )}
                  </div>

                  <div className="p-5 flex-1 flex flex-col justify-between">
                    <div>
                      <div className="flex items-center gap-2 text-xs text-[var(--text-muted)] mb-1.5">
                        <Calendar size={13} className="text-[var(--accent)]" />
                        <span>{formatDateTime(ev.start_time)}</span>
                      </div>
                      <h3 className="font-serif text-lg font-semibold text-[var(--text-primary)] group-hover:text-[var(--accent)] transition-colors line-clamp-1">
                        {ev.title}
                      </h3>
                      <p className="text-sm text-[var(--text-secondary)] mt-1.5 line-clamp-2 leading-relaxed">
                        {ev.description || 'Join this exciting campus event.'}
                      </p>
                    </div>

                    <div className="mt-4 pt-3 border-t border-[var(--glass-border)] flex items-center justify-between text-[13px] text-[var(--text-secondary)]">
                      <div className="flex items-center gap-1.5 truncate">
                        <MapPin size={13} className="text-[var(--accent)] shrink-0" />
                        <span className="truncate max-w-[150px]">{formatVenue(ev) || 'Campus Venue'}</span>
                      </div>
                      <span className="font-semibold text-xs text-[var(--text-primary)] shrink-0 ml-2">
                        {ev.is_free ? 'Free' : `₹${ev.price}`}
                      </span>
                    </div>
                  </div>
                </GlassCard>
              ))}
            </div>
          </section>
        )}

        {/* ── 5. HOW IT WORKS ── */}
        <section id="how-it-works" className="scroll-mt-24">
          <div className="flex items-center justify-between mb-10">
            <div>
              <h2 className="font-serif text-2xl sm:text-[28px] font-bold text-[var(--text-primary)]">
                How It Works
              </h2>
              <div className="w-8 h-1 bg-[var(--accent)] rounded-full mt-2" />
            </div>
          </div>

          <div className="grid md:grid-cols-3 gap-8 relative">
            {/* Desktop connecting line behind step indicators */}
            <div className="hidden md:block absolute top-7 left-[15%] right-[15%] h-px bg-[var(--glass-border)] z-0" />

            {/* Step 1 */}
            <div className="relative z-10 flex flex-col items-center text-center">
              <div className="w-14 h-14 rounded-2xl glass-strong border border-[var(--glass-border)] flex items-center justify-center font-serif text-lg font-bold text-[var(--accent)] mb-4 shadow-sm">
                1
              </div>
              <h3 className="font-serif text-lg font-semibold text-[var(--text-primary)] mb-1">
                Register
              </h3>
              <p className="text-sm text-[var(--text-secondary)] max-w-xs leading-relaxed">
                Pick an event and send your request in a single click.
              </p>
            </div>

            {/* Step 2 */}
            <div className="relative z-10 flex flex-col items-center text-center">
              <div className="w-14 h-14 rounded-2xl glass-strong border border-[var(--glass-border)] flex items-center justify-center font-serif text-lg font-bold text-[var(--accent)] mb-4 shadow-sm">
                2
              </div>
              <h3 className="font-serif text-lg font-semibold text-[var(--text-primary)] mb-1">
                Get your ticket
              </h3>
              <p className="text-sm text-[var(--text-secondary)] max-w-xs leading-relaxed">
                Approved students receive a digital QR ticket and downloadable PDF pass.
              </p>
            </div>

            {/* Step 3 */}
            <div className="relative z-10 flex flex-col items-center text-center">
              <div className="w-14 h-14 rounded-2xl glass-strong border border-[var(--glass-border)] flex items-center justify-center font-serif text-lg font-bold text-[var(--accent)] mb-4 shadow-sm">
                3
              </div>
              <h3 className="font-serif text-lg font-semibold text-[var(--text-primary)] mb-1">
                Check in
              </h3>
              <p className="text-sm text-[var(--text-secondary)] max-w-xs leading-relaxed">
                Show your QR code at the entrance door and get verified in real-time.
              </p>
            </div>

          </div>
        </section>

        {/* ── 6. CLOSING CALL TO ACTION ── */}
        <section>
          <div className="glass-strong rounded-3xl p-8 sm:p-14 relative overflow-hidden text-center border border-[var(--glass-border)] shadow-[var(--glass-shadow)]">
            <div className="relative z-10 max-w-2xl mx-auto space-y-4">
              <h2 className="font-serif text-3xl sm:text-[36px] font-bold text-[var(--text-primary)] tracking-tight">
                Ready to experience campus life to the fullest?
              </h2>
              <p className="text-[var(--text-secondary)] text-sm sm:text-base leading-relaxed">
                Join students registering for upcoming events, exploring student clubs, and getting instant QR passes.
              </p>
              <div className="pt-4 flex flex-wrap justify-center items-center gap-4">
                <button
                  type="button"
                  onClick={() => navigate(primaryAction.link)}
                  className="px-6 py-3 bg-[var(--accent)] hover:bg-[var(--accent-hover)] active:scale-[0.98] text-white font-medium text-sm rounded-[10px] transition-all shadow-md hover:shadow-lg"
                >
                  {primaryAction.label}
                </button>
                <button
                  type="button"
                  onClick={() => navigate('/clubs')}
                  className="px-6 py-3 glass hover:bg-white/10 text-[var(--text-primary)] border border-[var(--glass-border)] font-medium text-sm rounded-[10px] transition-all"
                >
                  Discover clubs
                </button>
              </div>
            </div>
          </div>
        </section>

      </div>
    </Layout>
  )
}


