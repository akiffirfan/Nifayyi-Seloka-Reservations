# Product — current scope

Updated: 10 November 2026 (Asia/Kuala_Lumpur). Current decisions supersede historical notes in the root handoffs. Scope decisions below were made by the user on 10 November 2026 during proposal work (CO-031 to CO-036); the frontend has not yet been changed to match them.

## Purpose and outlets

One event reservation and preorder system for four outlets on the same system, with a separate website view per brand:

- Nifayyi brand: Nifayyi Warung Kafe (Fair Park) and Warung Theater @ Cathay. Same white/light-grey/charcoal palette.
- Seloka brand (restored by user decision, 10 Nov 2026): Seloka Station 18 and Seloka Meru, with Seloka's own branding. Meru menu is available from the user; Station 18 menu is pending.

Keep each outlet's imagery, dishes, prices and options separate. Customers organise their own events and preorder from the chosen outlet's existing a la carte menu in one request. Buffet menus and custom food packages are excluded (customised ordering too complex). This does not replace Odaring walk-in ordering. The existing website's Reservation page only presents outlet information and WhatsApp contacts; it is not an online reservation/preorder form.

## Business process and proposal problems

Confirmed by the user: customers arrange events through WhatsApp; staff manually key preorders into Excel (risk of wrong, wrong-quantity or missing items); staff calculate totals in Excel with a formula, so customers wait for prices. Proposal problems/objectives: (1) WhatsApp coordination, (2) manual Excel entry errors, (3) manual calculation of preorder totals. No measured error frequency or time saving exists.

## Decided rules (user, 10 Nov 2026)

