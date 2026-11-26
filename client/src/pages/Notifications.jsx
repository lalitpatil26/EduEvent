import { useState, useEffect, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Bell, CheckCheck, Trash2, Calendar, CheckCircle2,
  XCircle, Clock, Info, AlertTriangle, ArrowRight, Check, X
} from 'lucide-react'
import toast from 'react-hot-toast'
import { useAuth } from '../context/AuthContext'
import Button from '../components/ui/Button'
import Skeleton from '../components/ui/Skeleton'
import { cn } from '../lib/utils'
import { formatEventTime } from '../lib/dateUtils'
import api from '../lib/api'

function formatFullTime(dateStr) {
  return formatEventTime(dateStr)
}

function getNotificationIcon(type) {
  switch (type) {
    case 'registration_approved':
    case 'event_approved':
    case 'checkin_success':
      return <CheckCircle2 size={16} className="text-[#5FBF8F]" />
    case 'registration_rejected':
    case 'event_rejected':
    case 'event_cancelled':
    case 'registration_cancelled':
      return <XCircle size={16} className="text-[#E5534B]" />
    case 'event_reminder':
      return <Clock size={16} className="text-[#E0A84F]" />
    case 'event_updated':
    case 'event_pending':
    case 'registration_pending':
    case 'registration_new':
    default:
      return <Info size={16} className="text-accent" />
  }
}

