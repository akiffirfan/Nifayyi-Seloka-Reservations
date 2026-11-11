# Frontend agent progress

Current handoff: 5 November 2026 (Asia/Kuala_Lumpur). Prepared by the primary agent at the user's explicit request to update all relevant role records; this is documentation on the role owner's behalf, not a new delegated or independent review.

## Current implementation map / resume here

- App.tsx: step1/2/3 navigation; parent-held visit, basket, contact and equipment selection. Editing preserves drafts; outlet change warns before clearing incompatible basket. Refresh resets state.
- visit.ts / ArrivalTime.tsx: Malaysia validation, noon–11 PM inclusive, quarter-hours, AM/PM; custom hour/minute popup, no current-minute default, past same-day slots excluded, scrollbar hidden but scrolling retained.
- Preorder.tsx: category then search, large category headings, compact two-column mobile cards, photo opens details. No front-card add/stepper buttons. Basket has steppers and Back to top. Chef Recommendation section AND its 15 cards are hidden; regular-category copies remain, source/existing basket data is retained. Do not restore FE-036/037's earlier intermediate behaviour.
- menu.ts / options.ts / OptionGroups.tsx: isolated outlet menus, recursive required/optional options, nested quantities, fixed bundle units and variations, integer-sen pricing and distinct configured basket lines.
- Review.tsx / request.ts / phone.ts: full configured review; name + phone only, optional auto-growing notes, no e.g. placeholders. libphonenumber-js/max validates/formats local MY and explicit international numbers; payload stores canonical +countrycode digits. No email field/payload. Submit disabled until real endpoint; never simulate a receipt.
- Equipment: request.ts equipmentPackage is RM150 for microphone/projector/white screen together, once per request. App preserves optional selection, Review shows separate add-on and request total.
- data/menu.json: 142 Kafe +183 Theater records and own local photos. data/menu-options.json maps141/142 Kafe and 183/183 Theater using captured public Odaring data. Kafe SET JIMAT WESTERN (2 pax) remains unverified/blocked. Source unavailable flags retained; no live availability or automatic sync.
- photo-framing.ts / data/photo-framing.json / tools/audit-photo-framing.py: 138 card-only profiles. Final portrait gelato uses contain with 0.94 scale, mixed grill Theater70 scale0.9, separate rice profiles avoid plate corners. Drinks have bounded per-image centring/zoom. Popup images use original full-width natural-height contain; FE-047 viewport height caps were explicitly REVERTED by FE-048. Popup and clock scrollbars hidden while scrolling works.

Validation results and outstanding rendered checks are owned by [QA/review](qa-review.md). Commands and API boundaries are in [the application guide](../../customer-view/README.md). No new coding assignment is in progress.

## FE-060 - Odaring-style category scrolling

11 Nov 2026 (Malaysia), primary agent, ready for review. User asked for the menu category scrolling seen on the Warung Theater Odaring page. Added src/CategoryBar.tsx (sticky tabs, click to scroll, scroll-spy highlight, auto-centred active tab, chevron list closing on Escape/outside click, reduced-motion respected); Preorder.tsx drops the Category dropdown filter and uses the bar; Back to top now targets search; styles.css adds bar styles. Checks: typecheck passed, 32/32 unit tests passed. Not checked in a browser (no automation available); desktop and 390 px visual/keyboard checks outstanding.

## FE-061 - dine-in or takeaway on visit details

11 Nov 2026 (Malaysia), primary agent, ready for review. User asked for the proposal's dine-in/takeaway option on step 1. Visit now has required orderType; step 1 shows two radio cards; time label becomes Collection time for takeaway; summary shows Order type. Review shows SST 6% (both) and service charge 6% (dine-in only) on the menu subtotal, with Estimated total; payload adds orderType, sstSen, serviceChargeSen. Charges on the equipment extra are excluded (unconfirmed). Rooms, availability, minimum spend and deposit not added. Files: visit.ts, App.tsx, Review.tsx, request.ts, styles.css, tests (brands, booking-times, request, visit). Checks: typecheck, build, 33/33 tests passed. Not checked in a browser.

## FE-062 - order-type emoji and 3-day minimum

11 Nov 2026 (Malaysia), primary agent, ready for review. Order-type cards use Lucide icons (Utensils for dine-in, ShoppingBag for takeaway; lucide-react 1.62.0 pinned, ISC licence) after the user rejected emoji. User rule: no same-day preorder; visit date must be at least 3 days ahead in Malaysia time (minDaysAhead, earliestBookingDate in visit.ts); date input has min, no times offered before then, clear error. Removed now-unreachable same-day elapsed-time check. Tests updated for the rule. Checks: typecheck, build, 33/33 tests passed. Not checked in a browser.

## FE-063 - Warung Theater rooms, minimum spend, deposit and extras

11 Nov 2026 (Malaysia), primary agent, ready for review. Source: user's Event Package posters (PRODUCT.md). New src/rooms.ts (Private Room 25 pax, Dining Hall 60 pax, 3 h, weekday/weekend min spend and deposit, AV extras RM50/RM100/RM150, extra hour RM100). Step 1: room cards appear for dine-in at Theater (required; guests capped by capacity); summary shows Room. Review: room terms, minimum-spend progress (guidance, not a block), deposit paid separately, equipment radio + extra-hours stepper (replaces old single RM150 package; only for room bookings); totals include extras. Payload adds room terms and extrasSen. Assumptions: weekend = Sat/Sun; extra-hours UI cap 6. No room photos available (official page has none; poster background is unlabelled), so cards show Lucide icons with an image slot. Checks: typecheck, build, 36/36 tests. Not checked in a browser.

## FE-064 - room photos and gallery viewer

11 Nov 2026 (Malaysia), primary agent, ready for review. User supplied room photos and asked for a click-to-view gallery. Card covers: private-room.jpg, dining-hall.jpg. New src/RoomGallery.tsx: modal dialog with arrows, keyboard left/right/Esc, swipe, thumbnail strip, captions, backdrop click closes, full-screen on phones. Room card restructured: photo is its own button (opens gallery, shows photo count), the rest is the radio label with a Selected/Select this room tag. Correction (user): the six 15.54.x photos were Section S, not the Dining Hall; removed, Dining Hall gallery is now the 5 upstairs photos with a new cover. Checks: typecheck, build, 36/36 tests. Not checked in a browser.

## FE-065 - sticky order bar on preorder step

11 Nov 2026 (Malaysia), primary agent, ready for review. User found scrolling to the bottom to continue tiring. The bottom Continue button became a sticky bar (bottom of the panel, same charcoal primary button): item count and subtotal (links to the basket section) plus Continue to Review, visible while browsing the menu. Files: App.tsx, styles.css. Checks: typecheck, build, tests pass. Not checked in a browser.

## Historical task evidence

[Preserved frontend record](../archive/2026-11-05-before-cleanup/docs/agents/frontend.md). Consult by task ID when needed. Archived TODOs are not current assignments.
