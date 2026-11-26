import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'

export default function PageTransition({ children }) {
  const { pathname } = useLocation()

  // Scroll to top on route change
  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' })
  }, [pathname])

  const isReduced = typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const isDashboard = pathname.startsWith('/admin') || pathname.startsWith('/organizer')

  // Animation variants per specification
  // Exit: opacity 1 -> 0, y 0 -> -8 (or -4 on dashboard), 0.18s (0.12s on dashboard)
  // Enter: opacity 0 -> 1, y 14 -> 0 (or 8 -> 0 on dashboard), 0.4s (0.25s on dashboard), ease [0.22, 1, 0.36, 1]
  const exitDuration = isReduced ? 0.15 : (isDashboard ? 0.12 : 0.18)
  const enterDuration = isReduced ? 0.15 : (isDashboard ? 0.25 : 0.4)
  const enterY = isReduced ? 0 : (isDashboard ? 8 : 14)
  const exitY = isReduced ? 0 : -8

  return (
    <AnimatePresence mode="wait">
      <motion.div
        key={pathname}
        initial={{ opacity: 0, y: enterY }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: exitY }}
        transition={{
          duration: enterDuration,
          ease: isReduced ? 'linear' : [0.22, 1, 0.36, 1],
          exit: {
            duration: exitDuration,
            ease: 'easeIn',
          },
        }}
        className="w-full flex-1 flex flex-col"
      >
        {children}
      </motion.div>
    </AnimatePresence>
  )
}