- Order types: dine-in or takeaway at every outlet. Private events with room booking, minimum spend, deposit and extras exist only at Warung Theater @ Cathay; Warung Kafe, Seloka Station 18 and Seloka Meru are preorder only, with no rooms (organisation staff, 11 Nov 2026). Takeaway never books a room.
- Lead time: bookings/preorders at least 3 days before the visit date; no same-day (user decision 11 Nov 2026).
- Charges: dine-in 6% SST + 6% service charge; takeaway 6% SST only. Whether charges apply to extras is unconfirmed.
- Warung Theater packages (source: user's Desktop "Nifayyi Common Package" images): Private Room max 25 pax, Dining Hall max 60 pax, 3 hours each, PA system included, a la carte (Dining Hall buffet excluded from this project). Minimum spend weekday/weekend: Private Room RM500/RM1,000, Dining Hall RM1,200/RM3,000. Deposit weekday/weekend: Private Room RM300/RM500, Dining Hall RM600/RM1,500. Extras: extra hour RM100/hour, 2x microphone RM50, projector and white screen RM100, projector, white screen and microphone RM150.
- Minimum spend is shown as guidance, not a hard block; staff may tolerate shortfalls (especially weekdays) and adjust minimum spend and deposit amounts in the admin view.
- Availability: a booking blocks the room for the event time plus a preparation/cleanup gap (cooking, cleanup, plates); gap length unconfirmed. Dish availability is not tracked (kitchen is informed in advance).
- A submitted request is a confirmed booking (room blocked). The deposit is paid separately through the organisation's payment method.
- Payment is deferred: no payment handling, deposit collection or deposit-paid tracking in the current scope.
- Staff admin view: authorised staff view and edit requests (dishes, quantities, guests, notes) with totals recalculated.
- Staff sign-in (user, 16 Nov 2026): staff use the account they already have in the company's attendance system; only the Event department and Admin may sign in to the staff view. Not yet known: which attendance system it is, whether it offers single sign-on (OIDC/SAML/OAuth) or only a staff list export, and how department is recorded. Until that is confirmed, the backend must not assume an integration exists (BACKEND.md Q10).
- Staff view screens (user, 16 Nov 2026): prototype them now with fake sample data and no backend, so the user, supervisor and company can agree what staff need (replacing the Excel sheet) before step 2 connects them to Supabase.
- Staff view address (user, 16 Nov 2026): the staff view must not be reachable or discoverable from the customer site. It will be a separate site on its own address: a separate Vercel project from the same GitHub repository during preview, and a company sub-domain (e.g. staff.<company-domain>) at go-live if the company agrees. See BACKEND.md S25.
- Prices should sync from the restaurant's nfy-hub system (already connected to Zeoniq), subject to access arranged via the supervisor. No access exists yet.
- Company confirmed (13 Nov 2026, via user): this app links to the company's Vercel system, which is already linked to Zeoniq; the menu is to auto-update live as Odaring does today. The app does not replace Odaring; it is separate, for preorders only, passed to customers like a Google Form in app form. The current menu is a dated snapshot until that link exists. Which Zeoniq items are preorderable, and how the Vercel link is accessed (API, owner), are not yet known.
- The Vercel/Zeoniq link was built by the head manager; API key access is unknown. Decision (user, 13 Nov 2026): build this system fully standalone with its own menu data now, and connect the API only at go-live. Store Zeoniq item codes with dishes so that switch is a mapping, not a rebuild.
- Current preorder process (user, 13 Nov 2026): staff send the customer an Odaring menu link (contents change daily); the customer reads it and types their order into the WhatsApp chat.

## Implemented frontend (unchanged)

1. Visit details: Nifayyi outlets only; outlet/date/arrival/guests. Malaysia timezone, noon–11 PM inclusive, 15-minute choices, AM/PM, positive whole guests. Dine-in or takeaway choice added (FE-061); Theater room choice with capacity limit (FE-063); no availability yet.
2. Preorder: outlet-specific snapshot menus, search/category groups, image detail popups, required and nested customisations, quantities and calculated basket. No card add controls. Chef Recommendation browse section removed. Warn before outlet change clears basket.
3. Review: name, validated phone, optional auto-growing special requests; no email. Configured dishes and subtotal; optional RM150 equipment bundle only; SST and dine-in service charge shown on the menu subtotal (FE-061); Theater minimum spend (guidance) and deposit shown, extras selectable (FE-063). Copy currently says submission is a request, not a confirmation — must change once the backend enforces availability.

Submission is disabled without a real backend endpoint. No reference/success is fabricated. Reload clears React state; no customer data is persisted.

## Data and integration

142 Kafe and 183 Theater source records/photos imported; 324 of 325 Odaring mappings verified; SET JIMAT WESTERN (2 pax) since replaced by the two free-drink sets (FE-109). Seloka menu data imported 13 Nov 2026 (Meru from Odaring, Station 18 Zeoniq-only draft) but no Seloka website view is built yet. Each brand's menus are kept in separate files and never combined (user decision, 16 Nov 2026): the Nifayyi site cannot load Seloka menus. Snapshot data does not auto-sync; nfy-hub/Zeoniq integration not yet available. See customer-view/src/data/README.md.

PostgreSQL is selected. Backend: Supabase (Postgres, staff Auth, Row Level Security); the frontend is hosted on Vercel (user, 13 Nov 2026). Schema, server logic placement and credentials are not yet built; draft plan in tmp/overnight-2026-11-13/06-backend-plan-supabase.md. Prices, charges, availability and request contents must be validated/recalculated on a trusted server.

## Next milestone / unresolved

Focus: customer submits an order, server validates/reprices and saves it atomically with room-availability check, staff view and edit in a protected admin view.

To confirm: whether dish time windows shown on Odaring apply to preorders (e.g. SET JIMAT LOKAL: Mon-Fri 12:00-18:00, 26 Oct to 31 Dec 2026; not enforced by the site), whether weekend rates are Sat/Sun only (assumed), maximum extra hours, real room photos, Station 18 menu, gap between events, whether minimum spend/deposit apply to takeaway, whether charges apply to extras, nfy-hub access, staff roles, cancellation terms, real internship end date. Preserve original branding and the incremental React/TypeScript/CSS learning workflow.

- Entry route (user, 12 Nov 2026): customers first message the outlet on WhatsApp, and staff reply with the link to this website. So the site does not show a "WhatsApp us" fallback. Likely implication (not measured): most visitors open it on a phone; WhatsApp hands links to the phone's own browser (Chrome or Safari), not an in-app browser.
