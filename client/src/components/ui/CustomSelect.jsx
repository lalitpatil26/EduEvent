import { useState, useRef, useEffect, useLayoutEffect, useCallback, forwardRef } from 'react'
import { createPortal } from 'react-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { ChevronDown, Check } from 'lucide-react'
import { cn } from '../../lib/utils'

const CustomSelect = forwardRef(({
  label,
  error,
  hint,
  options = [],
  value,
  onChange,
  placeholder = 'Select option',
  leftIcon,
  required,
  id,
  className,
  size = 'md', // 'sm' | 'md'
  disabled = false,
  variant = 'default', // 'default' | 'title'
  ...props
}, ref) => {
  const [isOpen, setIsOpen] = useState(false)
  const [highlightedIndex, setHighlightedIndex] = useState(-1)
  const [coords, setCoords] = useState({
    left: 0,
    top: 0,
    bottom: undefined,
    width: 0,
    maxHeight: 320,
    openUpward: false,
  })
  const buttonRef = useRef(null)
  const menuRef = useRef(null)
  const searchInputRef = useRef(null)
  const [searchQuery, setSearchQuery] = useState('')

  // Find current selected option
  const selectedOption = options.find(opt => {
    if (typeof opt === 'object' && opt !== null) {
      return String(opt.value) === String(value)
    }
    return String(opt) === String(value)
  })

  const displayLabel = selectedOption
    ? (typeof selectedOption === 'object' ? (selectedOption.title || selectedOption.label) : selectedOption)
    : ''

  // Filter options if search is active
  const filteredOptions = options.filter(opt => {
    if (!searchQuery.trim()) return true
    const label = typeof opt === 'object' && opt !== null ? `${opt.label || ''} ${opt.title || ''} ${opt.subtitle || ''}` : String(opt)
    return label.toLowerCase().includes(searchQuery.toLowerCase())
  })

  // Accurately compute positioning using viewport bounds and real button rect
  const updatePosition = useCallback(() => {
    if (!buttonRef.current) return
    const rect = buttonRef.current.getBoundingClientRect()
    const viewportHeight = window.innerHeight || document.documentElement.clientHeight
    const viewportWidth = window.innerWidth || document.documentElement.clientWidth

    // Screen padding margins
    const margin = 12
    const gap = 6

    const spaceBelow = viewportHeight - rect.bottom - margin
    const spaceAbove = rect.top - margin

    // Target height bounds
    const idealMaxHeight = 320
    const itemEstimate = options.length * 48 + 16
    const neededHeight = Math.min(idealMaxHeight, Math.max(itemEstimate, 100))

    // Unless space below is strictly less than 200px and space above is greater, keep it opening downward
    const openUpward = spaceBelow < 200 && spaceAbove > spaceBelow
    const availableSpace = openUpward ? spaceAbove - gap : spaceBelow - gap
    const computedMaxHeight = Math.max(120, Math.min(idealMaxHeight, availableSpace))

    // Ensure horizontal alignment stays inside viewport bounds
    const width = Math.max(rect.width, 240)
    const safeLeft = Math.max(margin, Math.min(rect.left, viewportWidth - width - margin))

    setCoords({
      left: safeLeft,
      width: width,
      top: openUpward ? undefined : rect.bottom + gap,
      bottom: openUpward ? viewportHeight - rect.top + gap : undefined,
      maxHeight: computedMaxHeight,
      openUpward,
    })
  }, [options.length])

  // Recalculate position synchronously whenever opening
  useLayoutEffect(() => {
    if (isOpen) {
      updatePosition()
      setSearchQuery('')
      const currentIndex = filteredOptions.findIndex(opt => {
        const optVal = typeof opt === 'object' && opt !== null ? opt.value : opt
        return String(optVal) === String(value)
      })
      setHighlightedIndex(currentIndex >= 0 ? currentIndex : 0)
    }
  }, [isOpen, updatePosition])

  const handleToggle = () => {
    if (disabled) return
    if (!isOpen) {
      updatePosition()
      setIsOpen(true)
    } else {
      setIsOpen(false)
    }
  }

  const handleSelect = (val) => {
    if (disabled) return
    onChange?.(val)
    setIsOpen(false)
  }

  // Handle outside click, Escape, and keyboard navigation
  useEffect(() => {
    if (!isOpen) return

    const handleOutsideClick = (e) => {
      const clickedButton = buttonRef.current && buttonRef.current.contains(e.target)
      const clickedMenu = menuRef.current && menuRef.current.contains(e.target)
      if (!clickedButton && !clickedMenu) {
        setIsOpen(false)
      }
    }

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        setIsOpen(false)
        buttonRef.current?.focus()
      } else if (e.key === 'ArrowDown') {
        e.preventDefault()
        setHighlightedIndex(prev => (prev + 1 < filteredOptions.length ? prev + 1 : 0))
      } else if (e.key === 'ArrowUp') {
        e.preventDefault()
        setHighlightedIndex(prev => (prev - 1 >= 0 ? prev - 1 : filteredOptions.length - 1))
      } else if (e.key === 'Home') {
        e.preventDefault()
        setHighlightedIndex(0)
      } else if (e.key === 'End') {
        e.preventDefault()
        setHighlightedIndex(Math.max(0, filteredOptions.length - 1))
      } else if (e.key === 'PageDown') {
        e.preventDefault()
        setHighlightedIndex(prev => Math.min(filteredOptions.length - 1, prev + 5))
      } else if (e.key === 'PageUp') {
        e.preventDefault()
        setHighlightedIndex(prev => Math.max(0, prev - 5))
      } else if (e.key === 'Enter') {
        e.preventDefault()
        if (filteredOptions[highlightedIndex]) {
          const opt = filteredOptions[highlightedIndex]
          const optValue = typeof opt === 'object' && opt !== null ? opt.value : opt
          handleSelect(optValue)
        }
      }
    }

    const handleScrollOrResize = () => {
      updatePosition()
    }

    document.addEventListener('mousedown', handleOutsideClick)
    document.addEventListener('keydown', handleKeyDown)
    window.addEventListener('scroll', handleScrollOrResize, true)
    window.addEventListener('resize', handleScrollOrResize)

    return () => {
      document.removeEventListener('mousedown', handleOutsideClick)
      document.removeEventListener('keydown', handleKeyDown)
      window.removeEventListener('scroll', handleScrollOrResize, true)
      window.removeEventListener('resize', handleScrollOrResize)
    }
  }, [isOpen, updatePosition, filteredOptions, highlightedIndex])

  // Focus menu or search input on open without scrolling the page
  useEffect(() => {
    if (isOpen && menuRef.current) {
      if (searchInputRef.current) {
        searchInputRef.current.focus({ preventScroll: true })
      } else {
        menuRef.current.focus({ preventScroll: true })
      }
    }
  }, [isOpen])
  // Scroll highlighted item into view
  useEffect(() => {
    if (isOpen && menuRef.current && highlightedIndex >= 0) {
      const itemEl = menuRef.current.querySelector(`[data-index="${highlightedIndex}"]`)
      if (itemEl) {
        itemEl.scrollIntoView({ block: 'nearest' })
      }
    }
  }, [highlightedIndex, isOpen])

  const isSmall = size === 'sm'
  const isTitleVariant = variant === 'title'

  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      {label && (
        <label htmlFor={id} className={cn('font-medium text-secondary', isSmall ? 'text-xs' : 'text-sm')}>
          {label}
          {required && <span className="text-red ml-0.5">*</span>}
        </label>
      )}

      <div className="relative">
        <button
          ref={buttonRef}
          type="button"
          id={id}
          disabled={disabled}
          onClick={handleToggle}
          aria-haspopup="listbox"
          aria-expanded={isOpen}
          className={cn(
            'transition-all duration-200 focus:outline-none flex items-center justify-between text-left cursor-pointer select-none shadow-sm',
            isTitleVariant
              ? 'w-full group bg-transparent border-none p-0 focus:ring-0 gap-2'
              : 'w-full glass-strong border border-[var(--glass-border)] rounded-xl text-primary text-sm focus:border-red focus:ring-1 focus:ring-red/50',
            !isTitleVariant && (isSmall ? 'py-1.5 px-3 rounded-lg text-xs' : 'px-4 py-3'),
            !isTitleVariant && leftIcon && (isSmall ? 'pl-8' : 'pl-10'),
            !isTitleVariant && error && 'border-red focus:border-red focus:ring-red/50',
            disabled && 'opacity-50 cursor-not-allowed',
            !isTitleVariant && isOpen && 'border-red ring-1 ring-red/50'
          )}
        >
          {isTitleVariant ? (
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="font-serif text-xl sm:text-2xl font-bold text-[var(--text-primary)] truncate group-hover:text-red transition-colors">
                {displayLabel || placeholder}
              </span>
              <div className="w-6 h-6 rounded-lg bg-[var(--bg-card-hover)]/80 border border-[var(--glass-border)] flex items-center justify-center flex-shrink-0 group-hover:border-red/40 transition-colors">
                <ChevronDown
                  size={14}
                  className={cn(
                    'text-[var(--text-secondary)] transition-transform duration-200',
                    isOpen && 'rotate-180 text-red'
                  )}
                />
              </div>
            </div>
          ) : (
            <>
              <div className="flex items-center gap-2 truncate">
                {leftIcon && (
                  <span className="text-muted flex-shrink-0">
                    {leftIcon}
                  </span>
                )}
                <span className={displayLabel ? 'text-primary capitalize truncate' : 'text-muted truncate'}>
                  {displayLabel || placeholder}
                </span>
              </div>

              <ChevronDown
                size={isSmall ? 12 : 14}
                className={cn(
                  'text-muted transition-transform duration-200 flex-shrink-0 ml-1.5',
                  isOpen && 'rotate-180 text-red'
                )}
              />
            </>
          )}
        </button>

        {/* Portaled Dropdown Menu mounted directly to document.body */}
        {typeof document !== 'undefined' && createPortal(
          <AnimatePresence>
            {isOpen && (
              <motion.div
                ref={menuRef}
                role="listbox"
                tabIndex={-1}
                data-scroll-region
                data-lenis-prevent
                style={{
                  position: 'fixed',
                  left: `${coords.left}px`,
                  top: coords.top !== undefined ? `${coords.top}px` : undefined,
                  bottom: coords.bottom !== undefined ? `${coords.bottom}px` : undefined,
                  width: `${coords.width}px`,
                  maxHeight: `${coords.maxHeight}px`,
                  zIndex: 99999,
                  background: 'var(--select-menu-bg, rgba(255, 255, 255, 0.96))',
                  backdropFilter: 'blur(20px) saturate(120%)',
                  WebkitBackdropFilter: 'blur(20px) saturate(120%)',
                }}
                initial={{ opacity: 0, y: coords.openUpward ? 6 : -6, scale: 0.97 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: coords.openUpward ? 6 : -6, scale: 0.97 }}
                transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                className="scroll-area custom-select-scrollbar rounded-xl border border-[var(--glass-border)] shadow-[0_12px_32px_rgba(0,0,0,0.18)] dark:shadow-[0_12px_32px_rgba(0,0,0,0.55)] p-1 outline-none"
              >
                {options.length > 6 && (
                  <div className="px-2 py-1.5 pb-2 border-b border-[var(--border)] mb-1">
                    <input
                      ref={searchInputRef}
                      type="text"
                      placeholder="Search..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      onClick={(e) => e.stopPropagation()}
                      className="w-full h-8 px-2.5 text-xs rounded-lg glass-subtle border border-[var(--glass-border)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-red"
                    />
                  </div>
                )}

                {filteredOptions.length === 0 ? (
                  <div className="px-3 py-3 text-xs text-[var(--text-muted)] text-center">
                    No matching options
                  </div>
                ) : (
                  filteredOptions.map((opt, i) => {
                    const optValue = typeof opt === 'object' && opt !== null ? opt.value : opt
                    const optLabel = typeof opt === 'object' && opt !== null ? opt.label : opt
                    const optTitle = typeof opt === 'object' && opt !== null ? opt.title : null
                    const optSubtitle = typeof opt === 'object' && opt !== null ? opt.subtitle : null
                    const optBadge = typeof opt === 'object' && opt !== null ? opt.badge : null
                    const isSelected = String(optValue) === String(value)
                    const isHighlighted = i === highlightedIndex

                    return (
                      <div
                        key={String(optValue || i)}
                        data-index={i}
                        role="option"
                        aria-selected={isSelected}
                        tabIndex={0}
                        onMouseEnter={() => setHighlightedIndex(i)}
                        onClick={() => handleSelect(optValue)}
                        className={cn(
                          'relative flex items-center justify-between rounded-lg cursor-pointer transition-colors select-none outline-none focus-visible:ring-2 focus-visible:ring-red',
                          isSmall ? 'py-1.5 px-3 text-xs' : 'py-2.5 px-3.5 text-sm',
                          isSelected
                            ? 'bg-black/[0.05] dark:bg-white/[0.08] text-[var(--text-primary)] font-semibold'
                            : isHighlighted
                            ? 'bg-black/[0.04] dark:bg-white/[0.05] text-[var(--text-primary)]'
                            : 'text-[var(--text-primary)] hover:bg-black/[0.04] dark:hover:bg-white/[0.05]'
                        )}
                      >
                        {/* 3px Accent bar on the left edge for selected item */}
                        {isSelected && (
                          <span
                            aria-hidden="true"
                            className="absolute left-1 top-2 bottom-2 w-[3px] rounded-full bg-accent pointer-events-none"
                          />
                        )}

                        <div className={cn('flex flex-col min-w-0 pr-2', isSelected && 'pl-1.5')}>
                          <div className="flex items-center gap-2 leading-tight min-h-[20px]">
                            <span className={cn('truncate', isSelected ? 'font-semibold text-[var(--text-primary)]' : 'font-medium text-[var(--text-primary)]')}>
                              {optTitle || optLabel}
                            </span>
                            {optBadge && (
                              <span className="text-[11px] uppercase tracking-[0.06em] font-semibold text-accent shrink-0">
                                {optBadge}
                              </span>
                            )}
                          </div>
                          {optSubtitle && (
                            <span className="text-[12px] text-[var(--text-secondary)] truncate mt-0.5 leading-snug">
                              {optSubtitle}
                            </span>
                          )}
                        </div>

                        {isSelected && (
                          <Check size={isSmall ? 13 : 15} className="text-accent flex-shrink-0 ml-2" />
                        )}
                      </div>
                    )
                  })
                )}
              </motion.div>
            )}
          </AnimatePresence>,
          document.body
        )}
      </div>

      {error && <p className="text-xs text-red">{error}</p>}
      {hint && !error && <p className="text-xs text-muted">{hint}</p>}
    </div>
  )
})

CustomSelect.displayName = 'CustomSelect'
export default CustomSelect
