// "See how it works" demo of what a client sees: booking page, quote request,
// quote with deposit. Sample vendor only. Nothing is saved and no money can be paid.
const express = require('express');
const EVENT_GROUPS = require('./events');
const { page, esc } = require('./views');
const pay = require('./payments');

const router = express.Router();
const VENDOR = { name: "Ebiere's Kitchen", what: 'Event catering in Port Harcourt (sample vendor)' };
const SERVICES = [
  { id: 'main', name: 'Main meal', what: 'Jollof, fried rice and chicken', per: 4500 },
  { id: 'chops', name: 'Small chops', what: 'Puff-puff, samosa, spring roll', per: 1200 },
  { id: 'drinks', name: 'Drinks', what: 'Soft drinks and water', per: 800 },
  { id: 'servers', name: 'Servers', what: 'One server for every 25 guests', fixed: 15000 },
  { id: 'setup', name: 'Delivery and setup', what: 'Within Port Harcourt', flat: 40000 }
];
const naira = n => '₦' + Math.round(n).toLocaleString('en-NG');
const DAY = 864e5;

function lagosToday() {
  const now = new Date(Date.now() + 3600e3); // Lagos is UTC+1 all year
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
}
function nextFreeSaturday() {
  const d = new Date(lagosToday().getTime() + 21 * DAY);
  while (d.getUTCDay() !== 6) d.setTime(d.getTime() + DAY);
  return d;
}
const fmt = d => d.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
const iso = d => d.toISOString().slice(0, 10);

const demoBanner = '<p class="demo">Demo with a sample vendor. Nothing you type here is saved, and no money can be paid.</p>';
const back = (href, label) => `<p><a href="${href}">${esc(label)}</a></p>`;

router.get('/', (req, res) => {
  const free = nextFreeSaturday();
  const pk = [
    ['Main meal', 'Jollof, fried rice and chicken', 4500],
    ['Small chops', 'Puff-puff, samosa, spring roll', 1200],
    ['Main meal and small chops', 'Both menus, served together', 5700]
  ];
  res.send(page('See how it works: booking page', `${demoBanner}
<section class="card">
<p class="small">What your clients see</p>
<h1>${esc(VENDOR.name)}</h1>
<p class="small">${esc(VENDOR.what)}</p>
<div class="free"><div><b>Next free Saturday</b><br>${esc(fmt(free))}</div><a href="/demo/request?date=${iso(free)}">Check a date</a></div>
<h2>Packages <span class="small">price per guest</span></h2>
<ul class="pk">${pk.map(p => `<li><span><b>${esc(p[0])}</b><br><span class="small">${esc(p[1])}</span></span><b>${naira(p[2])}</b></li>`).join('')}</ul>
<p class="small">A 50% deposit holds the date. Clients pay only after they accept a quote.</p>
<a class="btn wide" href="/demo/request?date=${iso(free)}">Request a quote</a>
</section>
${back('/', 'Back to the sign-up page')}`));
});

