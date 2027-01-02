// Vendor side, as a demo: free trial, Free and Pro levels, and the Pro
// subscription paid to the app owner. No real account is made; each browser
// gets a demo workspace (a signed cookie), and every saved row is marked as test data.
const express = require('express');
const crypto = require('crypto');
const { pool } = require('./db');
const { page, esc } = require('./views');
const P = require('./plans');
const pay = require('./payments');
const notify = require('./notify');

const router = express.Router();
const SECRET = process.env.SESSION_SECRET || crypto.createHash('sha256').update('vendor-demo:' + (process.env.DATABASE_URL || crypto.randomBytes(16).toString('hex'))).digest('hex');
const naira = n => '₦' + Math.round(n).toLocaleString('en-NG');
const fmt = d => new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
const iso = d => d.toISOString().slice(0, 10);
const monthKey = () => iso(P.today()).slice(0, 7);

function sign(id) { return id + '.' + crypto.createHmac('sha256', SECRET).update(id).digest('hex').slice(0, 32); }
function readCookie(req) {
  const m = /(?:^|;\s*)vdemo=([^;]+)/.exec(req.get('cookie') || '');
  if (!m) return null;
  const [id, mac] = decodeURIComponent(m[1]).split('.');
  if (!id || !/^[a-f0-9]{24}$/.test(id) || sign(id) !== id + '.' + mac) return null;
  return id;
}

async function load(id) {
  if (!pool || !id) return null;
  const r = await pool.query('SELECT * FROM vendor_subscriptions WHERE demo_id = $1', [id]);
  return r.rows[0] || null;
}

// Every /vendor page needs a demo workspace and a database.
router.use(async (req, res, next) => {
  if (!pool) return res.status(503).send(page('Not ready yet', '<p>The vendor demo needs its database. Please try again later.</p>'));
  let id = readCookie(req);
  try {
    let rec = await load(id);
    if (!rec) {
      id = crypto.randomBytes(12).toString('hex');
      await pool.query("INSERT INTO vendor_subscriptions (demo_id, business_name) VALUES ($1, 'Sample vendor')", [id]);
      rec = await load(id);
      res.set('Set-Cookie', `vdemo=${encodeURIComponent(sign(id))}; Path=/vendor; Max-Age=${86400 * 120}; HttpOnly; SameSite=Lax; Secure`);
    }
    if (rec.quotes_month !== monthKey()) {
      await pool.query('UPDATE vendor_subscriptions SET quotes_month = $2, quotes_used = 0 WHERE demo_id = $1', [id, monthKey()]);
      rec.quotes_month = monthKey(); rec.quotes_used = 0;
    }
    req.rec = rec;
    next();
  } catch (e) { console.error('Vendor demo:', e.message); res.status(500).send(page('Error', '<p>Something went wrong. Please try again.</p>')); }
});

const banner = '<p class="demo">Vendor demo. This isn\'t a real account, and nothing here signs you up. Payments are in test mode only.</p>';

function levelLine(rec) {
  const lv = P.levelOf(rec);
  if (lv === 'pro' && rec.status === 'prepaid') return `<b>Pro</b>, paid by bank transfer until ${esc(fmt(rec.next_billing))}. Pay again before then to keep Pro.`;
  if (lv === 'pro') return `<b>Pro</b>, ${naira(P.PRO_PRICE)} a month${rec.next_billing ? `. Next payment ${esc(fmt(rec.next_billing))}` : ''}.`;
  if (lv === 'trial') return `<b>Free trial</b> with every Pro tool, until ${esc(fmt(rec.trial_ends))}. No card needed, and nothing is charged when it ends.`;
  return `<b>Free</b>. ${rec.trial_ends ? 'Your free trial has ended. ' : ''}Booking page and ${P.FREE_QUOTES} quotes a month.`;
}

