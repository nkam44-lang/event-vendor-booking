// Payment confirmations to vendors by email and SMS.
// Sent once per payment, only after the payment was verified on the server.
// Nothing is really sent unless NOTIFY_LIVE=true and the provider keys are set;
// otherwise each message is saved as a preview in the owner view.
const { pool } = require('./db');

const APP = process.env.APP_NAME || 'Event vendor app';
const OWNER = process.env.OWNER_NAME || APP;
const SUPPORT = process.env.SUPPORT_PHONE || '';
const LIVE = process.env.NOTIFY_LIVE === 'true';
const RESEND_KEY = process.env.RESEND_API_KEY || '';
const MAIL_FROM = process.env.MAIL_FROM || '';
const TERMII_KEY = process.env.TERMII_API_KEY || '';
const TERMII_FROM = process.env.TERMII_SENDER_ID || '';

const amountText = n => Math.round(n).toLocaleString('en-NG');
const dateText = d => new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Africa/Lagos' });

function smsText(v) {
  return `Hi ${v.vendorName}, we've received your N${amountText(v.amount)} payment for ${APP} Pro (ref ${v.ref}). Your plan is active until ${dateText(v.renewal)}. Thank you!`;
}

function email(v) {
  const help = SUPPORT
    ? `If anything looks wrong, reply to this email or reach us on WhatsApp at ${SUPPORT}.`
    : 'If anything looks wrong, reply to this email.';
  return {
    subject: `Payment received: your ${APP} Pro plan is active`,
    text: `Hi ${v.vendorName},

Thank you. We've received your payment of N${amountText(v.amount)} for the ${APP} Pro plan.

Payment reference: ${v.ref}
Date paid: ${dateText(v.paid)}
Plan active until: ${dateText(v.renewal)}

Your Pro tools are now switched on, including unlimited quotes, deposits and booking reminders. You can open them any time from the Vendor sign-up tab.

${help}

${OWNER}
${APP}`
  };
}

function intl(n) {
  let d = String(n || '').replace(/\D/g, '');
  if (d.startsWith('00')) d = d.slice(2);
  if (d.length === 11 && d.startsWith('0')) d = '234' + d.slice(1);
  if (d.length === 10 && !d.startsWith('0')) d = '234' + d;
  return /^\d{12,14}$/.test(d) ? d : '';
}

async function sendEmail(to, subject, text) {
  const r = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + RESEND_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from: MAIL_FROM, to: [to], subject, text }),
    signal: AbortSignal.timeout(15000)
  });
  if (!r.ok) throw new Error('Email provider said ' + r.status);
}

async function sendSms(to, text) {
  const r = await fetch('https://api.ng.termii.com/api/sms/send', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ to, from: TERMII_FROM, sms: text, type: 'plain', channel: 'generic', api_key: TERMII_KEY }),
    signal: AbortSignal.timeout(15000)
  });
  if (!r.ok) throw new Error('SMS provider said ' + r.status);
}

// Record first (the unique key stops repeats), then send if switched on.
async function record(demoId, ref, channel, to, subject, body) {
  const r = await pool.query(
    `INSERT INTO vendor_notifications (demo_id, reference, channel, to_addr, subject, body, status)
     VALUES ($1,$2,$3,$4,$5,$6,'preview') ON CONFLICT (reference, channel) DO NOTHING RETURNING id`,
    [demoId, ref, channel, to, subject || null, body]);
  return r.rows[0] && r.rows[0].id;
}

async function setStatus(id, status) {
  await pool.query('UPDATE vendor_notifications SET status = $2 WHERE id = $1', [id, status]);
}

// Call only after a payment was verified and saved for the first time.
async function paymentConfirmed({ demoId, ref, amount, paidAt, renewal, isTest }) {
  if (!pool) return;
  try {
    const rec = (await pool.query('SELECT business_name, email, phone FROM vendor_subscriptions WHERE demo_id = $1', [demoId])).rows[0] || {};
    const v = { vendorName: rec.business_name || 'there', amount, ref, paid: paidAt || new Date(), renewal };
    const live = LIVE && !isTest; // test payments never send real messages
    if (rec.email) {
      const m = email(v);
      const id = await record(demoId, ref, 'email', rec.email, m.subject, m.text);
      if (id && live && RESEND_KEY && MAIL_FROM) {
        try { await sendEmail(rec.email, m.subject, m.text); await setStatus(id, 'sent'); }
        catch (e) { console.error('Email failed:', e.message); await setStatus(id, 'failed'); }
      }
    }
    const to = intl(rec.phone);
    if (to) {
      const text = smsText(v);
      const id = await record(demoId, ref, 'sms', to, null, text);
      if (id && live && TERMII_KEY && TERMII_FROM) {
        try { await sendSms(to, text); await setStatus(id, 'sent'); }
        catch (e) { console.error('SMS failed:', e.message); await setStatus(id, 'failed'); }
      }
    }
  } catch (e) { console.error('Confirmation failed:', e.message); }
}

module.exports = { paymentConfirmed, smsText, email, intl };
