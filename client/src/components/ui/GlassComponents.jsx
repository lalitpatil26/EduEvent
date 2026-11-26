import { forwardRef, useEffect } from 'react'
import { motion } from 'framer-motion'
import { cn } from '../../lib/utils'
import { lockBodyScroll } from '../../lib/scrollLock'

export const GlassCard = forwardRef(({
  children,
  className,
  strong = false,
  hoverEffect = true,
  ...props
}, ref) => {
  return (
    <div
      ref={ref}
      className={cn(
        strong ? 'glass-strong' : 'glass',
        'glass-highlight rounded-2xl p-6 transition-all duration-300 relative overflow-hidden',
        hoverEffect && 'glass-interactive',
        className
      )}
      {...props}
    >
      {children}
    </div>
  )
})
GlassCard.displayName = 'GlassCard'

export { default as GlassButton } from './Button'

export const GlassInput = forwardRef(({
  label,
  error,
  hint,
  leftIcon,
  rightIcon,
  id,
  className,
  required,
  ...props
}, ref) => {
  return (
    <div className="flex flex-col gap-1.5 w-full">
      {label && (
        <label htmlFor={id} className="text-xs font-medium text-secondary tracking-wide">
          {label}
          {required && <span className="text-red ml-1">*</span>}
        </label>
      )}
      <div className="relative">
        {leftIcon && (
          <div className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted pointer-events-none">
            {leftIcon}
          </div>
        )}
        <input
          ref={ref}
          id={id}
          className={cn(
            'glass-input w-full px-4 py-2.5 text-sm text-primary placeholder-silver/40',
            leftIcon && 'pl-10',
            rightIcon && 'pr-10',
            error && 'border-danger focus:border-danger focus:ring-2 focus:ring-danger-soft',
            className
          )}
          {...props}
        />
        {rightIcon && (
          <div className="absolute right-3.5 top-1/2 -translate-y-1/2 text-muted">
            {rightIcon}
          </div>
        )}
      </div>
      {error && <p className="text-xs text-red font-medium mt-0.5">{error}</p>}
      {hint && !error && <p className="text-[11px] text-muted mt-0.5">{hint}</p>}
    </div>
  )
})
GlassInput.displayName = 'GlassInput'

export const GlassTextarea = forwardRef(({
  label,
  error,
  hint,
  id,
  className,
  required,
  ...props
}, ref) => {
  return (
    <div className="flex flex-col gap-1.5 w-full">
      {label && (
        <label htmlFor={id} className="text-xs font-medium text-secondary tracking-wide">
          {label}
          {required && <span className="text-red ml-1">*</span>}
        </label>
      )}
      <textarea
        ref={ref}
        id={id}
        className={cn(
          'glass-input w-full px-4 py-2.5 text-sm text-primary placeholder-silver/40 resize-none min-h-[90px]',
          error && 'border-danger focus:border-danger focus:ring-2 focus:ring-danger-soft',
          className
        )}
        {...props}
      />
      {error && <p className="text-xs text-red font-medium mt-0.5">{error}</p>}
      {hint && !error && <p className="text-[11px] text-muted mt-0.5">{hint}</p>}
    </div>
  )
})
GlassTextarea.displayName = 'GlassTextarea'

export const GlassModal = ({ isOpen, onClose, title, children, className, maxWidth = 'max-w-lg' }) => {
  useEffect(() => {
    if (isOpen) {
      const unlock = lockBodyScroll()
      return () => unlock()
    }
  }, [isOpen])

  if (!isOpen) return null
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="fixed inset-0 bg-black/60 backdrop-blur-sm transition-opacity" onClick={onClose} />
      <div className={cn(
        'glass-strong glass-highlight rounded-3xl p-6 sm:p-8 w-full z-10 relative overflow-hidden shadow-2xl border border-[var(--glass-border)] flex flex-col max-h-[90vh]',
        maxWidth,
        className
      )}>
        {title && (
          <div className="flex items-center justify-between mb-5 pb-3 border-b border-[var(--border)] flex-shrink-0">
            <h3 className="font-serif text-xl font-bold text-[var(--text-primary)]">{title}</h3>
            <button
              onClick={onClose}
              className="p-1.5 rounded-xl text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-card-hover)] transition-colors"
            >
              ✕
            </button>
          </div>
        )}
        <div className="flex-1 overflow-y-auto scroll-area" data-scroll-region data-lenis-prevent>
          {children}
        </div>
      </div>
    </div>
  )
}