function requestForm(v, err) {
  const types = EVENT_GROUPS.map(([g, l]) => `<optgroup label="${esc(g)}">${l.map(x => `<option${v.type === x ? ' selected' : ''}>${esc(x)}</option>`).join('')}</optgroup>`).join('');
  const need = new Set(v.services || ['main', 'chops', 'servers', 'setup']);
  return page('See how it works: request a quote', `${demoBanner}
<form class="card" method="post" action="/demo/quote">
<p class="small">${esc(VENDOR.name)}</p>
<h1>Request a quote</h1>
${err ? `<p class="banner">${esc(err)}</p>` : ''}
<div class="row2"><label class="field"><span class="lab">Event date</span><input type="date" name="date" value="${esc(v.date)}" required></label>
<label class="field"><span class="lab">Serving time</span><input type="time" name="time" value="${esc(v.time || '13:00')}"></label></div>
${v.date && !err ? '<p class="ok">This date is free (sample)</p>' : ''}
<div class="row2"><label class="field"><span class="lab">Event type</span><select name="type">${types}</select></label>
<label class="field"><span class="lab">Guests</span><input type="number" name="guests" min="1" max="5000" value="${esc(v.guests || 200)}" inputmode="numeric" required></label></div>
<label class="field"><span class="lab">Venue and area</span><input type="text" name="venue" maxlength="120" value="${esc(v.venue || '')}" placeholder="For example: Garden hall, GRA Phase 2"></label>
<fieldset class="field"><legend class="lab">What do you need?</legend><div class="pills">${SERVICES.map(s => `<label class="pill"><input type="checkbox" name="services" value="${s.id}"${need.has(s.id) ? ' checked' : ''}><span>${esc(s.name)}</span></label>`).join('')}</div></fieldset>
<label class="field"><span class="lab">Allergies or special requests</span><textarea name="notes" rows="3" maxlength="500" placeholder="For example: 10 guests need meals without nuts">${esc(v.notes || '')}</textarea></label>
<h2>Your contact details</h2>
<label class="field"><span class="lab">Your name</span><input type="text" name="cname" maxlength="120" value="${esc(v.cname || '')}" autocomplete="name" required></label>
<div class="row2"><label class="field"><span class="lab">Phone number</span><input type="tel" name="cphone" maxlength="40" value="${esc(v.cphone || '')}" autocomplete="tel" inputmode="tel" placeholder="0803 123 4567" required></label>
<label class="field"><span class="lab">Email</span><input type="email" name="cemail" maxlength="160" value="${esc(v.cemail || '')}" autocomplete="email" placeholder="you@example.com" required></label></div>
<p class="small">The vendor uses these to send your quote and reminders. In this demo they're only shown back to you and never saved. <a href="/privacy" target="_blank">Privacy notice</a></p>
<button type="submit">Send request</button>
</form>
${back('/demo', 'Back to the booking page')}`);
}

router.get('/request', (req, res) => res.send(requestForm({ date: String(req.query.date || '').slice(0, 10) })));

function readRequest(q) {
  const v = {
    date: String(q.date || '').slice(0, 10), time: String(q.time || '').slice(0, 5),
    type: String(q.type || '').slice(0, 120), guests: parseInt(q.guests, 10),
    venue: String(q.venue || '').slice(0, 120), notes: String(q.notes || '').slice(0, 500),
    cname: String(q.cname || '').trim().slice(0, 120), cphone: String(q.cphone || '').trim().slice(0, 40), cemail: String(q.cemail || '').trim().slice(0, 160),
    services: [].concat(q.services || []).map(String).filter(id => SERVICES.some(s => s.id === id))
  };
  let err = '';
  const d = /^\d{4}-\d{2}-\d{2}$/.test(v.date) ? new Date(v.date + 'T00:00:00Z') : null;
  if (!d || isNaN(d)) err = 'Please pick an event date.';
  else if (d < new Date(lagosToday().getTime() + 7 * DAY)) err = 'Please pick a date at least a week from today.';
  else if (!(v.guests >= 1 && v.guests <= 5000)) err = 'Please enter a guest count between 1 and 5,000.';
  else if (!v.services.length) err = 'Please pick at least one service.';
  else if (!v.cname) err = 'Please enter your name.';
  else { const dg = v.cphone.replace(/\D/g, ''); if (dg.length < 10 || dg.length > 14) err = 'Please enter a phone number, like 0803 123 4567.'; }
  if (!err && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.cemail)) err = 'Please enter an email address, like you@example.com.';
  return { v, d, err };
}

function quoteLines(v) {
  return SERVICES.filter(s => v.services.includes(s.id)).map(s => {
    if (s.per) return { name: s.name, detail: `${v.guests.toLocaleString('en-NG')} guests at ${naira(s.per)}`, amount: s.per * v.guests };
    if (s.fixed) { const n = Math.max(1, Math.ceil(v.guests / 25)); return { name: s.name, detail: `${n} ${n === 1 ? 'person' : 'people'} at ${naira(s.fixed)}`, amount: n * s.fixed }; }
    return { name: s.name, detail: v.venue || s.what, amount: s.flat };
  });
}

