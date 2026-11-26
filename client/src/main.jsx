import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { Toaster } from 'react-hot-toast'
import App from './App.jsx'
import { AuthProvider } from './context/AuthContext.jsx'
import { ThemeProvider } from './context/ThemeContext.jsx'
import './index.css'

// Detect Chromium engine once at app start for liquid glass refraction filter
const isChromium =
  typeof window !== 'undefined' &&
  (!!window.chrome ||
    navigator.userAgentData?.brands?.some((b) => /Chromium/i.test(b.brand)));
if (typeof document !== 'undefined') {
  document.documentElement.classList.toggle('chromium', !!isChromium);
}

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60 * 5, // 5 minutes
      retry: 1,
    },
  },
})

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter>
      <QueryClientProvider client={queryClient}>
        <ThemeProvider>
          <AuthProvider>
            <App />
            <Toaster
              position="top-right"
              toastOptions={{
                duration: 4000,
                className: 'glass-strong',
                style: {
                  background: 'var(--glass-bg-strong)',
                  backdropFilter: 'var(--glass-blur)',
                  WebkitBackdropFilter: 'var(--glass-blur)',
                  color: 'var(--text-primary)',
                  border: '1px solid var(--glass-border)',
                  borderRadius: '16px',
                  padding: '12px 18px',
                  fontSize: '13.5px',
                  fontWeight: '500',
                  boxShadow: 'var(--glass-shadow)',
                },
                success: {
                  iconTheme: { primary: 'var(--danger)', secondary: 'var(--text-on-accent)' },
                },
                error: {
                  iconTheme: { primary: 'var(--danger)', secondary: 'var(--text-on-accent)' },
                },
              }}
            />
          </AuthProvider>
        </ThemeProvider>
      </QueryClientProvider>
    </BrowserRouter>
  </React.StrictMode>,
)
