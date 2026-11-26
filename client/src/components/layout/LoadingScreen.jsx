import { useState, useEffect } from 'react'
import { createPortal } from 'react-dom'

/**
 * Polished, branded Loading Screen / Splash
 * - Pure SVG & CSS animations: stroke-dashoffset (0.8s), scaling Signal Red dot (0.25s)
 * - Wordmark with 6px rise & fade
 * - 160px wide indeterminate sliding line (1.2s infinite)
 * - Staged status messages: 0s "Getting things ready…", 4s "Still working. Almost there.", 12s retry prompt
 * - Full accessibility: role="status", aria-live="polite", aria-busy="true"
 * - Restores body scrolling when dismissed
 */
export default function LoadingScreen({ onRetry }) {
  const [stage, setStage] = useState(0) // 0: initial, 1: 4s, 2: 12s

  useEffect(() => {
    // Disable background scroll while visible
    const originalOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    const timer1 = setTimeout(() => {
      setStage(1)
    }, 4000)

    const timer2 = setTimeout(() => {
      setStage(2)
    }, 12000)

    return () => {
      document.body.style.overflow = originalOverflow
      clearTimeout(timer1)
      clearTimeout(timer2)
    }
  }, [])

  const handleReload = () => {
    if (onRetry) {
      setStage(0)
      onRetry()
    } else {
      window.location.reload()
    }
  }

  const content = (
    <div
      role="status"
      aria-live="polite"
      aria-busy="true"
      style={{
        position: 'fixed',
        inset: 0,
        height: '100dvh',
        width: '100vw',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 99999,
        backgroundColor: 'var(--bg-page)',
        paddingBottom: '4vh', // slightly above the exact vertical center
      }}
    >
      {/* 64px Calendar Icon */}
      <div style={{ width: '64px', height: '64px', position: 'relative' }}>
        <svg
          width="64"
          height="64"
          viewBox="0 0 64 64"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          aria-hidden="true"
        >
          {/* Calendar Body Outline */}
          <rect
            className="splash-svg-path"
            x="8"
            y="14"
            width="48"
            height="42"
            rx="8"
            stroke="var(--text-primary)"
            strokeWidth="3.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {/* Top binder prongs */}
          <line
            className="splash-svg-path"
            x1="20"
            y1="8"
            x2="20"
            y2="16"
            stroke="var(--text-primary)"
            strokeWidth="3.2"
            strokeLinecap="round"
          />
          <line
            className="splash-svg-path"
            x1="44"
            y1="8"
            x2="44"
            y2="16"
            stroke="var(--text-primary)"
            strokeWidth="3.2"
            strokeLinecap="round"
          />
          {/* Header divider line */}
          <line
            className="splash-svg-path"
            x1="8"
            y1="26"
            x2="56"
            y2="26"
            stroke="var(--text-primary)"
            strokeWidth="2.5"
            strokeLinecap="round"
          />
          {/* Neutral date placeholder dots */}
          <circle cx="22" cy="35" r="2.2" fill="var(--text-secondary)" opacity="0.4" />
          <circle cx="32" cy="35" r="2.2" fill="var(--text-secondary)" opacity="0.4" />
          <circle cx="42" cy="35" r="2.2" fill="var(--text-secondary)" opacity="0.4" />
          <circle cx="22" cy="45" r="2.2" fill="var(--text-secondary)" opacity="0.4" />
          <circle cx="42" cy="45" r="2.2" fill="var(--text-secondary)" opacity="0.4" />

          {/* Single Event Date Dot scaling in Signal Red */}
          <circle
            className="splash-svg-dot"
            cx="32"
            cy="45"
            r="3.8"
            fill="var(--accent, #2563EB)"
          />
        </svg>
      </div>

      {/* Wordmark under icon */}
      <h1
        className="splash-wordmark"
        style={{
          fontFamily: 'serif',
          fontSize: '28px',
          fontWeight: 700,
          letterSpacing: '-0.02em',
          marginTop: '18px',
          marginBottom: '20px',
          lineHeight: 1,
        }}
      >
        <span style={{ color: 'var(--text-primary)' }}>Edu</span>
        <span style={{ color: 'var(--accent, #2563EB)' }}>Events</span>
      </h1>

      {/* Thin Progress Line (160px wide, 2px high) */}
      <div className="splash-progress-track">
        <div className="splash-progress-bar" />
      </div>

      {/* Status Text under line */}
      <div
        style={{
          marginTop: '16px',
          minHeight: '44px',
          textAlign: 'center',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
        }}
      >
        {stage === 0 && (
          <p
            style={{
              fontSize: '13px',
              color: 'var(--text-secondary)',
              transition: 'opacity 0.25s ease',
              margin: 0,
            }}
          >
            Getting things ready…
          </p>
        )}

        {stage === 1 && (
          <p
            style={{
              fontSize: '13px',
              color: 'var(--text-secondary)',
              transition: 'opacity 0.25s ease',
              margin: 0,
            }}
          >
            Still working. Almost there.
          </p>
        )}

        {stage === 2 && (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px' }}>
            <p style={{ fontSize: '13px', color: 'var(--text-secondary)', margin: 0 }}>
              This is taking longer than usual
            </p>
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
              <button
                type="button"
                onClick={handleReload}
                style={{
                  background: 'none',
                  border: 'none',
                  color: 'var(--accent, #2563EB)',
                  fontSize: '13px',
                  fontWeight: 600,
                  cursor: 'pointer',
                  padding: '2px 4px',
                  textDecoration: 'underline',
                }}
              >
                Retry
              </button>
              <span style={{ color: 'var(--text-muted)', fontSize: '11px' }}>·</span>
              <a
                href="mailto:events@college.edu"
                style={{
                  color: 'var(--text-secondary)',
                  fontSize: '12px',
                  textDecoration: 'none',
                }}
              >
                Contact support (events@college.edu)
              </a>
            </div>
          </div>
        )}
      </div>
    </div>
  )

  if (typeof document === 'undefined') return null
  return createPortal(content, document.body)
}
