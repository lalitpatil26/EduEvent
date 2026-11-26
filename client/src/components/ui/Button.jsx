import { forwardRef } from 'react'
import { cn } from '../../lib/utils'

/**
 * Liquid Glass Button Component
 * - Translucent liquid glass fill with backdrop blur (8px, 6px mobile).
 * - Refraction layer (.lg-refract) applied sparingly for hero / primary emphasis in Chromium.
 * - Inset top highlight & bottom edge reflection for thick glass pill look.
 * - Glossy gradient highlight clipped to border-radius.
 * - Active press scaling & smooth transitions.
 */
const variants = {
  primary: 'lg-btn-primary',
  secondary: 'lg-btn-secondary',
  danger: 'lg-btn-danger',
  ghost: 'lg-btn-ghost',
  chip: 'lg-btn-chip',
}

const sizes = {
  sm: 'h-8 px-3.5 text-xs rounded-full gap-1.5',
  md: 'h-10 px-5 text-sm rounded-full gap-2',
  lg: 'h-12 px-7 text-base rounded-full gap-2.5',
  xl: 'h-14 px-8 text-lg rounded-full gap-3',
  icon: 'h-10 w-10 p-0 rounded-full flex items-center justify-center',
  'icon-sm': 'h-8 w-8 p-0 rounded-full flex items-center justify-center',
}

const Button = forwardRef(({
  as: Component = 'button',
  className,
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled = false,
  refract = false,
  active = false,
  children,
  leftIcon,
  rightIcon,
  ...props
}, ref) => {
  const isButton = Component === 'button'

  return (
    <Component
      ref={ref}
      disabled={isButton ? (disabled || loading) : undefined}
      aria-disabled={disabled || loading ? 'true' : undefined}
      className={cn(
        'lg-btn font-medium',
        variants[variant] || variants.primary,
        sizes[size] || sizes.md,
        refract && 'lg-refract',
        active && 'active',
        (disabled || loading) && 'opacity-50 cursor-not-allowed pointer-events-none transform-none',
        className
      )}
      {...props}
    >
      {loading ? (
        <svg className="animate-spin h-4 w-4 text-current flex-shrink-0" viewBox="0 0 24 24" fill="none">
          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" />
          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
        </svg>
      ) : leftIcon ? (
        <span className="flex-shrink-0 flex items-center">{leftIcon}</span>
      ) : null}

      {children && <span className="relative z-[2] inline-flex items-center gap-1.5">{children}</span>}

      {!loading && rightIcon && (
        <span className="relative z-[2] flex-shrink-0 flex items-center">{rightIcon}</span>
      )}
    </Component>
  )
})

Button.displayName = 'Button'
export default Button
