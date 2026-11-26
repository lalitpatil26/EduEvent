import { Link } from 'react-router-dom'
import { Calendar, Mail, MapPin } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'

export default function Footer() {
  const { user, profile } = useAuth()
  const dashboardPath = profile?.role === 'admin' ? '/admin' : profile?.role === 'organizer' ? '/organizer' : '/dashboard'

  const accountLinks = user ? [
    { to: dashboardPath, label: profile?.role === 'admin' ? 'Admin Dashboard' : profile?.role === 'organizer' ? 'Organizer Dashboard' : 'My Dashboard' },
    { to: '/dashboard/tickets', label: 'My Tickets' },
    { to: '/clubs', label: 'Student Clubs' },
    { to: '/events', label: 'Browse Events' },
  ] : [
    { to: '/login', label: 'Sign In' },
    { to: '/signup', label: 'Create Account' },
    { to: '/clubs', label: 'Student Clubs' },
    { to: '/events', label: 'Browse Events' },
  ]

  return (
    <footer className="relative z-10 glass-strong border-t border-[var(--glass-border)] mt-auto transition-colors duration-250">
      <div className="page-container py-12">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
          {/* Brand */}
          <div className="md:col-span-1">
            <div className="flex items-center gap-2.5 mb-3">
              <div className="w-8 h-8 bg-accent rounded-xl flex items-center justify-center shadow-sm">
                <Calendar size={17} className="text-white" />
              </div>
              <span className="font-serif text-xl font-bold tracking-tight text-[var(--text-primary)]">
                Edu<span className="text-accent">Events</span>
              </span>
            </div>
            <p className="text-[var(--text-secondary)] text-xs leading-relaxed max-w-xs">
              Your college campus ecosystem for hackathons, club initiatives, workshops, and community experiences.
            </p>
          </div>

          {/* Links */}
          <div>
            <h4 className="font-semibold text-xs tracking-wider uppercase mb-4 text-[var(--text-primary)]">Explore</h4>
            <ul className="space-y-2 text-xs">
              {[
                { to: '/events', label: 'All Events' },
                { to: '/events?category=hackathon', label: 'Hackathons' },
                { to: '/events?category=cultural', label: 'Cultural Festivals' },
                { to: '/events?category=sports', label: 'Sports Tournaments' },
              ].map((l) => (
                <li key={l.to}>
                  <Link to={l.to} className="text-[var(--text-secondary)] hover:text-accent transition-colors">
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h4 className="font-semibold text-xs tracking-wider uppercase mb-4 text-[var(--text-primary)]">Account</h4>
            <ul className="space-y-2 text-xs">
              {accountLinks.map((l) => (
                <li key={l.to}>
                  <Link to={l.to} className="text-[var(--text-secondary)] hover:text-accent transition-colors">
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Contact */}
          <div>
            <h4 className="font-semibold text-xs tracking-wider uppercase mb-4 text-[var(--text-primary)]">Campus Helpdesk</h4>
            <ul className="space-y-2.5 text-xs">
              <li className="flex items-center gap-2 text-[var(--text-secondary)]">
                <MapPin size={13} className="text-accent flex-shrink-0" />
                Student Activity Center
              </li>
              <li className="flex items-center gap-2 text-[var(--text-secondary)]">
                <Mail size={13} className="text-accent flex-shrink-0" />
                events@college.edu
              </li>
            </ul>
          </div>
        </div>

        <div className="border-t border-[var(--border)] mt-10 pt-6 flex flex-col sm:flex-row items-center justify-between gap-4">
          <p className="text-[var(--text-muted)] text-[11px]">
            © {new Date().getFullYear()} EduEvents. Crafted with precision for campus life.
          </p>
          <div className="flex items-center gap-4 text-[11px] text-[var(--text-muted)]">
            <Link to="/events" className="hover:text-accent transition-colors">Directory</Link>
            <span>·</span>
            <Link to="/clubs" className="hover:text-accent transition-colors">Clubs</Link>
          </div>
        </div>
      </div>
    </footer>
  )
}

