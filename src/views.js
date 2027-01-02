const V = Date.now().toString(36); // changes on every deploy, so browsers fetch fresh styles
const esc = s => String(s == null ? '' : s)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;').replace(/'/g, '&#39;');

function page(title, body, current) {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>${esc(title)}</title>
<link rel="stylesheet" href="/static/style.css?v=${V}">
<link rel="icon" href="/favicon.ico" sizes="any">
<link rel="icon" type="image/png" sizes="32x32" href="/static/icons/favicon-32.png">
<link rel="apple-touch-icon" href="/static/icons/apple-touch-icon.png">
<link rel="manifest" href="/static/manifest.webmanifest">
<meta name="theme-color" content="#23308f">
</head>
<body>
<header class="top"><div class="wrap"><span class="brand">Event vendor app</span><span class="tag">Nigeria</span></div>
<nav class="wrap tabs" aria-label="Views"><a href="/">Vendor sign-up</a><a href="/customer">Customer view</a></nav></header>
<main class="wrap">${body}</main>
<footer class="wrap foot">This app is not live yet. Nothing here costs money, and signing up does not create an account. <a href="/privacy">Privacy notice</a></footer>
</body>
</html>`;
}

const EVENT_GROUPS = require('./events');
const STATES = require('./states');
const TYPES = ['Caterer', 'Decorator', 'Makeup artist', 'Other'];
const CONTACTS = ['Phone call', 'SMS', 'WhatsApp', 'Email'];

function field(name, label, v, err, opts = {}) {
  const type = opts.type || 'text';
  return `<label class="field${err ? ' bad' : ''}">
<span class="lab">${esc(label)}${opts.optional ? ' <em>(optional)</em>' : ''}</span>
<input type="${type}" name="${name}" value="${esc(v)}"${opts.attrs || ''}>
${opts.hint ? `<span class="hint">${esc(opts.hint)}</span>` : ''}
${err ? `<span class="err">${esc(err)}</span>` : ''}
</label>`;
}

function formPage({ values: v = {}, errors: e = {} }) {
  const contactRadios = CONTACTS.map(t => `<label class="pill"><input type="radio" name="preferred_contact" value="${esc(t)}"${v.preferred_contact === t ? ' checked' : ''}><span>${esc(t)}</span></label>`).join('');
  const picked = new Set(v.events || []);
  const eventBoxes = EVENT_GROUPS.map(([g, list], i) => {
    const n = list.filter(x => picked.has(x)).length;
    return `<details class="grp"${n || i === 0 ? ' open' : ''}><summary>${esc(g)}${n ? ` <span class="cnt">${n} ticked</span>` : ''}</summary><div class="evs">${list.map(x => `<label class="ev"><input type="checkbox" name="events" value="${esc(x)}"${picked.has(x) ? ' checked' : ''}><span>${esc(x)}</span></label>`).join('')}</div></details>`;
  }).join('');
  const radios = TYPES.map(t => `<label class="pill"><input type="radio" name="vendor_type" value="${esc(t)}"${v.vendor_type === t ? ' checked' : ''}><span>${esc(t)}</span></label>`).join('');
  const body = `
<section class="hero">
<h1>Run your event bookings with less stress</h1>
<ul class="feat">
<li><b>Booking page:</b> clients see your packages and check a date.</li>
<li><b>Quotes:</b> send a quote clients can accept from their phone.</li>
<li><b>Deposits:</b> hold a date once a client accepts.</li>
<li><b>Reminders:</b> clients get reminders before the event.</li>
</ul>
<div class="views"><a class="btn" href="/customer">Open the customer view</a> <a class="btn light" href="#vendor-tools">See your vendor tools</a></div>
</section>
${Object.keys(e).length ? '<p class="banner">Please check the boxes marked below.</p>' : ''}
<form method="post" action="/" novalidate class="card">
<h2>Register your business</h2>
${field('name', 'Your name', v.name, e.name, { attrs: ' required autocomplete="name"' })}
${field('business_name', 'Business name', v.business_name, e.business_name, { optional: true, attrs: ' autocomplete="organization"' })}
<fieldset class="field${e.vendor_type ? ' bad' : ''}"><legend class="lab">What do you do?</legend><div class="pills">${radios}</div>
${e.vendor_type ? `<span class="err">${esc(e.vendor_type)}</span>` : ''}</fieldset>
${field('vendor_type_other', 'If other, what do you do?', v.vendor_type_other, e.vendor_type_other, { optional: true })}
<label class="field${e.state ? ' bad' : ''}"><span class="lab">Which state are you based in?</span>
<select name="state" required><option value="">Choose your state</option>${STATES.map(x => `<option${v.state === x ? ' selected' : ''}>${esc(x)}</option>`).join('')}</select>
${e.state ? `<span class="err">${esc(e.state)}</span>` : ''}</label>
${field('city', 'City or area', v.city, e.city, { optional: true, hint: 'For example Port Harcourt, Ikeja or Wuse' })}
${field('phone', 'Phone number', v.phone, e.phone, { type: 'tel', attrs: ' required autocomplete="tel" inputmode="tel"' })}
<label class="check"><input type="checkbox" name="whatsapp_same" value="yes"${v.whatsapp_same ? ' checked' : ''}><span>My WhatsApp is on this same number.</span></label>
${field('whatsapp', 'WhatsApp number, if different', v.whatsapp_same ? '' : v.whatsapp, e.whatsapp, { type: 'tel', optional: true, attrs: ' inputmode="tel"' })}
${field('email', 'Email', v.email, e.email, { type: 'email', optional: true, attrs: ' autocomplete="email"' })}
<fieldset class="field${e.preferred_contact ? ' bad' : ''}"><legend class="lab">How should I contact you?</legend><div class="pills">${contactRadios}</div>
${e.preferred_contact ? `<span class="err">${esc(e.preferred_contact)}</span>` : ''}</fieldset>
${field('instagram', 'Instagram handle', v.instagram, e.instagram, { optional: true, hint: 'For example @yourbusiness' })}
<fieldset class="field"><legend class="lab">Which events do you serve? <em>(tick all that apply)</em></legend>
${eventBoxes}
</fieldset>
${field('events_other', 'Other events you serve', v.events_other, e.events_other, { optional: true })}
<label class="field"><span class="lab">What would help your business most? <em>(optional)</em></span>
<textarea name="helps_most" rows="4" maxlength="1500">${esc(v.helps_most)}</textarea>
<span class="hint">For example: chasing deposits, double bookings, clients who forget the date.</span></label>
<label class="check"><input type="checkbox" name="open_to_chat" value="yes"${v.open_to_chat ? ' checked' : ''}><span>I'm happy to have a 15-minute chat about how I handle bookings.</span></label>
<label class="check${e.consent ? ' bad' : ''}"><input type="checkbox" name="consent" value="yes"${v.consent ? ' checked' : ''}><span>You can contact me about this app test. My details are used only for that and are never sold. <a href="/privacy" target="_blank">How my details are used</a></span></label>
${e.consent ? `<span class="err">${esc(e.consent)}</span>` : ''}
<label class="hp" aria-hidden="true">Leave this empty <input type="text" name="website" tabindex="-1" autocomplete="off"></label>
<button type="submit">Send my details</button>
<p class="small">No payment, no account and no launch date. This is only to learn what vendors need.</p>
</form>`;
  return page('Event vendors in Nigeria: register your business', body + vendorSection());
}

function vendorSection() {
  const P = require('./plans');
  const naira = n => '₦' + Math.round(n).toLocaleString('en-NG');
  const rows = P.TOOLS.map(t => `<li><span><b>${esc(t.name)}</b><br><span class="small">${esc(t.what)}</span></span><span class="${t.level === 'pro' ? 'lock' : 'freetag'}">${t.level === 'pro' ? 'Pro' : 'Free'}</span></li>`).join('');
  return `<section class="card" id="vendor-tools">
<h2>Your vendor tools and plans</h2>
<ul class="pk">
<li><span><b>Free</b><br><span class="small">Booking page and ${P.FREE_QUOTES} quotes a month</span></span><b>₦0</b></li>
<li><span><b>${P.TRIAL_DAYS}-day free trial</b><br><span class="small">Every Pro tool. No card needed, and nothing is charged when it ends</span></span><b>₦0</b></li>
<li><span><b>Pro</b><br><span class="small">Every tool and unlimited quotes</span></span><b>${naira(P.PRO_PRICE)} a month</b></li>
</ul>
<h3>Tools</h3>
<ul class="pk">${rows}</ul>
<form method="post" action="/vendor/trial"><button type="submit">Start ${P.TRIAL_DAYS}-day free trial</button></form>
<div class="views"><a class="btn light" href="/vendor">Open your vendor tools</a> <a class="btn light" href="/vendor/subscription">Manage subscription</a></div>
<p class="small">This is a demo. It isn't a real account, nothing here signs you up, and payments are in test mode only.</p>
</section>`;
}

function thanksPage() {
  return page('Thank you', `<section class="card done"><h1>Thank you</h1><p>Your details are in. If you said yes to a chat, I'll reach out to find a time that suits you.</p><p class="small">The app isn't live yet, and nothing here costs money.</p></section>`);
}

// Nigerian numbers to international digits for wa.me and tel: links.
function intl(n) {
  let d = String(n || '').replace(/\D/g, '');
  if (!d) return '';
  if (d.startsWith('00')) d = d.slice(2);
  if (d.length === 11 && d.startsWith('0')) d = '234' + d.slice(1);
  if (d.length === 10 && !d.startsWith('0')) d = '234' + d;
  return d;
}

function adminPage(rows) {
  const count = t => rows.filter(r => r.vendor_type === t).length;
  const chat = rows.filter(r => r.open_to_chat).length;
  const tr = rows.map(r => {
    const tel = intl(r.phone), wa = intl(r.whatsapp);
    const btns = [
      tel ? `<a class="act" data-kind="tel" data-to="+${esc(tel)}" href="tel:+${esc(tel)}">Call</a>` : '',
      tel ? `<a class="act" data-kind="sms" data-to="+${esc(tel)}" href="sms:+${esc(tel)}">SMS</a>` : '',
      wa ? `<a class="act" data-kind="wa" data-to="${esc(wa)}" href="https://wa.me/${esc(wa)}" target="_blank" rel="noopener">WhatsApp</a>` : '',
      r.email ? `<a class="act" data-kind="mail" data-to="${esc(r.email)}" href="mailto:${esc(r.email)}">Email</a>` : ''
    ].join('');
    const evs = (r.events || []).concat(r.events_other ? ['Other: ' + r.events_other] : []);
    return `<tr data-events="${esc((r.events || []).join('|'))}" data-state="${esc(r.state || '')}"><td>${esc(new Date(r.created_at).toISOString().slice(0, 10))}</td>
<td>${esc(r.name)}${r.business_name ? '<br><span class="small">' + esc(r.business_name) + '</span>' : ''}</td>
<td>${esc(r.vendor_type === 'Other' && r.vendor_type_other ? 'Other: ' + r.vendor_type_other : r.vendor_type)}</td>
<td>${r.state ? esc(r.state) : '<span class="small">Not given</span>'}${r.city ? '<br><span class="small">' + esc(r.city) + '</span>' : ''}</td>
<td>Phone ${esc(r.phone)}${r.whatsapp ? '<br>WhatsApp ' + esc(r.whatsapp) : ''}${r.email ? '<br>' + esc(r.email) : ''}${r.instagram ? '<br>@' + esc(r.instagram) : ''}${r.preferred_contact ? '<br><b>Prefers ' + esc(r.preferred_contact) + '</b>' : ''}<div class="acts">${btns}</div></td>
<td>${evs.length ? esc(evs.join(', ')) : '<span class="small">Not given</span>'}</td><td>${r.open_to_chat ? 'Yes' : 'No'}</td><td>${esc(r.helps_most)}</td></tr>`;
  }).join('');
  return page('Vendor sign-ups (owner view)', `<section class="card wide">
<h1>Vendor sign-ups</h1>
<p><b>${rows.length}</b> in total: ${count('Caterer')} caterers, ${count('Decorator')} decorators, ${count('Makeup artist')} makeup artists, ${count('Other')} other. ${chat} open to a chat.</p>
<p><a class="btn" href="/admin/export.csv">Download as CSV</a> <a class="btn" href="/admin/subscriptions">Vendor subscriptions</a></p>
<label class="field"><span class="lab">Message to start with <em>(optional)</em></span>
<textarea id="msg" rows="4" placeholder="Paste the message you approved. The SMS, WhatsApp and Email buttons open your own app with it filled in. Nothing is sent until you press send there."></textarea>
<span class="hint">Use {name} where the vendor's name should go. Kept only in this browser.</span></label>
<label class="field"><span class="lab">Show vendors in</span>
<select id="statefilter"><option value="">All states</option>${STATES.map(x => `<option>${esc(x)}</option>`).join('')}</select></label>
<label class="field"><span class="lab">Show vendors who serve</span>
<select id="evfilter"><option value="">All events</option>${EVENT_GROUPS.map(([g, list]) => `<optgroup label="${esc(g)}">${list.map(x => `<option value="${esc(x)}">${esc(x)}</option>`).join('')}</optgroup>`).join('')}</select></label>
<div class="scroll"><table><thead><tr><th>Signed up</th><th>Name</th><th>Type</th><th>Location</th><th>Contact</th><th>Events served</th><th>Chat?</th><th>What would help most</th></tr></thead><tbody>${tr || '<tr><td colspan="8">No sign-ups yet.</td></tr>'}</tbody></table></div>
</section>
<script src="/static/admin.js?v=${V}"></script>`);
}

function subsPage(subs, pays, P, notes = []) {
  const lv = subs.map(r => P.levelOf(r));
  const n = k => lv.filter(x => x === k).length;
  const naira = x => '₦' + Math.round(x).toLocaleString('en-NG');
  const d = x => x ? new Date(x).toISOString().slice(0, 10) : '';
  const rows = subs.map((r, i) => `<tr><td>${esc(d(r.created_at))}</td><td>${esc(r.business_name || '')}${r.email ? '<br><span class="small">' + esc(r.email) + '</span>' : ''}</td><td>${esc(P.LEVELS[lv[i]].name)}</td><td>${esc(r.status)}</td><td>${esc(d(r.trial_ends))}</td><td>${esc(d(r.next_billing))}</td><td>${r.is_test ? 'Test' : 'Real'}</td></tr>`).join('');
  return page('Vendor subscriptions (owner view)', `<section class="card wide">
<h1>Vendor subscriptions</h1>
<p class="small">During the demand test every row comes from the vendor demo and is test data.</p>
<p><b>${n('trial')}</b> on free trial, <b>${n('free')}</b> on Free, <b>${n('pro')}</b> on Pro.</p>
<p>Subscription income: <b>${naira(pays.month)}</b> this month, <b>${naira(pays.total)}</b> in all, from ${pays.n} payments.</p>
<div class="scroll"><table><thead><tr><th>Started</th><th>Vendor</th><th>Level</th><th>Status</th><th>Trial ends</th><th>Next payment</th><th>Data</th></tr></thead><tbody>${rows || '<tr><td colspan="7">None yet.</td></tr>'}</tbody></table></div>
<h2>Payment confirmations sent to vendors</h2>
<p class="small">Each verified payment gets one email and, if the vendor gave a phone, one SMS. "Preview" means it was saved here but not sent, because sending isn't switched on or it was a test payment.</p>
<div class="scroll"><table><thead><tr><th>Date</th><th>Channel</th><th>To</th><th>Status</th><th>Message</th></tr></thead><tbody>${notes.map(n => `<tr><td>${esc(d(n.created_at))}</td><td>${n.channel === 'sms' ? 'SMS' : 'Email'}</td><td>${esc(n.to_addr)}</td><td>${esc(n.status === 'preview' ? 'Preview, not sent' : n.status === 'sent' ? 'Sent' : 'Failed')}</td><td><details><summary>${esc(n.subject || n.body.slice(0, 60) + '…')}</summary><pre class="msg">${esc(n.body)}</pre></details></td></tr>`).join('') || '<tr><td colspan="5">None yet.</td></tr>'}</tbody></table></div>
<p><a href="/admin">Back to sign-ups</a></p>
</section>`);
}


// Privacy notice, written with the Nigeria Data Protection Act 2023 in mind.
// OPERATOR_NAME and PRIVACY_EMAIL are set on the host; until then, marked placeholders show.
function privacyPage() {
  const op = process.env.OPERATOR_NAME ? esc(process.env.OPERATOR_NAME) : '<mark>[Operator name: to be filled in]</mark>';
  const mail = process.env.PRIVACY_EMAIL ? `<a href="mailto:${esc(process.env.PRIVACY_EMAIL)}">${esc(process.env.PRIVACY_EMAIL)}</a>` : '<mark>[Contact email: to be filled in]</mark>';
  const body = `<article class="card prose">
<h1>Privacy notice</h1>
<p class="small">Last updated 2 January 2027. This notice explains how the Event vendor app handles personal details, in line with the Nigeria Data Protection Act 2023.</p>

<h2>Who runs this app</h2>
<p>The Event vendor app is run by ${op}, Nigeria, for event vendors and their customers across the country. For anything about your details, email ${mail}.</p>

<h2>What we collect</h2>
<p><b>From vendors who register:</b> your name, business name, what you do, your state and city or area, phone number, WhatsApp number, email, Instagram handle, how you'd like to be contacted, the events you serve, anything you tell us about your business, and whether you're happy to have a chat.</p>
<p><b>From vendors who subscribe:</b> your business name, the email and phone number for receipts, your plan, and a record of each payment (amount, date and payment reference).</p>
<p><b>From customers who request a quote:</b> your name, phone number and email, your event date, time, venue, guest count, the services you need, and any allergies or special requests you write down.</p>
<p><b>When you pay:</b> card and bank details are entered on Paystack's pages, not ours. We never see or keep your card number or bank login. Paystack tells us only whether the payment went through.</p>
<p>We also keep a basic record of requests to our server (such as time and internet address) to keep the app secure and stop abuse.</p>

<h2>Why we use it</h2>
<ul>
<li>To contact vendors about testing the app, with their consent.</li>
<li>To send customers their quote, deposit confirmation and reminders, which is needed to provide the service they asked for.</li>
<li>To run vendor subscriptions and send payment receipts.</li>
<li>To keep records we're required to keep by law, such as payment records.</li>
<li>To keep the app working and secure.</li>
</ul>
<p>Allergies you mention are used only so the vendor can prepare safely. Please share only what the vendor needs.</p>

<h2>Who we share it with</h2>
<p>We don't sell your details. We share them only with:</p>
<ul>
<li><b>The vendor you book:</b> customers' request details go to that vendor so they can quote and serve the event.</li>
<li><b>Paystack:</b> to take deposits and subscription payments.</li>
<li><b>Our email and SMS providers:</b> to send quotes, receipts and reminders.</li>
<li><b>Our hosting and database providers:</b> the app runs on Render and its database is kept with Neon.</li>
<li><b>Authorities:</b> only where the law requires it.</li>
</ul>

<h2>Where it's stored</h2>
<p>Some of these providers keep data on servers outside Nigeria, including in the European Union and the United States. Where that happens, we rely on those providers' own data protection terms and keep what we send them to what's needed.</p>

<h2>How long we keep it</h2>
<ul>
<li>Vendor sign-up details: until the app test ends or you ask us to delete them, and no longer than 2 years after our last contact with you.</li>
<li>Customer quote and booking details: for as long as the booking is active, then up to 2 years.</li>
<li>Payment records: for as long as Nigerian tax and accounting law requires.</li>
</ul>
<p>The customer demo on this site saves nothing you type.</p>

<h2>Your rights</h2>
<p>Under the Nigeria Data Protection Act 2023 you can ask us to:</p>
<ul>
<li>tell you what details we hold about you and give you a copy;</li>
<li>correct details that are wrong;</li>
<li>delete your details;</li>
<li>stop or limit how we use them, or object to a use;</li>
<li>send your details to you in a format you can move elsewhere.</li>
</ul>
<p>You can also withdraw your consent to being contacted at any time. To do any of these, email ${mail}. We'll reply within 30 days. If you're not happy with our answer, you can complain to the Nigeria Data Protection Commission.</p>

<h2>Keeping it safe</h2>
<p>Connections to the app are encrypted, the owner's view is password-protected, and only the people who run the app, and the providers above for their part, can see your details.</p>

<h2>Changes</h2>
<p>If we change this notice, we'll update the date at the top.</p>
</article>`;
  return page('Privacy notice', body);
}

module.exports = { page, formPage, thanksPage, adminPage, subsPage, privacyPage, esc };
