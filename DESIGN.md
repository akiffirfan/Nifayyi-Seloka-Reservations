# Restaurant website design — current decisions

Updated: 5 November 2026 (Asia/Kuala_Lumpur). Ordinary project documentation; current user decisions govern. External design skills are allowed as advisory reviews (11 Nov 2026).

## Identity

Only Nifayyi Warung Kafe and Warung Theater @ Cathay. Same white/light-grey/charcoal palette; distinct own outlet photo/name/copy. Serai, OpenHouse and Bijan inform clear outlets and hospitality; De.Wan/Inline informs progression. Use authentic authorised assets, original composition, rounded cards/fields, soft elevation, readable text and visible focus.

The active .nifayyi CSS variables override generic .brand-site defaults: paper #F1F1F1, surface #FFFFFF, ink #232323, muted #555555 (darkened from #606060 for contrast, user-approved 12 Nov 2026), accent/forward action #303030. Do not mistake the generic green variables for the active outlet palette. Two typefaces only: RestaurantDisplay (Gelasio, self-hosted) for headings; Segoe UI for all other text, falling back to Roboto on Android and then Arial, so phones show Google's standard font instead of the phone maker's own (17 Nov 2026). See source and ASSET_SOURCES.md for exact assets.

Front page and outlet pages (user, 17 Nov 2026, FE-146, revised by FE-147 at the user's request): the front page header shows only the plain NIFAYYI wordmark (the full logo is Warung Kafe's), the heading "Make a reservation" and "Choose a restaurant to book your visit and preorder your dishes." Two cards: photo on top, white panel below with the outlet logo (left) and area badge (right), name, one factual line and a charcoal "Reserve here" button; logos are never placed on the photo. Two columns on desktop, stacked on phones. Each outlet page shows that outlet's own logo in the header (Kafe: the black NIFAYYI "Kafe & Warung" mark; Theater: the green TWT mark), linking back to the front page. Both outlet logos look equally large everywhere: trimmed of empty margins and given the same area, not the same height (Kafe 52px / Theater 64px tall on desktop, 44 / 54 on phones). Same palette and type as the rest of the site: the front-page heading and intro reuse the booking pages' h1 and intro styles (FE-148), and the header logo, headings and content share one 4% left edge on every page.

## Flow and responsive controls

- Visit details ? Preorder directly ? Review & Submit Request. Charcoal forward CTAs with white text. All steps retain expanded Your visit details at bottom, no disclosure toggle; editing preserves drafts.
- Arrival uses custom clock-style popup, noon–11 PM quarter-hours and explicit AM/PM; no current-minute default. (11 Nov 2026: user rejected the redesigned picker and native select; original restored, with only the hover-hides-selection bug fixed.)
- Preorder: Search, then an Odaring-style sticky category bar (11 Nov 2026, user request): horizontal tabs scroll to each section, the tab in view is highlighted with an underline while scrolling, and a chevron opens the full category list. The old Category dropdown filter is removed; prominent section headings; compact two-column mobile cards. Chef Recommendation and all its browse cards are removed. Cards show photo/name/price/status; no front-card steppers/add/Choose options buttons. Photo opens details. Basket retains quantities and Back to top. A sticky order bar at the bottom of the preorder step shows item count and subtotal (jumps to the basket) and the Continue to Review button, so customers never scroll to the end to proceed (11 Nov 2026).
- Dish dialog: X at top right, full-width natural-height original image with contain, source descriptions and required/optional/nested selections, sticky charcoal Add footer. Mobile fullscreen; hidden scrollbar with scrolling enabled. FE-047 image height caps were explicitly reverted; do not reintroduce them without request.
- Card-only framing is separate from popup: 138 reviewed profiles for drink whitespace/centres, separate Nasi Putih plate-edge crops, portrait gelato contain at 0.94 scale, mixed grill at 0.9. Do not apply card transforms to popup images. Original photos unchanged; cropping already present in originals cannot be recovered through CSS.
- Review: name + strict formatted phone; no email and no e.g. placeholders. Special requests textarea grows/shrinks with text, no resize handle. At end of review, optional microphone/projector/white-screen package RM150, unchecked by default; item subtotal/equipment/request total are distinct. Disconnected Submit disabled with honest notice.

## Quality and evidence

Target touch-friendly 44px controls, labelled errors, visible focus, long-name wrapping, readable 16px inputs and no small-screen overflow. Preserve keyboard access with hidden scrollbars. Earlier representative desktop/390 px browser checks exist, but recent final modifications require recheck. Do not call full accessibility, all-photo or independent visual acceptance complete. Review evidence/limitations in docs/agents/qa-review.md.

