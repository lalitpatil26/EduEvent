/**
 * @file venues.js
 * Campus venue listing endpoint.
 * Used by event creation and editing forms for venue selection.
 */

import { Router } from 'express'
import { query } from '../lib/db.js'

const router = Router()

/**
 * Lists all registered campus venues.
 * GET /api/venues
 */
router.get('/', async (req, res, next) => {
  try {
    const { rows } = await query('SELECT * FROM public.venues ORDER BY name ASC')
    res.json(rows)
  } catch (err) { next(err) }
})

export default router
