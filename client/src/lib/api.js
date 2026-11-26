import axios from 'axios'
import { supabase } from './supabase'

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:4000',
  timeout: 30000,
})

// Attach Supabase access token to every request
api.interceptors.request.use(async (config) => {
  const { data: { session } } = await supabase.auth.getSession()
  if (session?.access_token) {
    config.headers.Authorization = `Bearer ${session.access_token}`
  }
  return config
})

// Handle auth errors globally
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    if (error.response?.status === 401) {
      // Do not clear session or redirect to login if the request itself was an auth endpoint or already on auth pages
      const requestUrl = error.config?.url || ''
      const isAuthRequest = requestUrl.includes('/api/auth') || requestUrl.includes('/auth') || requestUrl.includes('/login')
      const isAuthPage = typeof window !== 'undefined' && ['/login', '/signup', '/forgot-password', '/auth/reset-password'].some(p => window.location.pathname.startsWith(p))

      if (!isAuthRequest && !isAuthPage) {
        await supabase.auth.signOut()
        window.location.href = '/login'
      }
    }
    return Promise.reject(error)
  }
)

export default api
