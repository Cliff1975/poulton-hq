/* Email transport: Resend (HTTPS API, recommended on Render) or SMTP. Falls back to console log for testing. */
'use strict';
const nodemailer = require('nodemailer');

const FROM = process.env.FROM_EMAIL || 'Poulton Consultancy <info@poultonconsults.com>';
let smtp = null;
if (!process.env.RESEND_API_KEY && process.env.SMTP_HOST) {
  smtp = nodemailer.createTransport({
    host: process.env.SMTP_HOST, port: Number(process.env.SMTP_PORT || 587),
    secure: String(process.env.SMTP_PORT) === '465',
    auth: { user: (process.env.SMTP_USER || '').trim(), pass: (process.env.SMTP_PASS || '').replace(/\s+/g, '') } // Gmail shows app passwords with spaces
  });
}
const outbox = []; // test mode only

function describe() {
  if (process.env.RESEND_API_KEY) return 'Resend';
  if (smtp) return 'SMTP ' + process.env.SMTP_HOST;
  return process.env.MAIL_TEST_MODE === '1' ? 'TEST MODE (emails are not sent)' : 'NOT CONFIGURED (emails are not sent)';
}

async function send({ to, cc = [], replyTo, subject, html, text }) {
  if (!to || !to.length) throw new Error('No recipient');
  if (process.env.RESEND_API_KEY) {
    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + process.env.RESEND_API_KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: FROM, to, cc: cc.length ? cc : undefined, reply_to: replyTo, subject, html, text })
    });
    if (!r.ok) throw new Error('Resend ' + r.status + ': ' + (await r.text()).slice(0, 300));
    return;
  }
  if (smtp) { await smtp.sendMail({ from: FROM, to, cc, replyTo, subject, html, text }); return; }
  if (process.env.MAIL_TEST_MODE !== '1') throw new Error('Email is not configured (add SMTP settings in Render)');
  outbox.push({ to, cc, replyTo, subject, html, text, at: new Date() });
  console.log(`[TEST EMAIL] to=${to.join(',')} cc=${cc.join(',')} replyTo=${replyTo || ''} | ${subject}`);
}

module.exports = { send, describe, outbox };
