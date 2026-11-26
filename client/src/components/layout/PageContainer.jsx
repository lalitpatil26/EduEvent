import React from 'react'
import { cn } from '../../lib/utils'

/**
 * Shared PageContainer Component
 * Provides a single unified maximum width (--page-max: 1440px) and responsive horizontal padding clamp(16px, 3vw, 48px).
 * Aligns the navbar logo, footer, and page content perfectly at all viewport widths.
 */
export default function PageContainer({
  children,
  className,
  as: Component = 'div',
  ...props
}) {
  return (
    <Component
      className={cn('page-container w-full mx-auto', className)}
      {...props}
    >
      {children}
    </Component>
  )
}

