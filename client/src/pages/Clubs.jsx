import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { motion } from 'framer-motion'
import {
  Users, Search, Calendar, ArrowRight, Sparkles, Shield, ChevronRight
} from 'lucide-react'
import Layout from '../components/layout/Layout'
import Button from '../components/ui/Button'
import StatusLabel from '../components/ui/StatusLabel'
import { useAuth } from '../context/AuthContext'
import api from '../lib/api'

export default function Clubs() {
  const { profile } = useAuth()
  const [search, setSearch] = useState('')

  const { data: clubs, isLoading } = useQuery({
    queryKey: ['public-clubs'],
    queryFn: async () => {
      const { data } = await api.get('/api/clubs')
      return data
    },
  })

  const filteredClubs = clubs?.filter(club => {
    const q = search.toLowerCase()
    return club.name?.toLowerCase().includes(q) || club.description?.toLowerCase().includes(q)
  }) || []

  return (
    <Layout>
      <div className="page-container py-10">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-[6px] bg-red/10 border border-red/20 text-red text-xs font-medium mb-3">
              <Sparkles size={12} />
              Campus Communities
            </div>
            <h1 className="section-heading text-4xl">Student Clubs & Societies</h1>
            <span className="red-divider mt-3" />
            <p className="text-secondary text-sm mt-3 max-w-xl">
              Discover official campus student clubs, join exciting activities, and explore upcoming events hosted by each society.
            </p>
          </div>

          {profile?.role === 'admin' && (
            <Button as={Link} to="/admin/clubs" variant="secondary" size="sm" leftIcon={<Shield size={14} />}>
              Manage Clubs (Admin)
            </Button>
          )}
        </div>

        {/* Search Bar */}
        <div className="relative mb-10 max-w-md">
          <Search size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-[var(--text-muted)]" />
          <input
            type="text"
            placeholder="Search clubs by name or keywords..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full h-11 pl-11 pr-4 glass-strong border border-[var(--glass-border)] rounded-xl text-[var(--text-primary)] placeholder-[var(--text-muted)] text-sm focus:outline-none focus:border-red focus:ring-1 focus:ring-red/50 shadow-sm transition-all"
          />
        </div>

        {/* Clubs Grid */}
        {isLoading ? (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3, 4, 5, 6].map(i => (
              <div key={i} className="glass-strong rounded-3xl p-6 animate-pulse space-y-4 border border-[var(--glass-border)]">
                <div className="w-12 h-12 bg-[var(--bg-card-hover)] rounded-2xl" />
                <div className="h-5 bg-[var(--bg-card-hover)] rounded w-1/2" />
                <div className="h-4 bg-[var(--bg-card-hover)] rounded w-3/4" />
                <div className="h-8 bg-[var(--bg-card-hover)] rounded w-full mt-4" />
              </div>
            ))}
          </div>
        ) : filteredClubs.length === 0 ? (
          <div className="glass-strong rounded-3xl p-12 text-center max-w-md mx-auto border border-[var(--glass-border)]">
            <Users size={40} className="mx-auto mb-3 text-[var(--text-muted)] opacity-40" />
            <h3 className="text-[var(--text-primary)] font-medium text-lg mb-1">No clubs found</h3>
            <p className="text-[var(--text-secondary)] text-sm mb-6">
              {search ? 'Try a different search keyword.' : 'No student clubs have been registered yet.'}
            </p>
            {profile?.role === 'admin' && (
              <Button as={Link} to="/admin/clubs">
                Add Club
              </Button>
            )}
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredClubs.map((club, idx) => (
              <motion.div
                key={club.id}
                className="glass glass-highlight rounded-3xl p-6 flex flex-col justify-between group hover:border-red/40 border border-[var(--glass-border)] shadow-[var(--glass-shadow)] transition-all duration-300 relative overflow-hidden"
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: idx * 0.05 }}
              >
                <div>
                  <div className="flex items-center justify-between mb-4">
                    <div className="w-12 h-12 rounded-2xl bg-red/15 border border-red/30 flex items-center justify-center text-red font-serif font-bold text-xl group-hover:scale-105 group-hover:bg-red/25 transition-all">
                      {club.name[0]?.toUpperCase()}
                    </div>
                    <StatusLabel status="approved" label="Active Club" variant="tag" size="sm" />
                  </div>

                  <h3 className="text-[var(--text-primary)] font-serif font-semibold text-xl mb-2 group-hover:text-red transition-colors">
                    {club.name}
                  </h3>

                  <p className="text-[var(--text-secondary)] text-sm leading-relaxed mb-6 line-clamp-3">
                    {club.description || 'Official student organization fostering learning and community on campus.'}
                  </p>
                </div>

                <div className="pt-4 border-t border-[var(--border)] flex items-center justify-between">
                  <span className="text-xs text-[var(--text-muted)] font-medium">
                    {club.organizer_name ? `Lead: ${club.organizer_name}` : 'Campus Society'}
                  </span>
                  <Link
                    to={`/events?club_id=${club.id}`}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-red hover:text-red-hover transition-colors"
                  >
                    View Events <ArrowRight size={13} />
                  </Link>
                </div>
              </motion.div>
            ))}
          </div>
        )}
      </div>
    </Layout>
  )
}
