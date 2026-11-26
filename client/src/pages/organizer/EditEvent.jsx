import { useParams, useNavigate } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { motion } from 'framer-motion'
import { Calendar, Clock, Users, IndianRupee, Upload, X, Trash2, AlertTriangle, Plus, Minus } from 'lucide-react'
import toast from 'react-hot-toast'
import { useEffect, useState, useRef } from 'react'
import Layout from '../../components/layout/Layout'
import Button from '../../components/ui/Button'
import Input from '../../components/ui/Input'
import CustomSelect from '../../components/ui/CustomSelect'
import Toggle from '../../components/ui/Toggle'
import Modal from '../../components/ui/Modal'
import api from '../../lib/api'
import { useAuth } from '../../context/AuthContext'
import { kolkataToUtcIso, utcIsoToKolkataDatetimeLocal } from '../../lib/dateUtils'

const schema = z.object({
  title: z.string().min(3, 'Title must be at least 3 characters'),
  description: z.string().min(5, 'Description must be at least 5 characters'),
  category: z.string().min(1, 'Category is required'),
  venue_name: z.string({ required_error: 'Enter the venue.' })
    .trim()
    .min(1, 'Enter the venue.')
    .max(100, 'Venue name must be 100 characters or fewer')
    .refine(v => !/^[^\p{L}\p{N}]+$/u.test(v) && !/^\d+$/.test(v), {
      message: 'Please enter a valid venue name with letters'
    }),
  venue_city: z.string().max(60, 'City must be 60 characters or fewer').optional(),
  venue_id: z.string().optional(),
  start_time: z.string().min(1, 'Start time is required'),
  end_time: z.string().min(1, 'End time is required'),
  capacity: z.coerce.number().int().positive('Capacity must be a positive number'),
  tags: z.string().optional(),
  price: z.coerce.number().min(0).catch(0),
  registration_deadline: z.string().optional(),
}).refine(data => {
  const startIso = kolkataToUtcIso(data.start_time)
  const endIso = kolkataToUtcIso(data.end_time)
  if (!startIso || !endIso) return false
  return new Date(endIso).getTime() > new Date(startIso).getTime()
}, {
  message: 'End time must be after start time',
  path: ['end_time'],
})

const CATEGORIES = ['hackathon', 'cultural', 'sports', 'seminar', 'entrepreneurship', 'workshop', 'general']

