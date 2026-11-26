/**
 * @file users.js
 * User profile retrieval and update endpoints.
 * Used by student and organizer profile management pages.
 */

import { Router } from 'express'
import { z } from 'zod'
import { query } from '../lib/db.js'
import { supabaseAdmin } from '../lib/supabase.js'
import { authenticate } from '../middleware/auth.js'
import { formatName } from '../lib/utils.js'

const router = Router()

/**
 * Returns current authenticated user profile with confirmed registrations count.
 * GET /api/users/me
 */
router.get('/me', authenticate, async (req, res, next) => {
  try {
    const { rows } = await query(
      `SELECT u.id, u.name, u.email, u.role, u.department, u.year, u.avatar_url, u.created_at,
        (SELECT COUNT(*) FROM public.registrations r WHERE r.user_id = u.id AND r.status = 'confirmed') as confirmed_count
       FROM public.users u WHERE u.id = $1`,
      [req.profile.id]
    )
    res.json(rows[0])
  } catch (err) { next(err) }
})

const updateProfileSchema = z.object({
  name: z.string()
    .transform(val => formatName(val))
    .refine(val => val.length >= 2, { message: 'Full name must be at least 2 characters.' })
    .refine(val => val.length <= 80, { message: 'Full name cannot exceed 80 characters.' })
    .refine(val => !/[<>]/.test(val), { message: 'HTML tags are not allowed in name.' })
    .optional(),
  department: z.string().optional().nullable(),
  year: z.coerce.number().int().min(1).max(6).optional().nullable(),
  // Disallow modification of security-sensitive attributes
  role: z.any().optional(),
  email: z.any().optional(),
  id: z.any().optional(),
})

/**
 * Updates editable profile attributes (name, department, year).
 * PATCH /api/users/me
 */
router.patch('/me', authenticate, async (req, res, next) => {
  try {
    // Reject explicit attempts to change role, email, or id
    if (req.body.role !== undefined && req.body.role !== req.profile.role) {
      return res.status(403).json({ message: 'Role cannot be changed from profile.' })
    }
    if (req.body.email !== undefined && req.body.email !== req.profile.email) {
      return res.status(403).json({ message: 'Email cannot be changed from profile.' })
    }
    if (req.body.id !== undefined && String(req.body.id) !== String(req.profile.id)) {
      return res.status(403).json({ message: 'User ID cannot be altered.' })
    }

    const { name, department, year } = updateProfileSchema.parse(req.body)

    const { rows } = await query(
      `UPDATE public.users SET
         name = COALESCE($1, name),
         department = COALESCE($2, department),
         year = COALESCE($3, year),
         updated_at = NOW()
       WHERE id = $4
       RETURNING id, name, email, role, department, year, avatar_url, created_at`,
      [name, department, year, req.profile.id]
    )

    const updatedUser = rows[0]

    // Sync auth user_metadata if name changed
    if (name) {
      try {
        await supabaseAdmin.auth.admin.updateUserById(req.profile.id, {
          user_metadata: {
            name: updatedUser.name,
            full_name: updatedUser.name,
            department: updatedUser.department,
            year: updatedUser.year,
          }
        })
      } catch (authErr) {
        console.warn('[users.patch/me] Supabase user_metadata sync failed:', authErr.message)
      }
    }

    res.json(updatedUser)
  } catch (err) { next(err) }
})

export default router
