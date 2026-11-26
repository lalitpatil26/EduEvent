import { createContext, useContext, useEffect, useState, useCallback, useRef } from 'react'
import { supabase } from '../lib/supabase'
import api from '../lib/api'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null)
  const [user, setUser] = useState(null)      // Supabase auth user
  const [profile, setProfile] = useState(null) // Our users table row
  const [profileError, setProfileError] = useState(null) // Real error reason: 'not_found' | 'permission_denied' | 'network_error' | 'server_error'
  const [loading, setLoading] = useState(true)

  const activeFetchPromise = useRef(null)

  const fetchProfile = useCallback(async (authUser, sessionToken, isRetry = false) => {
    if (!authUser) {
      setProfile(null)
      setProfileError(null)
      return null
    }

    const doFetch = async (token) => {
      // 1. First attempt via backend API route /api/users/me
      try {
        const headers = token ? { Authorization: `Bearer ${token}` } : {}
        const { data } = await api.get('/api/users/me', { headers })
        if (data && data.id) {
          setProfile(data)
          setProfileError(null)
          return data
        }
      } catch (err) {
        // Detailed error classification
        const status = err?.response?.status
        const isNetwork = !err?.response && (
          err?.code === 'ERR_NETWORK' ||
          err?.message?.includes('Network Error') ||
          err?.message?.includes('Failed to fetch')
        )

        console.error('[Auth] /api/users/me error:', {
          status,
          message: err?.response?.data?.message || err.message,
        })

        if (status === 403) {
          setProfileError('permission_denied')
        } else if (status === 404) {
          setProfileError('not_found')
        } else if (isNetwork) {
          setProfileError('network_error')
        } else {
          setProfileError('server_error')
        }
      }

      // 2. Direct Supabase PostgREST fallback with maybeSingle()
      if (supabase && token) {
        try {
          const { data, error } = await supabase
            .from('users')
            .select('id, name, email, role, department, year, avatar_url, created_at')
            .eq('id', authUser.id)
            .maybeSingle()

          if (error) {
            console.error('[Auth] Supabase fallback error:', error)
            if (error.code === '42501' || error.message?.includes('permission')) {
              setProfileError('permission_denied')
            }
          } else if (data) {
            setProfile(data)
            setProfileError(null)
            return data
          } else {
            setProfileError('not_found')
          }
        } catch (sbErr) {
          console.error('[Auth] Supabase fallback exception:', sbErr)
        }
      }

      return null
    }

    try {
      // Resolve fresh token if not passed
      let token = sessionToken
      if (!token && supabase) {
        const { data } = await supabase.auth.getSession()
        token = data.session?.access_token
      }

      let res = await doFetch(token)

      // Automatic retry once after 500ms on failure or empty result to eliminate race conditions
      if (!res && !isRetry) {
        await new Promise((r) => setTimeout(r, 500))
        if (supabase) {
          const { data } = await supabase.auth.getSession()
          token = data.session?.access_token || token
        }
        res = await doFetch(token)
      }

      return res
    } catch (unexpected) {
      console.error('[Auth] unexpected fetchProfile error:', unexpected)
      setProfileError('server_error')
      return null
    }
  }, [])

  useEffect(() => {
    if (!supabase) {
      setLoading(false)
      return
    }

    let isMounted = true

    // Get initial session
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (!isMounted) return
      setSession(session)
      setUser(session?.user ?? null)
      if (session?.user) {
        fetchProfile(session.user, session.access_token).finally(() => {
          if (isMounted) setLoading(false)
        })
      } else {
        setLoading(false)
      }
    }).catch((err) => {
      console.error('[Auth] getSession error:', err)
      if (isMounted) setLoading(false)
    })

    // Listen for auth changes
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      async (event, session) => {
        if (!isMounted) return
        setSession(session)
        setUser(session?.user ?? null)
        if (session?.user) {
          await fetchProfile(session.user, session.access_token)
        } else {
          setProfile(null)
          setProfileError(null)
        }
        setLoading(false)
      }
    )
    return () => {
      isMounted = false
      subscription.unsubscribe()
    }
  }, [fetchProfile])

  const signUp = async ({ email, password, name, department, year }) => {
    if (!supabase) throw new Error('Supabase is not configured. Add env variables.')
    const allowedDomain = import.meta.env.VITE_ALLOWED_EMAIL_DOMAIN || 'college.edu'
    const domain = email.split('@')[1]
    if (domain !== allowedDomain) {
      throw new Error(`Only ${allowedDomain} email addresses are allowed.`)
    }
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: { name, department, year },
        emailRedirectTo: `${window.location.origin}/auth/callback`,
      },
    })
    if (error) throw error
    return data
  }

  const signIn = async ({ email, password }) => {
    if (!supabase) throw new Error('Supabase is not configured. Add env variables.')
    const { data, error } = await supabase.auth.signInWithPassword({ email, password })
    if (error) throw error

    // Fetch user profile immediately with the token from the sign-in response
    try {
      const profileData = await fetchProfile(data.user, data.session?.access_token)
      return { ...data, profile: profileData }
    } catch {
      return data
    }
  }

  const signOut = async () => {
    if (!supabase) return
    try {
      await supabase.auth.signOut()
    } catch {
      // ignore
    } finally {
      setSession(null)
      setUser(null)
      setProfile(null)
      setProfileError(null)
    }
  }

  const resetPassword = async (email) => {
    if (!supabase) throw new Error('Supabase is not configured. Add env variables.')
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/auth/reset-password`,
    })
    if (error) throw error
  }

  const updatePassword = async (newPassword) => {
    if (!supabase) throw new Error('Supabase is not configured. Add env variables.')
    const { error } = await supabase.auth.updateUser({ password: newPassword })
    if (error) throw error
  }

  const value = {
    session,
    user,
    profile,
    profileError,
    loading,
    role: profile?.role || null,
    isStudent: profile?.role === 'student',
    isOrganizer: profile?.role === 'organizer',
    isAdmin: profile?.role === 'admin',
    signUp,
    signIn,
    signOut,
    resetPassword,
    updatePassword,
    refreshProfile: () => fetchProfile(user, session?.access_token, true),
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export const useAuth = () => {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within an AuthProvider')
  return ctx
}
