/**
 * @file clubs.js
 * Student club listing and detail endpoints.
 * Used by directory and event browsing pages.
 */

import { Router } from 'express'
import { query } from '../lib/db.js'
import { authenticate } from '../middleware/auth.js'

const router = Router()

/**
 * Lists all active student clubs and organizations.
 * GET /api/clubs
 */
router.get('/', async (req, res, next) => {
  try {
    const { rows } = await query(
      `SELECT c.*, u.name as organizer_name 
       FROM public.clubs c 
       LEFT JOIN public.users u ON c.organizer_id = u.id 
       ORDER BY c.name ASC`
    )
    res.json(rows)
  } catch (err) { next(err) }
})

/**
 * Returns single club details by ID.
 * GET /api/clubs/:id
 */
router.get('/:id', async (req, res, next) => {
  try {
    const { rows } = await query(
      'SELECT * FROM public.clubs WHERE id = $1', [req.params.id]
    )
    if (!rows.length) return res.status(404).json({ message: 'Club not found.' })
    res.json(rows[0])
  } catch (err) { next(err) }
})

export default router
