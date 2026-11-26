import { useState, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Calendar } from 'lucide-react'

export default function Preloader({ onComplete }) {
  const [progress, setProgress] = useState(0)

  useEffect(() => {
    const timer = setInterval(() => {
      setProgress((prev) => {
        if (prev >= 100) {
          clearInterval(timer)
          setTimeout(onComplete, 300)
          return 100
        }
        return prev + 5
      })
    }, 45) // ~1.0 second total

    return () => clearInterval(timer)
  }, [onComplete])

  return (
    <AnimatePresence>
      <motion.div
        className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#1c1c1c] text-white"
        initial={{ opacity: 1 }}
        exit={{ opacity: 0, y: -20 }}
        transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
      >
        <motion.div
          className="flex items-center gap-3 mb-8"
          initial={{ scale: 0.85, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ duration: 0.5 }}
        >
          <div className="w-12 h-12 bg-accent rounded-2xl flex items-center justify-center shadow-md">
            <Calendar size={26} className="text-white" />
          </div>
          <span className="font-serif text-3xl font-bold tracking-tight text-white">
            Edu<span className="text-red">Events</span>
          </span>
        </motion.div>

        {/* Progress bar container */}
        <div className="w-56 h-1 bg-white/10 rounded-full overflow-hidden relative">
          <motion.div
            className="h-full bg-accent"
            style={{ width: `${progress}%` }}
            transition={{ ease: 'linear' }}
          />
        </div>
      </motion.div>
    </AnimatePresence>
  )
}