router.get('/', (req, res) => {
  const rec = req.rec, lv = P.levelOf(rec);
  const tools = P.TOOLS.map(t => {
    const ok = P.can(rec, t.id);
    return `<li><span><b>${esc(t.name)}</b><br><span class="small">${esc(t.what)}</span></span>${ok ? `<a class="act" href="/vendor/tools/${t.id}">Open</a>` : '<span class="lock">Pro</span>'}</li>`;
  }).join('');
  res.send(page('Vendor demo: your tools', `${banner}
<section class="card">
<p class="small">Your plan</p>
<p>${levelLine(rec)}</p>
${lv === 'free' && !rec.trial_ends ? `<form method="post" action="/vendor/trial"><button type="submit">Start ${P.TRIAL_DAYS}-day free trial</button></form>` : ''}
<a class="btn light" href="/vendor/subscription">Manage subscription</a>
<h2>Your tools</h2>
<ul class="pk">${tools}</ul>
${lv === 'free' ? `<p class="small">Quotes used this month: ${rec.quotes_used} of ${P.FREE_QUOTES}.</p>` : ''}
</section>
<p><a href="/">Back to Vendor sign-up</a></p>`));
});

router.post('/trial', async (req, res) => {
  if (!req.rec.trial_ends && P.levelOf(req.rec) === 'free') {
    const ends = new Date(P.today().getTime() + P.TRIAL_DAYS * 864e5);
    await pool.query("UPDATE vendor_subscriptions SET trial_ends = $2, status = 'trial', updated_at = now() WHERE demo_id = $1", [req.rec.demo_id, iso(ends)]);
  }
  res.redirect(303, '/vendor');
});

// Server-side gate: a locked tool returns the upgrade page whatever the screen showed.
function gate(toolId) {
  return (req, res, next) => {
    if (P.can(req.rec, toolId)) return next();
    const t = P.TOOLS.find(x => x.id === toolId);
    res.status(403).send(page('Part of Pro', `${banner}<section class="card"><h1>${esc(t ? t.name : 'This tool')} is part of Pro</h1>
<p>Pro is ${naira(P.PRO_PRICE)} a month and unlocks every tool.</p>
${!req.rec.trial_ends ? `<form method="post" action="/vendor/trial"><button type="submit">Start ${P.TRIAL_DAYS}-day free trial</button></form>` : ''}
<a class="btn light" href="/vendor/subscription">See plans</a></section>`));
  };
}

const toolPage = (t, body) => page('Vendor demo: ' + t, `${banner}<section class="card"><h1>${esc(t)}</h1>${body}</section><p><a href="/vendor">Back to your tools</a></p>`);

router.get('/tools/booking', gate('booking'), (req, res) => res.send(toolPage('Booking page', '<p>Clients see your packages, prices per guest and next free date.</p><a class="btn light" href="/demo">See the booking page</a>')));

router.get('/tools/quotes', gate('quotes'), (req, res) => {
  const lv = P.levelOf(req.rec), lim = P.LEVELS[lv].quoteLimit;
  const left = lim === Infinity ? 'Unlimited quotes on your plan.' : `${Math.max(0, lim - req.rec.quotes_used)} of ${lim} quotes left this month.`;
  res.send(toolPage('Quotes', `<p>${esc(left)}</p><form method="post" action="/vendor/tools/quotes"><button type="submit">Send a sample quote</button></form><p class="small">In this demo, sending a quote only counts it. No message goes out.</p>`));
});

router.post('/tools/quotes', gate('quotes'), async (req, res) => {
  const lim = P.LEVELS[P.levelOf(req.rec)].quoteLimit;
  if (req.rec.quotes_used >= lim) {
    return res.status(403).send(toolPage('Quote limit reached', `<p>You've used all ${lim} free quotes this month. Pro gives you unlimited quotes for ${naira(P.PRO_PRICE)} a month.</p><a class="btn light" href="/vendor/subscription">See plans</a>`));
  }
  await pool.query('UPDATE vendor_subscriptions SET quotes_used = quotes_used + 1, updated_at = now() WHERE demo_id = $1', [req.rec.demo_id]);
  res.redirect(303, '/vendor/tools/quotes');
});

