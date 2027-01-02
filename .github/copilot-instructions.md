# Copilot instructions: event vendor app

## What this is
A demand-test web app for event vendors across Nigeria, in all 36 states and the FCT (caterers, decorators, makeup artists). It has three parts:
- **Vendor sign-up** (`/`): vendors register their business, state (`src/states.js`, 36 states and the FCT) and city or area, contact details (phone, SMS, WhatsApp, email), Instagram, and the Nigerian event types they serve (multi-select, `src/events.js`).
- **Customer view** (`/customer`, which redirects to `/demo`): a demo with a sample vendor: booking page, quote request (date, venue, guests, services, allergies, customer name, phone and email), itemised quote with a 50% deposit and cancellation terms, confirmation. Nothing typed here is saved.
- **Vendor tools** (shown on the sign-up page under "Your vendor tools and plans"; full pages at `/vendor`): a demo workspace per browser (signed cookie, no real account) with Free, Free trial and Pro levels and a Pro subscription.
- **Owner view** (`/admin`, `/admin/subscriptions`, `/admin/export.csv`): sign-ups with Call, SMS, WhatsApp and Email buttons, CSV export, subscription counts and income. Protected by HTTP basic auth with `ADMIN_PASSWORD`.

## Stack
Node 20+, Express 4, `pg` (PostgreSQL on Neon), server-rendered HTML strings (no front-end framework), plain CSS. Hosted on Render (free web service, auto-deploys from `main`). Payments through Paystack's REST API using Node's built-in `fetch`.

## Folder layout
- `src/server.js`: Express app, sign-up form handling, owner views, Paystack webhook (`/paystack/webhook`).
- `src/db.js`: Postgres pool and table setup (`vendor_signups`, `vendor_subscriptions`, `vendor_subscription_payments`). Tables are created on start with `CREATE TABLE IF NOT EXISTS` / `ADD COLUMN IF NOT EXISTS`.
- `src/views.js`: page layout, sign-up form, owner pages. Always escape output with `esc()`.
- `src/demo.js`: customer view routes.
- `src/vendor.js`: vendor view, trial, levels, subscription start, return and cancel.
- `src/plans.js`: levels, tools and limits. `levelOf()` and `can()` decide access.
- `src/payments.js`: Paystack calls and the test-mode guard.
- `src/events.js`: grouped list of Nigerian event types.
- `public/`: CSS, owner-view script, icons, web manifest.
- `design/`: original screen designs and store icons (reference only).

## Run locally
```
npm install
DATABASE_URL=postgresql://user@localhost:5432/vendor_test?sslmode=disable ADMIN_PASSWORD=localtest npm start
```
Then open http://localhost:3000. SSL is skipped for `localhost` or `sslmode=disable` URLs.

## Settings on Render (names only; never commit values)
- `DATABASE_URL`: Neon Postgres connection string.
- `ADMIN_PASSWORD`: owner view password. The owner sets this themselves.
- `PAYSTACK_SECRET_KEY`: Paystack secret key. `sk_test_...` gives test payments only.
- `PAYMENTS_LIVE`: keep `false`. A live key (`sk_live_...`) is refused unless this is `true`.
- `PAYSTACK_PRO_PLAN_CODE`: `PLN_...` code of the monthly Pro plan in Paystack.
- `VENDOR_PAYSTACK_SUBACCOUNT`: `ACCT_...` subaccount so customer deposits settle to the vendor's bank.
- `VENDOR_PAYMENT_LINK`: optional https link to the vendor's own payment page.
- `TRIAL_DAYS` (default 30), `PRO_PRICE_NAIRA` (default 5000, N5,000 a month; the Paystack plan behind `PAYSTACK_PRO_PLAN_CODE` must be set to the same amount), `FREE_QUOTES_PER_MONTH` (default 3).
- `NOTIFY_LIVE` (keep `false` while testing), `RESEND_API_KEY`, `MAIL_FROM` (email via Resend), `TERMII_API_KEY`, `TERMII_SENDER_ID` (SMS via Termii), `APP_NAME`, `OWNER_NAME`, `SUPPORT_PHONE`: payment confirmation messages (`src/notify.js`).
- `PUBLIC_URL`: optional public address for payment return links. `SESSION_SECRET`: optional, signs the vendor demo cookie.

## Rules to keep
- **Payments stay in test mode.** Real payments stay off until the owner has NCC clearance. Do not set or suggest `PAYMENTS_LIVE=true`, do not add live keys, and do not weaken the check in `payments.js` (`mode()`), which refuses `sk_live_` keys unless `PAYMENTS_LIVE` is `true`.
- With no Paystack key set, pay and subscribe buttons must stay disabled with a clear "not switched on yet" message.
- Work out payment amounts on the server from the quote or plan, never from values the page sends.
- Verify every Paystack payment with `/transaction/verify` before marking anything paid, and check webhook signatures (`webhookOk`).
- Check tool access on the server with `plans.can()` for every vendor tool route, not just in the page.
- The free trial needs no card and never charges automatically; when it ends the vendor falls back to Free.
- Don't promise a launch date, and don't create real vendor accounts or sign vendors up during the demand test. Rows from the vendor demo are marked `is_test`.
- Never commit secrets, connection strings, keys or bank account details. The repo is public. Payouts go to the settlement account set in the Paystack dashboard.
- Payment options are Paystack channels: `card` and `bank_transfer`. A card subscription uses the Paystack plan and renews; a bank transfer pays one month (status `prepaid`).
- Escape all user-supplied text in HTML with `esc()`; keep the CSV export's protection against spreadsheet formulas.
- The customer demo must not save customer details.
- Payment confirmations go out only after a verified payment, once per payment (unique on reference and channel), never for test payments, and only when `NOTIFY_LIVE=true`.
