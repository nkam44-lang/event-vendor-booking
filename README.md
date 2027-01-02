# Vendor interest page

A small "register your interest" page for event vendors across Nigeria (caterers, decorators, makeup artists), for the event vendor app demand test. It takes no money, creates no accounts and promises no launch date.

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

### Payment options
Customers and vendors choose **Debit card** or **Bank transfer**, both through Paystack's checkout. Money settles to the payout (settlement) bank account set in the Paystack dashboard; customer deposits settle to the vendor's subaccount. No bank account details are stored in this code. A Pro subscription paid by debit card renews monthly; by bank transfer it covers one month, and the vendor pays again to extend it.

### Vendor subscriptions to you (vendor demo)
Levels: **Free** (booking page and a few quotes a month), **Free trial** (every Pro tool for a set number of days, no card, nothing charged when it ends; it falls back to Free), **Pro** (every tool, unlimited quotes). Access is checked on the server for every tool.
- `TRIAL_DAYS` (default 30), `PRO_PRICE_NAIRA` (default 5000, shown on screens and charged for a one-month bank transfer; a debit card subscription charges your Paystack plan's own amount, so set that plan to N5,000 a month), `FREE_QUOTES_PER_MONTH` (default 3).
- `PAYSTACK_PRO_PLAN_CODE`: the `PLN_...` code of a monthly plan you make in your Paystack dashboard at the same price. Subscriptions stay off until this and `PAYSTACK_SECRET_KEY` are set, and live charges stay off unless `PAYMENTS_LIVE=true`.
- In Paystack, set the webhook URL to `<your page address>/paystack/webhook` so renewals, failed payments and cancellations update the records.
- `SESSION_SECRET`: optional, signs the vendor demo cookie.
- Owner view of subscriptions: `/admin/subscriptions`.

### Payment confirmations to vendors
After a Pro payment is verified (on return from Paystack or by a signed webhook), the vendor gets one email and, if they gave a phone, one SMS, once per payment. Every message is saved in `/admin/subscriptions`. Nothing is really sent unless `NOTIFY_LIVE=true`, the provider keys are set and the payment is not a test payment; otherwise it shows as "Preview, not sent".
- `NOTIFY_LIVE`: leave unset (or `false`) while testing.
- `RESEND_API_KEY`, `MAIL_FROM`: email through Resend (resend.com). `MAIL_FROM` must be an address on a domain you verify there.
- `TERMII_API_KEY`, `TERMII_SENDER_ID`: SMS through Termii (termii.com), a Nigerian SMS service. The sender ID needs Termii's approval.
- `APP_NAME` (default "Event vendor app"), `OWNER_NAME` (sign-off), `SUPPORT_PHONE` (WhatsApp number shown in the email).
- `OPERATOR_NAME` and `PRIVACY_EMAIL`: who runs the app and where people ask about their details. Shown on the privacy notice at `/privacy`; until set, it shows marked placeholders. The notice is a starting draft written with the Nigeria Data Protection Act 2023 in mind, not legal advice.

## Pages
- `/` sign-up form
- `/admin` owner view (browser asks for a user name, any value, and the owner password). Each vendor has Call, WhatsApp and Email buttons that open your own phone or mail app; nothing is sent automatically.
- `/admin/export.csv` all sign-ups as CSV
- `/vendor` vendor demo: tools by level, free trial, subscription
- `/demo` customer demo: booking page, quote request, quote and deposit, confirmation
- `/healthz` health check

Run locally: `npm install && npm start`.
