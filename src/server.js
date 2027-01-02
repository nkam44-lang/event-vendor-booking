const express = require('express');
const crypto = require('crypto');
const path = require('path');
const { pool, init } = require('./db');
const EVENT_GROUPS = require('./events');
const STATES = require('./states');
const ALL_EVENTS = new Set(EVENT_GROUPS.flatMap(g => g[1]));
const { page, formPage, thanksPage, adminPage, subsPage, privacyPage } = require('./views');

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);
app.use(express.urlencoded({ extended: false, limit: '20kb' }));
app.use('/static', express.static(path.join(__dirname, '..', 'public'), { maxAge: '1h' }));
app.use((req, res, next) => {
  res.set('Cache-Control', 'no-store');
  res.set('X-Content-Type-Options', 'nosniff');
  res.set('Referrer-Policy', 'same-origin');
  next();
});

const TYPES = ['Caterer', 'Decorator', 'Makeup artist', 'Other'];
const CONTACTS = ['Phone call', 'SMS', 'WhatsApp', 'Email'];
const clean = (v, max) => String(v == null ? '' : v).replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, max);

// Very small in-memory rate limit: 5 sign-ups per IP per hour.
const hits = new Map();
function limited(ip) {
  const now = Date.now();
  const list = (hits.get(ip) || []).filter(t => now - t < 3600e3);
  list.push(now);
  hits.set(ip, list);
  return list.length > 5;
}

app.get('/favicon.ico', (req, res) => res.sendFile(path.join(__dirname, '..', 'public', 'favicon.ico')));
app.get('/customer', (req, res) => res.redirect(302, '/demo'));
app.use('/demo', require('./demo'));
app.use('/vendor', require('./vendor'));

// Paystack sends renewals, failed payments and cancellations here.
app.post('/paystack/webhook', express.raw({ type: '*/*', limit: '200kb' }), async (req, res) => {
  const pay = require('./payments');
  if (!pay.webhookOk(req.body, req.get('x-paystack-signature'))) return res.status(401).end();
  res.status(200).end();
  if (!pool) return;
  try {
    const ev = JSON.parse(req.body.toString('utf8'));
    const d = ev.data || {};
    const cust = d.customer && d.customer.customer_code;
    if (!cust) return;
    if (ev.event === 'charge.success' && d.plan && d.plan.plan_code) {
      const r = await pool.query("UPDATE vendor_subscriptions SET level = 'pro', status = 'active', next_billing = (CURRENT_DATE + 30), updated_at = now() WHERE paystack_customer = $1 RETURNING demo_id, next_billing", [cust]);
      if (r.rows[0] && d.reference) {
        const ins = await pool.query('INSERT INTO vendor_subscription_payments (demo_id, reference, amount_naira, is_test) VALUES ($1,$2,$3,$4) ON CONFLICT (reference) DO NOTHING RETURNING paid_at', [r.rows[0].demo_id, String(d.reference), Math.round((d.amount || 0) / 100), d.domain !== 'live']);
        if (ins.rows[0]) await require('./notify').paymentConfirmed({ demoId: r.rows[0].demo_id, ref: String(d.reference), amount: (d.amount || 0) / 100, paidAt: ins.rows[0].paid_at, renewal: r.rows[0].next_billing, isTest: d.domain !== 'live' });
      }
    } else if (ev.event === 'invoice.payment_failed') {
      await pool.query("UPDATE vendor_subscriptions SET status = 'past_due', updated_at = now() WHERE paystack_customer = $1", [cust]);
    } else if (ev.event === 'subscription.disable' || ev.event === 'subscription.not_renew') {
      await pool.query("UPDATE vendor_subscriptions SET status = 'cancelled', updated_at = now() WHERE paystack_customer = $1", [cust]);
    }
  } catch (e) { console.error('Webhook:', e.message); }
});
app.get('/privacy', (req, res) => res.send(privacyPage()));
app.get('/healthz', (req, res) => res.type('text').send('ok'));

app.get('/', (req, res) => res.send(formPage({ values: {}, errors: {} })));

