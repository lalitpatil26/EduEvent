/**
 * @file auth.js
 * Authentication and role authorization middleware for Express routes.
 * Used by all protected API routes across student, organizer, and admin endpoints.
 */

import { supabaseAdmin } from '../lib/supabase.js'
import { query } from '../lib/db.js'

/**
 * Validates Bearer token with Supabase and attaches user and profile records.
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 * @param {import('express').NextFunction} next
 */
export async function authenticate(req, res, next) {
  try {
    const authHeader = req.headers.authorization
    if (!authHeader?.startsWith('Bearer ')) {
      return res.status(401).json({ message: 'No access token provided.' })
    }

    const token = authHeader.slice(7)

    const { data: { user }, error } = await supabaseAdmin.auth.getUser(token)
    if (error || !user) {
      return res.status(401).json({ message: 'Invalid or expired token.' })
    }

    let { rows } = await query(
      'SELECT * FROM public.users WHERE id = $1',
      [user.id]
    )

    if (rows.length === 0) {
      // Create missing profile using verified auth user details. Never trust client-supplied role.
      const name = (user.user_metadata?.name || user.user_metadata?.full_name || user.email?.split('@')[0] || 'User').trim()
      const department = user.user_metadata?.department || null
      const parsedYear = Number(user.user_metadata?.year)
      const year = (!isNaN(parsedYear) && parsedYear >= 1 && parsedYear <= 6) ? parsedYear : null

      const { rows: created } = await query(`
        INSERT INTO public.users (id, email, name, role, department, year, created_at, updated_at)
        VALUES ($1, $2, $3, 'student', $4, $5, NOW(), NOW())
        ON CONFLICT (id) DO UPDATE SET
          email = EXCLUDED.email,
          updated_at = NOW()
        RETURNING *
      `, [user.id, user.email, name, department, year])

      rows = created
    }

    if (rows.length === 0) {
      return res.status(401).json({ message: 'User profile not found.' })
    }

    req.user = user
    req.profile = rows[0]
    next()
  } catch (err) {
    console.error('[auth] Error:', err.message)
    res.status(500).json({ message: 'Authentication error.' })
  }
}

/**
 * Creates middleware requiring one of the specified user roles.
 * @param {...string} roles - Permitted roles
 * @returns {import('express').RequestHandler}
 */
export function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.profile) {
      return res.status(401).json({ message: 'Not authenticated.' })
    }
    if (!roles.includes(req.profile.role)) {
      return res.status(403).json({
        message: `Access denied. Required roles: ${roles.join(', ')}.`
      })
    }
    next()
  }
}

export const requireStudent = requireRole('student', 'organizer', 'admin')
export const requireOrganizer = requireRole('organizer', 'admin')
export const requireAdmin = requireRole('admin')
