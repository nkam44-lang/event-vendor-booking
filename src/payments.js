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

// Payment ways shown on Paystack's checkout. Money settles to the payout
// account set in the Paystack dashboard (or the vendor's subaccount for deposits).
const CHANNELS = { card: ['card'], bank_transfer: ['bank_transfer'] };
const channelsFor = how => CHANNELS[how] || ['card', 'bank_transfer'];

async function startDeposit({ email, amountNaira, callbackUrl, meta, how }) {
  const s = status();
  if (!s.paystack) throw new Error('Payments are not switched on.');
  const body = {
    email,
    amount: Math.round(amountNaira * 100), // kobo
    currency: 'NGN',
    reference: 'dep_' + crypto.randomBytes(9).toString('hex'),
    callback_url: callbackUrl,
    channels: channelsFor(how),
    metadata: { purpose: 'event deposit', pay_by: how || 'any', test_mode: s.test, ...meta }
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

const PLAN = process.env.PAYSTACK_PRO_PLAN_CODE || ''; // PLN_..., made in your Paystack dashboard

function subStatus() {
  const s = status();
  return { ...s, subscriptions: s.paystack && /^PLN_[A-Za-z0-9]+$/.test(PLAN) };
}

// Pro subscription paid to the app owner (not to a vendor subaccount).
// Debit card: a monthly Paystack plan that renews by itself.
// Bank transfer: one month paid once (transfers can't renew automatically).
async function startSubscription({ email, callbackUrl, demoId, how, monthPriceNaira }) {
  const st = subStatus();
  const byTransfer = how === 'bank_transfer';
  if (byTransfer ? !st.paystack : !st.subscriptions) throw new Error('Subscriptions are not switched on.');
  const body = {
    email,
    reference: 'sub_' + crypto.randomBytes(9).toString('hex'),
    callback_url: callbackUrl,
    channels: byTransfer ? ['bank_transfer'] : ['card'],
    metadata: { purpose: 'vendor pro subscription', kind: byTransfer ? 'one_month' : 'monthly_plan', demo_id: demoId, test_mode: status().test }
  };
  if (byTransfer) body.amount = Math.round(monthPriceNaira * 100);
  else { body.plan = PLAN; body.amount = 100; } // Paystack uses the plan's own amount
  const d = await paystack('/transaction/initialize', { method: 'POST', body: JSON.stringify(body) });
  return d.authorization_url;
}

async function verifySubscription(reference) {
  if (!/^sub_[a-f0-9]{18}$/.test(reference)) throw new Error('Unknown payment reference.');
  const d = await paystack('/transaction/verify/' + encodeURIComponent(reference));
  return { ok: d.status === 'success', amountNaira: (d.amount || 0) / 100, meta: d.metadata || {}, customer: d.customer && d.customer.customer_code, test: d.domain === 'test' };
}

async function cancelSubscription(customerCode) {
  if (!subStatus().subscriptions || !/^CUS_[A-Za-z0-9]+$/.test(customerCode || '')) return false;
  const list = await paystack('/subscription?customer=' + encodeURIComponent(customerCode) + '&perPage=20');
  let n = 0;
  for (const sub of list || []) {
    if (sub.status === 'active' || sub.status === 'non-renewing' || sub.status === 'attention') {
      await paystack('/subscription/disable', { method: 'POST', body: JSON.stringify({ code: sub.subscription_code, token: sub.email_token }) });
      n++;
    }
  }
  return n > 0;
}

// Paystack webhooks are signed with your secret key (HMAC SHA-512).
function webhookOk(rawBody, signature) {
  if (!KEY || !signature) return false;
  const want = crypto.createHmac('sha512', KEY).update(rawBody).digest('hex');
  return want.length === String(signature).length && crypto.timingSafeEqual(Buffer.from(want), Buffer.from(String(signature)));
}

module.exports = { status, subStatus, startDeposit, verify, startSubscription, verifySubscription, cancelSubscription, webhookOk };
