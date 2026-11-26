import { motion } from 'framer-motion'
import { Link } from 'react-router-dom'
import { Compass, ArrowLeft, Home } from 'lucide-react'
import Layout from '../components/layout/Layout'
import { GlassCard, GlassButton } from '../components/ui/GlassComponents'

export default function NotFound() {
  return (
    <Layout>
      <div className="min-h-[75vh] flex items-center justify-center px-4 py-16">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease: 'easeOut' }}
          className="w-full max-w-lg text-center"
        >
          <GlassCard className="p-8 sm:p-12 relative overflow-hidden border-[var(--border)] shadow-2xl">
            {/* Compass / 404 Accent Icon */}
            <div className="w-20 h-20 mx-auto mb-6 rounded-3xl bg-danger/10 border border-danger/20 flex items-center justify-center text-danger shadow-sm">
              <Compass size={40} className="animate-spin-slow" />
            </div>

            <span className="text-xs uppercase tracking-widest text-secondary font-semibold mb-2 block">
              Error 404
            </span>
            <h1 className="font-serif text-4xl sm:text-5xl font-bold text-primary mb-3 tracking-tight">
              Page Not Found
            </h1>
            <p className="text-sm text-secondary mb-8 leading-relaxed max-w-sm mx-auto">
              The campus route you're looking for doesn't exist or may have been relocated.
            </p>

            <div className="flex flex-wrap items-center justify-center gap-3">
              <Link to="/">
                <GlassButton variant="primary" size="md">
                  <Home size={16} />
                  Return Home
                </GlassButton>
              </Link>
              <Link to="/events">
                <GlassButton variant="secondary" size="md">
                  <ArrowLeft size={16} />
                  Browse Events
                </GlassButton>
              </Link>
            </div>
          </GlassCard>
        </motion.div>
      </div>
    </Layout>
  )
}

