import { useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { X } from 'lucide-react'
import { motion, AnimatePresence } from 'framer-motion'
import { cn } from '../../lib/utils'
import { lockBodyScroll } from '../../lib/scrollLock'
import Button from './Button'

const sizes = {
  sm: 'max-w-md',
  md: 'max-w-lg',
  lg: 'max-w-2xl',
  xl: 'max-w-4xl',
  full: 'max-w-full mx-4',
}

export default function Modal({
  isOpen,
  onClose,
  title,
  children,
  footer,
  size = 'md',
  closeOnBackdrop = true,
  className,
}) {
  const overlayRef = useRef(null)

  useEffect(() => {
    const handleEsc = (e) => e.key === 'Escape' && onClose()
    if (isOpen) {
      document.addEventListener('keydown', handleEsc)
      const unlock = lockBodyScroll()
      return () => {
        document.removeEventListener('keydown', handleEsc)
        unlock()
      }
    }
  }, [isOpen, onClose])

  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <motion.div
          ref={overlayRef}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 overflow-x-hidden"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          onClick={(e) => closeOnBackdrop && e.target === overlayRef.current && onClose()}
        >
          {/* Backdrop with high blur */}
          <div className="absolute inset-0 bg-black/50 dark:bg-black/75 backdrop-blur-md" />

          {/* Modal Box */}
          <motion.div
            className={cn(
              'relative w-full rounded-3xl border border-[var(--glass-border)] glass-strong glass-highlight shadow-[var(--glass-shadow)] text-[var(--text-primary)]',
              'flex flex-col max-h-[90vh] overflow-hidden',
              sizes[size],
              className
            )}
            initial={{ opacity: 0, scale: 0.94, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.94, y: 16 }}
            transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
          >
            {/* Header */}
            {title && (
              <div className="flex items-center justify-between px-6 py-5 border-b border-[var(--glass-border)] flex-shrink-0 bg-[var(--bg-card-hover)]/40">
                <h2 className="font-serif text-xl font-bold text-[var(--text-primary)] tracking-tight">{title}</h2>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  onClick={onClose}
                  aria-label="Close modal"
                >
                  <X size={16} />
                </Button>
              </div>
            )}

            {/* Body */}
            <div
              className="flex-1 overflow-y-auto px-6 py-6 text-sm scroll-area"
              data-scroll-region
              data-lenis-prevent
            >
              {children}
            </div>

            {/* Footer */}
            {footer && (
              <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-[var(--glass-border)] flex-shrink-0 bg-[var(--bg-card-hover)]/40">
                {footer}
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  )
}
