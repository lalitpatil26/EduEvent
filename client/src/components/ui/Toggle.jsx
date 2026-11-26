import { forwardRef } from 'react'
import { cn } from '../../lib/utils'

/**
 * Reusable Accessible Toggle Switch
 * Track: 48x28px, Knob: 22px, Fully rounded
 * Compliant with 3:1 track contrast and 4.5:1 text contrast across Light & Dark themes
 */
const Toggle = forwardRef(({
  checked = false,
  onChange,
  label,
  disabled = false,
  id,
  className,
  ...props
}, ref) => {
  const handleClick = () => {
    if (disabled) return
    onChange?.(!checked)
  }

  const handleKeyDown = (e) => {
    if (disabled) return
    if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault()
      onChange?.(!checked)
    }
  }

  return (
    <div className={cn('inline-flex items-center gap-2.5 select-none', className)}>
      <button
        ref={ref}
        type="button"
        role="switch"
        id={id}
        aria-checked={checked}
        aria-label={label || (checked ? 'Enabled' : 'Disabled')}
        disabled={disabled}
        onClick={handleClick}
        onKeyDown={handleKeyDown}
        className={cn(
          'relative inline-flex h-[28px] w-[48px] flex-shrink-0 cursor-pointer rounded-full p-[3px] transition-colors duration-200 ease-in-out',
          'focus:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg-card)]',
          disabled && 'opacity-50 cursor-not-allowed',
          // Light & Dark theme track styles
          checked
            ? 'bg-accent shadow-[0_0_0_3px_var(--accent-soft)] border border-transparent'
            : 'bg-[var(--border)] border border-[var(--border)]'
        )}
        {...props}
      >
        {/* Sliding Knob (22px) */}
        <span
          className={cn(
            'pointer-events-none inline-block h-[20px] w-[20px] rounded-full transform transition-transform duration-200 ease-in-out',
            checked
              ? 'translate-x-[20px] bg-white shadow-sm'
              : 'translate-x-0 bg-white dark:bg-[#E6E6E6] shadow-[0_1px_3px_rgba(42,42,42,0.3)]'
          )}
        />
      </button>

      {label && (
        <span
          onClick={handleClick}
          className={cn(
            'text-xs font-semibold text-[var(--text-primary)] cursor-pointer',
            disabled && 'cursor-not-allowed opacity-50'
          )}
        >
          {label}
        </span>
      )}
    </div>
  )
})

Toggle.displayName = 'Toggle'

export default Toggle

