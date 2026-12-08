# Nifayyi & Seloka — Event Reservation and Preorder

Group bookings and food preorders for four restaurants in Ipoh, plus a staff site to handle them. It replaces the old routine of WhatsApp messages, Odaring menu links and typing orders into Excel by hand.

| Brand | Outlets | Customer site |
|---|---|---|
| **Nifayyi** | Nifayyi Warung Kafe (Fair Park), Warung Theater @ Cathay (Kampung Jawa) | `/`, `/warung-kafe`, `/warung-theater` |
| **Seloka** | Seloka Meru, Seloka AEON Station 18 | `/`, `/meru`, `/station-18` |

Both brands live in this one repo and share the same code. Each brand builds into its own website, with its own menu, photos and charges. One staff site serves all four outlets.

Built during an internship (Nov 2026 – Mar 2027).

![Nifayyi front page](docs/screenshots/nifayyi-home.jpg)

## Customer site

Three steps: **Visit details → Preorder → Review and submit.**

![Warung Theater booking, step 1](docs/screenshots/nifayyi-theater.jpg)

- **One page per outlet.** The front page shows each outlet as a card. Staff send customers the outlet's own link.
- **Rooms (Warung Theater only).** Private Room (10–30 guests) or Dining Hall (35–65 guests), each with weekday/weekend minimum spend and deposit. The main dining area takes 15+ guests. Extra hours and equipment (microphones, projector) can be added.
- **Date and time rules.** Book at least 2 days ahead, within opening hours. A guest counter enforces each room's range.
- **Full menu with dish options.** Categories, search, required choices (e.g. pick a main for a set) and a note per dish.
- **Live totals.** Subtotal, SST and service charge, worked out per brand: Nifayyi adds 6% + 6%, Seloka adds 6% service only because its prices already include tax.
- **Strict minimum spend.** For an event room, Submit stays grey until the dishes reach the minimum. The server checks it again.
- **Reference number.** After submitting, the customer gets a reference to quote on WhatsApp to change or cancel.
- **Works on phones.** Most customers open the link from WhatsApp.

![Preorder menu](docs/screenshots/nifayyi-menu.jpg)

<p align="center"><img src="docs/screenshots/phone-theater.jpg" width="280" alt="Booking page on a phone"></p>

![Seloka front page](docs/screenshots/seloka-home.jpg)

## Staff site

A separate site on its own address, never linked from the customer sites. Each account sees only its own outlet, and an admin account sees all four.

![Request list](docs/screenshots/staff-list.png)

- **Overview:** requests waiting for confirmation, then today's bookings.
- **Requests:** filter by status (pending, confirmed, completed, cancelled), search, sort by visit date.
- **Request detail:** confirm or cancel, call or WhatsApp the customer, and see room terms and an activity log of who changed what.
- **Edit:** change dishes, quantities, guests, seating and notes. Totals are recalculated from the prices saved with the booking, not today's menu.
- **Kitchen Excel:** downloads the restaurant's own "PRE ORDER" sheet, filled in for that booking.
- **Calendar:** guests and bookings per day, with unconfirmed requests marked.

![Request detail](docs/screenshots/staff-detail.png)

![Calendar](docs/screenshots/staff-calendar.png)

## How a booking works

1. The customer WhatsApps the outlet and staff send the outlet link.
2. The customer fills in the visit, picks dishes and submits.
3. The server works out the prices again from the database menu, checks every rule, and saves the booking in one transaction.
4. A main dining area booking is **confirmed** at once. A room booking stays **pending** and only holds the room once staff confirm it (event time + extra hours + a 3-hour cleanup gap, with no double booking).
5. Staff confirm back on WhatsApp. The deposit is paid outside the system.

Not included on purpose: online payment, automatic notifications, takeaway, buffets, live menu sync with Zeoniq (planned for go-live).

## Tech

- **Frontend:** React 19, TypeScript, Vite, plain CSS. Lucide icons, exceljs (loaded only on download), libphonenumber-js.
- **Backend:** Supabase. Postgres with row-level security, Edge Functions (Deno) `submit-preorder-nifayyi` and `submit-preorder-seloka`, and Supabase Auth for staff.
- **Hosting:** Vercel, three projects from this repo (Nifayyi site, Seloka site, staff site), each with strict security headers. A build guard stops any build whose browser settings contain a secret key.

## Repo layout

```
customer-view/
  nifayyi/  seloka/        entry points for each brand's site
  staff/                   entry point and Vercel config for the staff site
  src/                     shared customer code (steps, menu, rules, pricing)
  src/staff/               staff screens and logic
  src/data/                menu snapshots (imported from the restaurants' menu sheets)
  assets/                  photos, logos, fonts
  tests/                   unit tests (node --test)
supabase/
  migrations/              database schema, in order
  seeds/                   outlets, rooms and menus per brand
  functions/               booking Edge Functions + shared code and tests
  tests/database/          pgTAP tests
docs/                      test plan, test runs, screenshots, agent trackers
PRODUCT.md                 business rules and scope (source of truth)
DESIGN.md                  approved visuals and interactions
BACKEND.md                 architecture, naming, security checklist
```

## Run locally

Needs Node. For the database, also Docker and the Supabase CLI.

```bash
cd customer-view
npm install
npm run dev            # Nifayyi site   http://127.0.0.1:5173
npm run dev:seloka     # Seloka site    http://127.0.0.1:5175
npm run dev:staff      # staff site     http://127.0.0.1:5174
npm test               # unit tests
npm run build          # typecheck + Nifayyi build (build:seloka, build:staff for the others)
```

Without Supabase settings, the staff site runs on sample bookings with demo logins (dev only, listed in `src/staff/format.ts`). To connect a database, copy `customer-view/.env.example`, start Supabase locally (`npx supabase start` from the repo root), and fill in the URL and publishable key. Never put a secret or `service_role` key in a `VITE_` setting.

## Status

Built and tested on desktop and phone against the dev project. Handed to the supervisor to deploy on company accounts. Still to decide with the company: how long to keep customer data (PDPA), Zeoniq menu sync, and changing passwords when staff leave.

Private project for Nifayyi and Seloka. Not for reuse.
