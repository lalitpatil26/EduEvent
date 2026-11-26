import { useState, useEffect } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { motion } from 'framer-motion'
import {
  Calendar, MapPin, Users, Clock, Tag, Building2,
  CheckCircle, XCircle, AlertCircle, ArrowLeft, Share2, Edit,
  CreditCard, ShieldCheck, RefreshCw, FileText
} from 'lucide-react'
import { Link } from 'react-router-dom'
import toast from 'react-hot-toast'
import Layout from '../components/layout/Layout'
import Button from '../components/ui/Button'
import StatusLabel from '../components/ui/StatusLabel'
import Modal from '../components/ui/Modal'
import CustomSelect from '../components/ui/CustomSelect'
import { GlassCard, GlassButton, GlassInput } from '../components/ui/GlassComponents'
import { useAuth } from '../context/AuthContext'
import { formatDate, formatDateTime, formatTime, getSeatsLeft, getPosterUrl, formatVenue } from '../lib/utils'
import api from '../lib/api'

export default function EventDetail() {
  const { id } = useParams()
  const { user, profile } = useAuth()
  const navigate = useNavigate()
  const queryClient = useQueryClient()

  // 3-step registration wizard state
  const [showRegModal, setShowRegModal] = useState(false)
  const [step, setStep] = useState(1) // 1: Form, 2: Payment, 3: Confirmation
  const [activeReg, setActiveReg] = useState(null)
  const [paymentLoading, setPaymentLoading] = useState(false)
  const [paymentError, setPaymentError] = useState(null)
  const [heldUntil, setHeldUntil] = useState(null)
  const [showCancelModal, setShowCancelModal] = useState(false)

  const [regForm, setRegForm] = useState({
    student_name: '',
    phone: '',
    roll_no: '',
    department: '',
    year: '1',
    college_name: '',
    remarks: '',
    extra_fields: {}
  })

  // Pre-fill student profile info
  useEffect(() => {
    if (profile) {
      setRegForm(prev => ({
        ...prev,
        student_name: prev.student_name || profile.name || '',
        department: prev.department || profile.department || '',
        year: prev.year || (profile.year ? String(profile.year) : '1'),
        college_name: prev.college_name || 'Engineering & Technology College',
      }))
    }
  }, [profile])

  const { data: event, isLoading, error } = useQuery({
    queryKey: ['event', id],
    queryFn: async () => {
      const { data } = await api.get(`/api/events/${id}`)
      return data
    },
  })

  const { data: myReg } = useQuery({
    queryKey: ['my-registration', id],
    queryFn: async () => {
      if (!user) return null
      const { data } = await api.get(`/api/registrations/my/${id}`)
      return data
    },
    enabled: !!user,
  })

  // Check if we can resume an existing awaiting_payment registration
  useEffect(() => {
    if (myReg && myReg.status === 'awaiting_payment' && !activeReg) {
      setActiveReg(myReg)
      setHeldUntil(myReg.held_until)
    }
  }, [myReg, activeReg])

  // Step 1: Submit Form Mutation
  const submitFormMutation = useMutation({
    mutationFn: (formData) => api.post('/api/registrations', { event_id: id, ...formData }),
    onSuccess: (res) => {
      const reg = res.data
      setActiveReg(reg)
      queryClient.invalidateQueries(['my-registration', id])
      queryClient.invalidateQueries(['event', id])

      if (reg.status === 'awaiting_payment') {
        setHeldUntil(reg.held_until)
        setStep(2) // proceed to payment
      } else {
        setStep(3) // free or waitlisted confirmation
      }
    },
    onError: (err) => {
      toast.error(err.response?.data?.message || 'Failed to submit registration details.')
    },
  })

  // Step 2: Open Razorpay Checkout
  const handlePayNow = async () => {
    if (!activeReg) return
    setPaymentLoading(true)
    setPaymentError(null)

    try {
      // 1. Create order on server
      const { data: orderData } = await api.post(`/api/registrations/${activeReg.id}/create-razorpay-order`)
      setHeldUntil(orderData.held_until)

      // 2. Launch Razorpay modal
      const options = {
        key: orderData.key_id,
        amount: orderData.amount,
        currency: orderData.currency || 'INR',
        name: 'EduEvents',
        description: `Registration for ${event.title}`,
        order_id: orderData.order_id,
        prefill: {
          name: regForm.student_name || profile?.name,
          email: profile?.email,
          contact: regForm.phone,
        },
        theme: {
          color: '#2563EB',
        },
        // Explicitly request all payment methods including UPI and QR
        config: {
          display: {
            blocks: {
              utib: {
                name: 'Pay using UPI or QR',
                instruments: [
                  { method: 'upi' }
                ],
              },
              other: {
                name: 'Other Payment Methods',
                instruments: [
                  { method: 'card' },
                  { method: 'netbanking' },
                  { method: 'wallet' }
                ],
              },
            },
            sequence: ['block.utib', 'block.other'],
            preferences: {
              show_default_blocks: true,
            },
          },
        },
        handler: async function (response) {
          try {
            // 3. Server-side signature verification
            const { data: verified } = await api.post(`/api/registrations/${activeReg.id}/verify-payment`, {
              razorpay_order_id: response.razorpay_order_id || orderData.order_id,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_signature: response.razorpay_signature,
            })
            setActiveReg(verified)
            queryClient.invalidateQueries(['my-registration', id])
            queryClient.invalidateQueries(['event', id])
            setPaymentLoading(false)
            setStep(3) // Confirmation
          } catch (verifyErr) {
            setPaymentLoading(false)
            setPaymentError(verifyErr.response?.data?.message || 'Payment verification failed.')
          }
        },
        modal: {
          ondismiss: function () {
            setPaymentLoading(false)
            setPaymentError('Payment was not completed. Your details are saved — you can retry payment within 10 minutes.')
          },
        },
      }

      if (window.Razorpay) {
        const rzp = new window.Razorpay(options)
        rzp.on('payment.failed', function (resp) {
          setPaymentLoading(false)
          setPaymentError(resp.error?.description || 'Payment failed. Please retry.')
        })
        rzp.open()
      } else {
        // Fallback simulated payment in dev if SDK script is blocked or offline
        const simulate = confirm('Razorpay checkout opened. Click OK to simulate successful test payment verification.')
        if (simulate) {
          const { data: verified } = await api.post(`/api/registrations/${activeReg.id}/verify-payment`, {
            razorpay_order_id: orderData.order_id,
            razorpay_payment_id: `pay_mock_${Date.now()}`,
            razorpay_signature: 'dev_mock_signature',
          })
          setActiveReg(verified)
          queryClient.invalidateQueries(['my-registration', id])
          queryClient.invalidateQueries(['event', id])
          setPaymentLoading(false)
          setStep(3)
        } else {
          setPaymentLoading(false)
          setPaymentError('Payment cancelled.')
        }
      }
    } catch (err) {
      setPaymentLoading(false)
      setPaymentError(err.response?.data?.message || 'Could not initiate payment. Please retry.')
    }
  }

  const cancelMutation = useMutation({
    mutationFn: () => api.patch(`/api/registrations/${myReg?.id}/cancel`),
    onSuccess: () => {
      toast.success('Registration cancelled.')
      queryClient.invalidateQueries(['my-registration', id])
      queryClient.invalidateQueries(['event', id])
      setShowCancelModal(false)
      setShowRegModal(false)
      setActiveReg(null)
      setStep(1)
    },
    onError: (err) => {
      toast.error(err.response?.data?.message || 'Cancellation failed.')
    },
  })

  if (isLoading) return <EventDetailSkeleton />
  if (error || !event) return (
    <Layout>
      <div className="flex flex-col items-center justify-center min-h-[60vh] gap-4">
        <AlertCircle size={48} className="text-red/60" />
        <h2 className="font-serif text-2xl text-primary">Event not found</h2>
        <Button variant="secondary" onClick={() => navigate('/events')}>
          <ArrowLeft size={16} /> Back to Events
        </Button>
      </div>
    </Layout>
  )

  const seatsLeft = getSeatsLeft(event.capacity, event.registered_count)
  const isFull = seatsLeft === 0
  const isRegistered = ['confirmed', 'approved'].includes(myReg?.status)
  const isPending = ['pending_approval', 'pending'].includes(myReg?.status)
  const isAwaitingPayment = myReg?.status === 'awaiting_payment'
  const isWaitlisted = myReg?.status === 'waitlisted'
  const isRejected = myReg?.status === 'rejected'
  const isDeadlinePassed = event.registration_deadline && new Date(event.registration_deadline) < new Date()
  const isPast = new Date(event.end_time) < new Date()
  const isCancelled = event.status === 'cancelled'
  const canEdit = profile?.role === 'admin' || (profile?.role === 'organizer' && (event.organizer_id === profile.id || event.organizer?.id === profile.id))
  const isFree = event.is_free || Number(event.price) <= 0

  return (
    <Layout>
      <div className="page-container py-10">
        {/* Top actions bar */}
        <div className="flex items-center justify-between mb-6">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => navigate(-1)}
            leftIcon={<ArrowLeft size={16} />}
          >
            Back
          </Button>
          {canEdit && (
            <Button
              as={Link}
              to={`/organizer/events/${event.id}/edit`}
              variant="secondary"
              size="sm"
              leftIcon={<Edit size={14} />}
            >
              Edit Event
            </Button>
          )}
        </div>

        <div className="grid lg:grid-cols-3 gap-8">
          {/* ─ Left column ─────────────────────────────── */}
          <div className="lg:col-span-2 space-y-6">
            {/* Poster */}
            <motion.div
              className="relative rounded-3xl overflow-hidden glass aspect-video border border-[var(--glass-border)] shadow-[var(--glass-shadow)]"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
            >
              {getPosterUrl(event) ? (
                <img src={getPosterUrl(event)} alt={event.title || 'Event poster'}
                  className="w-full h-full object-cover" />
              ) : (
                <div className="w-full h-full flex items-center justify-center bg-[var(--highlight)]/30">
                  <Calendar size={64} className="text-[var(--text-muted)]" />
                </div>
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-[var(--bg-card)]/70 via-transparent" />
              <div className="absolute top-4 left-4 flex gap-2">
                <StatusLabel status={event.status} variant="tag" size="sm" />
                {isFull && <StatusLabel status="full" label="Full" variant="tag" size="sm" />}
              </div>
            </motion.div>

            {/* Title & meta */}
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1 }}
            >
              <div className="flex items-start justify-between gap-4 mb-3">
                <div>
                  <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[6px] bg-[var(--bg-card-hover)] border border-[var(--glass-border)] text-xs font-semibold text-[var(--text-primary)] mb-2 capitalize">
                    {event.club?.name || event.category}
                  </div>
                  <h1 className="font-serif text-3xl sm:text-4xl font-bold text-[var(--text-primary)]">
                    {event.title}
                  </h1>
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => { navigator.share?.({ title: event.title, url: window.location.href }) }}
                  title="Share event"
                  aria-label="Share event"
                >
                  <Share2 size={16} />
                </Button>
              </div>

              {/* Tags */}
              {event.tags?.length > 0 && (
                <div className="flex flex-wrap gap-2 mb-4">
                  {event.tags.map(tag => (
                    <span key={tag} className="flex items-center gap-1 px-2.5 py-1 glass border border-[var(--glass-border)] rounded-lg text-xs font-medium text-[var(--text-secondary)]">
                      <Tag size={10} /> {tag}
                    </span>
                  ))}
                </div>
              )}

              {/* Description */}
              <div className="prose prose-sm max-w-none text-[var(--text-secondary)] leading-relaxed">
                <p>{event.description}</p>
              </div>
            </motion.div>

            {/* Schedule */}
            {event.schedule?.length > 0 && (
              <motion.div
                className="glass-strong rounded-3xl p-6 border border-[var(--glass-border)] shadow-[var(--glass-shadow)]"
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.15 }}
              >
                <h2 className="font-serif text-xl font-semibold text-primary mb-4">
                  Schedule
                </h2>
                <div className="space-y-3">
                  {event.schedule.map((item, i) => (
                    <div key={i} className="flex gap-4 items-start">
                      <div className="flex-shrink-0 w-16 text-right">
                        <span className="text-red text-xs font-medium">{item.time}</span>
                      </div>
                      <div className="w-px self-stretch bg-silver/20 flex-shrink-0 relative">
                        <div className="absolute top-1 -left-1 w-2 h-2 rounded-full bg-accent shadow-sm" />
                      </div>
                      <div className="pb-3">
                        <p className="text-primary text-sm font-medium">{item.title}</p>
                        {item.description && (
                          <p className="text-muted text-xs mt-0.5">{item.description}</p>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </motion.div>
            )}
          </div>

          {/* ─ Right column (sidebar) ──────────────────── */}
          <div className="space-y-4">
            {/* Registration card */}
            <motion.div
              className="glass-strong glass-highlight rounded-3xl p-6 sticky top-20 border border-[var(--glass-border)] shadow-[var(--glass-shadow)]"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.2 }}
            >
              {/* Capacity bar */}
              <div className="mb-4">
                <div className="flex justify-between text-xs mb-1.5 font-medium">
                  <span className="text-[var(--text-secondary)]">Seats filled</span>
                  <span className={isFull ? 'text-red font-bold' : 'text-[var(--text-primary)] font-bold'}>
                    {event.registered_count} / {event.capacity}
                  </span>
                </div>
                <div className="h-2 bg-[var(--bg-subtle)] rounded-full overflow-hidden border border-[var(--border)]">
                  <div
                    className="h-full rounded-full transition-all duration-500 bg-accent shadow-sm"
                    style={{
                      width: `${Math.min(100, (event.registered_count / event.capacity) * 100)}%`,
                    }}
                  />
                </div>
                {!isFull && (
                  <p className="text-[var(--text-muted)] text-xs mt-1.5 font-medium">{seatsLeft} seats remaining</p>
                )}
              </div>

              {/* Info rows */}
              <div className="space-y-3 mb-6">
                <InfoRow icon={<Calendar size={14} className="text-red" />} label="Date & Time">
                  <span className="font-medium text-[var(--text-primary)]">{formatDate(event.start_time)}</span>
                  <br />
                  <span className="text-[var(--text-secondary)] text-xs">
                    {formatTime(event.start_time)} – {formatTime(event.end_time)}
                  </span>
                </InfoRow>
                {formatVenue(event) && (
                  <InfoRow icon={<MapPin size={14} className="text-red" />} label="Venue">
                    <span className="font-medium text-[var(--text-primary)]">{formatVenue(event)}</span>
                  </InfoRow>
                )}
                {event.club && (
                  <InfoRow icon={<Building2 size={14} className="text-red" />} label="Organizer">
                    <span className="font-medium text-[var(--text-primary)]">{event.club.name}</span>
                  </InfoRow>
                )}
              </div>

              {/* Fee and Deadline info if configured */}
              <div className="p-3.5 mb-4 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border)] space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[var(--text-secondary)] font-medium">Entry Fee:</span>
                  <span className="font-semibold text-[var(--text-primary)]">
                    {isFree ? (
                      <span className="text-emerald-600 dark:text-emerald-400 font-bold">Free</span>
                    ) : (
                      <span className="text-red font-mono text-sm font-bold">₹{event.price}</span>
                    )}
                  </span>
                </div>
                {event.registration_deadline && (
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[var(--text-secondary)] font-medium">Deadline:</span>
                    <span className={`text-[11px] font-medium ${isDeadlinePassed ? 'text-red' : 'text-[var(--text-primary)]'}`}>
                      {formatDate(event.registration_deadline)}
                    </span>
                  </div>
                )}
              </div>

              {/* CTA */}
              {isPast ? (
                <Button variant="secondary" size="lg" className="w-full" disabled>
                  Event Ended
                </Button>
              ) : isCancelled ? (
                <Button variant="secondary" size="lg" className="w-full" disabled>
                  Event Cancelled
                </Button>
              ) : isDeadlinePassed ? (
                <Button variant="secondary" size="lg" className="w-full" disabled>
                  Registration Closed
                </Button>
              ) : isRegistered ? (
                <div className="space-y-3">
                  <div className="flex items-center gap-2 p-3 rounded-xl bg-silver/10 border border-[var(--border)]">
                    <CheckCircle size={16} className="text-secondary flex-shrink-0" />
                    <div>
                      <span className="text-secondary text-sm font-medium block">Registration Approved!</span>
                      <span className="text-secondary text-xs">Your QR ticket is ready.</span>
                    </div>
                  </div>
                  <Button
                    as={Link}
                    to="/dashboard/tickets"
                    size="sm"
                    className="w-full"
                  >
                    View QR Ticket
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="w-full text-red/70 hover:text-red"
                    onClick={() => setShowCancelModal(true)}
                  >
                    Cancel registration
                  </Button>
                </div>
              ) : isAwaitingPayment ? (
                <div className="space-y-3">
                  <div className="flex items-start gap-2.5 p-3 rounded-xl bg-[var(--bg-card-hover)] border border-red/30">
                    <Clock size={16} className="text-red mt-0.5 flex-shrink-0" />
                    <div>
                      <span className="text-primary text-sm font-medium block">Payment Pending</span>
                      <span className="text-secondary text-xs mt-0.5 block">
                        Your seat is held. Complete payment to submit your registration.
                      </span>
                    </div>
                  </div>
                  <Button
                    size="lg"
                    className="w-full"
                    onClick={() => {
                      setStep(2)
                      setShowRegModal(true)
                    }}
                  >
                    Resume Payment
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="w-full text-red/70 hover:text-red"
                    onClick={() => setShowCancelModal(true)}
                  >
                    Cancel Hold
                  </Button>
                </div>
              ) : isPending ? (
                <div className="space-y-3">
                  <div className="flex items-start gap-2.5 p-3 rounded-xl bg-silver/10 border border-[var(--border)]">
                    <Clock size={16} className="text-secondary mt-0.5 flex-shrink-0" />
                    <div>
                      <span className="text-primary text-sm font-medium block">Registration Pending Approval</span>
                      <span className="text-secondary text-xs mt-0.5 block">
                        Your application is submitted. Waiting for admin/organizer review.
                      </span>
                    </div>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="w-full text-red/70 hover:text-red"
                    onClick={() => setShowCancelModal(true)}
                  >
                    Withdraw application
                  </Button>
                </div>
              ) : isRejected ? (
                <div className="space-y-3">
                  <div className="flex items-start gap-2.5 p-3 rounded-xl bg-red/10 border border-red/30">
                    <XCircle size={16} className="text-red mt-0.5 flex-shrink-0" />
                    <div>
                      <span className="text-red text-sm font-medium block">Registration Not Approved</span>
                      <span className="text-secondary text-xs mt-0.5 block">
                        Your application was not approved for this event.
                      </span>
                    </div>
                  </div>
                  <Button
                    size="sm"
                    variant="secondary"
                    className="w-full"
                    onClick={() => {
                      setStep(1)
                      setShowRegModal(true)
                    }}
                  >
                    Apply Again
                  </Button>
                </div>
              ) : isWaitlisted ? (
                <div className="space-y-2">
                  <div className="flex items-center gap-2 p-3 rounded-xl bg-[var(--bg-card-hover)] border border-[var(--border)]">
                    <Clock size={16} className="text-secondary flex-shrink-0" />
                    <div>
                      <p className="text-primary text-sm">On waitlist</p>
                      <p className="text-muted text-xs">Position #{myReg.waitlist_pos}</p>
                    </div>
                  </div>
                </div>
              ) : !user ? (
                <Button size="lg" className="w-full" onClick={() => navigate('/login')}>
                  Sign in to Register
                </Button>
              ) : isFull ? (
                <Button
                  size="lg"
                  variant="secondary"
                  className="w-full"
                  onClick={() => {
                    setStep(1)
                    setShowRegModal(true)
                  }}
                >
                  Join Waitlist
                </Button>
              ) : (
                <Button
                  size="lg"
                  className="w-full"
                  onClick={() => {
                    setStep(1)
                    setShowRegModal(true)
                  }}
                >
                  Register Now
                </Button>
              )}
            </motion.div>
          </div>
        </div>
      </div>

      {/* 3-Step Registration Modal */}
      <Modal
        isOpen={showRegModal}
        onClose={() => setShowRegModal(false)}
        maxWidth="max-w-2xl"
        title={
          <div className="w-full">
            <h3 className="font-serif text-lg font-bold text-primary mb-3">
              {isFull ? 'Join Waitlist' : `Event Registration: ${event.title}`}
            </h3>
            {/* 3-Step Indicator */}
            {!isFull && (
              <div className="flex items-center justify-between text-xs font-sans pb-1 pt-2">
                {[
                  { num: 1, label: 'Student Details' },
                  { num: 2, label: isFree ? 'Review' : 'Payment' },
                  { num: 3, label: 'Confirmation' },
                ].map((s, idx) => (
                  <div key={s.num} className="flex items-center gap-2 flex-1">
                    <div className="flex items-center gap-2">
                      <div
                        className={`w-7 h-7 rounded-xl flex items-center justify-center text-xs font-bold transition-all ${
                          step === s.num
                            ? 'bg-accent text-white shadow-sm animate-pulse'
                            : step > s.num
                            ? 'bg-emerald-500/20 text-emerald-500 border border-emerald-500/30'
                            : 'bg-[var(--bg-card-hover)] text-[var(--text-muted)] border border-[var(--border)]'
                        }`}
                      >
                        {step > s.num ? '✓' : s.num}
                      </div>
                      <span className={step === s.num ? 'text-[var(--text-primary)] font-semibold' : 'text-[var(--text-muted)]'}>
                        {s.label}
                      </span>
                    </div>
                    {idx < 2 && (
                      <div
                        className={`flex-1 h-0.5 mx-3 rounded-full transition-colors duration-300 ${
                          step > s.num ? 'bg-accent shadow-sm' : 'bg-[var(--border)]'
                        }`}
                      />
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        }
        footer={
          <div className="flex items-center justify-between w-full">
            {step === 1 && (
              <>
                <Button variant="ghost" onClick={() => setShowRegModal(false)}>Cancel</Button>
                <Button
                  loading={submitFormMutation.isPending}
                  onClick={() => {
                    if (!regForm.student_name.trim()) return toast.error('Full Name is required.')
                    if (!regForm.phone.trim() || !/^\d{10}$/.test(regForm.phone.trim())) return toast.error('Valid 10-digit phone number is required.')
                    if (!regForm.roll_no.trim()) return toast.error('Roll / Enrollment number is required.')
                    if (!regForm.department.trim()) return toast.error('Department is required.')
                    if (!regForm.college_name.trim()) return toast.error('College name is required.')
                    submitFormMutation.mutate(regForm)
                  }}
                >
                  {isFree ? 'Submit Registration' : 'Continue to Payment'}
                </Button>
              </>
            )}
            {step === 2 && (
              <>
                <Button variant="ghost" onClick={() => setStep(1)} disabled={paymentLoading}>Back</Button>
                <Button
                  loading={paymentLoading}
                  onClick={handlePayNow}
                  leftIcon={<CreditCard size={16} />}
                >
                  Pay Now (₹{event.price})
                </Button>
              </>
            )}
            {step === 3 && (
              <div className="w-full flex justify-end">
                <Button
                  onClick={() => {
                    setShowRegModal(false)
                    setStep(1)
                  }}
                >
                  Done
                </Button>
              </div>
            )}
          </div>
        }
      >
        {/* STEP 1: Student Details Form */}
        {step === 1 && (
          <div className="space-y-4 text-left">
            <p className="text-secondary text-xs">
              {isFull
                ? `Event is currently full. Fill your details to join the waitlist.`
                : `Please review and complete your information below:`
              }
            </p>

            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-medium text-secondary block mb-1">
                  Full Name <span className="text-red">*</span>
                </label>
                <input
                  type="text"
                  value={regForm.student_name}
                  onChange={(e) => setRegForm(p => ({ ...p, student_name: e.target.value }))}
                  placeholder="e.g. John Doe"
                  className="input-base text-sm py-2"
                  required
                />
              </div>
              <div>
                <label className="text-xs font-medium text-secondary block mb-1">
                  College Email <span className="text-muted text-[10px]">(Read-only)</span>
                </label>
                <input
                  type="email"
                  value={profile?.email || user?.email || ''}
                  disabled
                  className="input-base text-sm py-2 bg-[var(--bg-page)]/50 text-muted cursor-not-allowed"
                />
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-medium text-secondary block mb-1">
                  Phone Number <span className="text-red">*</span> <span className="text-[10px] text-muted">(10 Digits)</span>
                </label>
                <input
                  type="tel"
                  maxLength={10}
                  value={regForm.phone}
                  onChange={(e) => setRegForm(p => ({ ...p, phone: e.target.value.replace(/\D/g, '') }))}
                  placeholder="9876543210"
                  className="input-base text-sm py-2"
                  required
                />
              </div>
              <div>
                <label className="text-xs font-medium text-secondary block mb-1">
                  Roll / Enrollment Number <span className="text-red">*</span>
                </label>
                <input
                  type="text"
                  value={regForm.roll_no}
                  onChange={(e) => setRegForm(p => ({ ...p, roll_no: e.target.value }))}
                  placeholder="e.g. 21CS045"
                  className="input-base text-sm py-2"
                  required
                />
              </div>
            </div>

            <div className="grid sm:grid-cols-3 gap-3">
              <div className="sm:col-span-1">
                <label className="text-xs font-medium text-secondary block mb-1">
                  Department <span className="text-red">*</span>
                </label>
                <input
                  type="text"
                  value={regForm.department}
                  onChange={(e) => setRegForm(p => ({ ...p, department: e.target.value }))}
                  placeholder="e.g. Computer Science"
                  className="input-base text-sm py-2"
                  required
                />
              </div>
              <div className="sm:col-span-1">
                <CustomSelect
                  label="Year of Study"
                  required
                  value={regForm.year}
                  onChange={(val) => setRegForm(p => ({ ...p, year: val }))}
                  options={[
                    { value: '1', label: '1st Year' },
                    { value: '2', label: '2nd Year' },
                    { value: '3', label: '3rd Year' },
                    { value: '4', label: '4th Year' },
                  ]}
                />
              </div>
              <div className="sm:col-span-1">
                <label className="text-xs font-medium text-secondary block mb-1">
                  College Name <span className="text-red">*</span>
                </label>
                <input
                  type="text"
                  value={regForm.college_name}
                  onChange={(e) => setRegForm(p => ({ ...p, college_name: e.target.value }))}
                  placeholder="e.g. Govt College of Tech"
                  className="input-base text-sm py-2"
                  required
                />
              </div>
            </div>

            {/* Optional extra fields defined by organizer */}
            {event.extra_fields?.length > 0 && (
              <div className="p-3 bg-[var(--bg-card-hover)]/40 rounded-xl space-y-3 border border-[var(--border)]">
                <p className="text-xs font-semibold text-secondary">Event Specific Information</p>
                {event.extra_fields.map((f, i) => {
                  const fieldKey = f.key || f.name || f.label || `field_${i}`
                  const inputType = f.type === 'number' ? 'number' : 'text'
                  return (
                    <div key={fieldKey || i}>
                      <label className="text-xs text-secondary block mb-1">
                        {f.label || f.name}
                        {f.required && <span className="text-red ml-1">*</span>}
                      </label>
                      <input
                        type={inputType}
                        placeholder={f.placeholder || ''}
                        required={!!f.required}
                        value={regForm.extra_fields?.[fieldKey] ?? ''}
                        onChange={(e) => {
                          const val = e.target.value
                          setRegForm(p => ({
                            ...p,
                            extra_fields: { ...p.extra_fields, [fieldKey]: val }
                          }))
                        }}
                        className="input-base text-sm py-2"
                      />
                    </div>
                  )
                })}
              </div>
            )}

            <div>
              <label className="text-xs font-medium text-secondary block mb-1">
                Remarks / Note for Organizer (Optional)
              </label>
              <textarea
                rows={2}
                value={regForm.remarks}
                onChange={(e) => setRegForm(p => ({ ...p, remarks: e.target.value }))}
                placeholder="Any special accommodations or comments..."
                className="input-base text-sm py-2 resize-none"
              />
            </div>
          </div>
        )}

        {/* STEP 2: Summary & Payment (Paid events) */}
        {step === 2 && (
          <div className="space-y-4 text-left">
            {heldUntil && (
              <div className="flex items-center gap-2 px-3.5 py-2.5 bg-red/15 border border-red/35 rounded-2xl text-red text-xs">
                <Clock size={15} className="animate-pulse" />
                <span className="font-medium">Seat held for 10 minutes. Please complete payment before the hold expires.</span>
              </div>
            )}

            <div className="card p-5 rounded-2xl border border-[var(--border)] space-y-3">
              <h4 className="font-serif text-[var(--text-primary)] font-semibold text-base border-b border-[var(--border)] pb-2">
                Order Summary
              </h4>
              <div className="flex justify-between text-xs">
                <span className="text-[var(--text-secondary)]">Event:</span>
                <span className="text-[var(--text-primary)] font-medium">{event.title}</span>
              </div>
              <div className="flex justify-between text-xs">
                <span className="text-[var(--text-secondary)]">Date & Venue:</span>
                <span className="text-[var(--text-secondary)] text-right">
                  {formatDate(event.start_time)} · {formatVenue(event) || 'Campus'}
                </span>
              </div>
              <div className="flex justify-between text-xs">
                <span className="text-[var(--text-secondary)]">Student:</span>
                <span className="text-[var(--text-primary)]">{regForm.student_name} ({regForm.roll_no})</span>
              </div>
              <div className="flex justify-between text-xs">
                <span className="text-[var(--text-secondary)]">College:</span>
                <span className="text-[var(--text-secondary)]">{regForm.college_name}</span>
              </div>
              <div className="flex justify-between items-center text-sm pt-3 border-t border-[var(--border)]">
                <span className="text-[var(--text-primary)] font-medium">Total Registration Fee:</span>
                <span className="text-xl font-bold font-mono text-accent">
                  ₹{event.price}
                </span>
              </div>
            </div>

            {paymentError && (
              <div className="p-3.5 bg-red/15 border border-red/40 rounded-2xl text-red text-xs flex items-start gap-2.5">
                <AlertCircle size={16} className="mt-0.5 flex-shrink-0" />
                <div>
                  <p className="font-semibold">Payment Error</p>
                  <p className="mt-0.5 text-[var(--text-secondary)]">{paymentError}</p>
                </div>
              </div>
            )}

            <p className="text-[11px] text-[var(--text-muted)] text-center">
              Secured by Razorpay. Test mode payment enabled.
            </p>
          </div>
        )}

        {/* STEP 3: Confirmation */}
        {step === 3 && (
          <div className="text-center py-6 space-y-4">
            <div className="w-16 h-16 rounded-full bg-emerald-500/15 border border-emerald-500/35 flex items-center justify-center mx-auto text-emerald-500 shadow-[0_0_24px_rgba(16,185,129,0.2)]">
              <CheckCircle size={36} />
            </div>
            <div>
              <h4 className="font-serif text-2xl font-bold text-[var(--text-primary)] mb-1">
                Registration Submitted! 🎉
              </h4>
              <p className="text-[var(--text-secondary)] text-xs max-w-md mx-auto">
                Registration submitted. Waiting for organizer/admin approval.
              </p>
            </div>
            <div className="card p-5 rounded-2xl border border-[var(--border)] max-w-sm mx-auto text-xs text-[var(--text-secondary)] text-left space-y-2">
              <p><strong className="text-[var(--text-primary)]">Event:</strong> {event.title}</p>
              <p><strong className="text-[var(--text-primary)]">Status:</strong> <span className="text-emerald-500 font-medium">Pending Approval</span></p>
              <p><strong className="text-[var(--text-primary)]">Notification:</strong> A confirmation email and in-app alert have been dispatched.</p>
            </div>
          </div>
        )}
      </Modal>

      {/* Cancel Modal */}
      <Modal
        isOpen={showCancelModal}
        onClose={() => setShowCancelModal(false)}
        title="Cancel Registration"
        footer={
          <>
            <Button variant="ghost" onClick={() => setShowCancelModal(false)}>Keep it</Button>
            <Button
              variant="danger"
              loading={cancelMutation.isPending}
              onClick={() => cancelMutation.mutate()}
            >
              Yes, Cancel
            </Button>
          </>
        }
      >
        <p className="text-secondary text-sm">
          Are you sure you want to cancel your registration for "{event.title}"?
          If the event is full, the next person on the waitlist will be promoted automatically.
        </p>
      </Modal>
    </Layout>
  )
}

function InfoRow({ icon, label, children }) {
  return (
    <div className="flex gap-3">
      <div className="flex-shrink-0 w-5 flex justify-center pt-0.5">{icon}</div>
      <div>
        <p className="text-muted text-xs mb-0.5">{label}</p>
        <div className="text-primary text-sm">{children}</div>
      </div>
    </div>
  )
}

function EventDetailSkeleton() {
  return (
    <Layout>
      <div className="max-w-6xl mx-auto px-4 py-10 animate-pulse">
        <div className="h-4 w-16 bg-[var(--bg-card)] rounded mb-6" />
        <div className="grid lg:grid-cols-3 gap-8">
          <div className="lg:col-span-2 space-y-6">
            <div className="aspect-video rounded-2xl bg-[var(--bg-card)]" />
            <div className="space-y-3">
              <div className="h-3 bg-[var(--bg-card)] rounded w-1/4" />
              <div className="h-8 bg-[var(--bg-card)] rounded w-3/4" />
              <div className="h-4 bg-[var(--bg-card)] rounded w-full" />
              <div className="h-4 bg-[var(--bg-card)] rounded w-5/6" />
            </div>
          </div>
          <div className="card p-6 h-64" />
        </div>
      </div>
    </Layout>
  )
}
