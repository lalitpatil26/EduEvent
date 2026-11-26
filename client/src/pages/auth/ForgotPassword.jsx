import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { motion } from 'framer-motion'
import { Mail, ArrowLeft, Calendar, CheckCircle2 } from 'lucide-react'
import toast from 'react-hot-toast'
import { useAuth } from '../../context/AuthContext'
import { GlassCard, GlassButton, GlassInput } from '../../components/ui/GlassComponents'

const schema = z.object({
  email: z.string().email('Enter a valid email address'),
})

export default function ForgotPassword() {
  const { resetPassword } = useAuth()
  const [sent, setSent] = useState(false)

  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm({
    resolver: zodResolver(schema),
  })

  const onSubmit = async ({ email }) => {
    try {
      await resetPassword(email)
      setSent(true)
    } catch (err) {
      toast.error(err.message || 'Failed to send reset email.')
    }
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
        className="relative z-10 w-full max-w-md"
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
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
          {sent ? (
            <div className="text-center">
              <div className="w-16 h-16 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-500 flex items-center justify-center mx-auto mb-4">
                <CheckCircle2 size={30} />
              </div>
              <h2 className="font-serif text-2xl font-bold text-[var(--text-primary)] mb-2">Instructions Sent</h2>
              <p className="text-secondary text-xs mb-6 leading-relaxed">
                If an account exists with that email, you will receive password reset instructions.
              </p>
              <GlassButton variant="primary" as={Link} to="/login" className="w-full">
                Back to Sign In
              </GlassButton>
            </div>
          ) : (
            <>
              <div className="mb-6">
                <h1 className="font-serif text-2xl font-bold text-[var(--text-primary)] mb-1">Reset Password</h1>
                <p className="text-secondary text-xs leading-relaxed">
                  Enter your registered college email address and we'll send you a password reset link.
                </p>
              </div>

              <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4">
                <GlassInput
                  id="reset-email"
                  label="College Email"
                  type="email"
                  placeholder="you@college.edu"
                  leftIcon={<Mail size={15} />}
                  error={errors.email?.message}
                  required
                  {...register('email')}
                />

                <GlassButton
                  type="submit"
                  variant="primary"
                  size="lg"
                  loading={isSubmitting}
                  className="w-full mt-2"
                >
                  Send Reset Link
                </GlassButton>
              </form>

              <div className="text-center mt-6 pt-4 border-t border-[var(--border)]">
                <Link
                  to="/login"
                  className="inline-flex items-center gap-1.5 text-xs text-secondary hover:text-white transition-colors"
                >
                  <ArrowLeft size={13} /> Back to Sign In
                </Link>
              </div>
            </>
          )}
        </div>
      </motion.div>
    </div>
  )
}
