/**
 * @file supabase.js
 * Supabase service client initialization and storage upload helpers.
 * Used by server routes for token verification, user admin APIs, and poster uploads.
 */

import { createClient } from '@supabase/supabase-js'

export const supabaseAdmin = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_KEY,
  {
    auth: { autoRefreshToken: false, persistSession: false },
  }
)

/**
 * Uploads a poster buffer with retry on transient network and gateway errors.
 * @param {string} path - Target storage path in the posters bucket
 * @param {Buffer} fileBuffer - Image file buffer
 * @param {string} mimeType - MIME content type
 * @param {number} [maxAttempts=3] - Maximum retry attempts
 * @returns {Promise<{ data: any, error: any }>}
 */
export async function uploadPosterWithRetry(path, fileBuffer, mimeType, maxAttempts = 3) {
  let lastError = null
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const { data, error } = await supabaseAdmin.storage
        .from('posters')
        .upload(path, fileBuffer, { contentType: mimeType, upsert: true })

      if (!error) {
        return { data, error: null }
      }

      lastError = error
      const statusNum = Number(error.statusCode || error.status)
      const isTransient = statusNum >= 500 || statusNum === 429 || error.message?.includes('fetch failed') || error.message?.includes('timeout')

      console.warn(`[storage] Poster upload attempt ${attempt}/${maxAttempts} failed: ${error.message || statusNum}`)

      if (attempt < maxAttempts && isTransient) {
        await new Promise(res => setTimeout(res, attempt * 600))
        continue
      }
      break
    } catch (err) {
      lastError = err
      console.warn(`[storage] Poster upload attempt ${attempt}/${maxAttempts} threw exception: ${err.message}`)
      if (attempt < maxAttempts) {
        await new Promise(res => setTimeout(res, attempt * 600))
      }
    }
  }
  return { data: null, error: lastError }
}
