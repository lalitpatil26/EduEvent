import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { motion } from 'framer-motion'
import { Mail, Lock, User, Eye, EyeOff, Calendar, Hash, ArrowRight } from 'lucide-react'
import toast from 'react-hot-toast'
import { useAuth } from '../../context/AuthContext'
import { GlassCard, GlassButton, GlassInput } from '../../components/ui/GlassComponents'
import CustomSelect from '../../components/ui/CustomSelect'

const allowedDomain = import.meta.env.VITE_ALLOWED_EMAIL_DOMAIN || 'college.edu'

const schema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters'),
  email: z.string().email('Enter a valid email').refine(
    (val) => val.endsWith(`@${allowedDomain}`),
    `Only ${allowedDomain} email addresses are allowed`
  ),
  department: z.string().min(2, 'Department is required'),
  year: z.coerce.number().int().min(1).max(6),
  password: z.string().min(8, 'Password must be at least 8 characters'),
  confirmPassword: z.string(),
}).refine(d => d.password === d.confirmPassword, {
  message: "Passwords don't match",
  path: ['confirmPassword'],
})

const DEPARTMENTS = [
  'Computer Science', 'Information Technology', 'Electronics',
  'Mechanical', 'Civil', 'Chemical', 'Biotechnology', 'MBA', 'MCA', 'Other'
]

export default function Signup() {
  const { signUp } = useAuth()
  const navigate = useNavigate()
  const [showPass, setShowPass] = useState(false)
  const [done, setDone] = useState(false)
  const [hasError, setHasError] = useState(false)

  const { register, handleSubmit, setValue, watch, formState: { errors, isSubmitting } } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { year: 1 },
  })

  const selectedDepartment = watch('department')

  const onSubmit = async (values) => {
    setHasError(false)
    try {
      await signUp(values)
      setDone(true)
    } catch (err) {
      setHasError(true)
      toast.error(err.message || 'Signup failed. Please try again.')
    }
  }

  if (done) {
    return (
      <div
        className="min-h-screen text-[var(--text-primary)] flex items-center justify-center p-4 relative overflow-hidden transition-colors duration-200"
        style={{
          background: 'var(--bg-gradient)',
          backgroundAttachment: 'scroll',
        }}
      >
        <div className="absolute inset-0 bg-noise pointer-events-none opacity-20 dark:opacity-30" />
        <div className="glass-strong glass-highlight rounded-3xl text-center max-w-md p-8 border border-[var(--glass-border)] shadow-[var(--glass-shadow)] relative overflow-hidden z-10">
          <div className="w-16 h-16 rounded-2xl bg-accent-soft border border-accent/30 flex items-center justify-center mx-auto mb-5 text-accent shadow-sm">
            <Mail size={32} />
          </div>
          <h2 className="font-serif text-2xl font-bold text-[var(--text-primary)] mb-2">Check your email</h2>
          <p className="text-secondary text-xs mb-6 leading-relaxed">
            We've sent a verification link to your college email. Click the link to activate your student account.
          </p>
          <GlassButton variant="primary" onClick={() => navigate('/login')} className="w-full">
            Proceed to Login
          </GlassButton>
        </div>
      </div>
    )
  }

  return (
    <div
      className="min-h-screen text-[var(--text-primary)] flex items-center justify-center p-4 relative overflow-hidden transition-colors duration-200"
      style={{
        background: 'var(--bg-gradient)',
        backgroundAttachment: 'scroll',
      }}
    >
      <div className="absolute inset-0 bg-noise pointer-events-none opacity-20 dark:opacity-30" />
      <motion.div
        className="relative z-10 w-full max-w-md my-8"
        initial={{ opacity: 0, y: 20 }}
        animate={hasError ? { x: [-8, 8, -6, 6, -3, 3, 0] } : { opacity: 1, y: 0 }}
        transition={{ duration: hasError ? 0.4 : 0.5 }}
      >
        <div className="text-center mb-6">
          <Link to="/" className="inline-flex items-center gap-2.5 group">
            <div className="w-10 h-10 bg-accent rounded-2xl flex items-center justify-center shadow-sm group-hover:scale-105 transition-transform duration-300">
              <Calendar size={20} className="text-white" />
            </div>
            <span className="font-serif text-2xl font-bold tracking-tight text-[var(--text-primary)]">
              Edu<span className="text-accent">Events</span>
            </span>
          </Link>
        </div>

        <div className="glass-strong glass-highlight rounded-3xl p-8 border border-[var(--glass-border)] shadow-[var(--glass-shadow)] relative overflow-hidden">
          <div className="mb-6">
            <h1 className="font-serif text-2xl font-bold text-[var(--text-primary)] mb-1">Create Account</h1>
            <p className="text-secondary text-xs">
              Campus portal registration for <span className="text-red font-medium">@{allowedDomain}</span>
            </p>
          </div>

          <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4">
            <GlassInput
              id="signup-name"
              label="Full Name"
              placeholder="e.g. Rahul Sharma"
              leftIcon={<User size={15} />}
              error={errors.name?.message}
              required
              {...register('name')}
            />

            <GlassInput
              id="signup-email"
              label="College Email"
              type="email"
              placeholder={`you@${allowedDomain}`}
              leftIcon={<Mail size={15} />}
              error={errors.email?.message}
              required
              {...register('email')}
            />

            <div className="grid grid-cols-2 gap-3">
              <div>
                <CustomSelect
                  id="signup-department"
                  label="Department"
                  required
                  placeholder="Select"
                  options={DEPARTMENTS}
                  value={selectedDepartment}
                  onChange={(val) => setValue('department', val, { shouldValidate: true })}
                  error={errors.department?.message}
                />
              </div>

              <GlassInput
                id="signup-year"
                label="Year of Study"
                type="number"
                min={1}
                max={6}
                leftIcon={<Hash size={15} />}
                error={errors.year?.message}
                required
                {...register('year')}
              />
            </div>

            <GlassInput
              id="signup-password"
              label="Password"
              type={showPass ? 'text' : 'password'}
              placeholder="Min 8 characters"
              leftIcon={<Lock size={15} />}
              rightIcon={
                <button
                  type="button"
                  onClick={() => setShowPass(!showPass)}
                  className="hover:text-white cursor-pointer"
                >
                  {showPass ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
              }
              error={errors.password?.message}
              required
              {...register('password')}
            />

            <GlassInput
              id="signup-confirm-password"
              label="Confirm Password"
              type={showPass ? 'text' : 'password'}
              placeholder="Repeat password"
              leftIcon={<Lock size={15} />}
              error={errors.confirmPassword?.message}
              required
              {...register('confirmPassword')}
            />

            <GlassButton
              type="submit"
              variant="primary"
              size="lg"
              loading={isSubmitting}
              className="w-full mt-2"
              rightIcon={<ArrowRight size={16} />}
            >
              Create Account
            </GlassButton>
          </form>

          <p className="text-center text-xs text-secondary mt-6 pt-4 border-t border-[var(--border)]">
            Already have an account?{' '}
            <Link to="/login" className="text-red hover:underline font-medium">
              Sign in
            </Link>
          </p>
        </div>
      </motion.div>
    </div>
  )
}
