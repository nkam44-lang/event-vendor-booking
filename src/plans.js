// Vendor access levels. Change prices and limits with settings on the host.
const num = (v, d) => { const n = parseInt(v, 10); return Number.isFinite(n) && n >= 0 ? n : d; };

const TRIAL_DAYS = num(process.env.TRIAL_DAYS, 30);
const PRO_PRICE = num(process.env.PRO_PRICE_NAIRA, 5000);
const FREE_QUOTES = num(process.env.FREE_QUOTES_PER_MONTH, 3);

const TOOLS = [
  { id: 'booking', name: 'Booking page', what: 'Your packages, prices and next free date', level: 'free' },
  { id: 'quotes', name: 'Quotes', what: `Free: ${FREE_QUOTES} a month. Pro: unlimited`, level: 'free' },
  { id: 'deposits', name: 'Deposits', what: 'Clients pay a deposit to hold the date', level: 'pro' },
  { id: 'calendar', name: 'Calendar', what: 'See every booked and free date', level: 'pro' },
  { id: 'reminders', name: 'Automatic reminders', what: 'Clients get reminders before balances and events', level: 'pro' },
  { id: 'analytics', name: 'Business summary', what: 'Bookings, income and busy months', level: 'pro' }
];

const LEVELS = {
  free: { name: 'Free', price: 0, tools: TOOLS.filter(t => t.level === 'free').map(t => t.id), quoteLimit: FREE_QUOTES },
  trial: { name: 'Free trial', price: 0, tools: TOOLS.map(t => t.id), quoteLimit: Infinity },
  pro: { name: 'Pro', price: PRO_PRICE, tools: TOOLS.map(t => t.id), quoteLimit: Infinity }
};

function today() {
  const n = new Date(Date.now() + 3600e3); // Lagos time
  return new Date(Date.UTC(n.getUTCFullYear(), n.getUTCMonth(), n.getUTCDate()));
}

// Works out the level from the saved record. Used by every gated route.
function levelOf(rec) {
  if (!rec) return 'free';
  if (rec.level === 'pro' && rec.next_billing) {
    const until = new Date(new Date(rec.next_billing).getTime() + (rec.status === 'active' ? 3 * 864e5 : 0)); // 3 days' grace for a late renewal
    if ((rec.status === 'active' || rec.status === 'cancelled' || rec.status === 'prepaid') && until >= today()) return 'pro';
  }
  if (rec.trial_ends && new Date(rec.trial_ends) >= today()) return 'trial';
  return 'free';
}

function can(rec, toolId) {
  return LEVELS[levelOf(rec)].tools.includes(toolId);
}

module.exports = { TRIAL_DAYS, PRO_PRICE, FREE_QUOTES, TOOLS, LEVELS, levelOf, can, today };