export default function EditEvent() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { profile } = useAuth()
  const queryClient = useQueryClient()

  const [isFree, setIsFree] = useState(true)
  const [extraFields, setExtraFields] = useState([])
  const [poster, setPoster] = useState(null)
  const [posterPreview, setPosterPreview] = useState(null)
  const [showDeleteModal, setShowDeleteModal] = useState(null) // null | 'confirm'
  const fileInputRef = useRef(null)

  const { data: event, isLoading } = useQuery({
    queryKey: ['event', id],
    queryFn: async () => {
      const { data } = await api.get(`/api/events/${id}`)
      return data
    },
  })

  const { data: venues } = useQuery({
    queryKey: ['venues'],
    queryFn: async () => (await api.get('/api/venues')).data,
  })

  const { register, handleSubmit, reset, watch, setValue, formState: { errors } } = useForm({
    resolver: zodResolver(schema),
  })

  const selectedCategory = watch('category')
  const selectedVenue = watch('venue_id')

  useEffect(() => {
    if (event) {
      setIsFree(event.is_free !== false)
      setPosterPreview(event.poster_url || null)
      setExtraFields(Array.isArray(event.extra_fields) ? event.extra_fields : [])
      reset({
        title: event.title,
        description: event.description,
        category: event.category,
        venue_id: event.venue_id || '',
        venue_name: event.venue_name || event.venue?.name || '',
        venue_city: event.venue_city || event.venue?.address || event.venue?.city || '',
        start_time: utcIsoToKolkataDatetimeLocal(event.start_time),
        end_time: utcIsoToKolkataDatetimeLocal(event.end_time),
        capacity: event.capacity,
        tags: event.tags?.join(', ') || '',
        price: event.price || 0,
        registration_deadline: utcIsoToKolkataDatetimeLocal(event.registration_deadline),
      })
    }
  }, [event, reset])

  const updateMutation = useMutation({
    mutationFn: (formData) => api.patch(`/api/events/${id}`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' }
    }),
    onSuccess: (res) => {
      if (posterPreview && posterPreview.startsWith('blob:')) {
        URL.revokeObjectURL(posterPreview)
      }
      const updatedEvent = res?.data
      if (updatedEvent) {
        queryClient.setQueryData(['event', id], updatedEvent)
        setPoster(null)
        setPosterPreview(updatedEvent.poster_url || null)
      }
      toast.success('Event updated!')
      queryClient.invalidateQueries({ queryKey: ['event', id] })
      queryClient.invalidateQueries({ queryKey: ['events'] })
      queryClient.invalidateQueries({ queryKey: ['organizer-events'] })
      queryClient.invalidateQueries({ queryKey: ['admin-all-events-dropdown'] })
      queryClient.invalidateQueries({ queryKey: ['admin-pending-events'] })
      queryClient.invalidateQueries({ queryKey: ['my-registrations'] })
      if (profile?.role === 'admin') {
        navigate('/admin')
      } else {
        navigate('/organizer')
      }
    },
    onError: (err) => {
      const msg = err.response?.data?.message || 'Update failed.'
      toast.error(msg)
    },
  })

  const deleteMutation = useMutation({
    mutationFn: () => api.delete(`/api/events/${id}`),
    onSuccess: (res) => {
      const msg = res.data?.cancelled
        ? 'Event cancelled. Registered students have been notified.'
        : 'Event deleted successfully.'
      toast.success(msg)
      setShowDeleteModal(null)
      queryClient.invalidateQueries(['organizer-events'])
      queryClient.invalidateQueries(['events'])
      if (profile?.role === 'admin') {
        navigate('/admin')
      } else {
        navigate('/organizer')
      }
    },
    onError: (err) => {
      toast.error(err.response?.data?.message || 'Delete failed.')
      setShowDeleteModal(null)
    },
  })

  const handlePosterChange = (e) => {
    const file = e.target.files[0]
    if (file) {
      const allowed = ['image/jpeg', 'image/png', 'image/webp']
      if (!allowed.includes(file.type)) {
        toast.error('Invalid file type. Only JPEG, PNG, and WebP images are allowed.')
        if (fileInputRef.current) fileInputRef.current.value = ''
        return
      }
      if (file.size > 5 * 1024 * 1024) {
        toast.error('File size exceeds 5MB limit.')
        if (fileInputRef.current) fileInputRef.current.value = ''
        return
      }
      if (posterPreview && posterPreview.startsWith('blob:')) {
        URL.revokeObjectURL(posterPreview)
      }
      setPoster(file)
      setPosterPreview(URL.createObjectURL(file))
    }
  }

  const addExtraField = () => setExtraFields([...extraFields, { key: `field_${Date.now()}`, label: '', type: 'text', required: false }])
  const removeExtraField = (i) => setExtraFields(extraFields.filter((_, idx) => idx !== i))
  const updateExtraField = (i, field, value) => {
    const next = extraFields.map((f, idx) => idx === i ? { ...f, [field]: value } : f)
    if (field === 'label' && !next[i].key_custom) {
      next[i] = { ...next[i], key: value.toLowerCase().replace(/[^a-z0-9]/g, '_') }
    }
    setExtraFields(next)
  }

  const onSubmit = (values) => {
    if (updateMutation.isPending) return
    const fd = new FormData()
    fd.append('title', values.title)
    fd.append('description', values.description)
    fd.append('category', values.category)
    if (values.start_time) {
      fd.append('start_time', kolkataToUtcIso(values.start_time))
    }
    if (values.end_time) {
      fd.append('end_time', kolkataToUtcIso(values.end_time))
    }
    fd.append('capacity', values.capacity)
    fd.append('tags', values.tags || '')
    fd.append('is_free', String(isFree))
    fd.append('price', isFree ? '0' : String(values.price || 0))
    fd.append('extra_fields', JSON.stringify(extraFields.filter(f => f.label?.trim())))
    if (values.registration_deadline) {
      fd.append('registration_deadline', kolkataToUtcIso(values.registration_deadline))
    }
    if (values.venue_name) fd.append('venue_name', values.venue_name)
    if (values.venue_city !== undefined) fd.append('venue_city', values.venue_city)
    if (values.venue_id) fd.append('venue_id', values.venue_id)
    if (poster) fd.append('poster', poster)
    updateMutation.mutate(fd)
  }

  if (isLoading) return (
    <Layout>
      <div className="max-w-3xl mx-auto px-4 py-10 animate-pulse space-y-4">
        <div className="h-8 bg-[var(--bg-card)] rounded w-1/3" />
        <div className="h-12 bg-[var(--bg-card)] rounded" />
        <div className="h-32 bg-[var(--bg-card)] rounded" />
      </div>
    </Layout>
  )

  return (
    <Layout>
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-10">
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}>
          <div className="flex items-start justify-between mb-2">
            <div>
              <h1 className="section-heading">Edit Event</h1>
              <span className="red-divider" />
            </div>
            <Button
              variant="secondary"
              size="sm"
              leftIcon={<Trash2 size={14} />}
              className="text-red border-red/40 hover:bg-red/10 mt-1"
              onClick={() => setShowDeleteModal('confirm')}
            >
              Delete Event
            </Button>
          </div>
          <p className="text-secondary text-sm mt-4 mb-8">
            Changes will require re-approval if major details change.
          </p>

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
            {/* Poster Replacement */}
            <div>
              <label className="text-sm font-medium text-secondary block mb-2">Event Poster</label>
              <div
                className={`relative border-2 border-dashed rounded-2xl transition-colors cursor-pointer
                  ${posterPreview ? 'border-transparent' : 'border-[var(--border)] hover:border-red/40'}`}
                onClick={() => fileInputRef.current?.click()}
              >
                {posterPreview ? (
                  <div className="relative h-52 rounded-2xl overflow-hidden">
                    <img src={posterPreview} alt="Poster" className="w-full h-full object-cover" />
                    <div className="absolute inset-0 bg-black/40 flex items-center justify-center opacity-0 hover:opacity-100 transition-opacity">
                      <div className="text-white text-sm font-medium flex items-center gap-2">
                        <Upload size={16} />
                        Replace Poster
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation()
                        if (posterPreview && posterPreview.startsWith('blob:')) {
                          URL.revokeObjectURL(posterPreview)
                        }
                        setPoster(null)
                        setPosterPreview(event?.poster_url || null)
                        if (fileInputRef.current) fileInputRef.current.value = ''
                      }}
                      className="absolute top-2 right-2 w-7 h-7 bg-black/60 hover:bg-red/80 rounded-full flex items-center justify-center text-white transition-colors"
                    >
                      <X size={14} />
                    </button>
                  </div>
                ) : (
                  <div className="h-40 flex flex-col items-center justify-center gap-2 text-muted">
                    <Upload size={24} />
                    <p className="text-sm">Click to upload poster</p>
                    <p className="text-xs">PNG, JPG, WEBP (max 5MB)</p>
                  </div>
                )}
              </div>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={handlePosterChange}
              />
            </div>

            <Input
              id="edit-title"
              label="Event Title"
              error={errors.title?.message}
              required
              {...register('title')}
            />

            <div>
              <label className="text-sm font-medium text-secondary block mb-1.5">
                Description <span className="text-red">*</span>
              </label>
              <textarea
                {...register('description')}
                rows={4}
                className="input-base resize-none"
              />
              {errors.description && <p className="text-xs text-red mt-1">{errors.description.message}</p>}
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <CustomSelect
                  id="edit-category"
                  label="Category"
                  placeholder="Select category"
                  options={CATEGORIES}
                  value={selectedCategory}
                  onChange={(val) => setValue('category', val, { shouldValidate: true })}
                  error={errors.category?.message}
                />
              </div>
              <Input
                id="edit-capacity"
                label="Capacity"
                type="number"
                min={event?.registered_count || 1}
                leftIcon={<Users size={16} />}
                error={errors.capacity?.message}
                required
                {...register('capacity')}
              />
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <Input
                id="edit-start"
                label="Start Date & Time"
                type="datetime-local"
                leftIcon={<Calendar size={16} />}
                error={errors.start_time?.message}
                required
                {...register('start_time')}
              />
              <Input
                id="edit-end"
                label="End Date & Time"
                type="datetime-local"
                leftIcon={<Clock size={16} />}
                error={errors.end_time?.message}
                required
                {...register('end_time')}
              />
            </div>

            <Input
              id="edit-deadline"
              label="Registration Deadline (optional)"
              type="datetime-local"
              leftIcon={<Calendar size={16} />}
              {...register('registration_deadline')}
            />

            {/* Price / Free toggle */}
            <div className="glass-strong rounded-2xl p-4 space-y-3 border border-[var(--glass-border)] shadow-[var(--glass-shadow)]">
              <div className="flex items-center justify-between gap-4">
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-primary">Event Pricing</p>
                  <p className="text-xs text-muted mt-0.5">Toggle to set paid or free registration</p>
                </div>
                <Toggle
                  id="edit-pricing-toggle"
                  checked={!isFree}
                  onChange={(paid) => setIsFree(!paid)}
                  label={!isFree ? 'Paid' : 'Free'}
                  className="flex-shrink-0"
                />
              </div>
              {isFree ? (
                <p className="text-xs text-secondary italic">Free event — no payment required for registration</p>
              ) : (
                <Input
                  id="edit-price"
                  label="Registration Fee (₹)"
                  type="number"
                  min={1}
                  placeholder="e.g. 200"
                  leftIcon={<span className="text-sm font-medium leading-none">₹</span>}
                  error={errors.price?.message}
                  required
                  {...register('price')}
                />
              )}
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <Input
                  id="edit-venue"
                  label="Venue"
                  placeholder="e.g. Main Auditorium, Block B"
                  error={errors.venue_name?.message}
                  list="venue-suggestions"
                  maxLength={100}
                  required
                  {...register('venue_name')}
                />
                <p className="text-xs text-muted mt-1">Type the place where the event will be held.</p>
                <datalist id="venue-suggestions">
                  {venues?.map(v => (
                    <option key={v.id} value={v.name} />
                  ))}
                </datalist>
              </div>
              <div>
                <Input
                  id="edit-city"
                  label="City"
                  placeholder="e.g. Jalgaon"
                  error={errors.venue_city?.message}
                  maxLength={60}
                  {...register('venue_city')}
                />
              </div>
            </div>

            <Input
              id="edit-tags"
              label="Tags (comma-separated)"
              {...register('tags')}
            />

            {/* Extra Registration Fields */}
            <div className="glass-strong rounded-2xl p-4 space-y-3 border border-[var(--glass-border)] shadow-[var(--glass-shadow)]">
              <div className="flex items-center justify-between">
                <div>
                  <label className="text-sm font-medium text-secondary">Additional Registration Fields</label>
                  <p className="text-xs text-muted mt-0.5">Define custom questions for students (e.g. Team Name, T-shirt Size)</p>
                </div>
                <Button type="button" variant="ghost" size="sm" onClick={addExtraField} leftIcon={<Plus size={14} />}>
                  Add Field
                </Button>
              </div>

              {extraFields.length === 0 ? (
                <p className="text-xs text-muted italic">No extra fields defined for this event.</p>
              ) : (
                <div className="space-y-2">
                  {extraFields.map((field, idx) => (
                    <div key={field.key} className="flex flex-wrap sm:flex-nowrap gap-2 items-center bg-[var(--bg-card-hover)]/40 p-2.5 rounded-xl border border-[var(--border)]">
                      <input
                        type="text"
                        placeholder="Field Label (e.g. Team Name)"
                        value={field.label}
                        onChange={(e) => updateExtraField(idx, 'label', e.target.value)}
                        className="input-base text-xs py-1.5 flex-1"
                      />
                      <CustomSelect
                        size="sm"
                        value={field.type}
                        onChange={(val) => updateExtraField(idx, 'type', val)}
                        options={[
                          { value: 'text', label: 'Text' },
                          { value: 'number', label: 'Number' },
                        ]}
                        className="w-28 flex-shrink-0"
                      />
                      <label className="flex items-center gap-2 text-xs font-medium text-[var(--text-secondary)] cursor-pointer flex-shrink-0 px-2 select-none">
                        <input
                          type="checkbox"
                          checked={field.required}
                          onChange={(e) => updateExtraField(idx, 'required', e.target.checked)}
                          className="w-4 h-4 rounded border-[var(--border)] text-accent focus:ring-2 focus:ring-accent focus:ring-offset-1 bg-[var(--bg-card)] accent-[var(--accent)]"
                        />
                        Required
                      </label>
                      <button
                        type="button"
                        onClick={() => removeExtraField(idx)}
                        className="p-1.5 text-muted hover:text-red transition-colors"
                        title="Remove field"
                      >
                        <Minus size={14} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="flex gap-3 pt-2">
              <Button variant="secondary" type="button" onClick={() => navigate(-1)}>Cancel</Button>
              <Button type="submit" loading={updateMutation.isPending} disabled={updateMutation.isPending} className="flex-1">
                Save Changes
              </Button>
            </div>
          </form>
        </motion.div>
      </div>

      {/* Delete Confirmation Modal */}
      <Modal
        isOpen={showDeleteModal === 'confirm'}
        onClose={() => setShowDeleteModal(null)}
        title="Delete Event"
        footer={
          <>
            <Button variant="ghost" onClick={() => setShowDeleteModal(null)}>Cancel</Button>
            <Button
              variant="secondary"
              className="text-red border-red/40 hover:bg-red/10"
              loading={deleteMutation.isPending}
              onClick={() => deleteMutation.mutate()}
              leftIcon={<Trash2 size={14} />}
            >
              Delete
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <div className="flex items-start gap-3 p-3 rounded-xl bg-red/10 border border-red/20">
            <AlertTriangle size={18} className="text-red flex-shrink-0 mt-0.5" />
            <p className="text-sm text-secondary">
              Are you sure you want to delete <strong className="text-primary">"{event?.title}"</strong>?
            </p>
          </div>
          <p className="text-xs text-secondary">
            • If students have registered, the event will be <strong>cancelled</strong> (not hard-deleted) and they'll be notified.<br />
            • Paid registrations will be flagged for refund.<br />
            • If no registrations exist, the event will be permanently deleted.
          </p>
        </div>
      </Modal>
    </Layout>
  )
}
