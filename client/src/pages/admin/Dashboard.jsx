import { useState, useRef, useEffect, useCallback, useMemo } from 'react'
import { Link } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { motion } from 'framer-motion'
import {
  CheckCircle, XCircle, Users, Calendar, TrendingUp,
  Shield, Clock, BarChart3, Plus, Download, CheckSquare, Square, Filter, Search, Edit
} from 'lucide-react'
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell
} from 'recharts'
import toast from 'react-hot-toast'
import Layout from '../../components/layout/Layout'
import StatusLabel from '../../components/ui/StatusLabel'
import Button from '../../components/ui/Button'
import Modal from '../../components/ui/Modal'
import CustomSelect from '../../components/ui/CustomSelect'
import { formatDateTime, getPosterUrl, sanitizeCsvCell, formatName } from '../../lib/utils'
import api from '../../lib/api'

const CHART_COLORS = ['#2563EB', '#3B82F6', '#60A5FA', '#93C5FD', '#1D4ED8']

export default function AdminDashboard() {
  const queryClient = useQueryClient()
  const [selectedEvent, setSelectedEvent] = useState(null)
  const [action, setAction] = useState(null)

  // Registrations filter states
  const [regFilterEvent, setRegFilterEvent] = useState('all')
  const [regFilterStatus, setRegFilterStatus] = useState('all')
  const [regFilterPayment, setRegFilterPayment] = useState('all')
  const [regSearch, setRegSearch] = useState('')
  const [selectedRegIds, setSelectedRegIds] = useState([])
  const [visibleCount, setVisibleCount] = useState(50)
  const scrollerRef = useRef(null)

  // Reset scroll position and visible count when filters change
  useEffect(() => {
    setVisibleCount(50)
    setSelectedRegIds([])
    if (scrollerRef.current) {
      scrollerRef.current.scrollTop = 0
      scrollerRef.current.scrollLeft = 0
    }
  }, [regFilterEvent, regFilterStatus, regFilterPayment, regSearch])

  const { data: stats } = useQuery({
    queryKey: ['admin-stats'],
    queryFn: async () => (await api.get('/api/admin/stats')).data,
  })

  const { data: allEventsList } = useQuery({
    queryKey: ['admin-all-events-dropdown'],
    queryFn: async () => {
      const { data } = await api.get('/api/events?limit=100')
      return data.events || []
    },
  })

  const { data: pendingEvents } = useQuery({
    queryKey: ['admin-pending-events'],
    queryFn: async () => (await api.get('/api/admin/events/pending')).data,
  })

  const { data: analytics } = useQuery({
    queryKey: ['admin-analytics'],
    queryFn: async () => (await api.get('/api/admin/analytics')).data,
  })

  const { data: registrations, isLoading: loadingRegs } = useQuery({
    queryKey: ['admin-registrations', regFilterEvent, regFilterStatus, regFilterPayment, regSearch],
    queryFn: async () => {
      const params = new URLSearchParams()
      if (regFilterEvent !== 'all') params.append('event_id', regFilterEvent)
      if (regFilterStatus !== 'all') params.append('status', regFilterStatus)
      if (regFilterPayment !== 'all') params.append('payment_status', regFilterPayment)
      if (regSearch) params.append('search', regSearch)
      const { data } = await api.get(`/api/admin/registrations?${params.toString()}`)
      return data || []
    },
    refetchInterval: 30000,
  })

  const regApprovalMutation = useMutation({
    mutationFn: ({ regId, status }) =>
      api.patch(`/api/registrations/${regId}/status`, { status }),
    onSuccess: (_, vars) => {
      toast.success(`Registration ${vars.status === 'confirmed' || vars.status === 'approved' ? 'approved' : 'rejected'}.`)
      queryClient.invalidateQueries(['admin-registrations'])
      queryClient.invalidateQueries(['admin-stats'])
      queryClient.invalidateQueries(['admin-analytics'])
    },
    onError: (err) => toast.error(err.response?.data?.message || 'Action failed.'),
  })

  const bulkStatusMutation = useMutation({
    mutationFn: ({ registration_ids, status }) =>
      api.post('/api/admin/registrations/bulk-status', { registration_ids, status }),
    onSuccess: (data, vars) => {
      toast.success(`Bulk updated ${data.data.updated_count} registration(s) to ${vars.status}.`)
      setSelectedRegIds([])
      queryClient.invalidateQueries(['admin-registrations'])
      queryClient.invalidateQueries(['admin-stats'])
    },
    onError: (err) => toast.error(err.response?.data?.message || 'Bulk update failed.'),
  })

  const handleSelectAll = () => {
    if (!registrations) return
    if (selectedRegIds.length === registrations.length) {
      setSelectedRegIds([])
    } else {
      setSelectedRegIds(registrations.map(r => r.id))
    }
  }

  const toggleSelectReg = (id) => {
    setSelectedRegIds(prev =>
      prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]
    )
  }

  const exportAllRegistrationsCSV = () => {
    if (!registrations || !registrations.length) {
      toast.error('No registrations to export.')
      return
    }
    const headers = [
      'Student Name', 'Email', 'Phone', 'Roll No', 'Department', 'Year',
      'College', 'Event', 'Amount', 'Payment Status', 'Refund Status',
      'Registration Status', 'Registered At (IST)', 'Registered At (UTC ISO)'
    ]
    const rows = registrations.map(r => [
      sanitizeCsvCell(formatName(r.name)),
      sanitizeCsvCell(r.email),
      sanitizeCsvCell(r.phone),
      sanitizeCsvCell(r.roll_no),
      sanitizeCsvCell(r.department),
      sanitizeCsvCell(r.year),
      sanitizeCsvCell(r.college_name),
      sanitizeCsvCell(r.event_title),
      sanitizeCsvCell(r.amount || 0),
      sanitizeCsvCell(r.payment_status),
      sanitizeCsvCell(r.refund_status),
      sanitizeCsvCell(r.status),
      sanitizeCsvCell(r.registered_at ? formatDateTime(r.registered_at) : ''),
      sanitizeCsvCell(r.registered_at ? new Date(r.registered_at).toISOString() : ''),
    ])
    const csvContent = [headers.join(','), ...rows.map(e => e.join(','))].join('\n')
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.setAttribute('href', url)
    link.setAttribute('download', `admin-registrations-${Date.now()}.csv`)
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    URL.revokeObjectURL(url)
  }

  const approvalMutation = useMutation({
    mutationFn: ({ eventId, status, reason }) =>
      api.patch(`/api/admin/events/${eventId}/status`, { status, reason }),
    onSuccess: () => {
      toast.success(`Event ${action === 'approve' ? 'approved' : 'rejected'}.`)
      queryClient.invalidateQueries(['admin-pending-events'])
      queryClient.invalidateQueries(['admin-stats'])
      queryClient.invalidateQueries(['events'])
      setSelectedEvent(null)
      setAction(null)
    },
    onError: (err) => toast.error(err.response?.data?.message || 'Action failed.'),
  })

  return (
    <Layout>
      <div className="page-container py-10">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-red/20 border border-red/30 flex items-center justify-center">
              <Shield size={20} className="text-red" />
            </div>
            <div>
              <h1 className="section-heading">Admin Dashboard</h1>
              <span className="red-divider mt-1" />
            </div>
          </div>
          <div className="flex items-center gap-3">
            <Button
              as={Link}
              to="/admin/clubs"
              variant="secondary"
              size="sm"
              className="bg-[var(--bg-card)] border border-[var(--border)] text-[var(--text-primary)] hover:bg-[var(--bg-card-hover)]"
            >
              Manage Clubs
            </Button>
            <Button as={Link} to="/organizer/events/new" leftIcon={<Plus size={16} />} size="sm">
              Create Event
            </Button>
          </div>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-10">
          {[
            { label: 'Total Users', value: stats?.total_users || 0, icon: Users, sub: `${stats?.new_this_week || 0} this week` },
            { label: 'Total Events', value: stats?.total_events || 0, icon: Calendar, sub: `${stats?.pending_events || 0} pending` },
            { label: 'Registrations', value: stats?.total_registrations || 0, icon: TrendingUp, sub: 'all time' },
            { label: 'Pending Approval', value: stats?.pending_events || 0, icon: Clock, sub: 'needs review' },
          ].map((stat, i) => (
            <motion.div
              key={stat.label}
              className="glass-strong glass-interactive rounded-2xl p-5 border border-[var(--glass-border)] shadow-[var(--glass-shadow)]"
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.08 }}
            >
              <stat.icon size={20} className="text-red mb-2" />
              <div className="text-2xl font-serif font-bold text-[var(--text-primary)]">{stat.value}</div>
              <div className="text-[var(--text-secondary)] text-xs mt-0.5">{stat.label}</div>
              <div className="text-[var(--text-muted)] text-xs">{stat.sub}</div>
            </motion.div>
          ))}
        </div>

        <div className="grid lg:grid-cols-3 gap-6 mb-8">
          {/* Events by category bar chart */}
          {analytics?.by_category && (
            <div className="lg:col-span-2 glass-strong rounded-3xl p-6 border border-[var(--glass-border)] shadow-[var(--glass-shadow)]">
              <h2 className="font-serif text-lg font-semibold text-[var(--text-primary)] mb-4 flex items-center gap-2">
                <BarChart3 size={18} className="text-accent" /> Events by Category
              </h2>
              <ResponsiveContainer width="100%" height={220}>
                <BarChart data={analytics.by_category} margin={{ left: -20 }}>
                  <XAxis
                    dataKey="category"
                    tick={{ fill: 'var(--text-secondary)', fontSize: 11 }}
                    axisLine={{ stroke: 'var(--border)' }}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fill: 'var(--text-secondary)', fontSize: 11 }}
                    axisLine={{ stroke: 'var(--border)' }}
                    tickLine={false}
                  />
                  <Tooltip
                    contentStyle={{
                      background: 'var(--bg-card, #FFFFFF)',
                      border: '1px solid var(--border, #E2DCCF)',
                      borderRadius: 12,
                      boxShadow: '0 8px 24px rgba(42,42,42,0.12)',
                    }}
                    labelStyle={{ color: 'var(--text-primary, #2A2A2A)', fontWeight: 600 }}
                    itemStyle={{ color: 'var(--text-primary, #2A2A2A)' }}
                    cursor={{ fill: 'rgba(42, 42, 42, 0.05)' }}
                  />
                  <Bar dataKey="count" fill="var(--accent)" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}

          {/* Registrations by status pie chart */}
          {analytics?.registration_status && (
            <div className="glass-strong rounded-3xl p-6 border border-[var(--glass-border)] shadow-[var(--glass-shadow)]">
              <h2 className="font-serif text-lg font-semibold text-[var(--text-primary)] mb-4">Registration Status</h2>
              <ResponsiveContainer width="100%" height={160}>
                <PieChart>
                  <Pie
                    data={analytics.registration_status}
                    dataKey="count"
                    nameKey="status"
                    cx="50%"
                    cy="50%"
                    outerRadius={60}
                    innerRadius={30}
                  >
                    {analytics.registration_status.map((_, i) => (
                      <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      background: 'var(--bg-card, #FFFFFF)',
                      border: '1px solid var(--border, #E2DCCF)',
                      borderRadius: 12,
                      boxShadow: '0 8px 24px rgba(42,42,42,0.12)',
                    }}
                    itemStyle={{ color: 'var(--text-primary, #2A2A2A)' }}
                  />
                </PieChart>
              </ResponsiveContainer>
              <div className="space-y-1.5 mt-2">
                {analytics.registration_status.map((item, i) => (
                  <div key={item.status} className="flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2">
                      <div className="w-2.5 h-2.5 rounded-full" style={{ background: CHART_COLORS[i % CHART_COLORS.length] }} />
                      <span className="text-[var(--text-secondary)] capitalize">{item.status}</span>
                    </div>
                    <span className="text-[var(--text-primary)] font-medium">{item.count}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Pending Events */}
        <div>
          <h2 className="font-serif text-xl font-semibold text-[var(--text-primary)] mb-4 flex items-center gap-2">
            <Clock size={18} className="text-red" /> Pending Approvals
            {pendingEvents?.length > 0 && (
              <span className="text-xs font-semibold text-[var(--text-secondary)] font-sans">
                ({pendingEvents.length})
              </span>
            )}
          </h2>

          {pendingEvents?.length === 0 ? (
            <div className="glass-strong rounded-3xl p-8 text-center border border-[var(--glass-border)] shadow-[var(--glass-shadow)]">
              <CheckCircle size={32} className="mx-auto mb-3 text-muted" />
              <p className="text-muted text-sm">All events have been reviewed!</p>
            </div>
          ) : (
            <div className="space-y-3">
              {pendingEvents?.map((event, i) => (
                <motion.div
                  key={event.id}
                  className="glass-strong rounded-2xl p-4 flex gap-4 items-start border border-[var(--glass-border)] shadow-sm"
                  initial={{ opacity: 0, x: -16 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: i * 0.05 }}
                >
                  <div className="flex-shrink-0 w-14 h-14 rounded-xl bg-[var(--bg-card-hover)] overflow-hidden">
                    {getPosterUrl(event)
                      ? <img src={getPosterUrl(event)} alt="" className="w-full h-full object-cover" />
                      : <div className="w-full h-full flex items-center justify-center"><Calendar size={20} className="text-muted" /></div>
                    }
                  </div>
                  <div className="flex-1 min-w-0">
                    <h3 className="text-primary font-medium line-clamp-1">{event.title}</h3>
                    <p className="text-muted text-xs line-clamp-1 mt-0.5">{event.description}</p>
                    <div className="flex flex-wrap items-center gap-3 mt-2 text-xs text-muted">
                      <span className="capitalize">{event.category}</span>
                      <span>·</span>
                      <span>{formatDateTime(event.start_time)}</span>
                      <span>·</span>
                      <span>by {event.organizer?.name}</span>
                    </div>
                  </div>
                  <div className="flex gap-2 flex-shrink-0">
                    <Button
                      size="sm"
                      variant="secondary"
                      as={Link}
                      to={`/organizer/events/${event.id}/edit`}
                      leftIcon={<Edit size={14} />}
                    >
                      Edit
                    </Button>
                    <Button
                      size="sm"
                      variant="danger"
                      leftIcon={<XCircle size={14} />}
                      onClick={() => { setSelectedEvent(event); setAction('reject') }}
                    >
                      Reject
                    </Button>
                    <Button
                      size="sm"
                      variant="primary"
                      leftIcon={<CheckCircle size={14} />}
                      onClick={() => { setSelectedEvent(event); setAction('approve') }}
                    >
                      Approve
                    </Button>
                  </div>
                </motion.div>
              ))}
            </div>
          )}
        </div>

        {/* All Registrations Management & Approval Section */}
        <div className="mt-12 card p-6">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
            <div>
              <h2 className="font-serif text-xl font-semibold text-primary flex items-center gap-2">
                <Users size={20} className="text-red" /> Registrations & Approvals
                {registrations?.length > 0 && (
                  <span className="text-xs font-semibold text-[var(--text-secondary)] font-sans">
                    ({registrations.length})
                  </span>
                )}
              </h2>
              <p className="text-xs text-secondary mt-1">
                Filter registrations by event, status, or payment. Approve/reject applications or export CSV.
              </p>
            </div>

            <div className="flex items-center gap-2">
              <Button
                variant="secondary"
                size="sm"
                onClick={exportAllRegistrationsCSV}
                leftIcon={<Download size={14} />}
              >
                Export CSV
              </Button>
            </div>
          </div>

          {/* Filters Bar */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 mb-4 p-4 rounded-2xl glass-strong border border-[var(--glass-border)] shadow-[var(--glass-shadow)]">
            <div>
              <CustomSelect
                label="Event"
                size="sm"
                value={regFilterEvent}
                onChange={(val) => setRegFilterEvent(val)}
                options={[
                  { value: 'all', label: 'All Events' },
                  ...(allEventsList?.map(ev => ({ value: ev.id, label: ev.title })) || [])
                ]}
              />
            </div>

            <div>
              <CustomSelect
                label="Registration Status"
                size="sm"
                value={regFilterStatus}
                onChange={(val) => setRegFilterStatus(val)}
                options={[
                  { value: 'all', label: 'All Statuses' },
                  { value: 'pending_approval', label: 'Pending Approval' },
                  { value: 'approved', label: 'Approved' },
                  { value: 'rejected', label: 'Rejected' },
                  { value: 'cancelled', label: 'Cancelled' },
                  { value: 'waitlisted', label: 'Waitlisted' },
                ]}
              />
            </div>

            <div>
              <CustomSelect
                label="Payment Status"
                size="sm"
                value={regFilterPayment}
                onChange={(val) => setRegFilterPayment(val)}
                options={[
                  { value: 'all', label: 'All Payments' },
                  { value: 'free', label: 'Free' },
                  { value: 'paid', label: 'Paid' },
                  { value: 'unpaid', label: 'Unpaid' },
                  { value: 'failed', label: 'Failed' },
                ]}
              />
            </div>

            <div>
              <label className="text-[11px] font-medium text-secondary block mb-1">Search Student / Roll No</label>
              <div className="relative">
                <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
                <input
                  type="text"
                  placeholder="Name, email, roll no..."
                  className="input-base text-xs py-2 pl-9"
                  value={regSearch}
                  onChange={(e) => setRegSearch(e.target.value)}
                />
              </div>
            </div>
          </div>

          {/* Showing count indicator under filter bar */}
          <div className="flex items-center justify-between text-xs text-[var(--text-muted)] mb-3 px-1">
            <span>
              Showing {registrations ? Math.min(registrations.length, visibleCount) : 0} of {registrations?.length || 0} registrations
            </span>
            {(regFilterEvent !== 'all' || regFilterStatus !== 'all' || regFilterPayment !== 'all' || regSearch) && (
              <button
                type="button"
                onClick={() => {
                  setRegFilterEvent('all')
                  setRegFilterStatus('all')
                  setRegFilterPayment('all')
                  setRegSearch('')
                }}
                className="text-red hover:underline text-xs font-medium cursor-pointer"
              >
                Clear all filters
              </button>
            )}
          </div>

          {/* Registrations Table Container */}
          <div className="admin-table-container rounded-3xl overflow-hidden relative shadow-sm">
            {/* Scrollable table area: native wheel/trackpad scrolling enabled with data-lenis-prevent */}
            <div
              ref={scrollerRef}
              tabIndex={0}
              role="region"
              aria-label="Registrations table"
              data-lenis-prevent
              data-lenis-prevent-wheel
              data-lenis-prevent-touch
              className="reg-scroller table-scrollbar outline-none focus-visible:ring-2 focus-visible:ring-red focus-visible:ring-inset"
              style={{
                maxHeight: 'min(560px, 70vh)',
                overscrollBehavior: 'auto',
                overflowY: 'auto',
              }}
            >
              {loadingRegs ? (
                /* Skeleton rows keeping fixed height area so layout never jumps */
                <table className="w-full text-xs text-left border-collapse table-fixed min-w-[900px] md:min-w-full">
                  <colgroup>
                    <col style={{ width: '44px' }} />
                    <col style={{ width: '24%' }} />
                    <col style={{ width: '22%' }} />
                    <col style={{ width: '18%' }} />
                    <col style={{ width: '12%' }} />
                    <col style={{ width: '12%' }} />
                    <col style={{ width: '12%' }} />
                  </colgroup>
                  <thead>
                    <tr className="admin-table-header sticky top-0 z-20 h-11 text-secondary">
                      <th scope="col" className="px-3 text-center w-[44px]">#</th>
                      <th scope="col" className="px-3">Student</th>
                      <th scope="col" className="px-3">Academic</th>
                      <th scope="col" className="px-3">Event</th>
                      <th scope="col" className="px-3">Payment</th>
                      <th scope="col" className="px-3">Status</th>
                      <th scope="col" className="px-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {[1, 2, 3, 4, 5, 6].map((idx) => (
                      <tr key={idx} className="admin-table-row animate-pulse">
                        <td className="px-3 text-center"><div className="w-4 h-4 bg-[var(--border)] rounded mx-auto" /></td>
                        <td className="px-3"><div className="w-28 h-3.5 bg-[var(--border)] rounded mb-1" /><div className="w-20 h-2.5 bg-[var(--border)]/60 rounded" /></td>
                        <td className="px-3"><div className="w-28 h-3 bg-[var(--border)] rounded mb-1" /><div className="w-20 h-2.5 bg-[var(--border)]/60 rounded" /></td>
                        <td className="px-3"><div className="w-24 h-3.5 bg-[var(--border)] rounded mb-1" /><div className="w-16 h-2.5 bg-[var(--border)]/60 rounded" /></td>
                        <td className="px-3"><div className="w-16 h-4 bg-[var(--border)] rounded" /></td>
                        <td className="px-3"><div className="w-16 h-4 bg-[var(--border)] rounded" /></td>
                        <td className="px-3 text-right"><div className="w-16 h-6 bg-[var(--border)] rounded ml-auto" /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : !registrations?.length ? (
                /* Empty state inside scroller: shrinks to fit, with clear button */
                <div className="py-12 px-6 text-center text-muted flex flex-col items-center justify-center">
                  <CheckCircle size={32} className="mx-auto mb-2 text-muted" />
                  <p className="text-sm font-medium text-[var(--text-primary)]">No registrations match these filters</p>
                  <p className="text-xs text-[var(--text-secondary)] mt-1">Try selecting a different event, status, or search term.</p>
                  <button
                    type="button"
                    onClick={() => {
                      setRegFilterEvent('all')
                      setRegFilterStatus('all')
                      setRegFilterPayment('all')
                      setRegSearch('')
                    }}
                    className="mt-3 text-xs text-red font-semibold hover:underline cursor-pointer"
                  >
                    Clear filters
                  </button>
                </div>
              ) : (
                <table className="w-full text-xs text-left border-collapse table-fixed min-w-[900px] md:min-w-full">
                  <colgroup>
                    <col style={{ width: '44px' }} />
                    <col style={{ width: '24%' }} />
                    <col style={{ width: '22%' }} />
                    <col style={{ width: '18%' }} />
                    <col style={{ width: '12%' }} />
                    <col style={{ width: '12%' }} />
                    <col style={{ width: '12%' }} />
                  </colgroup>
                  <thead>
                    <tr className="admin-table-header sticky top-0 z-20 h-11 text-secondary font-medium">
                      <th
                        scope="col"
                        className="px-3 text-center admin-table-sticky-col w-[44px]"
                      >
                        <button
                          type="button"
                          onClick={handleSelectAll}
                          className="text-secondary hover:text-primary cursor-pointer flex items-center justify-center mx-auto focus-visible:ring-1 focus-visible:ring-red"
                          aria-label={selectedRegIds.length === registrations.length ? 'Deselect all rows' : 'Select all rows'}
                        >
                          {selectedRegIds.length > 0 && selectedRegIds.length === registrations.length ? (
                            <CheckSquare size={16} className="text-red" />
                          ) : (
                            <Square size={16} />
                          )}
                        </button>
                      </th>
                      <th scope="col" className="px-3">Student</th>
                      <th scope="col" className="px-3">Academic</th>
                      <th scope="col" className="px-3">Event</th>
                      <th scope="col" className="px-3 whitespace-nowrap">Payment</th>
                      <th scope="col" className="px-3 whitespace-nowrap">Status</th>
                      <th scope="col" className="px-3 text-right whitespace-nowrap">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {registrations.slice(0, visibleCount).map((reg) => {
                      const isSelected = selectedRegIds.includes(reg.id)

                      // Academic Line 1: Roll No · Dept · Year
                      const academicParts = [
                        reg.roll_no || null,
                        reg.department || null,
                        reg.year ? `Year ${reg.year}` : null
                      ].filter(Boolean)
                      const academicLine1 = academicParts.length > 0 ? academicParts.join(' · ') : '—'
                      const collegeLine2 = reg.college_name || 'Campus'

                      // Student hover note & phone
                      const tooltipParts = [
                        reg.name,
                        reg.email,
                        reg.phone ? `Phone: ${reg.phone}` : null,
                        reg.remarks ? `Note: "${reg.remarks}"` : null
                      ].filter(Boolean)
                      const studentTooltip = tooltipParts.join('\n')

                      // Formatted Payment: single line, nowrap
                      let paymentText = 'Free'
                      if (reg.payment_status === 'paid') {
                        const amt = Number(reg.amount) > 0 ? ` · ₹${Number(reg.amount).toFixed(2)}` : ''
                        paymentText = `Paid${amt}`
                      } else if (reg.payment_status === 'unpaid') {
                        paymentText = 'Unpaid'
                      } else if (reg.payment_status === 'failed') {
                        paymentText = 'Failed'
                      }

                      return (
                        <tr
                          key={reg.id}
                          className={`admin-table-row group ${
                            isSelected ? '!bg-red/5 dark:!bg-red/10' : ''
                          }`}
                        >
                          {/* Checkbox */}
                          <td className="px-3 text-center admin-table-sticky-col align-middle">
                            <button
                              type="button"
                              onClick={() => toggleSelectReg(reg.id)}
                              className="text-secondary hover:text-primary cursor-pointer flex items-center justify-center mx-auto focus-visible:ring-1 focus-visible:ring-red"
                              aria-label={`Select registration for ${reg.name}`}
                            >
                              {isSelected ? (
                                <CheckSquare size={16} className="text-red" />
                              ) : (
                                <Square size={16} />
                              )}
                            </button>
                          </td>

                          {/* Student: name and email only. Phone and note on hover / tooltip */}
                          <td className="px-3 align-middle" title={studentTooltip}>
                            <div className="flex flex-col justify-center min-w-0 pr-2">
                              <div className="font-medium text-[var(--text-primary)] truncate leading-tight">
                                {formatName(reg.name)}
                              </div>
                              <div className="text-[var(--text-secondary)] text-[11px] truncate leading-tight mt-0.5">
                                {reg.email}
                              </div>
                              {/* Phone / Note shown on row hover without jumping */}
                              {(reg.phone || reg.remarks) && (
                                <div className="hidden group-hover:block text-[10px] text-muted truncate mt-0.5">
                                  {reg.phone ? `📞 ${reg.phone}` : ''} {reg.remarks ? `• "${reg.remarks}"` : ''}
                                </div>
                              )}
                            </div>
                          </td>

                          {/* Academic: line 1 "12345 · CS · Year 2", line 2 college */}
                          <td className="px-3 align-middle" title={`${academicLine1}\n${collegeLine2}`}>
                            <div className="flex flex-col justify-center min-w-0 pr-2">
                              <div className="text-[var(--text-primary)] font-mono text-[11px] truncate leading-tight">
                                {academicLine1}
                              </div>
                              <div className="text-[var(--text-secondary)] text-[11px] truncate leading-tight mt-0.5">
                                {collegeLine2}
                              </div>
                            </div>
                          </td>

                          {/* Event: title, then date & time */}
                          <td className="px-3 align-middle" title={reg.event_title}>
                            <div className="flex flex-col justify-center min-w-0 pr-2">
                              <div className="text-[var(--text-primary)] font-medium truncate leading-tight">
                                {reg.event_title}
                              </div>
                              <div className="text-[var(--text-secondary)] text-[10px] truncate leading-tight mt-0.5">
                                {reg.registered_at ? formatDateTime(reg.registered_at) : '—'}
                              </div>
                            </div>
                          </td>

                          {/* Payment: single line, nowrap */}
                          <td className="px-3 align-middle whitespace-nowrap">
                            <span
                              className={`inline-block font-mono text-[11px] font-medium ${
                                reg.payment_status === 'paid'
                                  ? 'text-emerald-600 dark:text-emerald-400'
                                  : reg.payment_status === 'failed'
                                  ? 'text-red'
                                  : 'text-[var(--text-secondary)]'
                              }`}
                            >
                              {paymentText}
                            </span>
                          </td>

                          {/* Status: single line, nowrap, never clipped */}
                          <td className="px-3 align-middle whitespace-nowrap">
                            <StatusLabel status={reg.status} variant="tag" size="sm" />
                          </td>

                          {/* Actions: nowrap text buttons */}
                          <td className="px-3 align-middle text-right whitespace-nowrap">
                            <div className="flex items-center justify-end gap-2">
                              {['pending_approval', 'pending'].includes(reg.status) ? (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => regApprovalMutation.mutate({ regId: reg.id, status: 'rejected' })}
                                    disabled={regApprovalMutation.isPending}
                                    className="text-red hover:underline text-xs font-semibold cursor-pointer py-1 px-1 rounded focus-visible:ring-1 focus-visible:ring-red"
                                  >
                                    Reject
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => regApprovalMutation.mutate({ regId: reg.id, status: 'approved' })}
                                    disabled={regApprovalMutation.isPending}
                                    className="text-emerald-600 dark:text-emerald-400 hover:underline text-xs font-semibold cursor-pointer py-1 px-1 rounded focus-visible:ring-1 focus-visible:ring-red"
                                  >
                                    Approve
                                  </button>
                                </>
                              ) : reg.status === 'approved' || reg.status === 'confirmed' ? (
                                <button
                                  type="button"
                                  onClick={() => regApprovalMutation.mutate({ regId: reg.id, status: 'rejected' })}
                                  disabled={regApprovalMutation.isPending}
                                  className="text-red hover:underline text-xs font-medium cursor-pointer py-1 px-1 rounded focus-visible:ring-1 focus-visible:ring-red"
                                >
                                  Revoke
                                </button>
                              ) : reg.status === 'rejected' ? (
                                <button
                                  type="button"
                                  onClick={() => regApprovalMutation.mutate({ regId: reg.id, status: 'approved' })}
                                  disabled={regApprovalMutation.isPending}
                                  className="text-secondary hover:text-primary hover:underline text-xs font-medium cursor-pointer py-1 px-1 rounded focus-visible:ring-1 focus-visible:ring-red"
                                >
                                  Re-approve
                                </button>
                              ) : (
                                <span className="text-muted text-xs">—</span>
                              )}
                            </div>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              )}

              {/* Load More Button inside scroller for 100+ rows */}
              {registrations && visibleCount < registrations.length && (
                <div className="p-3 text-center border-t border-[var(--border)] bg-[var(--bg-card)]/50">
                  <Button
                    size="sm"
                    variant="secondary"
                    className="text-xs h-8 px-4"
                    onClick={() => setVisibleCount(prev => prev + 50)}
                  >
                    Load more ({registrations.length - visibleCount} remaining)
                  </Button>
                </div>
              )}
            </div>

            {/* Sticky Bulk Actions Bar at bottom of scroller container (if rows selected) */}
            {selectedRegIds.length > 0 && (
              <div className="sticky bottom-0 left-0 right-0 z-40 flex items-center justify-between p-3 bg-red/10 backdrop-blur-md border-t border-red/30 shadow-lg">
                <span className="text-xs text-primary font-medium">
                  {selectedRegIds.length} registration(s) selected
                </span>
                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    variant="danger"
                    className="text-xs h-8"
                    loading={bulkStatusMutation.isPending}
                    onClick={() => bulkStatusMutation.mutate({ registration_ids: selectedRegIds, status: 'rejected' })}
                  >
                    Bulk Reject
                  </Button>
                  <Button
                    size="sm"
                    variant="primary"
                    className="text-xs h-8"
                    loading={bulkStatusMutation.isPending}
                    onClick={() => bulkStatusMutation.mutate({ registration_ids: selectedRegIds, status: 'approved' })}
                  >
                    Bulk Approve
                  </Button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Admin nav shortcuts */}
        <div className="grid sm:grid-cols-3 gap-4 mt-8">
          {[
            { label: 'Create Event', desc: 'Publish an event directly as admin', to: '/organizer/events/new', icon: Plus },
            { label: 'Manage Users', desc: 'View and change user roles', to: '/admin/users', icon: Users },
            { label: 'Manage Clubs', desc: 'Add, edit or remove clubs', to: '/admin/clubs', icon: Calendar },
          ].map(item => (
            <Link key={item.to} to={item.to} className="card p-5 group hover:border-red/20 flex items-center gap-4">
              <div className="w-10 h-10 rounded-xl bg-red/10 flex items-center justify-center group-hover:bg-red/20 transition-colors">
                <item.icon size={18} className="text-red" />
              </div>
              <div>
                <p className="text-primary font-medium">{item.label}</p>
                <p className="text-muted text-xs mt-0.5">{item.desc}</p>
              </div>
            </Link>
          ))}
        </div>
      </div>

      {/* Approval/Rejection Modal */}
      <Modal
        isOpen={!!selectedEvent && !!action}
        onClose={() => { setSelectedEvent(null); setAction(null) }}
        title={action === 'approve' ? 'Approve Event' : 'Reject Event'}
        footer={
          <>
            <Button variant="ghost" onClick={() => { setSelectedEvent(null); setAction(null) }}>
              Cancel
            </Button>
            <Button
              variant={action === 'approve' ? 'primary' : 'danger'}
              loading={approvalMutation.isPending}
              onClick={() => approvalMutation.mutate({
                eventId: selectedEvent.id,
                status: action === 'approve' ? 'approved' : 'rejected',
              })}
            >
              {action === 'approve' ? 'Approve' : 'Reject'}
            </Button>
          </>
        }
      >
        <p className="text-secondary text-sm">
          {action === 'approve'
            ? `Approve "${selectedEvent?.title}"? It will become publicly visible and open for registration.`
            : `Reject "${selectedEvent?.title}"? The organizer will be notified.`
          }
        </p>
      </Modal>
    </Layout>
  )
}
