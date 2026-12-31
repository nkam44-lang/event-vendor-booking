# Vendor interest page

A small "register your interest" page for Port Harcourt event vendors (caterers, decorators, makeup artists), for the event vendor app demand test. It takes no money, creates no accounts and promises no launch date.

## Settings on the host
- `DATABASE_URL`: Postgres connection string (Neon database `vendor_interest`).
- `ADMIN_PASSWORD`: owner password for `/admin` and `/admin/export.csv`. Set it yourself; until it is set, the owner view stays off.

### Deposit payments (customer demo)
Payments are off until you set them. Get NCC clearance before you accept any real money.
- `PAYSTACK_SECRET_KEY`: your Paystack secret key. A test key (`sk_test_...`) turns on test payments only. A live key (`sk_live_...`) is refused unless `PAYMENTS_LIVE=true`.
- `PAYMENTS_LIVE`: leave unset (or `false`) during the test. Set `true` only after NCC clearance, with a live key.
- `VENDOR_PAYSTACK_SUBACCOUNT`: the vendor's Paystack subaccount code (`ACCT_...`), made in your Paystack dashboard from the vendor's own bank details. The deposit then settles to the vendor's bank account.
- `VENDOR_PAYMENT_LINK`: optional `https://` link to the vendor's own payment page (for example a Paystack or Flutterwave payment page). Used as a second way to pay, or alone if no Paystack key is set.
- `PUBLIC_URL`: optional, the page's public address, for the return link after payment.

## Pages
- `/` sign-up form
- `/admin` owner view (browser asks for a user name, any value, and the owner password). Each vendor has Call, WhatsApp and Email buttons that open your own phone or mail app; nothing is sent automatically.
- `/admin/export.csv` all sign-ups as CSV
- `/demo` customer demo: booking page, quote request, quote and deposit, confirmation
- `/healthz` health check

Run locally: `npm install && npm start`.
