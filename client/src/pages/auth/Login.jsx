import { useState } from 'react'
import { Link, useNavigate, useLocation } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { motion, useReducedMotion } from 'framer-motion'
import { Mail, Lock, Eye, EyeOff, Calendar, ArrowRight, AlertCircle } from 'lucide-react'
import toast from 'react-hot-toast'
import { useAuth } from '../../context/AuthContext'
import { GlassCard, GlassInput } from '../../components/ui/GlassComponents'
import Button from '../../components/ui/Button'

const schema = z.object({
  email: z.string().email('Enter a valid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
})

export default function Login() {
  const { signIn } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const prefersReducedMotion = useReducedMotion()
  const [showPass, setShowPass] = useState(false)
  const [errorMessage, setErrorMessage] = useState(null)
  const [shakeCount, setShakeCount] = useState(0)

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(schema),
  })

  const onSubmit = async (values) => {
    setErrorMessage(null)
    try {
      const res = await signIn(values)
      toast.success('Welcome back!')
      if (location.state?.from?.pathname) {
        navigate(location.state.from.pathname, { replace: true })
      } else {
        const role = res?.profile?.role
        const dest = role === 'admin' ? '/admin' : role === 'organizer' ? '/organizer' : '/dashboard'
        navigate(dest, { replace: true })
      }
    } catch (err) {
      // Clear password field only, retain email
      setValue('password', '')
      setShakeCount((prev) => prev + 1)

      const isNetworkError =
        err?.message?.includes('Failed to fetch') ||
        err?.message?.includes('NetworkError') ||
        err?.code === 'ERR_NETWORK' ||
        err?.name === 'TypeError'

      const userFriendlyMsg = isNetworkError
        ? "Can't reach the server. Try again."
        : err?.message || 'Invalid email or password. Please try again.'

      setErrorMessage(userFriendlyMsg)
      toast.error(userFriendlyMsg)
    }
  }

  const handleInputChange = () => {
    if (errorMessage) setErrorMessage(null)
  }

  return (
    <div
      className="min-h-screen text-[var(--text-primary)] flex items-center justify-center p-4 relative overflow-hidden transition-colors duration-200"
      style={{
        background: 'var(--bg-gradient)',
        backgroundAttachment: 'scroll',
      }}
    >
      {/* Background Ambience Layer */}
      <div className="absolute inset-0 bg-noise pointer-events-none opacity-20 dark:opacity-30" />

      <motion.div
        className="relative z-10 w-full max-w-md"
        initial={{ opacity: 0, y: 20 }}
        animate={
          shakeCount > 0 && !prefersReducedMotion
            ? { opacity: 1, y: 0, x: [-8, 8, -6, 6, -3, 3, 0] }
            : { opacity: 1, y: 0, x: 0 }
        }
        transition={{
          duration: shakeCount > 0 ? 0.4 : 0.5,
          ease: 'easeInOut',
        }}
        key="login-card-container"
      >
        {/* Brand header */}
        <div className="text-center mb-8">
          <Link to="/" className="inline-flex items-center gap-2.5 group">
            <div className="w-10 h-10 bg-accent rounded-2xl flex items-center justify-center shadow-sm group-hover:scale-105 transition-transform duration-300">
              <Calendar size={20} className="text-white" />
            </div>
            <span className="font-serif text-2xl font-bold tracking-tight text-[var(--text-primary)]">
              Edu<span className="text-accent">Events</span>
            </span>
          </Link>
        </div>

        {/* Glass Card Container */}
        <div className="glass-strong glass-highlight rounded-3xl p-8 border border-[var(--glass-border)] shadow-[var(--glass-shadow)] relative overflow-hidden">
          <div className="mb-6">
            <h1 className="font-serif text-2xl font-bold text-[var(--text-primary)] mb-1">Welcome back</h1>
            <p className="text-secondary text-xs">Sign in to your student or organizer account</p>
          </div>

          <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4">
            <GlassInput
              id="login-email"
              label="College Email"
              type="email"
              placeholder="you@college.edu"
              leftIcon={<Mail size={15} />}
              error={errors.email?.message}
              required
              {...register('email', { onChange: handleInputChange })}
            />

            <GlassInput
              id="login-password"
              label="Password"
              type={showPass ? 'text' : 'password'}
              placeholder="••••••••"
              leftIcon={<Lock size={15} />}
              rightIcon={
                <button
                  type="button"
                  onClick={() => setShowPass(!showPass)}
                  className="hover:text-[var(--text-primary)] transition-colors cursor-pointer"
                >
                  {showPass ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
              }
              error={errors.password?.message}
              required
              {...register('password', { onChange: handleInputChange })}
            />

            <div className="flex justify-end">
              <Link
                to="/forgot-password"
                className="text-xs text-secondary hover:text-red transition-colors"
              >
                Forgot password?
              </Link>
            </div>

            {/* Inline Error Message */}
            {errorMessage && (
              <motion.div
                role="alert"
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                className="p-3 rounded-2xl bg-red/10 border border-red/30 flex items-start gap-2.5 text-xs text-red font-medium leading-relaxed"
              >
                <AlertCircle size={16} className="flex-shrink-0 mt-0.5 text-red" />
                <span>{errorMessage}</span>
              </motion.div>
            )}

            <Button
              type="submit"
              variant="primary"
              size="lg"
              loading={isSubmitting}
              className="w-full mt-2"
              rightIcon={<ArrowRight size={16} />}
            >
              Sign In
            </Button>
          </form>

          <p className="text-center text-xs text-secondary mt-6 pt-4 border-t border-[var(--border)]">
            Don't have an account?{' '}
            <Link to="/signup" className="text-red hover:underline font-medium">
              Create an account
            </Link>
          </p>
        </div>
      </motion.div>
    </div>
  )
}
