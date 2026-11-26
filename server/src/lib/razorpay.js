/**
 * @file razorpay.js
 * Razorpay client instance and payment signature verification.
 * Used by registration payment routes to initiate orders and verify checkout webhooks.
 */

import Razorpay from 'razorpay'
import crypto from 'crypto'

const key_id = process.env.RAZORPAY_KEY_ID || 'rzp_test_placeholder'
const key_secret = process.env.RAZORPAY_KEY_SECRET || 'test_secret_placeholder'

export const razorpayInstance = new Razorpay({
  key_id,
  key_secret,
})

/**
 * Validates Razorpay HMAC SHA256 payment signature.
 * @param {string} orderId - Razorpay order identifier
 * @param {string} paymentId - Razorpay payment identifier
 * @param {string} signature - Hexadecimal signature received from client
 * @returns {boolean} True if signature matches computed HMAC
 */
export function verifyRazorpaySignature(orderId, paymentId, signature) {
  if (!orderId || !paymentId || !signature) return false
  const body = `${orderId}|${paymentId}`
  const expectedSignature = crypto
    .createHmac('sha256', key_secret)
    .update(body)
    .digest('hex')
  return expectedSignature === signature
}

