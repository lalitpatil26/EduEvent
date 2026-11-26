import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { motion } from 'framer-motion'
import { Lock, Calendar } from 'lucide-react'
import toast from 'react-hot-toast'
import { useAuth } from '../../context/AuthContext'
import Button from '../../components/ui/Button'
import Input from '../../components/ui/Input'

const schema = z.object({
  password: z.string().min(8, 'Password must be at least 8 characters'),
  confirmPassword: z.string(),
}).refine(d => d.password === d.confirmPassword, {
  message: "Passwords don't match", path: ['confirmPassword'],
})

export default function ResetPassword() {
  const { updatePassword } = useAuth()
  const navigate = useNavigate()

  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm({
    resolver: zodResolver(schema),
  })

  const onSubmit = async ({ password }) => {
    try {
      await updatePassword(password)
      toast.success('Password updated successfully!')
      navigate('/login')
    } catch (err) {
      toast.error(err.message || 'Failed to update password.')
    }
  }

  return (
    <div
      className="min-h-screen text-[var(--text-primary)] flex items-center justify-center p-4 transition-colors duration-200"
      style={{
        background: 'var(--bg-gradient)',
        backgroundAttachment: 'scroll',
      }}
    >
      <div className="absolute inset-0 bg-noise pointer-events-none opacity-20 dark:opacity-30" />
      <motion.div
        className="relative w-full max-w-md z-10"
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
      >
        <div className="text-center mb-8">
          <div className="inline-flex items-center gap-2.5">
            <div className="w-10 h-10 bg-accent rounded-xl flex items-center justify-center shadow-sm">
              <Calendar size={22} className="text-white" />
            </div>
            <span className="font-serif text-2xl font-bold text-primary">
              Edu<span className="text-accent">Events</span>
            </span>
          </div>
        </div>

        <div className="glass-strong glass-highlight rounded-3xl p-8 border border-[var(--glass-border)] shadow-[var(--glass-shadow)] relative overflow-hidden">
          <div className="mb-8">
            <h1 className="font-serif text-2xl font-bold text-primary mb-1">New password</h1>
            <p className="text-secondary text-sm">Choose a strong password for your account.</p>
          </div>

          <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-5">
            <Input
              id="reset-password"
              label="New Password"
              type="password"
              placeholder="Min 8 characters"
              leftIcon={<Lock size={16} />}
              error={errors.password?.message}
              required
              {...register('password')}
            />
            <Input
              id="reset-confirm-password"
              label="Confirm Password"
              type="password"
              placeholder="Repeat password"
              leftIcon={<Lock size={16} />}
              error={errors.confirmPassword?.message}
              required
              {...register('confirmPassword')}
            />
            <Button type="submit" loading={isSubmitting} size="lg" className="w-full mt-2">
              Update Password
            </Button>
          </form>
        </div>
      </motion.div>
    </div>
  )
}
