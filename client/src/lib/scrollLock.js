/**
 * Global Scroll Lock & Lenis Coordinator
 * 
 * Provides:
 * 1. Global registry for the active Lenis smooth-scroll instance.
 * 2. Shared modal scroll locking:
 *    - Increments active modal lock counter.
 *    - Disables Lenis via lenis.stop() and resumes via lenis.start().
 *    - Applies overflow: hidden on document.body while compensating for scrollbar width
 *      (padding-right) to prevent page layout jumps.
 *    - Restores previous styles when the last modal unmounts.
 */

let activeLenis = null
let lockCount = 0
let originalOverflow = ''
let originalPaddingRight = ''

export function setLenisInstance(instance) {
  activeLenis = instance
}

export function getLenisInstance() {
  return activeLenis
}

export function lockBodyScroll() {
  if (typeof document === 'undefined') return () => {}

  if (lockCount === 0) {
    originalOverflow = document.body.style.overflow
    originalPaddingRight = document.body.style.paddingRight

    // Measure scrollbar width to prevent layout shift
    const scrollbarWidth = window.innerWidth - document.documentElement.clientWidth
    if (scrollbarWidth > 0) {
      document.body.style.paddingRight = `${scrollbarWidth}px`
    }

    document.body.style.overflow = 'hidden'

    if (activeLenis && typeof activeLenis.stop === 'function') {
      activeLenis.stop()
    }
  }

  lockCount++

  let unlocked = false
  return function unlock() {
    if (unlocked) return
    unlocked = true
    lockCount = Math.max(0, lockCount - 1)

    if (lockCount === 0) {
      document.body.style.overflow = originalOverflow || ''
      document.body.style.paddingRight = originalPaddingRight || ''

      if (activeLenis && typeof activeLenis.start === 'function') {
        activeLenis.start()
      }
    }
  }
}

