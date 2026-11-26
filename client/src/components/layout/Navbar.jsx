import { useState, useEffect, useRef } from 'react'
import { Link, NavLink, useNavigate, useLocation } from 'react-router-dom'
import { motion, AnimatePresence, LayoutGroup } from 'framer-motion'
import {
  Calendar, Menu, X, Bell, LogOut, User,
  LayoutDashboard, ChevronDown, Sparkles, Shield, Plus,
  CheckCheck, PartyPopper, XCircle, Clock, Info, Sun, Moon
} from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { useTheme } from '../../context/ThemeContext'
import Button from '../ui/Button'
import LiquidGlassSwitcher from '../ui/LiquidGlassSwitcher'
import { cn, formatName } from '../../lib/utils'
import api from '../../lib/api'

const navLinks = [
  { to: '/', label: 'Home', exact: true },
  { to: '/events', label: 'Events' },
  { to: '/clubs', label: 'Clubs' },
]

export default function Navbar() {
  const { user, profile, signOut } = useAuth()
  const { theme, setTheme } = useTheme()
  const navigate = useNavigate()
  const location = useLocation()
  const [menuOpen, setMenuOpen] = useState(false)
  const [userMenuOpen, setUserMenuOpen] = useState(false)
  const [scrolled, setScrolled] = useState(false)
  const [notifOpen, setNotifOpen] = useState(false)
  const [notifications, setNotifications] = useState([])
  const [notifLoading, setNotifLoading] = useState(false)
  const notifRef = useRef(null)

  // Fetch notifications
  const fetchNotifications = async () => {
    if (!user) return
    setNotifLoading(true)
    try {
      const { data } = await api.get('/api/notifications')
      setNotifications(data || [])
    } catch {
      // silently handle
    } finally {
      setNotifLoading(false)
    }
  }

  const toggleNotif = () => {
    const opening = !notifOpen
    setNotifOpen(opening)
    setUserMenuOpen(false)
    if (opening) fetchNotifications()
  }

  const markRead = async (id) => {
    try {
      await api.patch(`/api/notifications/${id}/read`)
      setNotifications(prev => prev.map(n => n.id === id ? { ...n, read: true } : n))
    } catch { /* ignore */ }
  }

  const markAllRead = async () => {
    try {
      await api.patch('/api/notifications/read-all')
      setNotifications(prev => prev.map(n => ({ ...n, read: true })))
    } catch { /* ignore */ }
  }

  useEffect(() => {
    const handler = (e) => {
      if (notifRef.current && !notifRef.current.contains(e.target)) {
        setNotifOpen(false)
      }
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [])

  const unreadCount = notifications.filter(n => !n.read).length

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 25)
    window.addEventListener('scroll', handleScroll, { passive: true })
    return () => window.removeEventListener('scroll', handleScroll)
  }, [])

  const handleSignOut = async () => {
    await signOut()
    navigate('/')
  }

  const dashboardLink = () => {
    if (!profile) return '/login'
    if (profile.role === 'admin') return '/admin'
    if (profile.role === 'organizer') return '/organizer'
    return '/dashboard'
  }

  return (
    <header className={cn(
      'fixed top-0 left-0 right-0 z-40 transition-all duration-300',
      scrolled
        ? 'py-2.5 glass-strong border-b border-[var(--glass-border)] shadow-[var(--glass-shadow)]'
        : 'py-4 bg-transparent'
    )}>
      <nav className="page-container h-12 flex items-center justify-between">
        {/* Logo */}
        <Link to="/" className="flex items-center gap-2.5 group">
          <div className="w-8 h-8 bg-accent rounded-xl flex items-center justify-center shadow-sm group-hover:scale-105 transition-all duration-300">
            <Calendar size={17} className="text-white" />
          </div>
          <span className="font-serif text-xl font-bold tracking-tight text-[var(--text-primary)]">
            Edu<span className="text-accent">Events</span>
          </span>
        </Link>

        {/* Desktop Links with Shared Sliding Nav Pill */}
        <LayoutGroup id="nav-pill-group">
          <div className="hidden md:flex items-center gap-1 lg-segmented-track lg-refract p-1 rounded-full border border-[var(--glass-border)] shadow-sm">
            {navLinks.map((link) => {
              const isActive = link.exact
                ? location.pathname === link.to
                : location.pathname.startsWith(link.to)

              return (
                <NavLink
                  key={link.to}
                  to={link.to}
                  end={link.exact}
                  className="relative group px-4 py-1.5 rounded-full text-xs font-medium select-none flex items-center justify-center transition-colors duration-200"
                >
                  {/* Sliding pill under active item */}
                  {isActive && (
                    <motion.div
                      layoutId="nav-pill"
                      className="absolute inset-0 bg-accent rounded-full z-0 overflow-hidden"
                      style={{ boxShadow: '0 2px 8px var(--accent-soft)' }}
                      transition={
                        window.matchMedia('(prefers-reduced-motion: reduce)').matches
                          ? { duration: 0 }
                          : { type: 'spring', stiffness: 380, damping: 32, mass: 0.9 }
                      }
                    />
                  )}

                  {/* Label */}
                  <span
                    className={cn(
                      'transition-colors duration-250 z-10',
                      isActive ? 'text-white font-semibold' : 'text-[var(--text-secondary)] group-hover:text-[var(--text-primary)]'
                    )}
                  >
                    {link.label}
                  </span>
                </NavLink>
              )
            })}

            {profile?.role === 'admin' && (
              <NavLink
                to="/admin"
                className="relative group px-3.5 py-1.5 rounded-full text-xs font-medium select-none flex items-center gap-1.5 transition-colors duration-200"
              >
                {location.pathname.startsWith('/admin') && (
                  <motion.div
                    layoutId="nav-pill"
                    className="absolute inset-0 bg-accent rounded-full z-0 overflow-hidden"
                    style={{ boxShadow: '0 2px 8px var(--accent-soft)' }}
                    transition={
                      window.matchMedia('(prefers-reduced-motion: reduce)').matches
                        ? { duration: 0 }
                        : { type: 'spring', stiffness: 380, damping: 32, mass: 0.9 }
                    }
                  />
                )}
                <Shield
                  size={13}
                  className={cn(
                    'transition-colors z-10',
                    location.pathname.startsWith('/admin') ? 'text-white' : 'text-accent'
                  )}
                />
                <span
                  className={cn(
                    'transition-colors duration-250 z-10',
                    location.pathname.startsWith('/admin') ? 'text-white font-semibold' : 'text-[var(--text-secondary)] group-hover:text-[var(--text-primary)]'
                  )}
                >
                  Admin
                </span>
              </NavLink>
            )}

            {profile?.role === 'organizer' && (
              <NavLink
                to="/organizer"
                className="relative group px-3.5 py-1.5 rounded-full text-xs font-medium select-none flex items-center transition-colors duration-200"
              >
                {location.pathname.startsWith('/organizer') && (
                  <motion.div
                    layoutId="nav-pill"
                    className="absolute inset-0 bg-accent rounded-full z-0 overflow-hidden"
                    style={{ boxShadow: '0 2px 8px var(--accent-soft)' }}
                    transition={
                      window.matchMedia('(prefers-reduced-motion: reduce)').matches
                        ? { duration: 0 }
                        : { type: 'spring', stiffness: 380, damping: 32, mass: 0.9 }
                    }
                  />
                )}
                <span
                  className={cn(
                    'transition-colors duration-250 z-10',
                    location.pathname.startsWith('/organizer') ? 'text-white font-semibold' : 'text-[var(--text-secondary)] group-hover:text-[var(--text-primary)]'
                  )}
                >
                  Organizer Portal
                </span>
              </NavLink>
            )}
          </div>
        </LayoutGroup>

        {/* Desktop Right: Theme Switcher + Notifications + User Avatar */}
        <div className="hidden md:flex items-center gap-3">
          {/* Liquid Glass Theme Switcher */}
          <LiquidGlassSwitcher value={theme} onValueChange={(val) => setTheme(val)} />

          {user ? (
            <>
              {/* Notification Bell */}
              <div className="relative" ref={notifRef}>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  onClick={toggleNotif}
                  aria-label="Notifications"
                >
                  <Bell size={16} />
                  {unreadCount > 0 && (
                    <span className="absolute -top-1 -right-1 min-w-[16px] h-[16px] px-1 rounded-full bg-accent text-white text-[9px] font-bold flex items-center justify-center shadow-sm">
                      {unreadCount > 9 ? '9+' : unreadCount}
                    </span>
                  )}
                </Button>

                {/* Notifications Glass Dropdown */}
                <AnimatePresence>
                  {notifOpen && (
                    <motion.div
                      className="absolute right-0 mt-2 w-80 sm:w-96 rounded-2xl glass-strong border border-[var(--glass-border)] shadow-[var(--glass-shadow)] overflow-hidden z-50 flex flex-col"
                      initial={{ opacity: 0, y: -8, scale: 0.96 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: -8, scale: 0.96 }}
                      transition={{ duration: 0.15 }}
                    >
                      {/* Fixed Header */}
                      <div className="flex items-center justify-between px-4 py-3 border-b border-[var(--border)] bg-[var(--bg-card-hover)]/40 flex-shrink-0">
                        <div className="flex items-center gap-2">
                          <Bell size={14} className="text-accent" />
                          <span className="text-xs font-semibold text-[var(--text-primary)]">Notifications</span>
                          {unreadCount > 0 && (
                            <span className="px-1.5 py-0.2 rounded-full bg-accent text-white text-[9px] font-bold">
                              {unreadCount} new
                            </span>
                          )}
                        </div>
                        {unreadCount > 0 && (
                          <button
                            onClick={markAllRead}
                            className="flex items-center gap-1 text-[10px] text-[var(--text-secondary)] hover:text-accent transition-colors cursor-pointer"
                          >
                            <CheckCheck size={11} /> Mark all
                          </button>
                        )}
                      </div>

                      {/* Scrollable Notifications List */}
                      <div
                        className="max-h-[min(420px,70vh)] scroll-area divide-y divide-[var(--border)]"
                        data-scroll-region
                        data-lenis-prevent
                        role="region"
                        aria-label="Notifications list"
                      >
                        {notifLoading ? (
                          <div className="flex items-center justify-center py-8">
                            <div className="w-5 h-5 border-2 border-accent border-t-transparent rounded-full animate-spin" />
                          </div>
                        ) : notifications.length === 0 ? (
                          <div className="py-8 text-center text-[var(--text-muted)] text-xs">
                            No notifications yet
                          </div>
                        ) : (
                          notifications.map((notif) => (
                            <button
                              key={notif.id}
                              onClick={() => markRead(notif.id)}
                              className={cn(
                                'w-full text-left p-3 hover:bg-[var(--bg-card-hover)] transition-colors flex items-start gap-2.5 cursor-pointer',
                                !notif.read && 'bg-accent/[0.04]'
                              )}
                            >
                              <div className="w-6 h-6 rounded-lg bg-accent-soft text-accent flex items-center justify-center flex-shrink-0 mt-0.5">
                                <Info size={13} />
                              </div>
                              <div className="flex-1 min-w-0">
                                <p className="text-xs font-medium text-[var(--text-primary)] leading-snug truncate">{notif.title || 'Notification'}</p>
                                <p className="text-[11px] text-[var(--text-secondary)] mt-0.5 line-clamp-2">{notif.body}</p>
                              </div>
                              {!notif.read && <span className="w-1.5 h-1.5 rounded-full bg-accent flex-shrink-0 mt-1" />}
                            </button>
                          ))
                        )}
                      </div>

                      {/* Fixed Footer */}
                      <div className="px-4 py-2 border-t border-[var(--border)] bg-[var(--bg-card-hover)]/30 flex items-center justify-between flex-shrink-0 text-[11px]">
                        <Link
                          to="/notifications"
                          onClick={() => setNotifOpen(false)}
                          className="text-accent font-medium hover:underline flex items-center gap-1"
                        >
                          View all notifications →
                        </Link>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {/* User Avatar Pill */}
              <div className="relative">
                <button
                  onClick={() => setUserMenuOpen(!userMenuOpen)}
                  className="h-9 flex items-center gap-2 pl-1.5 pr-3 rounded-full lg-btn-ghost border border-[var(--glass-border)] hover:border-accent/40 transition-all cursor-pointer shadow-sm select-none"
                >
                  <div className="w-6 h-6 rounded-full bg-accent-soft border border-accent/30 flex items-center justify-center text-[11px] font-bold text-accent">
                    {profile?.name?.[0]?.toUpperCase() || user.email?.[0]?.toUpperCase()}
                  </div>
                  <span className="text-xs font-medium text-[var(--text-primary)] truncate max-w-[100px]">
                    {formatName(profile?.name)?.split(' ')[0] || 'Account'}
                  </span>
                  <ChevronDown size={13} className={cn('text-[var(--text-secondary)] transition-transform duration-200', userMenuOpen && 'rotate-180')} />
                </button>

                {/* User Dropdown */}
                <AnimatePresence>
                  {userMenuOpen && (
                    <motion.div
                      role="menu"
                      data-scroll-region
                      data-lenis-prevent
                      className="absolute right-0 mt-2 w-52 rounded-2xl glass-strong border border-[var(--glass-border)] shadow-[var(--glass-shadow)] overflow-hidden z-50 p-1.5 scroll-area max-h-[80vh]"
                      initial={{ opacity: 0, y: -8, scale: 0.96 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: -8, scale: 0.96 }}
                      transition={{ duration: 0.15 }}
                      onMouseLeave={() => setUserMenuOpen(false)}
                    >
                      <div className="px-3 py-2 border-b border-[var(--border)] mb-1">
                        <p className="text-xs font-semibold text-[var(--text-primary)] truncate">{formatName(profile?.name) || 'User'}</p>
                        <p className="text-[10px] text-[var(--text-muted)] truncate">{user.email}</p>
                      </div>

                      <Link
                        to={dashboardLink()}
                        onClick={() => setUserMenuOpen(false)}
                        className="flex items-center gap-2 px-3 py-2 rounded-xl text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-card-hover)] transition-colors"
                      >
                        <LayoutDashboard size={14} className="text-accent" />
                        Dashboard
                      </Link>

                      <Link
                        to="/profile"
                        onClick={() => setUserMenuOpen(false)}
                        className="flex items-center gap-2 px-3 py-2 rounded-xl text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-card-hover)] transition-colors"
                      >
                        <User size={14} className="text-[var(--text-secondary)]" />
                        Profile Settings
                      </Link>

                      <div className="border-t border-[var(--border)] mt-1 pt-1">
                        <button
                          onClick={handleSignOut}
                          className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs text-danger hover:bg-danger/10 transition-colors cursor-pointer"
                        >
                          <LogOut size={13} /> Sign Out
                        </button>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </>
          ) : (
            <div className="flex items-center gap-2">
              <Button variant="ghost" size="sm" onClick={() => navigate('/login')}>
                Sign In
              </Button>
              <Button variant="primary" refract size="sm" onClick={() => navigate('/signup')}>
                Join Free
              </Button>
            </div>
          )}
        </div>

        {/* Mobile Right: Theme Switcher + Hamburger */}
        <div className="md:hidden flex items-center gap-2">
          <LiquidGlassSwitcher value={theme} onValueChange={(val) => setTheme(val)} />
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setMenuOpen(!menuOpen)}
            aria-label="Toggle Navigation"
          >
            {menuOpen ? <X size={18} /> : <Menu size={18} />}
          </Button>
        </div>
      </nav>

      {/* ── Mobile Drawer ── */}
      <AnimatePresence>
        {menuOpen && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
            className="md:hidden glass-strong border-b border-[var(--glass-border)] shadow-lg px-6 py-6 scroll-area max-h-[85vh]"
            data-scroll-region
            data-lenis-prevent
          >
            <LayoutGroup id="mobile-nav-group">
              <div className="flex flex-col gap-1.5 relative">
                {navLinks.map((link) => {
                  const isActive = link.exact
                    ? location.pathname === link.to
                    : location.pathname.startsWith(link.to)

                  return (
                    <NavLink
                      key={link.to}
                      to={link.to}
                      onClick={() => setMenuOpen(false)}
                      className={cn(
                        'relative px-4 py-2.5 rounded-xl text-sm font-medium transition-colors flex items-center',
                        isActive ? 'text-accent font-semibold bg-accent-soft' : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-card-hover)]'
                      )}
                    >
                      {/* Active sliding left bar */}
                      {isActive && (
                        <motion.div
                          layoutId="mobile-active-bar"
                          className="absolute left-0 top-1.5 bottom-1.5 w-1 bg-accent rounded-r-full"
                          style={{ boxShadow: '0 0 6px var(--accent-soft)' }}
                          transition={
                            window.matchMedia('(prefers-reduced-motion: reduce)').matches
                              ? { duration: 0 }
                              : { type: 'spring', stiffness: 380, damping: 32, mass: 0.9 }
                          }
                        />
                      )}
                      <span className="ml-2">{link.label}</span>
                    </NavLink>
                  )
                })}

              {user ? (
                <div className="border-t border-[var(--border)] pt-3 mt-2 flex flex-col gap-2">
                  <Link
                    to={dashboardLink()}
                    onClick={() => setMenuOpen(false)}
                    className="px-4 py-2.5 rounded-xl text-sm text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-card-hover)] flex items-center gap-2"
                  >
                    <LayoutDashboard size={15} /> Dashboard
                  </Link>
                  <Link
                    to="/profile"
                    onClick={() => setMenuOpen(false)}
                    className="px-4 py-2.5 rounded-xl text-sm text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-card-hover)] flex items-center gap-2"
                  >
                    <User size={15} /> Profile Settings
                  </Link>
                  <button
                    onClick={() => { handleSignOut(); setMenuOpen(false) }}
                    className="px-4 py-2.5 rounded-xl text-sm text-danger hover:bg-danger/10 text-left flex items-center gap-2"
                  >
                    <LogOut size={15} /> Sign Out
                  </button>
                </div>
              ) : (
                <div className="flex flex-col gap-2 mt-4 pt-3 border-t border-[var(--border)]">
                  <Button variant="secondary" onClick={() => { navigate('/login'); setMenuOpen(false) }}>
                    Sign In
                  </Button>
                  <Button variant="primary" onClick={() => { navigate('/signup'); setMenuOpen(false) }}>
                    Join Free
                  </Button>
                </div>
              )}
            </div>
            </LayoutGroup>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  )
}

