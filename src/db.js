const { Pool } = require('pg');

const url = process.env.DATABASE_URL;
const pool = url
  ? new Pool({ connectionString: url, ssl: { rejectUnauthorized: false }, max: 5 })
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
  console.log('Database ready.');
}

module.exports = { pool, init };
