# Event vendor app: design

Design files for the event vendor app (booking page, quotes, deposits and reminders for caterers, decorators and makeup artists across Nigeria).

## icons/
- `app-store-icon-1024.png`: Apple App Store icon, 1024 x 1024, no transparency, square corners (the store rounds them).
- `google-play-icon-512.png`: Google Play icon, 512 x 512, 32-bit PNG, full square (Play applies its own mask).

## screens/
Copied from the "Event vendor app" design. Each `.dc.html` file is one phone screen (390 x 844):
- `Main.dc.html`: vendor booking page (packages, price per guest, next free date)
- `Request.dc.html`: client quote request (date, venue, guests, services, allergies)
- `Quote.dc.html`: quote and deposit (itemised costs, cancellation terms, deposit, confirmation)
- `QuoteBuilder.dc.html`: vendor builds a quote
- `Booking.dc.html`: a booking's details
- `Calendar.dc.html`: booked and free dates
- `Reminders.dc.html`: automatic reminders
- `Today.dc.html`: the vendor's day
- `Pricing.dc.html`: plans and pricing (Free, Pro, Team)
- `Icon.dc.html`, `IconSizes.dc.html`: the app icon and how it looks at each size
- `canvas.json`: how the screens are laid out on the design canvas

These screen files were made in a design tool and rely on its runtime (`support.js`), so they won't render on their own in a browser. The working app in this repo (`src/`, `public/`) is built from them.