const HIDDEN = ['date', 'time', 'type', 'guests', 'venue', 'notes', 'cname', 'cphone', 'cemail'];
function hiddenFields(v) {
  return HIDDEN.map(k => `<input type="hidden" name="${k}" value="${esc(v[k])}">`).join('') +
    v.services.map(id => `<input type="hidden" name="services" value="${esc(id)}">`).join('');
}
function payBlock(v, deposit, qs) {
  const st = pay.status();
  const preview = `<a class="btn wide light" href="/demo/confirmed?${esc(qs)}">Preview the confirmation screen</a>`;
  if (st.paystack) {
    return `${st.test ? '<p class="testpay">Test payments only. Use Paystack test cards; no real money moves.</p>' : ''}
<form method="post" action="/demo/pay">${hiddenFields(v)}
<fieldset class="field"><legend class="lab">How would you like to pay?</legend><div class="pills">
<label class="pill"><input type="radio" name="how" value="card" checked><span>Debit card</span></label>
<label class="pill"><input type="radio" name="how" value="bank_transfer"><span>Bank transfer</span></label>
</div></fieldset>
<label class="check"><input type="checkbox" name="agree" value="yes" required><span>I accept the quote and these terms</span></label>
<button type="submit">Pay ${naira(deposit)} deposit</button></form>
<p class="small center">Payments go through Paystack. The deposit goes to the vendor's own account.</p>
${st.link ? `<p class="small center">Or <a href="${esc(st.link)}" target="_blank" rel="noopener">pay on the vendor's own payment page</a>.</p>` : ''}${preview}`;
  }
  if (st.link) {
    return `<label class="check"><input type="checkbox" checked disabled><span>I accept the quote and these terms</span></label>
<a class="btn wide" href="${esc(st.link)}" target="_blank" rel="noopener">Pay ${naira(deposit)} on the vendor's payment page</a>
<p class="small center">This opens the vendor's own payment page. Enter ${naira(deposit)} there.</p>${preview}`;
  }
  return `<label class="check"><input type="checkbox" checked disabled><span>I accept the quote and these terms</span></label>
<button type="button" disabled class="off">Pay ${naira(deposit)} deposit</button>
<p class="small center">Deposits aren't switched on yet. This demo can't take any money.</p>${preview}`;
}

router.post('/pay', async (req, res) => {
  const { v, d, err } = readRequest(req.body || {});
  if (err) return res.status(400).send(requestForm(v, err));
  if (req.body.agree !== 'yes') return res.status(400).send(page('Please accept the terms', '<p>Please tick that you accept the quote and terms before paying.</p><p><a href="/demo">Start again</a></p>'));
  const total = quoteLines(v).reduce((a, l) => a + l.amount, 0); // worked out again here, never taken from the page
  const deposit = Math.round(total / 2);
  try {
    const base = (process.env.PUBLIC_URL || `${req.protocol}://${req.get('host')}`).replace(/\/$/, '');
    const how = req.body.how === 'bank_transfer' ? 'bank_transfer' : 'card';
    const url = await pay.startDeposit({
      how,
      email: v.cemail, amountNaira: deposit, callbackUrl: base + '/demo/paid',
      meta: { vendor: VENDOR.name, event_date: v.date, event_type: v.type, guests: v.guests, total_naira: total, customer_name: v.cname, customer_phone: v.cphone }
    });
    res.redirect(303, url);
  } catch (e) {
    console.error('Deposit start failed:', e.message);
    res.status(502).send(page('Payment could not start', '<p>The payment could not start just now. No money was taken. Please try again later.</p><p><a href="/demo">Back to the demo</a></p>'));
  }
});

router.get('/paid', async (req, res) => {
  try {
    const r = await pay.verify(String(req.query.reference || req.query.trxref || ''));
    if (!r.ok) return res.send(page('Payment not completed', '<p>The deposit was not completed, so the date is not booked yet.</p><p><a href="/demo">Back to the demo</a></p>'));
    const m = r.meta;
    const date = /^\d{4}-\d{2}-\d{2}$/.test(String(m.event_date)) ? new Date(m.event_date + 'T00:00:00Z') : null;
    const total = Number(m.total_naira) || 0;
    const due = date ? new Date(date.getTime() - 7 * DAY) : null;
    const short = x => x.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', timeZone: 'UTC' });
    res.send(page('Your date is booked', `${r.test ? '<p class="testpay">Test payment. No real money moved.</p>' : ''}
<section class="card">
<div class="tick" aria-hidden="true">✓</div>
<h1>Your date is booked</h1>
<p>${esc(VENDOR.name)} will cater for you${date ? ' on ' + esc(fmt(date)) : ''}.</p>
<ul class="pk"><li><span>Deposit paid<br><span class="small">Paystack receipt sent to your email</span></span><b>${naira(r.amountNaira)}</b></li>
${total ? `<li><span>Balance<br><span class="small">${due ? 'Due ' + esc(short(due)) : ''}</span></span><b>${naira(total - r.amountNaira)}</b></li>` : ''}</ul>
</section>${back('/', 'Back to the sign-up page')}`));
  } catch (e) {
    console.error('Deposit check failed:', e.message);
    res.status(502).send(page('Could not check the payment', '<p>We could not check this payment just now. If money left your account, keep your Paystack receipt.</p>'));
  }
});

