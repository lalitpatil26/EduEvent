import { useState, useRef, useEffect } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import { AlertCircle, RefreshCw, LogOut, Mail } from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import PageSkeleton from './PageSkeleton'
import Button from '../ui/Button'

/**
 * Guards a route based on auth status and allowed roles.
 * @param {string[]} roles - allowed roles (empty = any authenticated user)
 */
export default function ProtectedRoute({ children, roles = [] }) {
  const { user, profile, profileError, loading, refreshProfile, signOut } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const retryBtnRef = useRef(null)

  const [retrying, setRetrying] = useState(false)
  const [retryCount, setRetryCount] = useState(0)

  // Focus retry button when screen appears
  useEffect(() => {
    if (user && !profile && !loading) {
      retryBtnRef.current?.focus()
    }
  }, [user, profile, loading])

  if (loading) return <PageSkeleton />

  if (!user) {
    return <Navigate to="/login" state={{ from: location }} replace />
  }

  // If user is authenticated but profile failed to load or role is missing
  if (!profile) {
    let friendlyTitle = 'Profile incomplete'
    let friendlyMessage = "We couldn't retrieve your profile data. Please refresh or try logging in again."

    if (profileError === 'not_found') {
      friendlyTitle = "We couldn't find your profile"
      friendlyMessage = "Your account is authenticated, but your campus profile record could not be found. Please retry or contact support."
    } else if (profileError === 'permission_denied') {
      friendlyTitle = "You don't have permission to read your profile"
      friendlyMessage = "Access permissions could not verify your campus identity. Please try signing in again."
    } else if (profileError === 'network_error') {
      friendlyTitle = "Can't reach the server"
      friendlyMessage = "Unable to connect to the campus server. Please check your network connection and try again."
    }

    const handleRetry = async () => {
      setRetrying(true)
      try {
        await refreshProfile()
        setRetryCount(prev => prev + 1)
      } finally {
        setRetrying(false)
      }
    }

    const handleBackToLogin = async () => {
      await signOut()
      navigate('/login', { replace: true })
    }

    return (
      <div
        role="alert"
        aria-live="assertive"
        className="min-h-screen bg-[var(--bg-page)] text-[var(--text-primary)] flex items-center justify-center p-6 text-center"
      >
        <div className="max-w-md w-full p-8 rounded-3xl glass-strong border border-[var(--glass-border)] shadow-[var(--glass-shadow)] space-y-5">
          <div className="w-12 h-12 rounded-2xl bg-danger/10 border border-danger/20 text-danger flex items-center justify-center mx-auto">
            <AlertCircle size={24} />
          </div>

          <div>
            <h2 className="text-xl font-bold font-serif text-[var(--text-primary)]">
              {friendlyTitle}
            </h2>
            <p className="text-xs sm:text-sm text-[var(--text-secondary)] mt-2 leading-relaxed">
              {friendlyMessage}
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
            <Button
              ref={retryBtnRef}
              variant="primary"
              size="md"
              loading={retrying}
              onClick={handleRetry}
              className="w-full sm:w-auto"
            >
              Retry
            </Button>
            <button
              type="button"
              onClick={handleBackToLogin}
              className="w-full sm:w-auto px-4 py-2.5 text-xs font-semibold rounded-full border border-[var(--glass-border)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-card-hover)] transition-all cursor-pointer flex items-center justify-center gap-1.5"
            >
              <LogOut size={13} />
              Back to login
            </button>
          </div>

          {/* Show contact support after 2 failed retries */}
          {retryCount >= 2 && (
            <div className="pt-3 border-t border-[var(--glass-border)] text-xs text-[var(--text-muted)] flex items-center justify-center gap-1.5">
              <Mail size={13} className="text-red flex-shrink-0" />
              <span>
                Need help? Contact support at{' '}
                <a
                  href="mailto:events@college.edu"
                  className="text-red font-medium hover:underline"
                >
                  events@college.edu
                </a>
              </span>
            </div>
          )}
        </div>
      </div>
    )
  }

  if (roles.length > 0 && !roles.includes(profile.role)) {
    // Redirect to role-appropriate dashboard
    const dashMap = { student: '/dashboard', organizer: '/organizer', admin: '/admin' }
    return <Navigate to={dashMap[profile.role] || '/'} replace />
  }

  return children
}
