# Vendor interest page

A small "register your interest" page for Port Harcourt event vendors (caterers, decorators, makeup artists), for the event vendor app demand test. It takes no money, creates no accounts and promises no launch date.

## Settings on the host
- `DATABASE_URL`: Postgres connection string (Neon database `vendor_interest`).
- `ADMIN_PASSWORD`: owner password for `/admin` and `/admin/export.csv`. Set it yourself; until it is set, the owner view stays off.

## Pages
- `/` sign-up form
- `/admin` owner view (browser asks for a user name, any value, and the owner password). Each vendor has Call, WhatsApp and Email buttons that open your own phone or mail app; nothing is sent automatically.
- `/admin/export.csv` all sign-ups as CSV
- `/healthz` health check

Run locally: `npm install && npm start`.
