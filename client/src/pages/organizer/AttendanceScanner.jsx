import { useState, useRef, useEffect, useMemo, useCallback } from 'react'
import { useParams, Link, useNavigate } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { motion, AnimatePresence } from 'framer-motion'
import { QrCode, CheckCircle, AlertCircle, Camera, CameraOff, ArrowLeft, RefreshCw, ChevronDown, Download, Lock, Check } from 'lucide-react'
import { Html5Qrcode } from 'html5-qrcode'
import toast from 'react-hot-toast'
import Layout from '../../components/layout/Layout'
import Button from '../../components/ui/Button'
import Input from '../../components/ui/Input'
import CustomSelect from '../../components/ui/CustomSelect'
import StatusLabel from '../../components/ui/StatusLabel'
import Skeleton from '../../components/ui/Skeleton'
import { useAuth } from '../../context/AuthContext'
import api from '../../lib/api'
import { formatDateTime, formatVenue, formatName } from '../../lib/utils'
import { formatEventTime, formatKolkataTime } from '../../lib/dateUtils'

// Early check-in window and default duration constants (matching server rules)
const EARLY_CHECKIN_MINUTES = 30
const DEFAULT_EVENT_DURATION_HOURS = 3

export default function AttendanceScanner() {
  const { id } = useParams()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { profile } = useAuth()
  const [qrInput, setQrInput] = useState('')
  const [lastResult, setLastResult] = useState(null)
  const [isCameraActive, setIsCameraActive] = useState(false)
  const [cameraError, setCameraError] = useState(null)
  const [currentTime, setCurrentTime] = useState(() => Date.now())
  const [isExporting, setIsExporting] = useState(false)
  const inputRef = useRef(null)
  const scannerRef = useRef(null)
  const isProcessingRef = useRef(false)

  // Query scannable events for switcher
  const { data: scannableEvents } = useQuery({
    queryKey: ['scannable-events'],
    queryFn: async () => (await api.get('/api/events/scannable')).data,
  })

  const { data: event, isLoading: isEventLoading } = useQuery({
    queryKey: ['event', id],
    queryFn: async () => (await api.get(`/api/events/${id}`)).data,
  })

  const { data: attendance } = useQuery({
    queryKey: ['attendance', id],
    queryFn: async () => (await api.get(`/api/events/${id}/attendance`)).data,
    refetchInterval: 5000,
  })

  // Live timer tick every 30 seconds for live countdown and window unlocking
  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(Date.now())
    }, 30000)
    return () => clearInterval(timer)
  }, [])

  // Calculate event scan window state
  const windowState = useMemo(() => {
    if (!event) return { status: 'loading', opensAt: null, endsAt: null, countdown: '' }

    // Admins bypass time restrictions
    const isAdmin = profile?.role === 'admin'

    const startUtc = new Date(event.start_time).getTime()
    const endUtc = event.end_time
      ? new Date(event.end_time).getTime()
      : startUtc + (DEFAULT_EVENT_DURATION_HOURS * 60 * 60 * 1000)
    const opensAtUtc = event.opens_at ? new Date(event.opens_at).getTime() : startUtc - (EARLY_CHECKIN_MINUTES * 60 * 1000)
    const formattedOpensAt = formatEventTime(opensAtUtc)
    const formattedOpensAtTimeOnly = formatKolkataTime(opensAtUtc)
    const formattedStartTime = formatEventTime(startUtc)

    // Check if user has permission to manage attendance for this event
    const canManage = profile?.role === 'admin' || (
      profile?.role === 'organizer' && (
        event.organizer_id === profile?.id ||
        (event.status === 'approved' && event.status !== 'cancelled')
      )
    )

    if (currentTime < opensAtUtc) {
      const diffMs = opensAtUtc - currentTime
      const totalMins = Math.ceil(diffMs / (60 * 1000))
      const hours = Math.floor(totalMins / 60)
      const mins = totalMins % 60
      let countdown = ''
      if (hours > 0) {
        countdown = `Opens in ${hours}h ${mins}m`
      } else {
        countdown = `Opens in ${mins}m`
      }

      return {
        status: isAdmin ? 'open' : 'not_started',
        isAdminOverride: isAdmin,
        opensAt: formattedOpensAt,
        opensAtTimeOnly: formattedOpensAtTimeOnly,
        startTime: formattedStartTime,
        rawOpensAt: opensAtUtc,
        endsAt: endUtc,
        countdown,
        canManage,
      }
    }

    if (currentTime > endUtc) {
      return {
        status: isAdmin ? 'open' : 'ended',
        isAdminOverride: isAdmin,
        opensAt: formattedOpensAt,
        rawOpensAt: opensAtUtc,
        endsAt: endUtc,
        countdown: '',
        canManage,
      }
    }

    return {
      status: 'open',
      isAdminOverride: false,
      opensAt: formattedOpensAt,
      rawOpensAt: opensAtUtc,
      endsAt: endUtc,
      countdown: '',
      canManage,
    }
  }, [event, currentTime, profile?.role, profile?.id])

  // Stop camera automatically if event ends while camera is running
  useEffect(() => {
    if (windowState.status === 'ended' && isCameraActive) {
      if (scannerRef.current && scannerRef.current.isScanning) {
        scannerRef.current.stop().catch(() => {})
      }
      setIsCameraActive(false)
    }
  }, [windowState.status, isCameraActive])

  const checkInMutation = useMutation({
    mutationFn: (qrCode) => api.post(`/api/events/${id}/checkin`, { qr_code: qrCode }),
    onSuccess: (res) => {
      setLastResult({
        success: true,
        name: formatName(res.data.user_name) || 'Attendee',
        event: res.data.event_title || event?.title,
        time: res.data.scanned_at || new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      })
      queryClient.invalidateQueries(['attendance', id])
      queryClient.invalidateQueries(['event', id])
      setQrInput('')
      setTimeout(() => {
        isProcessingRef.current = false
      }, 1500)
      inputRef.current?.focus()
    },
    onError: (err) => {
      const errData = err.response?.data
      setLastResult({
        success: false,
        message: errData?.message || 'Check-in failed.',
        name: formatName(errData?.user_name),
        event: errData?.event_title,
        time: errData?.checkin_time,
      })
      setQrInput('')
      setTimeout(() => {
        isProcessingRef.current = false
      }, 2000)
      inputRef.current?.focus()
    },
  })

  const handleScanCode = (code) => {
    if (!code || isProcessingRef.current) return
    isProcessingRef.current = true
    checkInMutation.mutate(code.trim())
  }

  const handleManualSubmit = (e) => {
    e.preventDefault()
    if (qrInput.trim()) {
      handleScanCode(qrInput.trim())
    }
  }

  // Camera start / stop functions
  const startCamera = async () => {
    setCameraError(null)
    setIsCameraActive(true)

    try {
      if (!scannerRef.current) {
        scannerRef.current = new Html5Qrcode('qr-reader-region')
      }

      await scannerRef.current.start(
        { facingMode: 'environment' },
        {
          fps: 10,
          qrbox: { width: 250, height: 250 },
          aspectRatio: 1.0,
        },
        (decodedText) => {
          if (!isProcessingRef.current) {
            handleScanCode(decodedText)
          }
        },
        () => {
          // ignore transient frame decode errors
        }
      )
    } catch (err) {
      console.error('Camera scan start error:', err)
      setCameraError(err?.message || 'Failed to access camera. Please allow camera permissions.')
      setIsCameraActive(false)
    }
  }

  const stopCamera = async () => {
    if (scannerRef.current && scannerRef.current.isScanning) {
      try {
        await scannerRef.current.stop()
      } catch (err) {
        console.error('Camera stop error:', err)
      }
    }
    setIsCameraActive(false)
  }

  // Handle switching active event
  const handleEventChange = async (newEventId) => {
    if (String(newEventId) === String(id)) return
    if (isCameraActive) {
      await stopCamera()
    }
    const targetEvent = scannableEvents?.find(ev => String(ev.id) === String(newEventId))
    if (targetEvent?.title) {
      toast.success(`Now scanning: ${targetEvent.title}`)
    }
    navigate(`/organizer/events/${newEventId}/scanner`)
  }

  // Handle authenticated CSV export
  const handleExport = async () => {
    if (isExporting) return
    setIsExporting(true)
    try {
      const response = await api.get(`/api/events/${id}/attendance/export`, {
        responseType: 'blob',
      })

      // Extract filename from Content-Disposition header if available
      let filename = `${(event?.title || 'event').toLowerCase().replace(/[^a-z0-9]+/g, '-')}-attendance.csv`
      const disposition = response.headers?.['content-disposition'] || response.headers?.['Content-Disposition']
      if (disposition && disposition.includes('filename=')) {
        const matches = disposition.match(/filename="?([^";]+)"?/)
        if (matches && matches[1]) {
          filename = matches[1].trim()
        }
      }

      // Create blob download link
      const blob = new Blob([response.data], { type: 'text/csv;charset=utf-8;' })
      const url = window.URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.setAttribute('download', filename)
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
      window.URL.revokeObjectURL(url)

      // Notify user
      if (event?.registered_count === 0 || (!attendance?.length && !event?.registered_count)) {
        toast('No registrations yet. Exported headers only.', { icon: 'ℹ️' })
      } else {
        toast.success('Attendance exported')
      }
    } catch (err) {
      console.error('Export error:', err)
      let errorMsg = 'Failed to export attendance CSV.'

      if (!err.response) {
        errorMsg = "Can't reach the server. Please check your connection."
      } else if (err.response.data instanceof Blob) {
        try {
          const text = await err.response.data.text()
          const parsed = JSON.parse(text)
          if (parsed?.message) {
            errorMsg = parsed.message
          }
        } catch {
          // If parsing fails, use fallback or statusText
          if (err.response.status === 403) {
            errorMsg = 'Unauthorized. You can only export attendance for your own events.'
          } else if (err.response.status === 404) {
            errorMsg = 'Event not found.'
          } else if (err.response.statusText) {
            errorMsg = err.response.statusText
          }
        }
      } else if (err.response.data?.message) {
        errorMsg = err.response.data.message
      }

      toast.error(errorMsg)
    } finally {
      setIsExporting(false)
    }
  }

  // Format scannable events for CustomSelect
  const eventOptions = useMemo(() => {
    if (!scannableEvents || !Array.isArray(scannableEvents)) return []

    // Sort upcoming/today's events first
    const now = new Date()
    const sorted = [...scannableEvents].sort((a, b) => {
      const timeA = new Date(a.start_time).getTime()
      const timeB = new Date(b.start_time).getTime()
      // Prioritize active/upcoming events
      const isPastA = timeA < now.getTime() - 24 * 60 * 60 * 1000
      const isPastB = timeB < now.getTime() - 24 * 60 * 60 * 1000
      if (isPastA !== isPastB) return isPastA ? 1 : -1
      return timeA - timeB
    })

    return sorted.map(ev => {
      const isAdminCreated = event && ev.organizer_id !== event.organizer_id
      const dateText = ev.start_time ? formatDateTime(ev.start_time) : ''
      const venueText = formatVenue(ev)
      const subtitleParts = [dateText, venueText].filter(Boolean).join(' · ')

      return {
        value: String(ev.id),
        title: ev.title,
        label: ev.title,
        subtitle: subtitleParts || undefined,
        badge: isAdminCreated ? 'Admin' : undefined,
      }
    })
  }, [scannableEvents, event])

  useEffect(() => {
    return () => {
      if (scannerRef.current && scannerRef.current.isScanning) {
        scannerRef.current.stop().catch(() => {})
      }
    }
  }, [])

  return (
    <Layout>
      <div className="page-container py-10">
        <div className="flex items-center justify-between mb-4">
          <div>
            <div className="flex items-center gap-3">
              <Button
                as={Link}
                to="/organizer"
                variant="ghost"
                size="icon"
                aria-label="Back to organizer dashboard"
              >
                <ArrowLeft size={18} />
              </Button>
              <h1 className="section-heading text-2xl">Attendance Scanner</h1>
            </div>
            <span className="red-divider mt-2" />
          </div>

          <div className="flex items-center gap-2">
            {windowState.status === 'open' && (
              <StatusLabel status="live" label="Scanning open" role="status" />
            )}
            {windowState.status === 'ended' && (
              <StatusLabel status="ended" label="Event ended" role="status" />
            )}
            <Button
              variant={isCameraActive ? 'danger' : 'primary'}
              onClick={isCameraActive ? stopCamera : startCamera}
              disabled={windowState.status !== 'open'}
              leftIcon={isCameraActive ? <CameraOff size={16} /> : <Camera size={16} />}
            >
              {isCameraActive ? 'Turn Off Camera' : 'Start Camera Scanner'}
            </Button>
          </div>
        </div>

        {isEventLoading && !event && (
          <div className="glass-strong rounded-2xl p-5 mb-6 border border-[var(--glass-border)] shadow-[var(--glass-shadow)] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex-1 space-y-2">
              <Skeleton variant="line" className="w-24 h-3" />
              <Skeleton variant="title" className="w-2/3 h-6" />
              <Skeleton variant="line" className="w-1/2 h-3" />
            </div>
            <div className="flex items-center gap-2">
              <Skeleton variant="line" className="w-24 h-9 rounded-xl" />
              <Skeleton variant="line" className="w-24 h-9 rounded-xl" />
            </div>
          </div>
        )}

        {event && (
          <div className="glass-strong rounded-2xl p-5 mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border border-[var(--glass-border)] shadow-[var(--glass-shadow)]">
            <div className="flex-1 min-w-0">
              {/* Top small label */}
              <p className="text-[10px] sm:text-xs font-semibold text-[var(--text-muted)] uppercase tracking-wider mb-1">
                Scanning event
              </p>

              {/* Event selector or single title */}
              <div className="mb-2">
                {scannableEvents && scannableEvents.length > 1 ? (
                  <CustomSelect
                    id="scanner-event-selector"
                    variant="title"
                    options={eventOptions}
                    value={String(id)}
                    onChange={handleEventChange}
                    placeholder={event.title}
                  />
                ) : (
                  <h2 className="font-serif text-xl sm:text-2xl font-bold text-[var(--text-primary)] truncate">
                    {event.title}
                  </h2>
                )}
              </div>

              {/* Date, time, venue line - Never covered */}
              <p className="text-[var(--text-secondary)] text-xs sm:text-sm flex items-center gap-1.5 flex-wrap">
                <span>{formatDateTime(event.start_time)}</span>
                <span className="text-[var(--text-muted)]">·</span>
                <span className="font-medium text-[var(--text-primary)]">
                  {formatVenue(event) || 'Main Hall'}
                </span>
              </p>
            </div>

            {/* Right side controls: Venue & Export aligned, stacked on mobile */}
            <div className="flex items-center gap-2.5 sm:self-center shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-[var(--border)]">
              <div className="flex items-center gap-2 text-xs bg-[var(--bg-card-hover)]/60 px-3 py-2 rounded-xl text-[var(--text-secondary)] border border-[var(--glass-border)]">
                <span className="text-[var(--text-muted)]">Venue:</span>
                <span className="text-[var(--text-primary)] font-semibold truncate max-w-[130px] sm:max-w-[160px]">
                  {formatVenue(event) || 'Main Hall'}
                </span>
              </div>
              {windowState.canManage && (
                <button
                  type="button"
                  onClick={handleExport}
                  disabled={isExporting}
                  className="flex items-center gap-1.5 text-xs font-medium bg-[var(--bg-card-hover)]/70 hover:bg-[var(--bg-subtle)] text-[var(--text-primary)] hover:text-red px-3 py-2 rounded-xl border border-[var(--glass-border)] transition-colors shadow-sm disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                  title="Export Attendance CSV"
                >
                  {isExporting ? (
                    <RefreshCw size={14} className="text-red animate-spin" />
                  ) : (
                    <Download size={14} className="text-red" />
                  )}
                  <span>{isExporting ? 'Exporting...' : 'Export'}</span>
                </button>
              )}
            </div>
          </div>
        )}

        <div className="grid md:grid-cols-2 gap-6">
          {/* Scanner view / input */}
          <div className="space-y-4">
            <div className="glass-strong rounded-2xl p-6 border border-[var(--glass-border)] shadow-[var(--glass-shadow)] relative overflow-hidden">
              {/* Event Time Window Locked / Ended Banner */}
              {windowState.status === 'not_started' && (
                <div className="mb-5 p-4 rounded-xl bg-amber-500/10 border border-amber-500/25 flex items-start gap-3">
                  <div className="w-8 h-8 rounded-lg bg-amber-500/20 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0 mt-0.5">
                    <Lock size={16} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <p className="text-sm font-semibold text-[var(--text-primary)]">
                        Scanning opens at {windowState.opensAtTimeOnly || windowState.opensAt}, 30 minutes before the start
                      </p>
                      {windowState.countdown && (
                        <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-700 dark:text-amber-300 font-mono">
                          {windowState.countdown}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[var(--text-secondary)] mt-1">
                      Event starts at <strong className="text-[var(--text-primary)]">{windowState.startTime || windowState.opensAt}</strong>. Ticket verification and camera scanning unlock automatically 30 minutes before event start.
                    </p>
                  </div>
                </div>
              )}

              {windowState.status === 'ended' && (
                <div className="mb-5 p-4 rounded-xl bg-stone-500/10 border border-stone-500/25 flex items-start gap-3">
                  <div className="w-8 h-8 rounded-lg bg-stone-500/20 text-stone-600 dark:text-stone-400 flex items-center justify-center shrink-0 mt-0.5">
                    <Lock size={16} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-[var(--text-primary)]">
                      This event has ended.
                    </p>
                    <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                      Check-in is now closed for this session. Attendance records and CSV export remain available.
                    </p>
                  </div>
                </div>
              )}

              {windowState.isAdminOverride && (
                <div className="mb-5 px-3 py-1.5 rounded-lg bg-red/10 border border-red/25 text-[11px] text-red font-medium flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-red" />
                  <span>Admin scan override active: scanning permitted outside scheduled event window.</span>
                </div>
              )}

              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <QrCode size={18} className="text-red" />
                  <h2 className="font-semibold text-[var(--text-primary)]">Live Camera & Manual Scan</h2>
                </div>
                {isCameraActive && (
                  <StatusLabel status="live" label="Camera Active" role="status" size="sm" />
                )}
              </div>

              {/* Camera Stream Container */}
              <div
                className={`relative rounded-xl overflow-hidden mb-4 border transition-all ${
                  isCameraActive
                    ? 'border-red/40 bg-[#1E1E1E] min-h-[280px]'
                    : 'border-[#333333] bg-[#2A2A2A] p-6 text-center shadow-inner'
                }`}
              >
                <div id="qr-reader-region" className={`w-full ${!isCameraActive ? 'hidden' : ''}`} />

                {!isCameraActive && (
                  <div className="flex flex-col items-center justify-center py-6 text-white">
                    <div className="w-14 h-14 rounded-2xl bg-[#333333] flex items-center justify-center text-white/70 mb-3 border border-[var(--border)]">
                      <Camera size={26} />
                    </div>
                    <p className="text-white font-medium text-sm">Live Camera is Off</p>
                    <p className="text-muted text-xs mt-1 max-w-xs">
                      {windowState.status === 'not_started'
                        ? `Check-in opens on ${windowState.opensAt}. Live camera will be enabled automatically.`
                        : windowState.status === 'ended'
                        ? 'Event has ended. Camera scanning is disabled.'
                        : 'Click the button below to turn on the camera and scan student tickets in real-time.'}
                    </p>
                    <Button
                      size="sm"
                      className="mt-4"
                      onClick={startCamera}
                      disabled={windowState.status !== 'open'}
                      leftIcon={<Camera size={14} />}
                    >
                      Enable Camera
                    </Button>
                  </div>
                )}
              </div>

              {cameraError && (
                <div className="mb-4 p-3 rounded-xl bg-red/10 border border-red/20 text-red text-xs">
                  {cameraError}
                </div>
              )}

              {/* Manual Input or Barcode Scanner */}
              <form onSubmit={handleManualSubmit} className="space-y-3">
                <Input
                  ref={inputRef}
                  id="qr-input"
                  label="Or Enter Registration / Ticket ID"
                  placeholder={
                    windowState.status === 'not_started'
                      ? 'Scanning locked until event opens...'
                      : windowState.status === 'ended'
                      ? 'Event has ended...'
                      : 'Paste QR code or Ticket ID...'
                  }
                  value={qrInput}
                  onChange={(e) => setQrInput(e.target.value)}
                  disabled={windowState.status !== 'open'}
                  hint={
                    windowState.status === 'not_started'
                      ? `Locked: Check-in opens on ${windowState.opensAt}`
                      : windowState.status === 'ended'
                      ? 'Closed: Event running window has expired'
                      : 'Handheld USB barcode/QR scanners type directly into this field'
                  }
                />
                <Button
                  type="submit"
                  className="w-full"
                  disabled={windowState.status !== 'open'}
                  loading={checkInMutation.isPending}
                  leftIcon={<CheckCircle size={16} />}
                >
                  Verify Ticket
                </Button>
              </form>

              {/* Result feedback */}
              <AnimatePresence>
                {lastResult && (
                  <motion.div
                    className={`mt-4 p-4 rounded-xl flex items-center gap-3 ${
                      lastResult.success
                        ? 'bg-emerald-500/10 border border-emerald-500/30'
                        : 'bg-red/10 border border-red/30'
                    }`}
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0 }}
                  >
                    {lastResult.success ? (
                      <>
                        <CheckCircle size={22} className="text-emerald-500 flex-shrink-0" />
                        <div>
                          <p className="text-[var(--text-primary)] font-medium text-sm">Check-in Verified! 🎉</p>
                          <p className="text-emerald-600 dark:text-emerald-400 text-xs mt-0.5">{lastResult.name}</p>
                        </div>
                      </>
                    ) : (
                      <>
                        <AlertCircle size={22} className="text-red flex-shrink-0" />
                        <div>
                          <p className="text-[var(--text-primary)] font-medium text-sm">
                            {lastResult.name ? `${lastResult.name} — Already Checked In` : 'Check-in Notice'}
                          </p>
                          <p className="text-red text-xs mt-0.5 leading-snug">{lastResult.message}</p>
                          {lastResult.event && lastResult.time && (
                            <p className="text-[11px] text-[var(--text-muted)] mt-1 font-mono">
                              Event: {lastResult.event} • Checked in at {lastResult.time}
                            </p>
                          )}
                        </div>
                      </>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>

          {/* Stats & Attendance History */}
          <div className="space-y-4">
            <div className="glass-strong rounded-2xl p-5 border border-[var(--glass-border)] shadow-[var(--glass-shadow)]">
              <div className="flex items-center justify-between mb-1">
                <p className="text-[var(--text-secondary)] text-sm font-medium">Checked In</p>
                <span className="text-xs text-[var(--text-muted)] font-mono font-medium">
                  {Math.round(((attendance?.length || 0) / (event?.registered_count || 1)) * 100)}%
                </span>
              </div>
              <div className="text-3xl font-serif font-bold text-[var(--text-primary)]">
                {attendance?.length || 0}
                <span className="text-[var(--text-muted)] text-lg font-sans font-normal"> / {event?.registered_count || 0}</span>
              </div>
              <div className="h-2 bg-[#E8E2D6] dark:bg-[#333333] rounded-full mt-3 overflow-hidden">
                <div
                  className="h-full bg-red rounded-full transition-all duration-500"
                  style={{
                    width: event?.registered_count
                      ? `${Math.min(100, ((attendance?.length || 0) / event.registered_count) * 100)}%`
                      : '0%',
                  }}
                />
              </div>
            </div>

            {/* Recent check-ins list */}
            <div className="glass-strong rounded-2xl p-5 border border-[var(--glass-border)] shadow-[var(--glass-shadow)]">
              <div className="flex items-center justify-between mb-3">
                <h3 className="font-semibold text-[var(--text-primary)] text-sm">Live Attendance Feed</h3>
                <span className="text-[11px] text-[var(--text-muted)] font-medium flex items-center gap-1">
                  <RefreshCw size={11} className="animate-spin text-red" /> live 5s
                </span>
              </div>

              {!attendance?.length ? (
                <div className="py-8 text-center text-[var(--text-muted)] text-xs">
                  No check-ins yet. Scan student tickets to record attendance.
                </div>
              ) : (
                <div
                  className="space-y-2 max-h-72 pr-1 scroll-area"
                  data-scroll-region
                  data-lenis-prevent
                >
                  {(attendance || []).slice().reverse().map((a) => (
                    <div
                      key={a.id}
                      className="flex items-center gap-3 p-2.5 rounded-xl bg-[var(--bg-card)] dark:bg-[var(--bg-card-hover)] border border-[var(--border)] shadow-sm"
                    >
                      <div className="w-8 h-8 rounded-lg bg-red/15 flex items-center justify-center text-xs font-bold text-red flex-shrink-0">
                        {a.user?.name?.[0]?.toUpperCase() || 'U'}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-[var(--text-primary)] text-sm truncate font-medium">{formatName(a.user?.name) || 'Attendee'}</p>
                        <p className="text-[var(--text-secondary)] text-xs truncate">
                          {a.user?.department || 'Student'} {a.user?.year ? `· Y${a.user.year}` : ''}
                        </p>
                      </div>
                      <div className="text-right flex-shrink-0">
                        <CheckCircle size={15} className="text-emerald-500 ml-auto" />
                        <span className="text-[10px] text-[var(--text-muted)] font-medium block mt-0.5">
                          {new Date(a.checked_in_at || Date.now()).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </Layout>
  )
}
