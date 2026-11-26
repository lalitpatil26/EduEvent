/**
 * @file mailer.js
 * SMTP email transport and notification templates.
 * Used by registration and reminder services to send transactional emails.
 */

import nodemailer from 'nodemailer'

const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST,
  port: parseInt(process.env.SMTP_PORT) || 587,
  secure: process.env.SMTP_PORT === '465',
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS,
  },
})

/**
 * Sends an email using configured SMTP transport.
 * @param {object} options
 * @param {string} options.to - Recipient email address
 * @param {string} options.subject - Subject line
 * @param {string} options.html - HTML body
 * @returns {Promise<void>}
 */
export async function sendEmail({ to, subject, html }) {
  try {
    await transporter.sendMail({
      from: `"EduEvents" <${process.env.EMAIL_FROM || 'no-reply@college.edu'}>`,
      to,
      subject,
      html,
    })
  } catch (err) {
    console.error('[mail] Failed to send to', to, ':', err.message)
  }
}

/**
 * Generates registration confirmation email template.
 * @param {object} params
 * @param {string} params.userName
 * @param {string} params.eventTitle
 * @param {string} params.eventDate
 * @param {string} [params.eventVenue]
 * @param {string} [params.qrCode]
 * @returns {string}
 */
export function registrationConfirmationEmail({ userName, eventTitle, eventDate, eventVenue, qrCode }) {
  return `
    <div style="font-family: Georgia, serif; background: #0F172A; color: #F1F5F9; max-width: 600px; margin: 0 auto; padding: 40px 24px; border-radius: 16px;">
      <div style="text-align: center; margin-bottom: 32px;">
        <h1 style="color: #2563EB; font-size: 28px; margin: 0;">EduEvents</h1>
        <div style="width: 48px; height: 3px; background: #2563EB; margin: 8px auto 0;"></div>
      </div>
      <h2 style="font-size: 22px; margin-bottom: 8px;">You're registered! 🎉</h2>
      <p style="color: #94A3B8; margin-bottom: 24px;">Hi ${userName}, you've successfully registered for:</p>
      <div style="background: #1E293B; border-radius: 12px; padding: 24px; margin-bottom: 24px; border-left: 4px solid #2563EB;">
        <h3 style="margin: 0 0 12px; color: #F1F5F9;">${eventTitle}</h3>
        <p style="margin: 4px 0; color: #94A3B8; font-size: 14px;">📅 ${eventDate}</p>
        ${eventVenue ? `<p style="margin: 4px 0; color: #94A3B8; font-size: 14px;">📍 ${eventVenue}</p>` : ''}
      </div>
      <p style="color: #64748B; font-size: 13px;">Show your QR code at the venue entrance.</p>
      <p style="color: #64748B; font-size: 12px; margin-top: 32px; text-align: center;">
        You received this because you registered on EduEvents.
      </p>
    </div>
  `
}

/**
 * Generates event reminder email template.
 * @param {object} params
 * @param {string} params.userName
 * @param {string} params.eventTitle
 * @param {string} params.eventDate
 * @param {string} [params.eventVenue]
 * @returns {string}
 */
export function eventReminderEmail({ userName, eventTitle, eventDate, eventVenue }) {
  return `
    <div style="font-family: Georgia, serif; background: #0F172A; color: #F1F5F9; max-width: 600px; margin: 0 auto; padding: 40px 24px; border-radius: 16px;">
      <div style="text-align: center; margin-bottom: 32px;">
        <h1 style="color: #2563EB; font-size: 28px; margin: 0;">EduEvents</h1>
        <div style="width: 48px; height: 3px; background: #2563EB; margin: 8px auto 0;"></div>
      </div>
      <h2 style="font-size: 22px; margin-bottom: 8px;">Event Reminder ⏰</h2>
      <p style="color: #94A3B8; margin-bottom: 24px;">Hi ${userName}, this is a reminder for your upcoming event:</p>
      <div style="background: #1E293B; border-radius: 12px; padding: 24px; margin-bottom: 24px; border-left: 4px solid #94A3B8;">
        <h3 style="margin: 0 0 12px; color: #F1F5F9;">${eventTitle}</h3>
        <p style="margin: 4px 0; color: #94A3B8; font-size: 14px;">📅 ${eventDate}</p>
        ${eventVenue ? `<p style="margin: 4px 0; color: #94A3B8; font-size: 14px;">📍 ${eventVenue}</p>` : ''}
      </div>
      <p style="color: #2563EB; font-weight: bold;">The event is in less than 24 hours. Don't forget your QR ticket!</p>
    </div>
  `
}
