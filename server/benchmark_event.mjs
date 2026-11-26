import 'dotenv/config'
import jwt from 'jsonwebtoken'
import { query } from './src/lib/db.js'

async function benchmark() {
  const organizerRes = await query("SELECT id, name, email, role FROM public.users WHERE role = 'organizer' LIMIT 1")
  const organizer = organizerRes.rows[0]
  console.log('Organizer:', organizer)

  // Generate bearer token for organizer
  const token = jwt.sign(
    { sub: organizer.id, email: organizer.email, role: organizer.role },
    process.env.JWT_SECRET,
    { expiresIn: '1h' }
  )

  console.log('--- TEST 1: Ping / Health or pre-requests ---')
  const t0 = Date.now()
  const clubsRes = await fetch('http://localhost:4000/api/clubs', {
    headers: { Authorization: `Bearer ${token}` }
  })
  console.log(`GET /api/clubs status: ${clubsRes.status} in ${Date.now() - t0}ms`)

  const tVenues = Date.now()
  const venuesRes = await fetch('http://localhost:4000/api/venues', {
    headers: { Authorization: `Bearer ${token}` }
  })
  console.log(`GET /api/venues status: ${venuesRes.status} in ${Date.now() - tVenues}ms`)

  console.log('--- TEST 2: POST /api/events with 1x synthetic image buffer ---')
  const boundary = '----WebKitFormBoundary' + Math.random().toString(16).slice(2)
  const imageBuffer = Buffer.alloc(1024 * 100, 'a') // 100KB mock image

  const formData = new FormData()
  formData.append('title', `Bench Event ${Date.now()}`)
  formData.append('description', 'Detailed benchmark event description for timing.')
  formData.append('category', 'hackathon')
  formData.append('start_time', '2026-11-25T14:30:00.000Z')
  formData.append('end_time', '2026-11-25T18:30:00.000Z')
  formData.append('capacity', '120')
  formData.append('venue_name', 'Tech Lab')
  formData.append('is_free', 'true')
  formData.append('price', '0')
  formData.append('idempotency_key', 'test-' + Date.now())
  formData.append('poster', new Blob([imageBuffer], { type: 'image/png' }), 'poster.png')

  const tPost = Date.now()
  const postRes = await fetch('http://localhost:4000/api/events', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'X-Idempotency-Key': 'test-' + Date.now()
    },
    body: formData
  })
  const postTime = Date.now() - tPost
  const postBody = await postRes.text()
  console.log(`POST /api/events status: ${postRes.status} in ${postTime}ms`)
  console.log('Response body:', postBody.slice(0, 300))

  process.exit(0)
}

benchmark().catch(err => {
  console.error('Benchmark error:', err)
  process.exit(1)
})