Rules added 17 Nov 2026 (user-approved, from a check against Anthropic's frontend-design guidance):
- When a required field is missing (step 1, step 3, or Continue on step 2 sending the customer back to step 1), the page scrolls that field to the middle of the screen and focuses it, on phones and desktop (FE-128).
- Step intros run as one line where the panel is wide enough and also show on phones (17 Nov 2026; reverses FE-108's hiding of the step 2 intro).
- Visit strip facts keep their · separators for clarity (user, 17 Nov 2026, FE-139).
- No template tells on step 2 (FE-129): no small label above the menu heading, no visible item count, menu categories in title case (dish names stay as the restaurant writes them), one way to open the basket on phones (the bottom bar; the extra "Your preorder" pill is removed).
- Second checks follow Odaring's cart (FE-140, user 17 Nov 2026, replaces FE-137's dialog and Undo bar): minus at 1 on a basket line turns that line's stepper into small Cancel / Remove pills; a bin in the basket heading clears all dishes after a sheet (grey icon circle, one question, full-width Remove all, Cancel under it); changing restaurant with dishes in the basket uses the same sheet ("Change restaurant" / Cancel). Pressing Update on a dish already in the basket, when its options, quantity or note changed, uses the same sheet ("Update dish" / Cancel, with the new quantity and total). Changing date, time, guests or room keeps every dish in the basket; only changing restaurant clears it (user, 17 Nov 2026, FE-141). The sheet slides up from the bottom on phones and is a centred card on desktop. Reloading or leaving with dishes in the basket triggers the browser's leave warning. Quantities, options and editing visit details are not confirmed.
- Error and empty-state messages say what went wrong and how to fix it, in plain words, without apologising (e.g. "Choose a date at least 3 days ahead", not "Invalid date").
- Respect the reduced-motion setting: when the device asks for less motion, scrolling jumps instead of gliding and nothing animates for decoration. Motion is only used to show what changed after a tap.

No marketing copy, price/availability guarantee, tax/deposit rule, or false confirmed-reservation claim should be inferred from restaurant references.

## Reference sources

Study [Serai Group](https://seraigroup.com.my/), [OpenHouse](https://www.openhouse.my/) and [Bijan](https://www.bijanrestaurant.com.my/) for outlet clarity and Malaysian hospitality; [De.Wan](https://dewan.space/) and [Inline](https://inline.app/) inform action hierarchy and progression. References are inspiration, not verified widget specifications or business rules. Inspect relevant live desktop/mobile screens before making new detailed visual claims. Derive original palettes/compositions; do not copy reference logos, exact colours or photography. Existing Nifayyi assets and provenance are recorded in [ASSET_SOURCES.md](customer-view/ASSET_SOURCES.md).

## Session 3 UI decisions (12 Nov 2026, user-approved; detail in docs/agents/frontend.md FE-068 to FE-078)

- Basket (user-approved 17 Nov 2026, FE-124, replaces "Basket retains Back to top" and the order bar's jump to the basket): below 1024px the basket is its own full screen (Odaring mobile), opened from the bottom order bar or the "Your preorder" pill, with a back arrow (the phone's Back button also closes it), the lines, the menu subtotal and Continue to Review. From 1024px step 2 shows a slim photo banner and the basket as a sticky right-hand panel beside the menu (Odaring desktop); the bottom order bar is phone/tablet only. The order bar shows the subtotal in bold and "View N items" under it. Whole menu cards open the dish and shade when pressed.
- Steps 1-3 share one system: grey tint cards with serif titles; one white pill for secondary actions (Edit, Back to top, Add dishes); one selected look (accent border and ring on white); one stepper style; one primary button.
- Step 1: arrival time as hour chips (Afternoon/Evening) then quarter-hour chips; guests stepper; red * on required fields; no visit summary card.
- Step 2: compact visit strip (restaurant, then details) with Edit at the top; preorder pill with count and smooth scroll; one-line order bar ("Review" on phones).
- Step 3 order: visit strip, preorder, room, optional add-ons, estimated cost, contact details, submit. Minimum-spend shortfall is a highlighted note with Add dishes.
- Phone numbers display in local Malaysian form (012-345 6789) and are stored in international form.
- Removed: header "Plan your visit", hero "A place at our table" link, page footer. Phone hero shrinks to a slim banner on steps 2-3. Monochrome palette kept to match nifayyi.com.