app.post('/', async (req, res) => {
  const b = req.body || {};
  if (clean(b.website, 200)) return res.send(thanksPage()); // honeypot
  const v = {
    name: clean(b.name, 120),
    business_name: clean(b.business_name, 160),
    vendor_type: clean(b.vendor_type, 40),
    vendor_type_other: clean(b.vendor_type_other, 80),
    state: clean(b.state, 40),
    city: clean(b.city, 80),
    phone: clean(b.phone, 40),
    whatsapp: clean(b.whatsapp, 40),
    whatsapp_same: b.whatsapp_same === 'yes',
    preferred_contact: clean(b.preferred_contact, 20),
    events: [].concat(b.events || []).map(x => clean(x, 120)).filter(x => ALL_EVENTS.has(x)).slice(0, 120),
    events_other: clean(b.events_other, 300),
    email: clean(b.email, 160),
    instagram: clean(b.instagram, 80),
    helps_most: clean(b.helps_most, 1500),
    open_to_chat: b.open_to_chat === 'yes',
    consent: b.consent === 'yes'
  };
  const errors = {};
  if (!v.name) errors.name = 'Please enter your name.';
  if (!TYPES.includes(v.vendor_type)) errors.vendor_type = 'Please choose what you do.';
  if (v.vendor_type === 'Other' && !v.vendor_type_other) errors.vendor_type_other = 'Please say what you do.';
  if (!STATES.includes(v.state)) errors.state = 'Please choose the state you are based in.';
  const digits = v.phone.replace(/\D/g, '');
  if (digits.length < 10 || digits.length > 14) errors.phone = 'Please enter a phone or WhatsApp number, like 0803 123 4567.';
  if (v.whatsapp_same) v.whatsapp = v.phone;
  const wdigits = v.whatsapp.replace(/\D/g, '');
  if (v.whatsapp && (wdigits.length < 10 || wdigits.length > 14)) errors.whatsapp = 'Please enter a WhatsApp number, like 0803 123 4567.';
  if (!CONTACTS.includes(v.preferred_contact)) errors.preferred_contact = 'Please choose how you would like to be contacted.';
  if (v.preferred_contact === 'WhatsApp' && !v.whatsapp) errors.whatsapp = 'Please add your WhatsApp number, or tick that it is the same as your phone.';
  if (v.preferred_contact === 'Email' && !v.email) errors.email = 'Please add your email, or choose another way to be contacted.';
  if (v.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.email)) errors.email = 'That email address does not look right.';
  if (!v.consent) errors.consent = 'Please tick this box so we can contact you.';
  if (Object.keys(errors).length) return res.status(400).send(formPage({ values: v, errors }));
  if (limited(req.ip)) return res.status(429).send(page('Please try later', '<p>Too many sign-ups from this connection. Please try again in an hour.</p>'));
  if (!pool) return res.status(503).send(page('Not ready yet', '<p>This page is not ready to save sign-ups yet. Please try again later.</p>'));
  try {
    await pool.query(
      `INSERT INTO vendor_signups (name, business_name, vendor_type, vendor_type_other, phone, email, instagram, helps_most, open_to_chat, consent, whatsapp, preferred_contact, events, events_other, state, city)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16)`,
      [v.name, v.business_name || null, v.vendor_type, v.vendor_type === 'Other' ? v.vendor_type_other : null,
       v.phone, v.email || null, v.instagram.replace(/^@+/, '') || null, v.helps_most || null, v.open_to_chat, true, v.whatsapp || null, v.preferred_contact, v.events, v.events_other || null, v.state, v.city || null]
    );
    res.send(thanksPage());
  } catch (e) {
    console.error('Save failed:', e.message);
    res.status(500).send(page('Something went wrong', '<p>We could not save your details just now. Please try again in a few minutes.</p>'));
  }
});

// Owner-only view. Password comes from the ADMIN_PASSWORD setting on the host.
function needAdmin(req, res, next) {
  const want = process.env.ADMIN_PASSWORD || '';
  if (!want) return res.status(503).send(page('Owner view is off', '<p>Set ADMIN_PASSWORD on the host to open the owner view.</p>'));
  const h = req.get('authorization') || '';
  let pass = '';
  if (h.startsWith('Basic ')) {
    const raw = Buffer.from(h.slice(6), 'base64').toString('utf8');
    pass = raw.slice(raw.indexOf(':') + 1);
  }
  const a = crypto.createHash('sha256').update(pass).digest();
  const bHash = crypto.createHash('sha256').update(want).digest();
  if (pass && crypto.timingSafeEqual(a, bHash)) return next();
  res.set('WWW-Authenticate', 'Basic realm="Owner view", charset="UTF-8"');
  res.status(401).send(page('Owner view', '<p>Sign in with any user name and the owner password.</p>'));
}

async function rows() {
  if (!pool) return [];
  const r = await pool.query('SELECT * FROM vendor_signups ORDER BY created_at DESC');
  return r.rows;
}

app.get('/admin', needAdmin, async (req, res) => {
  try { res.send(adminPage(await rows())); }
  catch (e) { console.error(e.message); res.status(500).send(page('Error', '<p>Could not load sign-ups.</p>')); }
});

app.get('/admin/subscriptions', needAdmin, async (req, res) => {
  try {
    const P = require('./plans');
    const subs = (await pool.query('SELECT * FROM vendor_subscriptions ORDER BY created_at DESC LIMIT 500')).rows;
    const pays = (await pool.query("SELECT COALESCE(SUM(amount_naira),0)::int AS total, COALESCE(SUM(amount_naira) FILTER (WHERE paid_at >= date_trunc('month', now())),0)::int AS month, COUNT(*)::int AS n FROM vendor_subscription_payments")).rows[0];
    const notes = (await pool.query('SELECT * FROM vendor_notifications ORDER BY created_at DESC LIMIT 100')).rows;
    res.send(subsPage(subs, pays, P, notes));
  } catch (e) { console.error(e.message); res.status(500).send(page('Error', '<p>Could not load subscriptions.</p>')); }
});

app.get('/admin/export.csv', needAdmin, async (req, res) => {
  const cols = ['id', 'created_at', 'name', 'business_name', 'vendor_type', 'vendor_type_other', 'state', 'city', 'phone', 'whatsapp', 'email', 'instagram', 'preferred_contact', 'events', 'events_other', 'helps_most', 'open_to_chat'];
  const esc = x => {
    let s = x == null ? '' : (x instanceof Date ? x.toISOString() : Array.isArray(x) ? x.join('; ') : String(x));
    if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; // stop spreadsheet formulas
    return '"' + s.replace(/"/g, '""') + '"';
  };
  try {
    const list = await rows();
    const csv = [cols.join(',')].concat(list.map(r => cols.map(c => esc(r[c])).join(','))).join('\r\n');
    res.set('Content-Type', 'text/csv; charset=utf-8');
    res.set('Content-Disposition', 'attachment; filename="vendor-signups.csv"');
    res.send('\ufeff' + csv);
  } catch (e) { console.error(e.message); res.status(500).send('Could not export.'); }
});

app.use((req, res) => res.status(404).send(page('Not found', '<p><a href="/">Go to the sign-up page</a></p>')));

const port = process.env.PORT || 3000;
init().catch(e => console.error('Database setup failed:', e.message)).finally(() => {
  app.listen(port, () => console.log('Listening on ' + port));
});
