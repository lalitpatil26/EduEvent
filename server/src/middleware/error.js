/**
 * @file error.js
 * Global error handling middleware and error factory.
 * Catches unhandled errors across all Express route handlers.
 */

/**
 * Handles errors and formats standard JSON error responses.
 * @param {Error} err
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 * @param {import('express').NextFunction} next
 */
export function errorHandler(err, req, res, next) {
  console.error('[error]', err.message, err.stack?.split('\n')[1])

  if (err.name === 'ZodError') {
    return res.status(400).json({
      message: 'Validation error',
      errors: err.errors.map(e => ({ field: e.path.join('.'), message: e.message })),
    })
  }

  if (err.name === 'MulterError') {
    if (err.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({ message: 'File size exceeds 5MB limit.' })
    }
    return res.status(400).json({ message: err.message || 'File upload error.' })
  }

  if (err.message && err.message.includes('Only JPEG, PNG, and WebP')) {
    return res.status(400).json({ message: err.message })
  }

  if (err.code === '23505') {
    return res.status(409).json({ message: 'Record already exists.' })
  }

  if (err.code === '23503') {
    return res.status(400).json({ message: 'Referenced record not found.' })
  }

  if (err.statusCode) {
    return res.status(err.statusCode).json({ message: err.message })
  }

  res.status(500).json({ message: 'Internal server error.' })
}

/**
 * Creates an Error instance with an HTTP status code.
 * @param {string} message
 * @param {number} [statusCode=400]
 * @returns {Error & { statusCode: number }}
 */
export function createError(message, statusCode = 400) {
  const err = new Error(message)
  err.statusCode = statusCode
  return err
}
