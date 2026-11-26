import { useState, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { motion } from 'framer-motion'
import { Upload, X, Plus, Minus, Calendar, Clock, MapPin, Users, Tag, IndianRupee } from 'lucide-react'
import toast from 'react-hot-toast'
import Layout from '../../components/layout/Layout'
import Button from '../../components/ui/Button'
import Input from '../../components/ui/Input'
import CustomSelect from '../../components/ui/CustomSelect'
import Toggle from '../../components/ui/Toggle'
import { useAuth } from '../../context/AuthContext'
import api from '../../lib/api'
import { kolkataToUtcIso } from '../../lib/dateUtils'

function generateUUID() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID()
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = Math.random() * 16 | 0
    const v = c === 'x' ? r : (r & 0x3 | 0x8)
    return v.toString(16)
  })
}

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
  club_id: z.string().optional(),
  start_time: z.string().min(1, 'Start date/time is required'),
  end_time: z.string().min(1, 'End date/time is required'),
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

export default function CreateEvent() {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { profile } = useAuth()
  const isAdmin = profile?.role === 'admin'
  const [poster, setPoster] = useState(null)
  const [posterPreview, setPosterPreview] = useState(null)
  const [schedule, setSchedule] = useState([{ time: '', title: '', description: '' }])
  const [isFree, setIsFree] = useState(true)
  const [extraFields, setExtraFields] = useState([])
  const idempotencyKeyRef = useRef(generateUUID())
  const isSubmittingRef = useRef(false)

  const { data: venues } = useQuery({
    queryKey: ['venues'],
    queryFn: async () => {
      const { data } = await api.get('/api/venues')
      return data
    },
  })

  const { data: clubs } = useQuery({
    queryKey: ['clubs'],
    queryFn: async () => {
      const { data } = await api.get('/api/clubs')
      return data
    },
  })

  const { register, handleSubmit, setValue, watch, formState: { errors } } = useForm({
    resolver: zodResolver(schema),
  })

  const selectedCategory = watch('category')
  const selectedClub = watch('club_id')

  const createMutation = useMutation({
    mutationFn: async (formData) => {
      const { data } = await api.post('/api/events', formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
          'X-Idempotency-Key': idempotencyKeyRef.current,
        },
      })
      return data
    },
    onSuccess: (data) => {
      isSubmittingRef.current = false
      queryClient.invalidateQueries({ queryKey: ['events'] })
      queryClient.invalidateQueries({ queryKey: ['organizer-events'] })
      queryClient.invalidateQueries({ queryKey: ['admin-pending-events'] })
      if (isAdmin) {
        toast.success('Event created successfully.')
        navigate(`/events/${data.id || ''}`)
      } else {
        toast.success('Event submitted for admin approval.')
        navigate('/organizer')
      }
    },
    onError: (err) => {
      isSubmittingRef.current = false
      const errs = err.response?.data?.errors
      if (errs && errs.length > 0) {
        toast.error(errs.map(e => `${e.field}: ${e.message}`).join(', '))
      } else {
        toast.error(err.response?.data?.message || 'Failed to create event.')
      }
    },
  })

  const handlePosterChange = (e) => {
    const file = e.target.files[0]
    if (file) {
      setPoster(file)
      setPosterPreview(URL.createObjectURL(file))
    }
  }

  const onSubmit = (values) => {
    if (createMutation.isPending || isSubmittingRef.current) return
    isSubmittingRef.current = true

    const fd = new FormData()
    Object.entries(values).forEach(([k, v]) => {
      if (k === 'price' || k === 'start_time' || k === 'end_time' || k === 'registration_deadline') return
      if (v !== undefined && v !== null && v !== '') {
        fd.append(k, v)
      }
    })

    // Convert local India datetime-local to explicit UTC ISO string
    if (values.start_time) {
      fd.append('start_time', kolkataToUtcIso(values.start_time))
    }
    if (values.end_time) {
      fd.append('end_time', kolkataToUtcIso(values.end_time))
    }
    if (values.registration_deadline) {
      fd.append('registration_deadline', kolkataToUtcIso(values.registration_deadline))
    }

    fd.append('is_free', String(isFree))
    fd.append('price', isFree ? '0' : String(Number(values.price) || 0))
    fd.append('extra_fields', JSON.stringify(extraFields.filter(f => f.label?.trim())))
    fd.append('schedule', JSON.stringify(schedule.filter(s => s.time && s.title)))
    fd.append('idempotency_key', idempotencyKeyRef.current)
    if (poster) fd.append('poster', poster)
    createMutation.mutate(fd)
  }

  const addScheduleItem = () => setSchedule([...schedule, { time: '', title: '', description: '' }])
  const removeScheduleItem = (i) => setSchedule(schedule.filter((_, idx) => idx !== i))
  const updateScheduleItem = (i, field, value) => {
    const next = [...schedule]
    next[i][field] = value
    setSchedule(next)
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

  return (
    <Layout>
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-10">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
        >
          <h1 className="section-heading mb-2">Create Event</h1>
          <span className="red-divider" />
          {!isAdmin && (
            <p className="text-secondary text-xs mt-3 mb-8">
              Admin will review this event before it goes live.
            </p>
          )}

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
            {/* Poster upload */}
            <div>
              <label className="text-sm font-medium text-secondary block mb-2">Event Poster</label>
              <div
                className={`relative border-2 border-dashed rounded-2xl transition-colors
                  ${posterPreview ? 'border-transparent' : 'border-[var(--border)] hover:border-red/40'}`}
              >
                {posterPreview ? (
                  <div className="relative">
                    <img src={posterPreview} alt="Poster preview"
                      className="w-full h-48 object-cover rounded-2xl" />
                    <button
                      type="button"
                      onClick={() => { setPoster(null); setPosterPreview(null) }}
                      className="absolute top-3 right-3 p-1.5 bg-[var(--bg-page)]/80 rounded-lg text-primary hover:text-red transition-colors"
                    >
                      <X size={16} />
                    </button>
                  </div>
                ) : (
                  <label htmlFor="poster-upload" className="flex flex-col items-center gap-3 p-10 cursor-pointer">
                    <Upload size={28} className="text-muted" />
                    <div className="text-center">
                      <p className="text-primary text-sm font-medium">Click to upload poster</p>
                      <p className="text-muted text-xs mt-1">JPG, PNG, WebP up to 5MB</p>
                    </div>
                    <input
                      id="poster-upload"
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={handlePosterChange}
                    />
                  </label>
                )}
              </div>
            </div>

            <Input
              id="event-title"
              label="Event Title"
              placeholder="e.g. HackFest 2024"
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
                id="event-description"
                rows={4}
                placeholder="Describe your event..."
                className="input-base resize-none"
              />
              {errors.description && <p className="text-xs text-red mt-1">{errors.description.message}</p>}
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <CustomSelect
                  id="event-category"
                  label="Category"
                  required
                  placeholder="Select category"
                  options={CATEGORIES}
                  value={selectedCategory}
                  onChange={(val) => setValue('category', val, { shouldValidate: true })}
                  error={errors.category?.message}
                />
              </div>

              <Input
                id="event-capacity"
                label="Capacity"
                type="number"
                min={1}
                placeholder="e.g. 200"
                leftIcon={<Users size={16} />}
                error={errors.capacity?.message}
                required
                {...register('capacity')}
              />
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <Input
                id="event-start"
                label="Start Date & Time"
                type="datetime-local"
                leftIcon={<Calendar size={16} />}
                error={errors.start_time?.message}
                required
                {...register('start_time')}
              />
              <Input
                id="event-end"
                label="End Date & Time"
                type="datetime-local"
                leftIcon={<Clock size={16} />}
                error={errors.end_time?.message}
                required
                {...register('end_time')}
              />
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <Input
                  id="event-venue"
                  label="Venue"
                  placeholder="e.g. Main Auditorium, Block B"
                  leftIcon={<MapPin size={16} />}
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
                  id="event-city"
                  label="City"
                  placeholder="e.g. Jalgaon"
                  error={errors.venue_city?.message}
                  maxLength={60}
                  {...register('venue_city')}
                />
              </div>
            </div>

            <div>
              <CustomSelect
                id="event-club"
                label="Club"
                placeholder="Select club (optional)"
                options={[
                  { value: '', label: 'Select club (optional)' },
                  ...(clubs?.map(c => ({ value: c.id, label: c.name })) || [])
                ]}
                value={selectedClub}
                onChange={(val) => setValue('club_id', val)}
              />
            </div>

            <Input
              id="event-tags"
              label="Tags (comma-separated)"
              placeholder="coding, hackathon, prizes"
              leftIcon={<Tag size={16} />}
              {...register('tags')}
            />

            {/* Registration Deadline */}
            <Input
              id="event-deadline"
              label="Registration Deadline (optional)"
              type="datetime-local"
              leftIcon={<Calendar size={16} />}
              {...register('registration_deadline')}
            />

            {/* Price / Free Toggle */}
            <div className="glass-strong rounded-2xl p-4 space-y-3 border border-[var(--glass-border)] shadow-[var(--glass-shadow)]">
              <div className="flex items-center justify-between gap-4">
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-primary">Event Pricing</p>
                  <p className="text-xs text-muted mt-0.5">Toggle to set paid or free registration</p>
                </div>
                <Toggle
                  id="event-pricing-toggle"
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
                  id="event-price"
                  label="Registration Fee (₹)"
                  type="number"
                  min={1}
                  placeholder="e.g. 200"
                  leftIcon={<span className="text-sm font-medium leading-none">₹</span>}
                  {...register('price')}
                />
              )}
            </div>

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
                <p className="text-xs text-muted italic">No extra fields added. Standard student profile details will be collected.</p>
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

            {/* Schedule */}
            <div>
              <div className="flex items-center justify-between mb-3">
                <label className="text-sm font-medium text-secondary">Schedule</label>
                <Button type="button" variant="ghost" size="sm" onClick={addScheduleItem}
                  leftIcon={<Plus size={14} />}>
                  Add item
                </Button>
              </div>
              <div className="space-y-3">
                {schedule.map((item, i) => (
                  <div key={i} className="flex gap-2 items-start">
                    <input
                      type="time"
                      value={item.time}
                      onChange={e => updateScheduleItem(i, 'time', e.target.value)}
                      className="input-base w-32 flex-shrink-0 text-xs"
                      placeholder="Time"
                    />
                    <div className="flex-1 space-y-2">
                      <input
                        value={item.title}
                        onChange={e => updateScheduleItem(i, 'title', e.target.value)}
                        placeholder="Activity title"
                        className="input-base text-sm"
                      />
                      <input
                        value={item.description}
                        onChange={e => updateScheduleItem(i, 'description', e.target.value)}
                        placeholder="Optional description"
                        className="input-base text-xs"
                      />
                    </div>
                    {schedule.length > 1 && (
                      <button type="button" onClick={() => removeScheduleItem(i)}
                        className="p-2 text-muted hover:text-red transition-colors mt-0.5">
                        <Minus size={14} />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>

            <div className="flex gap-3 pt-2">
              <Button variant="secondary" onClick={() => navigate(isAdmin ? '/admin' : '/organizer')} type="button">
                Cancel
              </Button>
              <Button
                type="submit"
                loading={createMutation.isPending}
                disabled={createMutation.isPending}
                leftIcon={isAdmin ? <Plus size={16} /> : undefined}
                className="flex-1"
              >
                {createMutation.isPending
                  ? (isAdmin ? 'Creating...' : 'Submitting...')
                  : (isAdmin ? 'Create Event' : 'Submit for Approval')}
              </Button>
            </div>
          </form>
        </motion.div>
      </div>
    </Layout>
  )
}
