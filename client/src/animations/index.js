import { useEffect } from 'react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'

gsap.registerPlugin(ScrollTrigger)

// Set global defaults
gsap.defaults({
  ease: 'power3.out',
  duration: 0.8,
})

export { gsap, ScrollTrigger }

/**
 * Hook: Reveal element on scroll
 */
export function useRevealOnScroll(ref, options = {}) {
  useEffect(() => {
    if (!ref?.current) return
    const el = ref.current

    // Check prefers-reduced-motion
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      gsap.set(el, { opacity: 1, y: 0 })
      return
    }

    const ctx = gsap.context(() => {
      gsap.fromTo(
        el,
        { opacity: 0, y: options.y || 30 },
        {
          opacity: 1,
          y: 0,
          duration: options.duration || 0.8,
          delay: options.delay || 0,
          ease: 'power3.out',
          scrollTrigger: {
            trigger: el,
            start: options.start || 'top 85%',
            once: true,
          },
        }
      )
    })

    return () => ctx.revert()
  }, [ref, options.delay, options.y, options.start, options.duration])
}

/**
 * Hook: Stagger reveal children elements
 */
export function useStaggerIn(parentRef, selector = '.stagger-item', options = {}) {
  useEffect(() => {
    if (!parentRef?.current) return
    const parent = parentRef.current

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      gsap.set(parent.querySelectorAll(selector), { opacity: 1, y: 0 })
      return
    }

    const ctx = gsap.context(() => {
      const items = parent.querySelectorAll(selector)
      if (!items.length) return

      gsap.fromTo(
        items,
        { opacity: 0, y: options.y || 25 },
        {
          opacity: 1,
          y: 0,
          duration: options.duration || 0.7,
          stagger: options.stagger || 0.08,
          ease: 'power3.out',
          scrollTrigger: {
            trigger: parent,
            start: options.start || 'top 85%',
            once: true,
          },
        }
      )
    }, parent)

    return () => ctx.revert()
  }, [parentRef, selector, options.stagger, options.y, options.start, options.duration])
}

/**
 * Hook: Magnetic Hover on button/link (disabled for crisp feel)
 */
export function useMagnetic(ref, strength = 0.35) {
  // Magnetic hover removed for snappy performance
}

/**
 * Hook: 3D Cursor-Follow Tilt (disabled for high performance)
 */
export function useTilt(ref, maxTilt = 8) {
  // Tilt removed per performance & responsiveness guidelines; returns no-op
}

/**
 * Hook: Count up numbers on scroll
 */
export function useCountUp(targetRef, endVal, duration = 1.8) {
  useEffect(() => {
    if (!targetRef?.current) return
    const el = targetRef.current

    const obj = { val: 0 }
    const ctx = gsap.context(() => {
      gsap.to(obj, {
        val: endVal,
        duration,
        ease: 'power2.out',
        scrollTrigger: {
          trigger: el,
          start: 'top 90%',
          once: true,
        },
        onUpdate: () => {
          el.innerText = Math.floor(obj.val).toLocaleString()
        },
      })
    })

    return () => ctx.revert()
  }, [targetRef, endVal, duration])
}