for (const [id, name, text] of [
  ['deposits', 'Deposits', 'Clients pay a deposit to hold the date. See it in the client demo.'],
  ['calendar', 'Calendar', 'Every booked, held and free date in one place.'],
  ['reminders', 'Automatic reminders', 'Clients get reminders three days before a balance is due and the day before the event.'],
  ['analytics', 'Business summary', 'Bookings, income and your busiest months.']
]) router.get('/tools/' + id, gate(id), (req, res) => res.send(toolPage(name, `<p>${esc(text)}</p><p class="small">Sample tool in this demo.</p>`)));

router.get('/subscription', (req, res) => {
  const rec = req.rec, lv = P.levelOf(rec), st = pay.subStatus();
  const plans = ['free', 'pro'].map(k => {
    const L = P.LEVELS[k];
    const list = P.TOOLS.filter(t => L.tools.includes(t.id)).map(t => esc(t.name)).join(', ');
    return `<li><span><b>${L.name}</b><br><span class="small">${list}${k === 'free' ? ` (${P.FREE_QUOTES} quotes a month)` : ' (unlimited quotes)'}</span></span><b>${L.price ? naira(L.price) + ' a month' : '₦0'}</b></li>`;
  }).join('');
  let action = '';
  if (lv === 'pro' && rec.status !== 'prepaid') {
    action = `<form method="post" action="/vendor/subscription/cancel"><button type="submit" class="ghost">Cancel Pro</button></form><p class="small">You keep Pro until the end of the month you paid for.</p>`;
  } else if (st.paystack) {
    action = `${st.test ? '<p class="testpay">Test mode. Use Paystack test cards; no real money moves.</p>' : ''}
<form method="post" action="/vendor/subscription/start">
<label class="field"><span class="lab">Business name</span><input type="text" name="business_name" required maxlength="160" value="${esc(rec.business_name && rec.business_name !== 'Sample vendor' ? rec.business_name : '')}"></label>
<label class="field"><span class="lab">Email for receipts</span><input type="email" name="email" required maxlength="160" value="${esc(rec.email || '')}"></label>
<label class="field"><span class="lab">Phone for SMS receipts <em>(optional)</em></span><input type="tel" name="phone" maxlength="40" inputmode="tel" value="${esc(rec.phone || '')}" placeholder="0803 123 4567"></label>
<fieldset class="field"><legend class="lab">How would you like to pay?</legend><div class="pills">
${st.subscriptions ? '<label class="pill"><input type="radio" name="how" value="card" checked><span>Debit card, renews monthly</span></label>' : ''}
<label class="pill"><input type="radio" name="how" value="bank_transfer"${st.subscriptions ? '' : ' checked'}><span>Bank transfer, one month</span></label>
</div></fieldset>
<button type="submit">Subscribe to Pro, ${naira(P.PRO_PRICE)} a month</button></form>
<p class="small">Payments go through Paystack. With a debit card, Pro renews each month until you cancel. With a bank transfer, you pay for one month at a time. <a href="/privacy" target="_blank">Privacy notice</a></p>`;
  } else {
    action = `<button type="button" disabled class="off">Subscribe to Pro, ${naira(P.PRO_PRICE)} a month</button><p class="small center">Subscriptions aren't switched on yet. Nothing can be charged.</p>`;
  }
  res.send(page('Vendor demo: subscription', `${banner}
<section class="card"><h1>Subscription</h1>
<p>${levelLine(rec)}</p>
<ul class="pk">${plans}</ul>
${lv === 'free' && !rec.trial_ends ? `<form method="post" action="/vendor/trial"><button type="submit" class="ghost">Start ${P.TRIAL_DAYS}-day free trial instead</button></form>` : ''}
${action}
</section><p><a href="/vendor">Back to your tools</a></p>`));
});

