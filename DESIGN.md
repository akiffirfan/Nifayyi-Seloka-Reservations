# Restaurant website design — current decisions

Updated: 5 November 2026 (Asia/Kuala_Lumpur). Ordinary project documentation; current user decisions govern. External design skills are allowed as advisory reviews (11 Nov 2026).

## Identity

Only Nifayyi Warung Kafe and Warung Theater @ Cathay. Same white/light-grey/charcoal palette; distinct own outlet photo/name/copy. Serai, OpenHouse and Bijan inform clear outlets and hospitality; De.Wan/Inline informs progression. Use authentic authorised assets, original composition, rounded cards/fields, soft elevation, readable text and visible focus.

The active .nifayyi CSS variables override generic .brand-site defaults: paper #F1F1F1, surface #FFFFFF, ink #232323, muted #555555 (darkened from #606060 for contrast, user-approved 12 Nov 2026), accent/forward action #303030. Do not mistake the generic green variables for the active outlet palette. RestaurantDisplay is the self-hosted headline font; Segoe UI/Arial functional text. See source and ASSET_SOURCES.md for exact assets.

## Flow and responsive controls

- Visit details ? Preorder directly ? Review & Submit Request. Charcoal forward CTAs with white text. All steps retain expanded Your visit details at bottom, no disclosure toggle; editing preserves drafts.
- Arrival uses custom clock-style popup, noon–11 PM quarter-hours and explicit AM/PM; no current-minute default. (11 Nov 2026: user rejected the redesigned picker and native select; original restored, with only the hover-hides-selection bug fixed.)
- Preorder: Search, then an Odaring-style sticky category bar (11 Nov 2026, user request): horizontal tabs scroll to each section, the tab in view is highlighted with an underline while scrolling, and a chevron opens the full category list. The old Category dropdown filter is removed; prominent section headings; compact two-column mobile cards. Chef Recommendation and all its browse cards are removed. Cards show photo/name/price/status; no front-card steppers/add/Choose options buttons. Photo opens details. Basket retains quantities and Back to top. A sticky order bar at the bottom of the preorder step shows item count and subtotal (jumps to the basket) and the Continue to Review button, so customers never scroll to the end to proceed (11 Nov 2026).
- Dish dialog: X at top right, full-width natural-height original image with contain, source descriptions and required/optional/nested selections, sticky charcoal Add footer. Mobile fullscreen; hidden scrollbar with scrolling enabled. FE-047 image height caps were explicitly reverted; do not reintroduce them without request.
- Card-only framing is separate from popup: 138 reviewed profiles for drink whitespace/centres, separate Nasi Putih plate-edge crops, portrait gelato contain at 0.94 scale, mixed grill at 0.9. Do not apply card transforms to popup images. Original photos unchanged; cropping already present in originals cannot be recovered through CSS.
- Review: name + strict formatted phone; no email and no e.g. placeholders. Special requests textarea grows/shrinks with text, no resize handle. At end of review, optional microphone/projector/white-screen package RM150, unchecked by default; item subtotal/equipment/request total are distinct. Disconnected Submit disabled with honest notice.

## Quality and evidence

Target touch-friendly 44px controls, labelled errors, visible focus, long-name wrapping, readable 16px inputs and no small-screen overflow. Preserve keyboard access with hidden scrollbars. Earlier representative desktop/390 px browser checks exist, but recent final modifications require recheck. Do not call full accessibility, all-photo or independent visual acceptance complete. Review evidence/limitations in docs/agents/qa-review.md.

No marketing copy, price/availability guarantee, tax/deposit rule, or false confirmed-reservation claim should be inferred from restaurant references.

## Reference sources

Study [Serai Group](https://seraigroup.com.my/), [OpenHouse](https://www.openhouse.my/) and [Bijan](https://www.bijanrestaurant.com.my/) for outlet clarity and Malaysian hospitality; [De.Wan](https://dewan.space/) and [Inline](https://inline.app/) inform action hierarchy and progression. References are inspiration, not verified widget specifications or business rules. Inspect relevant live desktop/mobile screens before making new detailed visual claims. Derive original palettes/compositions; do not copy reference logos, exact colours or photography. Existing Nifayyi assets and provenance are recorded in [ASSET_SOURCES.md](customer-view/ASSET_SOURCES.md).

## Session 3 UI decisions (12 Nov 2026, user-approved; detail in docs/agents/frontend.md FE-068 to FE-078)

- Steps 1-3 share one system: grey tint cards with serif titles; one white pill for secondary actions (Edit, Back to top, Add dishes); one selected look (accent border and ring on white); one stepper style; one primary button.
- Step 1: arrival time as hour chips (Afternoon/Evening) then quarter-hour chips; guests stepper; red * on required fields; no visit summary card.
- Step 2: compact visit strip (restaurant, then details) with Edit at the top; preorder pill with count and smooth scroll; one-line order bar ("Review" on phones).
- Step 3 order: visit strip, preorder, room, optional add-ons, estimated cost, contact details, submit. Minimum-spend shortfall is a highlighted note with Add dishes.
- Phone numbers display in local Malaysian form (012-345 6789) and are stored in international form.
- Removed: header "Plan your visit", hero "A place at our table" link, page footer. Phone hero shrinks to a slim banner on steps 2-3. Monochrome palette kept to match nifayyi.com.