export const GlassTable = ({ children, className }) => {
  return (
    <div className={cn('glass-strong glass-highlight rounded-3xl overflow-hidden border border-[var(--glass-border)] shadow-md', className)}>
      <div className="overflow-x-auto">
        {children}
      </div>
    </div>
  )
}

export const GlassTabs = ({ tabs = [], activeTab, onChange, className }) => {
  return (
    <div className={cn('glass rounded-2xl p-1.5 inline-flex gap-1 border border-[var(--glass-border)]', className)}>
      {tabs.map((tab) => {
        const isActive = activeTab === tab.id
        return (
          <button
            key={tab.id}
            onClick={() => onChange(tab.id)}
            className={cn(
              'px-4 py-2 rounded-xl text-xs font-semibold transition-all duration-200 cursor-pointer',
              isActive
                ? 'bg-accent text-white shadow-sm'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-card-hover)]'
            )}
          >
            {tab.label}
          </button>
        )
      })}
    </div>
  )
}

export const StepIndicator = ({ steps = [], currentStep = 1, className }) => {
  return (
    <div className={cn('glass rounded-2xl p-4 flex items-center justify-between border border-[var(--glass-border)] gap-2', className)}>
      {steps.map((step, idx) => {
        const stepNum = idx + 1
        const isDone = currentStep > stepNum
        const isCurrent = currentStep === stepNum
        return (
          <div key={idx} className="flex-1 flex items-center gap-2">
            <div className={cn(
              'w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold transition-all',
              isDone ? 'bg-emerald-500 text-white' :
              isCurrent ? 'bg-accent text-white shadow-sm' :
              'bg-[var(--bg-card-hover)] text-[var(--text-muted)] border border-[var(--border)]'
            )}>
              {isDone ? '✓' : stepNum}
            </div>
            <span className={cn(
              'text-xs font-medium truncate hidden sm:inline',
              isCurrent ? 'text-[var(--text-primary)] font-semibold' : 'text-[var(--text-muted)]'
            )}>
              {step}
            </span>
            {idx < steps.length - 1 && (
              <div className="flex-1 h-0.5 bg-[var(--border)] mx-1" />
            )}
          </div>
        )
      })}
    </div>
  )
}

export const GlassTooltip = ({ text, children }) => {
  return (
    <div className="relative group inline-block">
      {children}
      <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 hidden group-hover:flex flex-col items-center z-50 pointer-events-none">
        <div className="glass-strong rounded-lg px-2.5 py-1 text-[11px] font-medium text-[var(--text-primary)] shadow-lg border border-[var(--glass-border)] whitespace-nowrap">
          {text}
        </div>
      </div>
    </div>
  )
}

export const Skeleton = ({ className, width, height }) => {
  return (
    <div
      className={cn('skeleton-shimmer', className)}
      style={{ width, height }}
    />
  )
}

export const EmptyState = ({ icon: Icon, title, description, action }) => {
  return (
    <div className="glass-panel rounded-2xl p-10 flex flex-col items-center justify-center text-center max-w-md mx-auto my-8">
      {Icon && (
        <div className="w-16 h-16 rounded-2xl bg-white/[0.05] border border-[var(--border)] flex items-center justify-center text-muted mb-4 shadow-inner">
          <Icon size={28} />
        </div>
      )}
      <h3 className="font-serif text-xl font-semibold text-primary mb-1">{title}</h3>
      {description && <p className="text-secondary text-xs max-w-xs mb-6">{description}</p>}
      {action}
    </div>
  )
}