router.post('/subscription/start', async (req, res) => {
  const b = req.body || {};
  const email = String(b.email || '').trim().slice(0, 160);
  const name = String(b.business_name || '').trim().slice(0, 160);
  const phone = String(b.phone || '').trim().slice(0, 40);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !name) return res.status(400).send(page('Check your details', '<p>Please enter your business name and a valid email address.</p><p><a href="/vendor/subscription">Back</a></p>'));
  if (phone && !notify.intl(phone)) return res.status(400).send(page('Check your phone number', '<p>Please enter a phone number like 0803 123 4567, or leave it empty.</p><p><a href="/vendor/subscription">Back</a></p>'));
  try {
    await pool.query('UPDATE vendor_subscriptions SET email = $2, business_name = $3, phone = $4, updated_at = now() WHERE demo_id = $1', [req.rec.demo_id, email, name, phone || null]);
    const base = (process.env.PUBLIC_URL || `${req.protocol}://${req.get('host')}`).replace(/\/$/, '');
    const how = b.how === 'bank_transfer' ? 'bank_transfer' : 'card';
    res.redirect(303, await pay.startSubscription({ email, callbackUrl: base + '/vendor/subscription/done', demoId: req.rec.demo_id, how, monthPriceNaira: P.PRO_PRICE }));
  } catch (e) {
    console.error('Subscription start failed:', e.message);
    res.status(502).send(page('Could not start', '<p>The subscription could not start just now. Nothing was charged.</p><p><a href="/vendor/subscription">Back</a></p>'));
  }
});

router.get('/subscription/done', async (req, res) => {
  try {
    const r = await pay.verifySubscription(String(req.query.reference || req.query.trxref || ''));
    if (!r.ok || r.meta.demo_id !== req.rec.demo_id) return res.send(page('Not completed', '<p>The payment was not completed, so you are still on your current plan.</p><p><a href="/vendor/subscription">Back</a></p>'));
    const next = new Date(P.today().getTime() + 30 * 864e5);
    // A one-month transfer extends from the later of today or the current paid-up date.
    const oneMonth = r.meta.kind === 'one_month';
    if (oneMonth && r.amountNaira < P.PRO_PRICE) return res.send(page('Payment too small', '<p>The amount paid was less than one month of Pro. Please contact us.</p>'));
    const from = oneMonth && req.rec.next_billing && new Date(req.rec.next_billing) > P.today() ? new Date(req.rec.next_billing) : P.today();
    const nextDate = oneMonth ? new Date(from.getTime() + 30 * 864e5) : next;
    await pool.query("UPDATE vendor_subscriptions SET level = 'pro', status = $4, next_billing = $2, paystack_customer = COALESCE($3, paystack_customer), updated_at = now() WHERE demo_id = $1", [req.rec.demo_id, iso(nextDate), r.customer || null, oneMonth ? 'prepaid' : 'active']);
    const ref = String(req.query.reference || req.query.trxref);
    const ins = await pool.query('INSERT INTO vendor_subscription_payments (demo_id, reference, amount_naira, is_test) VALUES ($1,$2,$3,$4) ON CONFLICT (reference) DO NOTHING RETURNING paid_at', [req.rec.demo_id, ref, Math.round(r.amountNaira), r.test !== false]);
    if (ins.rows[0]) await notify.paymentConfirmed({ demoId: req.rec.demo_id, ref, amount: r.amountNaira, paidAt: ins.rows[0].paid_at, renewal: nextDate, isTest: r.test !== false });
    res.redirect(303, '/vendor/subscription');
  } catch (e) {
    console.error('Subscription check failed:', e.message);
    res.status(502).send(page('Could not check', '<p>We could not check this payment just now.</p>'));
  }
});

router.post('/subscription/cancel', async (req, res) => {
  try { if (req.rec.paystack_customer) await pay.cancelSubscription(req.rec.paystack_customer); }
  catch (e) { console.error('Cancel at Paystack failed:', e.message); }
  // Pro stays until the paid month ends; after that the level falls back to Free.
  await pool.query("UPDATE vendor_subscriptions SET status = 'cancelled', updated_at = now() WHERE demo_id = $1", [req.rec.demo_id]);
  res.redirect(303, '/vendor/subscription');
});

module.exports = router;
