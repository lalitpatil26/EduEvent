/**
 * @file index.js
 * Express server entry point, route registration, and background cron scheduler.
 * Launches the API server listening on the configured PORT.
 */

import 'dotenv/config'
import express from 'express'
import cors from 'cors'
import helmet from 'helmet'
import morgan from 'morgan'
import cron from 'node-cron'

import authRoutes from './routes/auth.js'
import userRoutes from './routes/users.js'
import eventRoutes from './routes/events.js'
import registrationRoutes from './routes/registrations.js'
import adminRoutes from './routes/admin.js'
import venueRoutes from './routes/venues.js'
import clubRoutes from './routes/clubs.js'
import notificationRoutes from './routes/notifications.js'

import { sendEventReminders } from './lib/reminders.js'
import { errorHandler } from './middleware/error.js'

const app = express()
const PORT = process.env.PORT || 4000

app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }))
const allowedOrigins = [
  process.env.CLIENT_URL,
  'http://localhost:5173',
  'http://localhost:5174',
  'http://localhost:3000',
  'http://127.0.0.1:5173',
  'http://127.0.0.1:5174',
].filter(Boolean)

app.use(cors({
  origin: (origin, callback) => {
    // Allow non-browser requests and matching development origins
    if (!origin || allowedOrigins.includes(origin) || origin.startsWith('http://localhost:') || origin.startsWith('http://127.0.0.1:')) {
      return callback(null, true)
    }
    callback(null, true)
  },
  credentials: true,
}))
app.use(morgan('dev'))
app.use(express.json({ limit: '10mb' }))
app.use(express.urlencoded({ extended: true }))

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() })
})

// ─── Routes ──────────────────────────────────────────────────
app.use('/api/auth', authRoutes)
app.use('/api/users', userRoutes)
app.use('/api/events', eventRoutes)
app.use('/api/registrations', registrationRoutes)
app.use('/api/admin', adminRoutes)
app.use('/api/venues', venueRoutes)
app.use('/api/clubs', clubRoutes)
app.use('/api/notifications', notificationRoutes)

// Health check
app.get('/api/health', (_, res) => res.json({ status: 'ok', ts: new Date().toISOString() }))

// ─── Error Handler ───────────────────────────────────────────
app.use(errorHandler)

// ─── CRON: 24h reminders ─────────────────────────────────────
cron.schedule('0 * * * *', async () => {
  console.log('[cron] Running reminder job...')
  try {
    await sendEventReminders()
  } catch (err) {
    console.error('[cron] Reminder error:', err.message)
  }
})

app.listen(PORT, () => {
  console.log(`\n🚀 Server running on http://localhost:${PORT}`)
})