router.post('/quote', (req, res) => {
  const { v, d, err } = readRequest(req.body || {});
  if (err) return res.status(400).send(requestForm(v, err));
  const lines = quoteLines(v);
  const total = lines.reduce((a, l) => a + l.amount, 0);
  const deposit = Math.round(total / 2), balance = total - deposit;
  const balanceDue = new Date(d.getTime() - 7 * DAY);
  const moveFree = new Date(d.getTime() - 14 * DAY);
  const halfBack = new Date(d.getTime() - 30 * DAY);
  const short = x => x.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', timeZone: 'UTC' });
  const halfBackText = halfBack > lagosToday()
    ? `Cancel by ${short(halfBack)} and get half of your deposit back. After that, it isn't refunded.`
    : 'The deposit isn\'t refunded if you cancel, because the event is less than 30 days away.';
  const qs = new URLSearchParams({ date: v.date, total: String(total), deposit: String(deposit), due: iso(balanceDue) }).toString();
  res.send(page('See how it works: quote and deposit', `${demoBanner}
<section class="card">
<p class="small">${esc(VENDOR.name)}: your quote</p>
<h1>${esc(v.type || 'Your event')}</h1>
<p class="small">For ${esc(v.cname)}, ${esc(v.cphone)}, ${esc(v.cemail)}</p>
<p class="small">${esc(fmt(d))}${v.time ? ', serving at ' + esc(v.time) : ''}, ${v.guests.toLocaleString('en-NG')} guests${v.venue ? ', ' + esc(v.venue) : ''}</p>
<ul class="pk">${lines.map(l => `<li><span>${esc(l.name)}<br><span class="small">${esc(l.detail)}</span></span><b>${naira(l.amount)}</b></li>`).join('')}</ul>
<p class="total"><span>Total</span><span>${naira(total)}</span></p>
<div class="dep"><p><b>Deposit to hold the date</b><b>${naira(deposit)}</b></p><p><span>Balance, due ${esc(short(balanceDue))}</span><span>${naira(balance)}</span></p></div>
${v.notes ? `<h3>Your requests</h3><p class="small">${esc(v.notes)}</p>` : ''}
<h3>If plans change</h3>
<p class="small">Move the date free until ${esc(short(moveFree))}. ${esc(halfBackText)}</p>
${payBlock(v, deposit, qs)}
</section>
${back('/demo/request?date=' + esc(v.date), 'Change the request')}`));
});

router.get('/confirmed', (req, res) => {
  const date = /^\d{4}-\d{2}-\d{2}$/.test(String(req.query.date)) ? new Date(req.query.date + 'T00:00:00Z') : nextFreeSaturday();
  const total = Math.min(Math.max(parseInt(req.query.total, 10) || 0, 0), 1e10);
  const deposit = Math.min(Math.max(parseInt(req.query.deposit, 10) || 0, 0), total);
  const due = /^\d{4}-\d{2}-\d{2}$/.test(String(req.query.due)) ? new Date(req.query.due + 'T00:00:00Z') : new Date(date.getTime() - 7 * DAY);
  const short = x => x.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', timeZone: 'UTC' });
  res.send(page('See how it works: confirmation', `${demoBanner}
<section class="card">
<p class="preview">Preview only. No deposit was paid and no date was booked.</p>
<div class="tick" aria-hidden="true">✓</div>
<h1>Your date is booked</h1>
<p>${esc(VENDOR.name)} will cater for you on ${esc(fmt(date))}.</p>
<ul class="pk"><li><span>Deposit paid<br><span class="small">Receipt sent by text and email</span></span><b>${naira(deposit)}</b></li>
<li><span>Balance<br><span class="small">Due ${esc(short(due))}</span></span><b>${naira(total - deposit)}</b></li></ul>
<h3>What happens next</h3>
<p class="small">The receipt goes to your phone and email. You'll get a reminder three days before the balance is due. Send your final guest count by ${esc(short(due))}.</p>
</section>
${back('/', 'Like what you see? Register your business')}`));
});

module.exports = router;
