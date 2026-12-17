import { Resend } from 'resend';
import { env } from '../../shared/config/env.js';

const resend = env.RESEND_API_KEY ? new Resend(env.RESEND_API_KEY) : null;
const FROM = env.EMAIL_FROM || 'FreshBite AI <onboarding@resend.dev>';

async function send({ to, subject, html, text }) {
  // Local dev without a Resend key: print the email instead of sending it.
  if (!resend) {
    if (!env.isTest) {
      console.log(`\n📧 [email not sent: RESEND_API_KEY not set]\n   To: ${to}\n   Subject: ${subject}\n   ${text}\n`);
    }
    return;
  }
  const { error } = await resend.emails.send({ from: FROM, to, subject, html, text });
  if (error) throw new Error(`Resend: ${error.message}`);
}

export function sendPasswordResetEmail({ to, name, resetUrl }) {
  return send({
    to,
    subject: 'Reset your FreshBite AI password',
    text: `Hi ${name}, reset your password here (valid for 15 minutes): ${resetUrl}`,
    html: `<p>Hi ${name},</p>
<p>We received a request to reset your FreshBite AI password.</p>
<p><a href="${resetUrl}">Reset password</a> (valid for 15 minutes, works once).</p>
<p>If you didn't ask for this, you can ignore this email.</p>`,
  });
}

export function sendPasswordChangedEmail({ to, name }) {
  return send({
    to,
    subject: 'Your FreshBite AI password was changed',
    text: `Hi ${name}, your password was just changed and all devices were logged out. If this wasn't you, reset your password now.`,
    html: `<p>Hi ${name},</p>
<p>Your FreshBite AI password was just changed and all devices were logged out.</p>
<p>If this wasn't you, reset your password immediately.</p>`,
  });
}
