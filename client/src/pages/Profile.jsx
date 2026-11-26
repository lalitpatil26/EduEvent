import { useState, useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import {
  User, Mail, Building2, GraduationCap, Calendar, Shield,
  Check, Save, RotateCcw, Camera, Lock, KeyRound, Ticket,
  Award, Sparkles, AlertCircle
} from 'lucide-react'
import toast from 'react-hot-toast'
import Layout from '../components/layout/Layout'
import Button from '../components/ui/Button'
import RoleLabel from '../components/ui/RoleLabel'
import CustomSelect from '../components/ui/CustomSelect'
import { useAuth } from '../context/AuthContext'
import api from '../lib/api'

const DEPARTMENTS = [
  'Computer Engineering',
  'Information Technology',
  'Electronics & Telecommunication',
  'Mechanical Engineering',
  'Civil Engineering',
  'Electrical Engineering',
  'Data Science & AI',
  'MBA / Management',
  'Other',
]

const YEARS = [
  { value: 1, label: '1st Year' },
  { value: 2, label: '2nd Year' },
  { value: 3, label: '3rd Year' },
  { value: 4, label: '4th Year' },
]

const profileSchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters'),
  department: z.string().optional().nullable(),
  year: z.coerce.number().int().min(1).max(6).optional().nullable(),
})

const passwordSchema = z.object({
  password: z.string().min(8, 'New password must be at least 8 characters'),
  confirmPassword: z.string().min(8, 'Confirm password is required'),
}).refine(data => data.password === data.confirmPassword, {
  message: "Passwords do not match",
  path: ['confirmPassword'],
})

