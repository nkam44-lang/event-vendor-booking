// Deposit payments through Paystack, paid into the vendor's own Paystack subaccount
// (their bank account), or through the vendor's own payment page link.
// Safe by default: nothing is charged unless the owner sets keys on the host,
// and live keys are refused unless PAYMENTS_LIVE=true.
const crypto = require('crypto');

const KEY = process.env.PAYSTACK_SECRET_KEY || '';
const LIVE_ALLOWED = process.env.PAYMENTS_LIVE === 'true';
const SUBACCOUNT = process.env.VENDOR_PAYSTACK_SUBACCOUNT || ''; // e.g. ACCT_xxxx, made in Paystack
const LINK = process.env.VENDOR_PAYMENT_LINK || '';              // vendor's own payment page

function mode() {
  if (KEY.startsWith('sk_test_')) return 'test';
  if (KEY.startsWith('sk_live_')) return LIVE_ALLOWED ? 'live' : 'blocked';
  return 'off';
}

function safeLink() {
  try {
    const u = new URL(LINK);
    return u.protocol === 'https:' ? u.toString() : '';
  } catch (e) { return ''; }
}

function status() {
  const m = mode();
  return {
    mode: m,
    paystack: m === 'test' || m === 'live',
    test: m === 'test',
    link: safeLink(),
    subaccount: SUBACCOUNT
  };
}

async function paystack(path, opts = {}) {
  const r = await fetch('https://api.paystack.co' + path, {
    ...opts,
    headers: { Authorization: 'Bearer ' + KEY, 'Content-Type': 'application/json', ...(opts.headers || {}) },
    signal: AbortSignal.timeout(15000)
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.status) throw new Error(j.message || ('Paystack error ' + r.status));
  return j.data;
}

async function startDeposit({ email, amountNaira, callbackUrl, meta }) {
  const s = status();
  if (!s.paystack) throw new Error('Payments are not switched on.');
  const body = {
    email,
    amount: Math.round(amountNaira * 100), // kobo
    currency: 'NGN',
    reference: 'dep_' + crypto.randomBytes(9).toString('hex'),
    callback_url: callbackUrl,
    metadata: { purpose: 'event deposit', test_mode: s.test, ...meta }
  };
  if (SUBACCOUNT) { body.subaccount = SUBACCOUNT; body.bearer = 'subaccount'; }
  const d = await paystack('/transaction/initialize', { method: 'POST', body: JSON.stringify(body) });
  return d.authorization_url;
}

async function verify(reference) {
  if (!/^dep_[a-f0-9]{18}$/.test(reference)) throw new Error('Unknown payment reference.');
  const d = await paystack('/transaction/verify/' + encodeURIComponent(reference));
  return { ok: d.status === 'success', amountNaira: (d.amount || 0) / 100, meta: d.metadata || {}, test: d.domain === 'test' };
}

module.exports = { status, startDeposit, verify };
