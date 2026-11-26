/**
 * @file auth.js
 * Authentication helper routes for profile completion and session checks.
 * Accessible to authenticated users after Supabase auth confirmation.
 */

import { Router } from 'express'
import { z } from 'zod'
import { supabaseAdmin } from '../lib/supabase.js'
import { query } from '../lib/db.js'
import { authenticate } from '../middleware/auth.js'

const router = Router()

const signupSchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters'),
  department: z.string().optional().nullable(),
  year: z.coerce.number().int().min(1).max(6).optional().nullable(),
})

/**
 * Updates profile metadata for newly confirmed accounts.
 * POST /api/auth/signup-complete
 */
router.post('/signup-complete', authenticate, async (req, res, next) => {
  try {
    const { name, department, year } = signupSchema.parse(req.body)
    const { rows } = await query(
      `UPDATE public.users SET name = COALESCE($1, name), department = COALESCE($2, department), year = COALESCE($3, year), updated_at = NOW()
       WHERE id = $4 RETURNING id, name, email, role, department, year, avatar_url, created_at`,
      [name, department, year, req.profile.id]
    )
    res.json(rows[0])
  } catch (err) { next(err) }
})

/**
 * Returns current authenticated profile.
 * GET /api/auth/me
 */
router.get('/me', authenticate, async (req, res) => {
  res.json({
    id: req.profile.id,
    name: req.profile.name,
    email: req.profile.email,
    role: req.profile.role,
    department: req.profile.department,
    year: req.profile.year,
    avatar_url: req.profile.avatar_url,
    created_at: req.profile.created_at,
  })
})

export default router
