const { Pool } = require('pg');

const url = process.env.DATABASE_URL;
const pool = url
  ? new Pool({ connectionString: url, ssl: /sslmode=disable|@localhost|host=\/tmp/.test(url) ? false : { rejectUnauthorized: false }, max: 5 })
  : null;

async function init() {
  if (!pool) {
    console.warn('DATABASE_URL is not set: sign-ups cannot be saved.');
    return;
  }
  await pool.query(`
    CREATE TABLE IF NOT EXISTS vendor_signups (
      id SERIAL PRIMARY KEY,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      name TEXT NOT NULL,
      business_name TEXT,
      vendor_type TEXT NOT NULL,
      vendor_type_other TEXT,
      phone TEXT NOT NULL,
      email TEXT,
      instagram TEXT,
      helps_most TEXT,
      open_to_chat BOOLEAN NOT NULL DEFAULT false,
      consent BOOLEAN NOT NULL
    )`);
  await pool.query('ALTER TABLE vendor_signups ADD COLUMN IF NOT EXISTS whatsapp TEXT');
  await pool.query('ALTER TABLE vendor_signups ADD COLUMN IF NOT EXISTS preferred_contact TEXT');
  await pool.query('ALTER TABLE vendor_signups ADD COLUMN IF NOT EXISTS events TEXT[]');
  await pool.query('ALTER TABLE vendor_signups ADD COLUMN IF NOT EXISTS events_other TEXT');
  await pool.query('ALTER TABLE vendor_signups ADD COLUMN IF NOT EXISTS state TEXT');
  await pool.query('ALTER TABLE vendor_signups ADD COLUMN IF NOT EXISTS city TEXT');
  // Vendor-side demo: subscription records. All rows are test data during the demand test.
  await pool.query(`
    CREATE TABLE IF NOT EXISTS vendor_subscriptions (
      id SERIAL PRIMARY KEY,
      demo_id TEXT UNIQUE NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      business_name TEXT,
      level TEXT NOT NULL DEFAULT 'free',
      status TEXT NOT NULL DEFAULT 'none',
      trial_ends DATE,
      next_billing DATE,
      email TEXT,
      paystack_customer TEXT,
      quotes_month TEXT,
      quotes_used INT NOT NULL DEFAULT 0,
      is_test BOOLEAN NOT NULL DEFAULT true
    )`);
  await pool.query(`
    CREATE TABLE IF NOT EXISTS vendor_subscription_payments (
      id SERIAL PRIMARY KEY,
      demo_id TEXT NOT NULL,
      reference TEXT UNIQUE NOT NULL,
      amount_naira INT NOT NULL,
      paid_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      is_test BOOLEAN NOT NULL DEFAULT true
    )`);
  await pool.query('ALTER TABLE vendor_subscriptions ADD COLUMN IF NOT EXISTS phone TEXT');
  await pool.query(`
    CREATE TABLE IF NOT EXISTS vendor_notifications (
      id SERIAL PRIMARY KEY,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      demo_id TEXT NOT NULL,
      reference TEXT NOT NULL,
      channel TEXT NOT NULL,
      to_addr TEXT NOT NULL,
      subject TEXT,
      body TEXT NOT NULL,
      status TEXT NOT NULL,
      UNIQUE (reference, channel)
    )`);
  console.log('Database ready.');
}

module.exports = { pool, init };
