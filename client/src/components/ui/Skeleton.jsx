import React from 'react'

/**
 * Universal Skeleton Component
 * Variants: line, title, avatar, card, tableRow
 * Shimmer sweeping left-to-right via transform only, disabled on prefers-reduced-motion.
 */
export default function Skeleton({
  variant = 'line',
  className = '',
  width,
  height,
  style = {},
  ...props
}) {
  const baseStyle = {
    ...style,
    ...(width ? { width } : {}),
    ...(height ? { height } : {}),
  }

  if (variant === 'tableRow') {
    return (
      <tr className={`skeleton-row-container h-[56px] border-b border-[var(--border)] ${className}`} {...props}>
        <td className="px-3 text-center w-11">
          <div className="skeleton-block w-4 h-4 rounded mx-auto" />
        </td>
        <td className="px-3">
          <div className="skeleton-block h-3.5 w-28 rounded mb-1.5" />
          <div className="skeleton-block h-2.5 w-20 rounded opacity-60" />
        </td>
        <td className="px-3">
          <div className="skeleton-block h-3 w-32 rounded mb-1.5" />
          <div className="skeleton-block h-2.5 w-24 rounded opacity-60" />
        </td>
        <td className="px-3">
          <div className="skeleton-block h-3.5 w-24 rounded mb-1.5" />
          <div className="skeleton-block h-2.5 w-16 rounded opacity-60" />
        </td>
        <td className="px-3">
          <div className="skeleton-block h-4 w-16 rounded" />
        </td>
        <td className="px-3">
          <div className="skeleton-block h-4 w-16 rounded" />
        </td>
        <td className="px-3 text-right">
          <div className="skeleton-block h-6 w-16 rounded ml-auto" />
        </td>
      </tr>
    )
  }

  if (variant === 'card') {
    return (
      <div
        className={`glass-strong rounded-3xl p-5 overflow-hidden flex flex-col justify-between border border-[var(--glass-border)] ${className}`}
        style={baseStyle}
        {...props}
      >
        <div>
          {/* Image block */}
          <div className="skeleton-block w-full h-44 rounded-2xl mb-4" />
          {/* Two text lines */}
          <div className="skeleton-block h-4 w-3/4 rounded mb-2" />
          <div className="skeleton-block h-3.5 w-1/2 rounded mb-4 opacity-70" />
          {/* Short line */}
          <div className="skeleton-block h-3 w-1/3 rounded opacity-60" />
        </div>
        {/* Button block */}
        <div className="pt-4 border-t border-[var(--border)] mt-4 flex items-center justify-between">
          <div className="skeleton-block h-3 w-20 rounded opacity-60" />
          <div className="skeleton-block h-7 w-20 rounded" />
        </div>
      </div>
    )
  }

  if (variant === 'avatar') {
    return (
      <div
        className={`skeleton-block rounded-full flex-shrink-0 ${className}`}
        style={{ width: width || '40px', height: height || '40px', ...style }}
        {...props}
      />
    )
  }

  if (variant === 'title') {
    return (
      <div
        className={`skeleton-block rounded-lg ${className}`}
        style={{ width: width || '60%', height: height || '24px', ...style }}
        {...props}
      />
    )
  }

  // default 'line'
  return (
    <div
      className={`skeleton-block rounded ${className}`}
      style={{ width: width || '100%', height: height || '14px', ...style }}
      {...props}
    />
  )
}