export default function Notifications() {
  const { profile } = useAuth()
  const navigate = useNavigate()
  const [filter, setFilter] = useState('all') // 'all' | 'unread'
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadingMore, setLoadingMore] = useState(false)
  const [cursor, setCursor] = useState(null)
  const [hasMore, setHasMore] = useState(false)
  const [actionLoadingId, setActionLoadingId] = useState(null)

  const fetchPage = useCallback(async (isInitial = false, currentCursor = null) => {
    if (isInitial) {
      setLoading(true)
    } else {
      setLoadingMore(true)
    }

    try {
      const params = new URLSearchParams()
      params.set('limit', '20')
      if (filter === 'unread') params.set('unread', 'true')
      if (currentCursor) params.set('cursor', currentCursor)

      const { data } = await api.get(`/api/notifications?${params.toString()}`)
      const newItems = data?.items || []

      if (isInitial) {
        setItems(newItems)
      } else {
        setItems(prev => [...prev, ...newItems])
      }

      setCursor(data?.nextCursor || null)
      setHasMore(Boolean(data?.hasMore))
    } catch (err) {
      toast.error('Failed to load notifications')
    } finally {
      setLoading(false)
      setLoadingMore(false)
    }
  }, [filter])

  useEffect(() => {
    fetchPage(true, null)
  }, [fetchPage])

  const handleMarkAsRead = async (id, e) => {
    if (e) e.stopPropagation()
    try {
      await api.patch(`/api/notifications/${id}/read`)
      setItems(prev => prev.map(n => n.id === id ? { ...n, is_read: true } : n))
    } catch {
      toast.error('Failed to mark as read')
    }
  }

  const handleMarkAllRead = async () => {
    try {
      await api.patch('/api/notifications/read-all')
      setItems(prev => prev.map(n => ({ ...n, is_read: true })))
      toast.success('All marked as read')
    } catch {
      toast.error('Failed to mark all as read')
    }
  }

  const handleDelete = async (id, e) => {
    if (e) e.stopPropagation()
    try {
      await api.delete(`/api/notifications/${id}`)
      setItems(prev => prev.filter(n => n.id !== id))
      toast.success('Notification removed')
    } catch {
      toast.error('Failed to delete notification')
    }
  }

  const handleRowClick = async (notif) => {
    if (!notif.is_read) {
      try {
        await api.patch(`/api/notifications/${notif.id}/read`)
        setItems(prev => prev.map(n => n.id === notif.id ? { ...n, is_read: true } : n))
      } catch {
        // silently ignore
      }
    }
    if (notif.link) {
      navigate(notif.link)
    }
  }

  // Quick action for admin pending approvals
  const handleAdminAction = async (notif, action, e) => {
    if (e) e.stopPropagation()
    setActionLoadingId(notif.id)
    try {
      if (notif.type === 'event_pending' && notif.entity_id) {
        await api.patch(`/api/admin/events/${notif.entity_id}/status`, {
          status: action === 'approve' ? 'approved' : 'rejected',
        })
        toast.success(`Event ${action === 'approve' ? 'approved' : 'rejected'}`)
      } else if (notif.type === 'registration_pending' && notif.entity_id) {
        await api.patch(`/api/registrations/${notif.entity_id}/status`, {
          status: action === 'approve' ? 'approved' : 'rejected',
        })
        toast.success(`Registration ${action === 'approve' ? 'approved' : 'rejected'}`)
      }
      // Mark notification as read
      await api.patch(`/api/notifications/${notif.id}/read`)
      setItems(prev => prev.map(n => n.id === notif.id ? { ...n, is_read: true } : n))
    } catch (err) {
      toast.error(err.response?.data?.message || `Failed to ${action}`)
    } finally {
      setActionLoadingId(null)
    }
  }

  const unreadCount = items.filter(n => !n.is_read).length

  return (
    <div className="min-h-screen pt-24 pb-16 page-container">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--text-primary)] flex items-center gap-2.5">
            <Bell size={24} className="text-accent" />
            Notifications
          </h1>
          <p className="text-xs sm:text-sm text-[var(--text-secondary)] mt-1">
            Stay updated with your events, passes, registrations, and administrative tasks.
          </p>
        </div>

        {items.length > 0 && (
          <Button
            variant="ghost"
            size="sm"
            onClick={handleMarkAllRead}
            className="self-start sm:self-auto flex items-center gap-1.5 text-xs text-[var(--text-secondary)] hover:text-red border border-[var(--glass-border)]"
          >
            <CheckCheck size={14} /> Mark all as read
          </Button>
        )}
      </div>

      {/* Tabs Filter */}
      <div className="flex items-center gap-2 mb-6 border-b border-[var(--glass-border)] pb-3">
        <button
          onClick={() => setFilter('all')}
          className={cn(
            'px-4 py-1.5 rounded-full text-xs font-medium transition-all select-none',
            filter === 'all'
              ? 'bg-accent text-white shadow-sm'
              : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-card-hover)]'
          )}
        >
          All
        </button>
        <button
          onClick={() => setFilter('unread')}
          className={cn(
            'px-4 py-1.5 rounded-full text-xs font-medium transition-all flex items-center gap-1.5 select-none',
            filter === 'unread'
              ? 'bg-accent text-white shadow-sm'
              : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-card-hover)]'
          )}
        >
          Unread
          {unreadCount > 0 && (
            <span className={cn(
              'px-1.5 py-0.2 rounded-full text-[10px] font-bold',
              filter === 'unread' ? 'bg-white/20 text-white' : 'bg-accent text-white'
            )}>
              {unreadCount}
            </span>
          )}
        </button>
      </div>

      {/* Content */}
      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="rounded-2xl glass-strong border border-[var(--glass-border)] p-4 flex items-start gap-3">
              <Skeleton variant="avatar" width="36px" height="36px" className="rounded-xl mt-0.5" />
              <div className="flex-1 space-y-2">
                <Skeleton variant="title" width="45%" height="16px" />
                <Skeleton variant="line" width="85%" height="12px" />
                <Skeleton variant="line" width="25%" height="10px" className="opacity-60" />
              </div>
            </div>
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-3xl glass-strong border border-[var(--glass-border)] p-12 text-center flex flex-col items-center justify-center shadow-[var(--glass-shadow)]">
          <div className="w-14 h-14 rounded-full bg-red/10 border border-red/20 flex items-center justify-center text-red mb-4">
            <CheckCheck size={26} />
          </div>
          <h3 className="text-base font-semibold text-[var(--text-primary)]">You're all caught up!</h3>
          <p className="text-xs text-[var(--text-secondary)] mt-1 max-w-sm">
            {filter === 'unread' ? 'You have no unread notifications.' : 'No notifications found at this time.'}
          </p>
        </div>
      ) : (
        <div className="space-y-2.5">
          <AnimatePresence initial={false}>
            {items.map((notif) => {
              const isAdminPending = profile?.role === 'admin' && (notif.type === 'event_pending' || notif.type === 'registration_pending')
              const isActionLoading = actionLoadingId === notif.id

              return (
                <motion.div
                  key={notif.id}
                  layout
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.95 }}
                  transition={{ duration: 0.15 }}
                  onClick={() => handleRowClick(notif)}
                  className={cn(
                    'group relative rounded-2xl p-4 glass-strong border border-[var(--glass-border)] shadow-[var(--glass-shadow)] transition-all cursor-pointer flex items-start gap-3.5',
                    !notif.is_read ? 'bg-red/[0.04] border-red/30' : 'hover:bg-[var(--bg-card-hover)]'
                  )}
                >
                  {/* Leading Icon */}
                  <div className="w-8 h-8 rounded-xl bg-[var(--bg-card)] border border-[var(--glass-border)] flex items-center justify-center flex-shrink-0 mt-0.5">
                    {getNotificationIcon(notif.type)}
                  </div>

                  {/* Body & Meta */}
                  <div className="flex-1 min-w-0 pr-16 sm:pr-24">
                    <div className="flex flex-wrap items-center gap-2">
                      <h4 className={cn(
                        'text-xs sm:text-sm text-[var(--text-primary)] leading-tight',
                        !notif.is_read ? 'font-bold' : 'font-medium'
                      )}>
                        {notif.title}
                      </h4>
                      {!notif.is_read && (
                        <span className="w-2 h-2 rounded-full bg-accent inline-block" />
                      )}
                    </div>

                    <p className="text-xs text-[var(--text-secondary)] mt-1 leading-relaxed">
                      {notif.body}
                    </p>

                    <div className="flex items-center gap-3 mt-2 text-[10px] text-[var(--text-muted)]">
                      <span>{formatFullTime(notif.created_at)}</span>
                      {notif.link && (
                        <span className="text-red font-medium inline-flex items-center gap-0.5 group-hover:underline">
                          View details <ArrowRight size={10} />
                        </span>
                      )}
                    </div>

                    {/* Admin Quick Action Buttons */}
                    {isAdminPending && (
                      <div className="flex items-center gap-2 mt-3 pt-2 border-t border-[var(--glass-border)]">
                        <button
                          disabled={isActionLoading}
                          onClick={(e) => handleAdminAction(notif, 'approve', e)}
                          className="px-2.5 py-1 rounded-lg bg-[#1F8A5B] hover:bg-[#186f49] text-white text-[11px] font-semibold flex items-center gap-1 transition-colors cursor-pointer shadow-sm disabled:opacity-50"
                        >
                          <Check size={12} /> Approve
                        </button>
                        <button
                          disabled={isActionLoading}
                          onClick={(e) => handleAdminAction(notif, 'reject', e)}
                          className="px-2.5 py-1 rounded-lg bg-[#E5534B] hover:bg-[#c93f38] text-white text-[11px] font-semibold flex items-center gap-1 transition-colors cursor-pointer shadow-sm disabled:opacity-50"
                        >
                          <X size={12} /> Reject
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Trailing Actions */}
                  <div className="absolute right-3 top-3.5 flex items-center gap-1 opacity-80 sm:opacity-0 group-hover:opacity-100 transition-opacity">
                    {!notif.is_read && (
                      <button
                        title="Mark as read"
                        onClick={(e) => handleMarkAsRead(notif.id, e)}
                        className="p-1.5 rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-card)] transition-colors cursor-pointer"
                      >
                        <CheckCheck size={14} />
                      </button>
                    )}
                    <button
                      title="Delete notification"
                      onClick={(e) => handleDelete(notif.id, e)}
                      className="p-1.5 rounded-lg text-[var(--text-secondary)] hover:text-red hover:bg-[var(--bg-card)] transition-colors cursor-pointer"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </motion.div>
              )
            })}
          </AnimatePresence>

          {/* Load More Button */}
          {hasMore && (
            <div className="text-center pt-6">
              <Button
                variant="secondary"
                size="sm"
                disabled={loadingMore}
                onClick={() => fetchPage(false, cursor)}
                className="text-xs px-6"
              >
                {loadingMore ? 'Loading more...' : 'Load more'}
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

