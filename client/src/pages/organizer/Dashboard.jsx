import { useState, useRef } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { motion } from 'framer-motion'
import Modal from '../../components/ui/Modal'
import {
  Plus, Edit, QrCode, Users, Calendar, TrendingUp,
  Download, Eye, CheckCircle, XCircle, Clock, UserCheck, Trash2, AlertTriangle,
  ScanLine, Sparkles, Shield
} from 'lucide-react'
import Layout from '../../components/layout/Layout'
import { GlassCard, EmptyState } from '../../components/ui/GlassComponents'
import Skeleton from '../../components/ui/Skeleton'
import StatusLabel from '../../components/ui/StatusLabel'
import Button from '../../components/ui/Button'
import { formatDateTime, getPosterUrl, formatName } from '../../lib/utils'
import { useCountUp } from '../../animations'
import { useAuth } from '../../context/AuthContext'
import api from '../../lib/api'
import toast from 'react-hot-toast'

export default function OrganizerDashboard() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { user } = useAuth()
  const [selectedEventForRegs, setSelectedEventForRegs] = useState(null)
  const [eventToDelete, setEventToDelete] = useState(null)

  const { data: myEvents, isLoading } = useQuery({
    queryKey: ['organizer-events'],
    queryFn: async () => {
      const { data } = await api.get('/api/events/my')
      return data
    },
  })

  // Scannable events for QR scanner section (includes admin-created events)
  const { data: scannableEvents, isLoading: loadingScannable } = useQuery({
    queryKey: ['scannable-events'],
    queryFn: async () => {
      const { data } = await api.get('/api/events/scannable')
      return data
    },
  })

  // Registrations query for modal
  const { data: eventRegs, isLoading: loadingRegs } = useQuery({
    queryKey: ['event-registrations', selectedEventForRegs?.id],
    queryFn: async () => {
      const { data } = await api.get(`/api/events/${selectedEventForRegs.id}/registrations`)
      return data
    },
    enabled: !!selectedEventForRegs,
  })

  const regStatusMutation = useMutation({
    mutationFn: ({ regId, status }) => api.patch(`/api/registrations/${regId}/status`, { status }),
    onSuccess: (_, variables) => {
      toast.success(`Registration ${variables.status === 'confirmed' ? 'Approved' : 'Rejected'}.`)
      queryClient.invalidateQueries(['event-registrations', selectedEventForRegs?.id])
      queryClient.invalidateQueries(['organizer-events'])
    },
    onError: (err) => {
      toast.error(err.response?.data?.message || 'Action failed.')
    }
  })

  const deleteMutation = useMutation({
    mutationFn: (eventId) => api.delete(`/api/events/${eventId}`),
    onSuccess: (res) => {
      const msg = res.data?.cancelled
        ? 'Event cancelled. Registered students have been notified.'
        : 'Event deleted successfully.'
      toast.success(msg)
      setEventToDelete(null)
      queryClient.invalidateQueries(['organizer-events'])
      queryClient.invalidateQueries(['events'])
    },
    onError: (err) => {
      toast.error(err.response?.data?.message || 'Delete failed.')
      setEventToDelete(null)
    },
  })

  const exportCSV = async (eventId) => {
    try {
      const { data } = await api.get(`/api/events/${eventId}/registrations/export`, {
        responseType: 'blob',
      })
      const url = URL.createObjectURL(new Blob([data]))
      const a = document.createElement('a')
      a.href = url
      a.download = `registrations-${eventId}.csv`
      a.click()
      URL.revokeObjectURL(url)
    } catch {
      toast.error('Export failed.')
    }
  }

  const totalRegistered = myEvents?.reduce((acc, e) => acc + (e.registered_count || 0), 0) || 0
  const approvedCount = myEvents?.filter(e => e.status === 'approved').length || 0
  const pendingCount = myEvents?.filter(e => e.status === 'pending').length || 0

  const stat1Ref = useRef(null)
  const stat2Ref = useRef(null)
  const stat3Ref = useRef(null)
  const stat4Ref = useRef(null)

  useCountUp(stat1Ref, myEvents?.length || 0, 1.2)
  useCountUp(stat2Ref, approvedCount, 1.2)
  useCountUp(stat3Ref, pendingCount, 1.2)
  useCountUp(stat4Ref, totalRegistered, 1.4)

  return (
    <Layout>
      <div className="page-container py-10">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="font-serif text-3xl font-bold text-[var(--text-primary)] tracking-tight">Organizer Dashboard</h1>
              <Sparkles size={16} className="text-red" />
            </div>
            <span className="heading-accent-line mt-2" />
          </div>
          <Button variant="primary" onClick={() => navigate('/organizer/events/new')} leftIcon={<Plus size={15} />}>
            Create New Event
          </Button>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-10">
          {[
            { label: 'Total Events', ref: stat1Ref, count: myEvents?.length || 0, icon: Calendar, color: 'text-red', bg: 'bg-red/10' },
            { label: 'Approved Live', ref: stat2Ref, count: approvedCount, icon: CheckCircle, color: 'text-emerald-500', bg: 'bg-emerald-500/10' },
            { label: 'Pending Review', ref: stat3Ref, count: pendingCount, icon: Clock, color: 'text-amber-500', bg: 'bg-amber-500/10' },
            { label: 'Total Registrations', ref: stat4Ref, count: totalRegistered, icon: Users, color: 'text-[var(--text-secondary)]', bg: 'bg-[var(--bg-card-hover)]' },
          ].map((stat, i) => (
            <motion.div
              key={stat.label}
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.08 }}
            >
              <GlassCard className="p-5 flex items-center gap-4">
                <div className={`w-12 h-12 rounded-xl ${stat.bg} ${stat.color} flex items-center justify-center flex-shrink-0`}>
                  <stat.icon size={22} />
                </div>
                <div>
                  <div className="text-2xl font-serif font-bold text-[var(--text-primary)] leading-tight">
                    <span ref={stat.ref}>{stat.count}</span>
                  </div>
                  <p className="text-[var(--text-secondary)] text-xs mt-0.5">{stat.label}</p>
                </div>
              </GlassCard>
            </motion.div>
          ))}
        </div>

        {/* QR Scanner Quick Access Section */}
        <div className="mb-10">
          <div className="flex items-center gap-2.5 mb-4">
            <div className="w-7 h-7 rounded-lg bg-red/15 text-red flex items-center justify-center">
              <QrCode size={15} />
            </div>
            <h2 className="font-serif text-xl font-bold text-[var(--text-primary)]">QR Attendance Check-in</h2>
          </div>

          {loadingScannable ? (
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {[1, 2, 3].map(i => <Skeleton key={i} height="80px" />)}
            </div>
          ) : !scannableEvents?.length ? (
            <GlassCard className="p-6 flex items-center gap-4 border-dashed border-[var(--border)]">
              <div className="w-12 h-12 rounded-2xl bg-[var(--bg-card-hover)] flex items-center justify-center text-[var(--text-muted)] flex-shrink-0">
                <QrCode size={22} />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-[var(--text-primary)] text-sm font-medium">No live events to scan yet</p>
                <p className="text-[var(--text-secondary)] text-xs mt-0.5">Approved events scheduled for today or upcoming can be scanned right here.</p>
              </div>
              <Button size="sm" variant="secondary" onClick={() => navigate('/organizer/events/new')} leftIcon={<Plus size={13} />}>
                Create Event
              </Button>
            </GlassCard>
          ) : (
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {scannableEvents.map((event) => {
                const isOwned = event.organizer_id === user?.id
                return (
                  <GlassCard key={event.id} className="p-4 flex items-center gap-3">
                    <div className="w-12 h-12 rounded-xl bg-[var(--bg-card-hover)] flex-shrink-0 overflow-hidden border border-[var(--border)]">
                      {getPosterUrl(event) ? (
                        <img src={getPosterUrl(event)} alt="" className="w-full h-full object-cover" />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-[var(--text-muted)]">
                          <Calendar size={18} />
                        </div>
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5">
                        <p className="text-[var(--text-primary)] text-xs font-semibold truncate">{event.title}</p>
                        {!isOwned && (
                          <span className="inline-flex items-center gap-1 px-1.5 py-0.2 text-[9px] font-semibold bg-red/10 text-red border border-red/20 rounded-md shrink-0">
                            Created by admin
                          </span>
                        )}
                      </div>
                      <p className="text-[var(--text-secondary)] text-[11px] mt-0.5">{event.registered_count || 0} registered</p>
                    </div>
                    <Button size="sm" variant="primary" onClick={() => navigate(`/organizer/events/${event.id}/scanner`)} leftIcon={<QrCode size={13} />}>
                      Scan
                    </Button>
                  </GlassCard>
                )
              })}
            </div>
          )}
        </div>

        {/* Events Table Container */}
        <div className="space-y-4">
          <h2 className="font-serif text-xl font-bold text-[var(--text-primary)]">My Managed Events</h2>

          {isLoading ? (
            <div className="space-y-3">
              {[1, 2, 3].map(i => <Skeleton key={i} height="60px" />)}
            </div>
          ) : myEvents?.length === 0 ? (
            <EmptyState
              icon={Calendar}
              title="No events created yet"
              description="Start hosting workshops, cultural fests, or sports meets on the student portal."
              action={
                <Button variant="primary" size="sm" onClick={() => navigate('/organizer/events/new')}>
                  Host Event
                </Button>
              }
            />
          ) : (
            <div className="glass-strong rounded-3xl overflow-hidden border border-[var(--glass-border)] shadow-[var(--glass-shadow)]">
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead>
                    <tr className="border-b border-[var(--glass-border)] bg-[var(--bg-card-hover)]/40 text-[var(--text-secondary)] uppercase tracking-wider text-[10px]">
                      <th className="py-3.5 px-4 font-semibold">Event</th>
                      <th className="py-3.5 px-4 font-semibold">Date & Time</th>
                      <th className="py-3.5 px-4 font-semibold">Venue</th>
                      <th className="py-3.5 px-4 font-semibold">Capacity</th>
                      <th className="py-3.5 px-4 font-semibold">Status</th>
                      <th className="py-3.5 px-4 text-right font-semibold">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--glass-border)]">
                    {myEvents.map((event) => (
                      <tr key={event.id} className="hover:bg-[var(--bg-card-hover)] transition-colors">
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-3">
                            <div className="w-9 h-9 rounded-xl bg-[var(--bg-card-hover)] flex-shrink-0 overflow-hidden border border-[var(--border)]">
                              {getPosterUrl(event) ? (
                                <img src={getPosterUrl(event)} alt="" className="w-full h-full object-cover" />
                              ) : (
                                <div className="w-full h-full flex items-center justify-center text-[var(--text-muted)]">
                                  <Calendar size={14} />
                                </div>
                              )}
                            </div>
                            <div>
                              <p className="text-[var(--text-primary)] font-medium truncate max-w-[180px]">{event.title}</p>
                              <span className="text-[10px] text-[var(--text-muted)] capitalize">{event.category}</span>
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-4 text-[var(--text-secondary)] whitespace-nowrap">
                          {formatDateTime(event.start_time)}
                        </td>
                        <td className="py-3 px-4 text-[var(--text-secondary)]">
                          {event.venue?.name || '—'}
                        </td>
                        <td className="py-3 px-4">
                          <span className="text-[var(--text-primary)] font-medium">{event.registered_count}</span>
                          <span className="text-[var(--text-muted)]"> / {event.capacity}</span>
                        </td>
                        <td className="py-3 px-4">
                          <StatusLabel status={event.status} variant="tag" size="sm" />
                        </td>
                        <td className="py-3 px-4 text-right">
                          <div className="flex items-center justify-end gap-1">
                            <button
                              title="Preview"
                              onClick={() => navigate(`/events/${event.id}`)}
                              className="p-1.5 rounded-lg text-[var(--text-secondary)] hover:text-red hover:bg-[var(--bg-card-hover)] transition-colors cursor-pointer"
                            >
                              <Eye size={14} />
                            </button>
                            <button
                              title="Edit"
                              onClick={() => navigate(`/organizer/events/${event.id}/edit`)}
                              className="p-1.5 rounded-lg text-[var(--text-secondary)] hover:text-red hover:bg-[var(--bg-card-hover)] transition-colors cursor-pointer"
                            >
                              <Edit size={14} />
                            </button>
                            <button
                              title="Manage Registrations"
                              onClick={() => setSelectedEventForRegs(event)}
                              className="p-1.5 rounded-lg text-[var(--text-secondary)] hover:text-red hover:bg-[var(--bg-card-hover)] transition-colors cursor-pointer"
                            >
                              <UserCheck size={14} />
                            </button>
                            <button
                              title="QR Scanner"
                              onClick={() => navigate(`/organizer/events/${event.id}/scanner`)}
                              className="p-1.5 rounded-lg text-[var(--text-secondary)] hover:text-red hover:bg-[var(--bg-card-hover)] transition-colors cursor-pointer"
                            >
                              <QrCode size={14} />
                            </button>
                            <button
                              title="Export CSV"
                              onClick={() => exportCSV(event.id)}
                              className="p-1.5 rounded-lg text-[var(--text-secondary)] hover:text-red hover:bg-[var(--bg-card-hover)] transition-colors cursor-pointer"
                            >
                              <Download size={14} />
                            </button>
                            <button
                              title="Delete Event"
                              onClick={() => setEventToDelete(event)}
                              className="p-1.5 rounded-lg text-[var(--text-secondary)] hover:text-red hover:bg-red/10 transition-colors cursor-pointer"
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Registrations Review Modal */}
      <Modal
        isOpen={!!selectedEventForRegs}
        onClose={() => setSelectedEventForRegs(null)}
        title={`Registrations: ${selectedEventForRegs?.title || ''}`}
        size="xl"
      >
        <div className="space-y-4">
          <div className="flex items-center justify-between text-xs text-[var(--text-secondary)] pb-2 border-b border-[var(--border)]">
            <span>Total submissions: {eventRegs?.length || 0}</span>
            <span>Spots: {selectedEventForRegs?.registered_count || 0} / {selectedEventForRegs?.capacity || 0}</span>
          </div>

          {loadingRegs ? (
            <div className="space-y-2 p-2">
              {[1, 2, 3, 4].map(i => (
                <Skeleton key={i} height="40px" className="rounded-xl" />
              ))}
            </div>
          ) : !eventRegs?.length ? (
            <div className="py-8 text-center text-[var(--text-muted)] text-xs">No student registrations submitted yet.</div>
          ) : (
            <div
              className="overflow-x-auto max-h-[50vh] rounded-2xl border border-[var(--glass-border)] bg-[var(--bg-card)] scroll-area table-scrollbar"
              data-scroll-region
              data-lenis-prevent
            >
              <table className="w-full text-xs text-left">
                <thead>
                  <tr className="border-b border-[var(--glass-border)] bg-[var(--bg-card-hover)]/60 text-[var(--text-secondary)]">
                    <th className="py-2.5 px-3">Student</th>
                    <th className="py-2.5 px-3">Roll No</th>
                    <th className="py-2.5 px-3">Dept</th>
                    <th className="py-2.5 px-3">Payment</th>
                    <th className="py-2.5 px-3">Status</th>
                    <th className="py-2.5 px-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--glass-border)]">
                  {eventRegs.map((reg) => (
                    <tr key={reg.id} className="hover:bg-[var(--bg-card-hover)]/40 transition-colors">
                      <td className="py-2.5 px-3">
                        <div className="font-medium text-[var(--text-primary)]">{formatName(reg.name)}</div>
                        <div className="text-[var(--text-muted)] text-[10px]">{reg.email}</div>
                      </td>
                      <td className="py-2.5 px-3 text-[var(--text-secondary)] font-mono">{reg.roll_no || '—'}</td>
                      <td className="py-2.5 px-3 text-[var(--text-secondary)]">{reg.department || '—'}</td>
                      <td className="py-2.5 px-3">
                        <StatusLabel status={reg.payment_status === 'paid' ? 'paid' : (reg.payment_status || 'free')} variant="tag" size="sm" />
                      </td>
                      <td className="py-2.5 px-3">
                        <StatusLabel status={reg.status} variant="tag" size="sm" />
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        {['pending', 'pending_approval'].includes(reg.status) ? (
                          <div className="flex items-center justify-end gap-1.5">
                            <Button
                              size="sm"
                              variant="danger"
                              className="text-xs h-7 px-2"
                              loading={regStatusMutation.isPending}
                              onClick={() => regStatusMutation.mutate({ regId: reg.id, status: 'rejected' })}
                            >
                              Reject
                            </Button>
                            <Button
                              size="sm"
                              variant="primary"
                              className="text-xs h-7 px-2.5"
                              loading={regStatusMutation.isPending}
                              onClick={() => regStatusMutation.mutate({ regId: reg.id, status: 'confirmed' })}
                            >
                              Approve
                            </Button>
                          </div>
                        ) : ['confirmed', 'approved'].includes(reg.status) ? (
                          <button
                            onClick={() => regStatusMutation.mutate({ regId: reg.id, status: 'rejected' })}
                            className="text-red/70 hover:text-red text-xs transition-colors cursor-pointer"
                          >
                            Revoke
                          </button>
                        ) : (
                          <span className="text-muted text-xs">—</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </Modal>

      {/* Delete Confirmation Modal */}
      <Modal
        isOpen={!!eventToDelete}
        onClose={() => setEventToDelete(null)}
        title="Cancel or Delete Event"
        size="sm"
      >
        <div className="space-y-4">
          <div className="p-3.5 rounded-2xl bg-red/15 border border-red/30 flex items-start gap-3">
            <AlertTriangle size={18} className="text-red flex-shrink-0 mt-0.5" />
            <p className="text-xs text-secondary leading-relaxed">
              Are you sure you want to remove <strong className="text-white">"{eventToDelete?.title}"</strong>?
            </p>
          </div>
          <p className="text-[11px] text-muted">
            If registrations already exist, the event is marked cancelled and attendees are notified immediately.
          </p>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="ghost" size="sm" onClick={() => setEventToDelete(null)}>
              Dismiss
            </Button>
            <Button
              variant="danger"
              size="sm"
              loading={deleteMutation.isPending}
              onClick={() => deleteMutation.mutate(eventToDelete.id)}
            >
              Confirm Removal
            </Button>
          </div>
        </div>
      </Modal>
    </Layout>
  )
}
