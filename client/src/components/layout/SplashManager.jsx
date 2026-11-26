import { useState, useEffect } from 'react'
import LoadingScreen from './LoadingScreen'

// Keep track across the entire session whether initial splash has already been shown
let hasInitialSplashLoaded = false

/**
 * Manages the full-screen splash loading experience:
 * - Shows splash only if initial loading takes longer than 300ms
 * - Once shown, guarantees display for at least 600ms before fading out (0.3s)
 * - Never shows twice in the same session: subsequent loads bypass splash
 * - Provides retry capability for auth/initial data
 */
export default function SplashManager({ loading, onRetry, children }) {
  const [showSplash, setShowSplash] = useState(false)
  const [fadingOut, setFadingOut] = useState(false)

  useEffect(() => {
    if (hasInitialSplashLoaded) {
      setShowSplash(false)
      return
    }

    let delayTimer = null
    let minDisplayTimer = null
    const startTime = Date.now()

    if (loading) {
      // Only show splash if loading takes > 300ms
      delayTimer = setTimeout(() => {
        setShowSplash(true)
      }, 300)
    } else {
      // Loading completed
      if (showSplash) {
        const elapsed = Date.now() - startTime
        const remaining = Math.max(0, 600 - elapsed)
        minDisplayTimer = setTimeout(() => {
          setFadingOut(true)
          setTimeout(() => {
            setShowSplash(false)
            setFadingOut(false)
            hasInitialSplashLoaded = true
          }, 300)
        }, remaining)
      } else {
        hasInitialSplashLoaded = true
        setShowSplash(false)
      }
    }

    return () => {
      clearTimeout(delayTimer)
      clearTimeout(minDisplayTimer)
    }
  }, [loading, showSplash])

  return (
    <>
      {showSplash && (
        <div style={{ opacity: fadingOut ? 0 : 1, transition: 'opacity 0.3s ease' }}>
          <LoadingScreen onRetry={onRetry} />
        </div>
      )}
      <div style={{ opacity: showSplash && !fadingOut ? 0 : 1, transition: 'opacity 0.3s ease', minHeight: '100vh' }}>
        {children}
      </div>
    </>
  )
}