export default function Profile() {
  const queryClient = useQueryClient()
  const { user, profile, refreshProfile, updatePassword } = useAuth()
  const prefersReducedMotion = useReducedMotion()
  const [activeTab, setActiveTab] = useState('personal') // 'personal' | 'college' | 'security'
  const [isUpdating, setIsUpdating] = useState(false)
  const [justSaved, setJustSaved] = useState(false)
  const [isChangingPassword, setIsChangingPassword] = useState(false)

  const role = profile?.role || 'student'
  const isStudent = role === 'student'
  const isOrganizer = role === 'organizer'
  const isAdmin = role === 'admin'

  // Load existing contextual stats using endpoints already available
  const { data: studentRegs } = useQuery({
    queryKey: ['my-registrations'],
    queryFn: async () => (await api.get('/api/registrations/my')).data,
    enabled: isStudent,
  })

  const { data: organizerEvents } = useQuery({
    queryKey: ['organizer-events'],
    queryFn: async () => (await api.get('/api/events/my')).data,
    enabled: isOrganizer,
  })

  const { data: adminStats } = useQuery({
    queryKey: ['admin-stats'],
    queryFn: async () => (await api.get('/api/admin/stats')).data,
    enabled: isAdmin,
  })

  // Primary profile form
  const {
    register,
    handleSubmit,
    setValue,
    watch,
    reset,
    formState: { errors, isDirty, isValid }
  } = useForm({
    resolver: zodResolver(profileSchema),
    mode: 'onChange',
    defaultValues: {
      name: profile?.name || '',
      department: profile?.department || '',
      year: profile?.year || 1,
    }
  })

  // Security password change form
  const {
    register: registerPassword,
    handleSubmit: handlePasswordSubmit,
    reset: resetPasswordForm,
    formState: { errors: passwordErrors }
  } = useForm({
    resolver: zodResolver(passwordSchema),
  })

  // Synchronize profile values when auth context refreshes
  useEffect(() => {
    if (profile) {
      reset({
        name: profile.name || '',
        department: profile.department || '',
        year: profile.year || 1,
      })
    }
  }, [profile, reset])

  // Warn before browser tab reload/close if unsaved changes exist
  useEffect(() => {
    const handleBeforeUnload = (e) => {
      if (isDirty) {
        e.preventDefault()
        e.returnValue = ''
      }
    }
    window.addEventListener('beforeunload', handleBeforeUnload)
    return () => window.removeEventListener('beforeunload', handleBeforeUnload)
  }, [isDirty])

  const selectedDepartment = watch('department')
  const selectedYear = watch('year')

  const onProfileSubmit = async (values) => {
    setIsUpdating(true)
    setJustSaved(false)
    try {
      const { data: updatedUser } = await api.patch('/api/users/me', {
        name: values.name?.trim(),
        department: values.department || null,
        year: isStudent && values.year ? Number(values.year) : null,
      })

      if (refreshProfile) {
        await refreshProfile()
      }

      // Invalidate relevant caches so dashboard, tickets, attendee lists and admin views reflect the new name immediately
      queryClient.invalidateQueries(['my-registrations'])
      queryClient.invalidateQueries(['admin-registrations'])
      queryClient.invalidateQueries(['admin-users'])
      queryClient.invalidateQueries(['event-registrations'])
      queryClient.invalidateQueries(['attendance'])

      toast.success('Profile updated successfully!')
      setJustSaved(true)
      setTimeout(() => setJustSaved(false), 2400)
    } catch (err) {
      const msg = err.response?.data?.message || err.message || 'Failed to update profile.'
      toast.error(msg)
    } finally {
      setIsUpdating(false)
    }
  }

  const handleDiscardChanges = () => {
    reset({
      name: profile?.name || '',
      department: profile?.department || '',
      year: profile?.year || 1,
    })
    toast('Changes discarded', { icon: '↩️' })
  }

  const onPasswordSubmit = async ({ password }) => {
    setIsChangingPassword(true)
    try {
      await updatePassword(password)
      toast.success('Password updated successfully!')
      resetPasswordForm()
    } catch (err) {
      toast.error(err.message || 'Failed to update password.')
    } finally {
      setIsChangingPassword(false)
    }
  }

  // Member Since date string
  const memberSinceFormatted = profile?.created_at
    ? new Date(profile.created_at).toLocaleDateString('en-US', { month: 'short', year: 'numeric' })
    : 'Oct 2026'

  // Stat chips derived from already loaded queries
  const registeredCount = studentRegs?.length ?? 0
  const attendedCount = studentRegs?.filter(r => r.status === 'attended')?.length ?? 0
  const createdEventsCount = organizerEvents?.length ?? 0
  const totalAdminUsers = adminStats?.total_users ?? 0
  const totalAdminEvents = adminStats?.total_events ?? 0

  const tabs = [
    { id: 'personal', label: 'Personal Info', icon: User },
    { id: 'college', label: 'College Details', icon: Building2 },
    { id: 'security', label: 'Security', icon: KeyRound },
  ]

  return (
    <Layout>
      <div className="page-container py-10 pb-6 relative">
        {/* Profile Header Banner */}
        <motion.div
          className="glass-strong glass-highlight rounded-3xl p-6 sm:p-8 border border-[var(--glass-border)] shadow-[var(--glass-shadow)] relative overflow-hidden mb-8"
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, ease: 'easeOut' }}
        >
          {/* Subtle decorative glow orb */}
          <div className="absolute -top-12 -right-12 w-48 h-48 rounded-full bg-red/10 blur-3xl pointer-events-none" />

          <div className="flex flex-col sm:flex-row items-center sm:items-start justify-between gap-6 relative z-10">
            {/* Left: Avatar + Details */}
            <div className="flex flex-col sm:flex-row items-center sm:items-start gap-5 text-center sm:text-left">
              {/* Avatar Pill with Camera Hover Icon */}
              <div className="relative group">
                <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-3xl bg-accent-soft border-2 border-accent/30 flex items-center justify-center text-accent font-serif font-bold text-3xl sm:text-4xl shadow-sm select-none">
                  {profile?.name?.[0]?.toUpperCase() || user?.email?.[0]?.toUpperCase() || 'U'}
                </div>
                <button
                  type="button"
                  disabled
                  title="Coming soon"
                  className="absolute -bottom-1 -right-1 w-8 h-8 rounded-full bg-[var(--bg-card)] border border-[var(--border)] text-muted flex items-center justify-center shadow-md cursor-not-allowed transition-transform group-hover:scale-105"
                  aria-label="Edit avatar photo (coming soon)"
                >
                  <Camera size={14} />
                </button>
              </div>

              {/* Title, Role & Metadata */}
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2.5">
                  <h1 className="font-serif text-2xl sm:text-3xl font-bold text-primary tracking-tight">
                    {profile?.name || 'Account Profile'}
                  </h1>
                  <RoleLabel role={role} />
                </div>
                <p className="text-secondary text-xs sm:text-sm font-medium">
                  {user?.email}
                </p>
                <div className="flex items-center justify-center sm:justify-start gap-1.5 text-muted text-xs pt-1">
                  <Calendar size={13} className="text-red flex-shrink-0" />
                  <span>Member since {memberSinceFormatted}</span>
                </div>
              </div>
            </div>

            {/* Right: Stat Chips */}
            <div className="flex flex-wrap items-center justify-center sm:justify-end gap-2.5 w-full sm:w-auto pt-2 sm:pt-0">
              {isStudent && (
                <>
                  <div className="glass-panel px-3.5 py-2 rounded-2xl border border-[var(--glass-border)] shadow-sm flex items-center gap-2.5 min-w-[105px]">
                    <div className="w-8 h-8 rounded-xl bg-red/10 text-red flex items-center justify-center flex-shrink-0">
                      <Ticket size={15} />
                    </div>
                    <div className="text-left">
                      <div className="text-base font-bold text-primary leading-tight font-serif">
                        {registeredCount}
                      </div>
                      <div className="text-[10px] text-muted uppercase tracking-wider font-semibold">
                        Registered
                      </div>
                    </div>
                  </div>
                  <div className="glass-panel px-3.5 py-2 rounded-2xl border border-[var(--glass-border)] shadow-sm flex items-center gap-2.5 min-w-[105px]">
                    <div className="w-8 h-8 rounded-xl bg-emerald-500/10 text-emerald-500 flex items-center justify-center flex-shrink-0">
                      <Award size={15} />
                    </div>
                    <div className="text-left">
                      <div className="text-base font-bold text-primary leading-tight font-serif">
                        {attendedCount}
                      </div>
                      <div className="text-[10px] text-muted uppercase tracking-wider font-semibold">
                        Attended
                      </div>
                    </div>
                  </div>
                </>
              )}

              {isOrganizer && (
                <div className="glass-panel px-4 py-2 rounded-2xl border border-[var(--glass-border)] shadow-sm flex items-center gap-3">
                  <div className="w-8 h-8 rounded-xl bg-red/10 text-red flex items-center justify-center flex-shrink-0">
                    <Calendar size={15} />
                  </div>
                  <div className="text-left">
                    <div className="text-base font-bold text-primary leading-tight font-serif">
                      {createdEventsCount}
                    </div>
                    <div className="text-[10px] text-muted uppercase tracking-wider font-semibold">
                      Events Created
                    </div>
                  </div>
                </div>
              )}

              {isAdmin && (
                <>
                  <div className="glass-panel px-3.5 py-2 rounded-2xl border border-[var(--glass-border)] shadow-sm flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-xl bg-red/10 text-red flex items-center justify-center flex-shrink-0">
                      <User size={15} />
                    </div>
                    <div className="text-left">
                      <div className="text-base font-bold text-primary leading-tight font-serif">
                        {totalAdminUsers}
                      </div>
                      <div className="text-[10px] text-muted uppercase tracking-wider font-semibold">
                        Total Users
                      </div>
                    </div>
                  </div>
                  <div className="glass-panel px-3.5 py-2 rounded-2xl border border-[var(--glass-border)] shadow-sm flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-xl bg-red/10 text-red flex items-center justify-center flex-shrink-0">
                      <Calendar size={15} />
                    </div>
                    <div className="text-left">
                      <div className="text-base font-bold text-primary leading-tight font-serif">
                        {totalAdminEvents}
                      </div>
                      <div className="text-[10px] text-muted uppercase tracking-wider font-semibold">
                        Total Events
                      </div>
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
        </motion.div>

        {/* Glass Segmented Tabs */}
        <div className="flex items-center justify-center mb-6 overflow-x-auto scrollbar-none pb-1">
          <div
            role="tablist"
            aria-label="Profile navigation tabs"
            className="lg-segmented-track p-1.5 rounded-full inline-flex items-center gap-1 border border-[var(--glass-border)] shadow-sm select-none"
          >
            {tabs.map((tab) => {
              const isActive = activeTab === tab.id
              const Icon = tab.icon
              return (
                <button
                  key={tab.id}
                  role="tab"
                  id={`profile-tab-${tab.id}`}
                  aria-selected={isActive}
                  aria-controls={`profile-panel-${tab.id}`}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className="relative px-4 sm:px-5 py-2 rounded-full text-xs sm:text-sm font-medium transition-colors duration-200 flex items-center gap-2 outline-none focus-visible:ring-2 focus-visible:ring-red/50 cursor-pointer"
                >
                  {isActive && (
                    <motion.div
                      layoutId="profile-tab-thumb"
                      className="absolute inset-0 bg-accent rounded-full z-0 overflow-hidden shadow-sm"
                      transition={
                        prefersReducedMotion
                          ? { duration: 0 }
                          : { type: 'spring', stiffness: 420, damping: 32 }
                      }
                    />
                  )}
                  <Icon
                    size={15}
                    className={`relative z-10 transition-colors ${isActive ? 'text-white' : 'text-muted group-hover:text-primary'
                      }`}
                  />
                  <span
                    className={`relative z-10 font-medium tracking-wide transition-colors ${isActive ? 'text-white font-semibold' : 'text-secondary hover:text-primary'
                      }`}
                  >
                    {tab.label}
                  </span>
                </button>
              )
            })}
          </div>
        </div>

        {/* Tab Content Cards */}
        <form onSubmit={handleSubmit(onProfileSubmit)}>
          <div className="glass-strong rounded-3xl p-6 sm:p-8 border border-[var(--glass-border)] shadow-[var(--glass-shadow)] relative min-h-[290px]">
            <AnimatePresence mode="wait">
              {activeTab === 'personal' && (
                <motion.div
                  key="personal-tab"
                  role="tabpanel"
                  id="profile-panel-personal"
                  aria-labelledby="profile-tab-personal"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  transition={{ duration: 0.2 }}
                  className="space-y-6"
                >
                  <div className="border-b border-[var(--border)] pb-3 flex items-center gap-2">
                    <User size={18} className="text-red" />
                    <h2 className="font-semibold text-primary text-base">Personal Information</h2>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-5 sm:gap-6">
                    {/* Full Name */}
                    <div className="flex flex-col gap-1.5">
                      <label htmlFor="profile-name" className="text-xs font-semibold text-secondary uppercase tracking-wider">
                        Full Name <span className="text-red">*</span>
                      </label>
                      <div className="relative">
                        <div className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted pointer-events-none">
                          <User size={16} />
                        </div>
                        <input
                          id="profile-name"
                          type="text"
                          placeholder="Your legal or college name"
                          className={`w-full h-11 px-4 pl-10 rounded-xl text-sm transition-all duration-200 outline-none glass-strong border text-primary shadow-sm ${errors.name
                              ? 'border-red focus:border-red focus:ring-2 focus:ring-red/20'
                              : 'border-[var(--glass-border)] focus:border-red focus:ring-2 focus:ring-red/20'
                            }`}
                          {...register('name')}
                        />
                      </div>
                      {errors.name ? (
                        <p className="text-xs text-red mt-0.5">{errors.name.message}</p>
                      ) : (
                        <p className="text-[11px] text-muted mt-0.5">Appears on tickets, certificates, and event registrations.</p>
                      )}
                    </div>

                    {/* Email (Read-only) */}
                    <div className="flex flex-col gap-1.5">
                      <label htmlFor="profile-email" className="text-xs font-semibold text-secondary uppercase tracking-wider">
                        College Email
                      </label>
                      <div className="relative">
                        <div className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted pointer-events-none">
                          <Mail size={16} />
                        </div>
                        <input
                          id="profile-email"
                          type="email"
                          value={user?.email || ''}
                          readOnly
                          disabled
                          className="w-full h-11 px-4 pl-10 pr-10 rounded-xl text-sm glass-strong border border-[var(--glass-border)] bg-[var(--bg-card-hover)]/40 text-primary opacity-80 cursor-not-allowed select-all shadow-sm"
                        />
                        <div className="absolute right-3.5 top-1/2 -translate-y-1/2 text-muted pointer-events-none" title="Read only">
                          <Lock size={15} />
                        </div>
                      </div>
                      <p className="text-[11px] text-muted mt-0.5">
                        Linked to college verification and can't be changed.
                      </p>
                    </div>
                  </div>
                </motion.div>
              )}

              {activeTab === 'college' && (
                <motion.div
                  key="college-tab"
                  role="tabpanel"
                  id="profile-panel-college"
                  aria-labelledby="profile-tab-college"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  transition={{ duration: 0.2 }}
                  className="space-y-6"
                >
                  <div className="border-b border-[var(--border)] pb-3 flex items-center gap-2">
                    <Building2 size={18} className="text-red" />
                    <h2 className="font-semibold text-primary text-base">Academic & Department Details</h2>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-5 sm:gap-6">
                    {/* Department / Branch */}
                    <div className="flex flex-col gap-1.5 w-full">
                      <CustomSelect
                        id="profile-department"
                        label="Department / Branch"
                        placeholder="Select your department"
                        leftIcon={<Building2 size={16} />}
                        options={DEPARTMENTS}
                        value={selectedDepartment}
                        onChange={(val) => setValue('department', val, { shouldDirty: true })}
                        error={errors.department?.message}
                        hint="Helps filter relevant club events and workshops."
                      />
                    </div>

                    {/* Current Year of Study — Students only */}
                    {isStudent ? (
                      <div className="flex flex-col gap-1.5 w-full">
                        <CustomSelect
                          id="profile-year"
                          label="Current Year of Study"
                          placeholder="Select current year"
                          leftIcon={<GraduationCap size={16} />}
                          options={YEARS}
                          value={selectedYear}
                          onChange={(val) => setValue('year', val, { shouldDirty: true })}
                          error={errors.year?.message}
                          hint="Used for year-specific competition eligibility."
                        />
                      </div>
                    ) : (
                      <div className="hidden md:flex flex-col justify-center p-4 rounded-2xl bg-[var(--bg-card-hover)]/30 border border-[var(--glass-border)] text-xs text-muted">
                        <p className="font-medium text-secondary">Institutional Role</p>
                        <p className="mt-0.5">
                          As an account with role <strong>{role}</strong>, academic year tracking is not applicable.
                        </p>
                      </div>
                    )}
                  </div>
                </motion.div>
              )}

              {activeTab === 'security' && (
                <motion.div
                  key="security-tab"
                  role="tabpanel"
                  id="profile-panel-security"
                  aria-labelledby="profile-tab-security"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -10 }}
                  transition={{ duration: 0.2 }}
                  className="space-y-6"
                >
                  <div className="border-b border-[var(--border)] pb-3 flex items-center gap-2">
                    <KeyRound size={18} className="text-red" />
                    <h2 className="font-semibold text-primary text-base">Security & Password</h2>
                  </div>

                  <div className="max-w-md space-y-4">
                    <p className="text-xs text-secondary leading-relaxed">
                      Update your account password. Choose a strong combination of letters, numbers, and symbols.
                    </p>

                    <div className="space-y-4 pt-1">
                      <div className="flex flex-col gap-1.5">
                        <label className="text-xs font-semibold text-secondary uppercase tracking-wider">
                          New Password
                        </label>
                        <div className="relative">
                          <div className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted pointer-events-none">
                            <Lock size={16} />
                          </div>
                          <input
                            type="password"
                            placeholder="At least 8 characters"
                            className="w-full h-11 px-4 pl-10 rounded-xl text-sm transition-all duration-200 outline-none glass-strong border border-[var(--glass-border)] text-primary focus:border-red focus:ring-2 focus:ring-red/20 shadow-sm"
                            {...registerPassword('password')}
                          />
                        </div>
                        {passwordErrors.password && (
                          <p className="text-xs text-red mt-0.5">{passwordErrors.password.message}</p>
                        )}
                      </div>

                      <div className="flex flex-col gap-1.5">
                        <label className="text-xs font-semibold text-secondary uppercase tracking-wider">
                          Confirm New Password
                        </label>
                        <div className="relative">
                          <div className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted pointer-events-none">
                            <Lock size={16} />
                          </div>
                          <input
                            type="password"
                            placeholder="Re-type new password"
                            className="w-full h-11 px-4 pl-10 rounded-xl text-sm transition-all duration-200 outline-none glass-strong border border-[var(--glass-border)] text-primary focus:border-red focus:ring-2 focus:ring-red/20 shadow-sm"
                            {...registerPassword('confirmPassword')}
                          />
                        </div>
                        {passwordErrors.confirmPassword && (
                          <p className="text-xs text-red mt-0.5">{passwordErrors.confirmPassword.message}</p>
                        )}
                      </div>

                      <div className="pt-2">
                        <Button
                          type="button"
                          variant="primary"
                          loading={isChangingPassword}
                          onClick={handlePasswordSubmit(onPasswordSubmit)}
                          leftIcon={<KeyRound size={15} />}
                        >
                          Update Password
                        </Button>
                      </div>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

        </form>

        {/* Sticky Save Bar — Sits at bottom of viewport while scrolling form, stops at end of wrapper above footer */}
        <AnimatePresence>
          {isDirty && (
            <motion.div
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 24 }}
              transition={{ duration: 0.25, ease: 'easeOut' }}
              style={{
                bottom: 'max(16px, env(safe-area-inset-bottom, 16px))',
                zIndex: 'var(--z-savebar, 50)',
              }}
              className="sticky w-full mt-6 pointer-events-auto select-none"
            >
              <div
                style={{
                  background: 'var(--savebar-bg, rgba(28, 28, 28, 0.90))',
                }}
                className="w-full rounded-2xl p-3.5 sm:px-6 sm:py-3.5 border border-[var(--glass-border)] shadow-[0_12px_40px_rgba(0,0,0,0.45)] backdrop-blur-xl flex flex-col sm:flex-row items-center justify-between gap-3 overflow-hidden"
              >
                <div className="flex items-center gap-2.5 text-xs sm:text-sm text-primary font-medium w-full sm:w-auto justify-center sm:justify-start">
                  <span className="w-2.5 h-2.5 rounded-full bg-amber-500 animate-pulse flex-shrink-0" />
                  <span>You have unsaved changes</span>
                </div>

                <div className="flex items-center gap-2.5 w-full sm:w-auto justify-end shrink-0">
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={handleDiscardChanges}
                    disabled={isUpdating}
                    leftIcon={<RotateCcw size={14} />}
                    className="flex-1 sm:flex-initial min-w-[90px]"
                  >
                    Discard
                  </Button>
                  <Button
                    type="button"
                    variant="primary"
                    size="sm"
                    loading={isUpdating}
                    disabled={!isValid || isUpdating}
                    onClick={handleSubmit(onProfileSubmit)}
                    leftIcon={justSaved ? <Check size={15} /> : <Save size={15} />}
                    className="flex-1 sm:flex-initial min-w-[120px] shadow-sm"
                  >
                    {justSaved ? 'Saved!' : 'Save Changes'}
                  </Button>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </Layout>
  )
}
