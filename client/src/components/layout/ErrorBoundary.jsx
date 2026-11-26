import React, { Component } from 'react'
import { AlertTriangle, RefreshCw, Home } from 'lucide-react'

export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props)
    this.state = { hasError: false, error: null }
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error }
  }

  componentDidCatch(error, errorInfo) {
    console.error('[ErrorBoundary caught error]:', error, errorInfo)
  }

  handleReload = () => {
    window.location.reload()
  }

  handleHome = () => {
    window.location.href = '/'
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          className="min-h-screen text-[var(--text-primary)] flex items-center justify-center p-4 relative"
          style={{ background: 'var(--bg-gradient)' }}
        >
          <div className="absolute inset-0 bg-noise pointer-events-none opacity-20 dark:opacity-30" />
          <div className="relative z-10 w-full max-w-md text-center">
            <div className="glass-strong glass-highlight rounded-3xl p-8 border border-[var(--glass-border)] shadow-[var(--glass-shadow)] space-y-4">
              <div className="w-14 h-14 rounded-2xl bg-danger/10 border border-danger/25 flex items-center justify-center mx-auto text-danger shadow-sm">
                <AlertTriangle size={28} />
              </div>
              <h1 className="font-serif text-2xl font-bold text-[var(--text-primary)]">
                Something went wrong
              </h1>
              <p className="text-secondary text-xs leading-relaxed">
                An unexpected error occurred while rendering this view. Your session and data are safe.
              </p>
              {this.state.error?.message && (
                <div className="p-2.5 rounded-xl bg-[var(--bg-card-hover)]/70 border border-[var(--border)] text-[11px] font-mono text-[var(--text-muted)] truncate">
                  {this.state.error.message}
                </div>
              )}
              <div className="flex items-center justify-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={this.handleReload}
                  className="px-5 py-2.5 text-xs font-semibold rounded-full bg-red text-white flex items-center gap-2 hover:bg-red/90 transition-colors cursor-pointer shadow-md"
                >
                  <RefreshCw size={14} /> Reload Page
                </button>
                <button
                  type="button"
                  onClick={this.handleHome}
                  className="px-4 py-2.5 text-xs font-medium rounded-full bg-[var(--bg-card-hover)] border border-[var(--glass-border)] text-[var(--text-primary)] flex items-center gap-1.5 hover:bg-[var(--glass-border)] transition-colors cursor-pointer"
                >
                  <Home size={14} /> Back to Home
                </button>
              </div>
            </div>
          </div>
        </div>
      )
    }

    return this.props.children
  }
}

