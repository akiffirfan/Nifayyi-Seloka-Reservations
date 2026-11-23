# Frontend agent progress

Current handoff: 23 November 2026 (Asia/Kuala_Lumpur), session 14 (FE-227 to FE-232, uncommitted). Earlier note, 18 Nov: This file holds the implementation map and the current session's tasks only (session 10: FE-192 to FE-210, all committed and pushed at session close; final checks: build, staff build, 53 tests pass). Session 9 and earlier were committed (FE-155 to FE-191 as fff9ed8, FE-192 as 25a27c1) and their evidence moved to [history/frontend-history.md](history/frontend-history.md) on 18 Nov 2026. Prepared by the primary agent; developer checks only, not an independent review.

## Current implementation map / resume here

Updated 23 Nov 2026 (session 14). Older task evidence (FE-001 to FE-191) is in [history/frontend-history.md](history/frontend-history.md); open it only to answer a specific question.

- main.tsx: `/` front page (OutletChooser.tsx), `/warung-kafe` and `/warung-theater` render App for one outlet (FE-146); vercel.json rewrites those paths. Each step is a history entry; a guard entry gives the leave sheet on phone Back with dishes (FE-151, FE-154). DatePicker.tsx is the own calendar (FE-153); scroll-lock.ts locks the page under sheets (FE-156).
- App.tsx: steps 1-3; parent-held visit, basket, contact, extras. Step 1: room/section cards (Theater; RoomGallery.tsx), date, guests (from 15), ArrivalTime.tsx (hour / minute / AM-PM sheet, any minute, FE-171/FE-177); Continue to Preorder is grey until valid (FE-192). Refresh resets state.
- visit.ts: Malaysia dates, 3 days ahead, 15-guest minimum, soft room capacity notes; chargesOn = 6% SST + 6% service charge on menu subtotal + extras.
- Preorder.tsx / CategoryBar.tsx: sticky outlet bar with search and category tabs; menu cards with a round + on the photo (FE-201): plain dishes add at once and show bin/− · count · +, dishes with options open the pop-up, − takes one off the last-added line (FE-202, FE-203). Basket (desktop panel, phone screen) with Odaring-style choice rows (ChoiceLines.tsx, FE-197) and a "Remove this dish?" row at 1 (FE-196).
- Dish pop-up: OptionGroups.tsx (radio / tick boxes, Grab-style badges, − 1 + only for one-item quantity groups such as sharing glass, FE-193; tick drawn like Grab, FE-200); Add grey until complete (FE-185).
- menu.ts / options.ts: outlet menus, recursive options, integer-sen prices, basket keys `id[::choices][::note]`; evaluateChoices returns `summary` (text sent to staff) and `parts` (display rows).
- Review.tsx / request.ts / phone.ts: same choice rows (FE-198), name + phone, notes; Submit disabled until a real endpoint; never simulate a receipt.
- rooms.ts: Theater Private Room 25 (30 on request), Dining Hall 40-60, one main dining area per outlet (Theater RM300 deposit, Kafe none, no minimum spend); weekday/weekend minimum spend and deposit; AV extras and extra hours.
- staff/: prototype with sample data. Logic in staff-logic.ts, busy-days.ts, edit-request.ts; screens RequestList, RequestDetail, BusyDays, EditRequest. StaffApp numbers history entries for the unsaved-changes guard: use popstate, not hashchange.
- data/: menu.json (142 Kafe, 183 Theater), menu-options.json (captured Odaring options), photo-framing.json. Data rules: [customer-view/src/data/README.md](../../customer-view/src/data/README.md).

Commands and API boundaries: [application guide](../../customer-view/README.md). QA evidence: [qa-review.md](qa-review.md).

## FE-227 to FE-232 - staff prototype (session 14, done; awaiting user review)

23 Nov 2026 (Malaysia), owner primary agent. Fake data only; customer site unchanged; not committed.

- FE-227 busy-day view, done. Accept: per day and per outlet bookings, arrival times, guests and plates/items; cancelled not counted; pending distinguishable; no capacity or clash rule.
- FE-229 seating and sample data, done. Accept: no "Room:" label for the main dining area; samples follow the 20 Nov rules (main dining at both outlets, confirmed at once, Dining Hall from 40).
- FE-231 skip link sent signed-in staff to sign-in (reproduced in Chrome; severity high, accessibility), verified.
- FE-232 staff adjust minimum spend and deposit for event rooms (PRODUCT.md 10 Nov), done.
- FE-228 staff add equipment to main dining bookings, done. Accept: Warung Theater only, totals recalculated, audit entry, no section recorded.
- FE-230 staff edit quantities, guests and notes, done. Accept: stored unit prices kept, totals recalculated, audit entry without customer text. Anything needing an undecided rule is left out.
- Files: src/staff busy-days.ts and BusyDays.tsx, edit-request.ts and EditRequest.tsx (new); StaffApp, RequestList, RequestDetail, SignIn, staff-logic, sample-data, format, staff.css; tests/staff.test.mjs; customer-view/README.md.
- Checks by the developer, headless Chrome only: on the final tree typecheck, both builds and 69 tests PASS; 284 staff browser checks PASS (suites in the session scratchpad, not in the repo). FE-226 follow-up: success screen PASS for 5 outlet/room/width cases against a local fake endpoint (test build outside the repo, no real submission); customer sweep 21 page/width cases PASS.

## FE-239 - staff may enter any number of guests (session 14, done)

23 Nov 2026 (Malaysia), primary agent. User: staff are admins, so the editor accepts any whole number of guests from 1 (edit-request.ts; 9999 stays as a typo guard). Check: typecheck, staff tests. Committed with session 14.

## FE-234 to FE-238 - user decisions of 23 Nov (session 14, done)

23 Nov 2026 (Malaysia), primary agent. Decisions in PRODUCT.md "Decided rules (user, 23 Nov 2026)". FE-234: review-step note removed (Review.tsx, styles.css). FE-235: Dining Hall 40 is a recommendation; choosing it fills 40, lowering it shows nothing (a grey note was removed at the user's request the same day; App.tsx, visit.ts, rooms.ts; staff edit-request.ts checks only 15). FE-236: staff equipment is one choice (radio, "No equipment" first). FE-237: busy-day note no longer explains items. FE-238: one outlet per account: two sample accounts on the sign-in screen, the app filters every screen to the account's outlet, another outlet's reference shows "Request not found", no outlet filter or column. Checks: typecheck, 69 tests, both builds; customer decisions 13 browser checks with a local fake endpoint (Dining Hall 22 guests submitted); staff suites on the dev server, all PASS (e2e 116, regression 29, history 13, RV-04 13, RV-05 4, accessibility 97 + 12, double-click 2). Not independently reviewed. Not committed.

## FE-233 - staff dev server showed a blank page (session 14, done)

23 Nov 2026 (Malaysia), primary agent. User found `npm run dev:staff` blank. Cause (since FE-114, 16 Nov): the dev server sent the staff Content Security Policy, which blocks Vite's inline React refresh script ("@vitejs/plugin-react can't detect preamble") and inline dev styles. Session 14 had tested only the built preview, so it was missed. vite.staff.config.ts: dev sends every staff header except the CSP; preview keeps the full policy. Checks: dev page renders with no console errors; all 284 staff browser checks PASS on the dev server (React StrictMode); preview still sends the CSP and renders. Not committed.

## FE-226 - booking summary on the success screen (session 13, done)

20 Nov 2026 (Malaysia), primary agent. User: after submitting, show the whole reservation so the customer can recheck it (no receipt). `Review.tsx` success screen adds "Your booking" (outlet, date, arrival time, guests, seating, room time and rate for event rooms, name, phone, notes) and "Your preorder" (lines, subtotal, SST, service charge, extras, estimated total; minimum spend and deposit for event rooms). New `outletName` prop from `App.tsx`; `.received-summary` styles. Check: typecheck, 53 tests. Not browser-checked: the success screen needs a real submission endpoint. Not committed.

## FE-225 - success screen by booking type (session 13, done)

20 Nov 2026 (Malaysia), primary agent. User's supervisor: main dining area bookings are confirmed at once, rooms stay pending; sections are not recorded. `Review.tsx` success screen: main dining area "Booking confirmed" + reference + "To change or cancel, WhatsApp us with this reference."; event rooms "Request sent" + reference + "Our staff will WhatsApp you to confirm the room. ...". Check: typecheck. Not browser-checked (needs a submission endpoint). Not committed.

## FE-224 - no main dining area card on the review step (session 13, done)

20 Nov 2026 (Malaysia), primary agent. User: remove the review card (Deposit RM 300 and the payment line) for the main dining area; staff tell customers about the deposit when they ask about payment. `Review.tsx` shows the room card only for event rooms (`room.kind !== 'main'`). The RM300 stays in `rooms.ts` and in the request payload for staff. Check: typecheck, tests. Not committed.

## FE-223 - sheet headings in the normal font (session 13, done)

20 Nov 2026 (Malaysia), primary agent. User disliked the serif on the date picker month and the "Arrival time" sheet heading. `styles.css` `.date-sheet-head h2`: `font-family: inherit`, 18px, weight 600 (was the serif display font, 21px). Check: `npm run build`. Not committed.

## FE-222 - plain success screen; checks for FE-216 to FE-222 (session 13, done)

20 Nov 2026 (Malaysia), primary agent. User: no AI-style wording, no booking link. `Review.tsx` success screen now reads "Request sent", "Your reference is NF-XXXX.", "Our staff will WhatsApp you to confirm. To change or cancel, WhatsApp us with this reference." (item-count line and "not a confirmed reservation" removed). Warung Theater intro now "Choose a room or area, ...". `rooms.ts` weekend comment updated (Sat/Sun confirmed). Unit tests updated for the main dining area cards (brands, request, rooms). Checks: `npm run typecheck` PASS; `npm test` **53 pass, 0 fail**; `npm run build` and `npm run build:staff` PASS; headless Chrome on the built preview at 500 px (Chrome's headless window does not go narrower; the 390 px shot only cropped): Warung Kafe shows the "Seating" legend with the main dining area card chosen, Warung Theater shows Private Room, Dining Hall and the photo-less main dining area card. Not checked in a browser: the review step and the success screen (needs a submission endpoint). Not committed.

## FE-221 - no equipment or filler sentence for the main dining area (session 13, done)

20 Nov 2026 (Malaysia), primary agent. User: equipment for Section S is staff's job in the staff view, and the review line "Downstairs. Staff will choose a section for you. From 15 guests, no time limit." is filler. `rooms.ts`: Theater main dining `equipment: false`, features "à la carte menu" only, note "Staff will choose a section for you." ("Downstairs." dropped; the group title says it). `Review.tsx`: no sentence for the main dining area, the room card is left out when it has nothing to show (Warung Kafe), Section S note removed; no Extras card there. Check: `npm run typecheck`. Not browser-checked. Not committed.

## FE-220 - no photo on the main dining area card (session 13, done)

20 Nov 2026 (Malaysia), primary agent. User: the Section S photos on the Warung Theater main dining area card could confuse customers. `rooms.ts` drops `sectionSPhotos` and gives the card `gallery: []`, so it is text only like Warung Kafe's; the photo files stay in `public/rooms` (ASSET_SOURCES.md unchanged). Check: `npm run typecheck`. Not browser-checked. Not committed.

## FE-218 / FE-219 - one main dining area card (done); event-room 8:00 PM limit (removed) (session 13)

20 Nov 2026 (Malaysia), primary agent. User's supervisor's answers (PRODUCT.md "Decided rules (user's supervisor, via the user, 20 Nov 2026 ...)", DESIGN.md "Main dining area card"). FE-218: `rooms.ts` replaces Sections A, C and S with one `kind: 'main'` card per outlet (`theater-main-dining`: RM300 deposit, equipment, Section S photos; `kafe-main-dining`: no deposit stated, no equipment), new optional `note`. `App.tsx`: a single card is chosen on load (legend "Seating", no group title); `.room-note` style. `Review.tsx`: card note in the room line, minimum spend/deposit lines only when above zero, Section S equipment note. Theater front-page blurb now "Book an event room or the main dining area ...". FE-219: an 8:00 PM latest arrival for event rooms was added, then removed the same day at the user's request ("they should be able to"); `visit.ts` and `App.tsx` are back to 12:00 PM to 11:00 PM for every card (only the room error wording changed: "Choose where you would like to sit."). Check: `npm run typecheck` passed. Not browser-checked, no build. Follow-ups: backend seed and `tools/build-nifayyi-seed.ts` on `feat/backend-step-1b` still use the three section rows (replace with main dining rows); staff prototype labels the main dining area "Room:". Not committed.

## FE-217 - note cut inside an emoji no longer breaks Add (session 13, done)

20 Nov 2026 (Malaysia), primary agent, from QA-023-I7. `changeQuantity` in `customer-view/src/menu.ts` cut notes at 200 UTF-16 units, which can leave half an emoji; `encodeURIComponent` then threw and Add silently did nothing. The cut now drops a trailing lone high surrogate. Check: `npm run typecheck` passed. No unit test added; not browser-checked. Not committed.

## FE-216 - staff sign-in copy: own staff accounts (session 13)

20 Nov 2026 (Malaysia time), CO-066 follow-up to the user decision of 19 Nov 2026 (PRODUCT.md, proposal session: own staff accounts, roles Event/Admin/Manager, per-outlet access; nfy-hub attendance sign-in dropped). By a subagent of the primary agent, session 13. customer-view/src/staff/SignIn.tsx only: button "Sign in with your attendance account" became "Sign in with your staff account"; the note "Prototype: sign-in is not connected. Only Event department and Admin will have access." became "Use the staff account the restaurant gave you. You see requests for your outlets only. Prototype: sign-in is not connected."; the file's header comment now cites the 19 Nov rule. Layout and components unchanged; no other staff file mentioned attendance, nfy-hub or PIN. The intro line still names only Nifayyi's outlets (Seloka not built yet). Per-outlet scoping is not shown in the prototype (the Outlet filter lists all Nifayyi outlets); proposal only, not done: a sample signed-in account with assigned outlets would limit that filter and the list. Check: `npm run typecheck` (tsc --noEmit) passed with no errors. Not committed.

## FE-215 - step 1 scrolls to "Date and guests" after a room is tapped (session 11)

19 Nov 2026, user request (less confusing on phones). App.tsx: tapping or clicking a room or section card scrolls the "Date and guests" card to the top of the screen (smooth, instant with reduced motion). Not on arrow-key changes (keyboard users keep their place) and not when the card is already in the top quarter of the screen. Checks: typecheck; headless Chrome at 390 px on Warung Theater: a pointer tap on the Private Room moved the card from 1442 px to 362 px from the top (the card is last on the page, so the page cannot scroll further; the whole card and Continue are visible); ArrowDown to the Dining Hall did not jump. Not committed; it belongs on master, not the backend branch it was edited on.

## FE-214 - in-place menu moved to the `inline-menu` branch (session 11)

19 Nov 2026, user request: master keeps one version only (the pop-up); the in-place version lives on the git branch `inline-menu`, where it replaces the pop-up (no `?menu=inline` switch), and Vercel builds that branch as a preview link for the supervisor. On master the switch in App.tsx and the preorder-inline folder were removed. Security check on the way: the CSP in vercel.json no longer allows `cdn.evoloper.com` (used only by the option thumbnails removed in FE-213). FE-211/FE-212 below describe the prototype's development; their switch and folder no longer exist on master.

## FE-213 - no option thumbnails, both versions (session 11)

19 Nov 2026, user decision after asking for a verdict (agreed: too small to tell options apart, crowded the list, extra image loads; Grab / foodpanda rows are box, name, price). OptionGroups.tsx no longer renders option images, so the pop-up and in-place versions both lose them; the now-unused `.dish-option-row > img` and `:has(> img)` rules were removed from styles.css. Option image data in the menu files is kept. Checks: typecheck, 53 tests pass; headless Chrome at 390 px opened Kandar Kaw Kaw in both versions with plain rows, no overflow. Not committed. Recorded in DESIGN.md.

## FE-212 - in-place menu moved to its own folder (session 11)

19 Nov 2026, user request: keep the two versions apart. Preorder.tsx and styles.css restored to the committed version (git diff empty). The in-place version now lives in customer-view/src/preorder-inline/ (PreorderInline.tsx, preorder-inline.css); App.tsx loads it lazily only when the address has `?menu=inline`, for both outlets. Added: on phones the price sits under the dish name in the panel heading. Checks: typecheck, build (PreorderInline is its own 16 kB JS + 2 kB CSS chunk), 53 tests pass; headless Chrome at 390 px: Warung Theater and Warung Kafe with the flag opened a dish in place, Warung Theater without it opened the pop-up; no horizontal overflow. Not committed.

## FE-211 - dish opens in place, prototype (session 11)

19 Nov 2026, user request: a prototype to show the supervisor, who dislikes the dish pop-up. Turned on only by `?menu=inline` in the address; without it the pop-up works as before, and editing a basket line always uses the pop-up. Tapping a card or its + opens a full-width panel under that card's row (`grid-auto-flow: dense` keeps the row whole), with the name, live price, close X, description, options, a folded "Add a note to the restaurant", quantity and Add. One open at a time; tapping again, X or Escape closes it and returns focus to the card. Not a DESIGN.md decision yet. Checks: typecheck, 53 tests pass; headless Chrome at 390 px and 1366 px opened Golden Dip Bun in place with no horizontal overflow. Not committed. Status: ready for the user and the supervisor to review.

## FE-210 - grey card heading bands (session 10)

18 Nov 2026, user request after reverting the sage (step 3 looked like one plain page). Taste-skill "surface pairs": review card headings (Your preorder, room, equipment, Estimated cost, contact details) and the desktop basket heading get the light grey `--paper` band with dark text and rounded top corners; card bodies stay white. CSS only, no check run. Not committed.

## FE-209 - sage visit strip, trial (session 10)

18 Nov 2026, user request ("try it, I want to see it"). styles.css: `.restaurant-layout .visit-strip` sage background and border, white outlet name and facts (facts at 88% opacity), Edit button keeps its white pill. CSS only, no check run. Reverted the same day (see FE-207 / FE-208).

## FE-207 / FE-208 - sage heading bars, red destructive confirms (session 10)

18 Nov 2026, user requests. FE-207: first applied the swatch (#60695D) as heading text colour; the user meant the heading background, so it became a sage bar with white text on the desktop basket head, the phone basket screen head, and every review card heading (Your preorder, room, equipment, Estimated cost, contact details). FE-208 (agent recommendation the user accepted): red (`--error`) for the three confirms that remove or lose something: Remove all (ConfirmDialog `danger`), Remove in "Remove this dish?", Leave. Forward buttons stay black. Checks: typecheck; headless Chrome on the real app at 1280 px: basket head and review cards screenshotted. Phone basket screen not screenshotted. Then a taste-skill review (agent verdict: colour bars compete with the food photos, add heavy blocks, split the card style, are not either outlet's logo colour and weaken the red) and the user agreed: the sage bars (FE-207) and sage visit strip (FE-209) were reverted; FE-208 red confirms kept. Not committed.

## FE-206 - menu card prices not bold (session 10)

18 Nov 2026, user request. styles.css: `.menu-card .menu-card-actions > strong` weight 400 on all widths. CSS only, no check run. Not committed.

## FE-205 - section bands on step 1 (session 10)

18 Nov 2026, user request from a WhatsApp phone video (Downloads): rooms, sections and the date part ran together on phones. App.tsx: `.step-divider` before the second room group and between the room fieldset and "Date and guests" (Theater only; Kafe has no rooms). styles.css: `--panel-pad` per breakpoint so the band reaches the panel edges; group titles and the Date and guests legend 17 px bold. Checks: typecheck; headless Chrome screenshot of /warung-theater at 390 px (bands shown; the tool clips the right edge). Follow-up (user: on mobile the band made rooms and sections look like two separate choices; desktop fine): at 760 px and below the band between room groups is hidden and group titles go back to 15 px semibold; the band before Date and guests stays. CSS only, not rechecked in a browser. Not committed.

## FE-204 - card pill closes to a count circle (session 10)

18 Nov 2026, user request with a foodpanda screen recording (frames read via headless Chrome). Preorder.tsx: `openPill` + 3 s timer (`showPill`), reset by every add / − / bin / + tap; when closed, a dish in the basket shows `.card-count` (black circle with the total, white ring) which reopens the pill. One open pill at a time; options dishes added through the pop-up show the circle. Checks: typecheck; headless Chrome on the real app: pill after add, still open at 2 s, circle "2" at 3.5 s, tap reopens; options dish shows circle after pop-up add; full `npm run build`, `npm run build:staff`, `npm test` 53/53. Committed and pushed as 3529ae9 at the user's request.

## FE-203 - − on dishes with options (session 10)

18 Nov 2026, user request ("where is the −?"). Preorder.tsx: the options-dish pill is bin/− · count · + like plain dishes; − calls `onQuantity(item, -1, lastLine.choices, lastLine.note)` on the dish's most recently added basket line (basket keeps insertion order); bin at a total of 1; + still opens the pop-up. `.card-stepper.is-options` removed. Checks: `npm run build`, `npm test` 53/53; headless Chrome through the real app with Set Jimat Lokal: add via pop-up -> bin 1 +; + and add again -> 2 (basket 2 items); − -> 1 with bin; bin -> + back, basket empty; screenshot reviewed. Not committed.

## FE-202 - one in-basket feedback on menu cards (session 10)

18 Nov 2026, user request (plain dish showed pill + border, options dish showed a top "×1" badge: "choose one"). Preorder.tsx: `.photo-quantity` badge removed; any dish in the basket gets `.is-in-basket` (dark border); dishes with options show `.card-stepper.is-options` (total count across their lines, then + which opens the pop-up; no − because lines can differ, so removal stays in the basket). Checks: `npm run build`, `npm test` 53/53; headless Chrome through the real app: options dish added via pop-up shows pill "1 +", plain dish pill, 2 bordered cards, 0 badges, screenshot reviewed. Not committed.

## FE-201 - foodpanda-style + on menu cards (session 10)

18 Nov 2026, user request from a 21-second screen recording of foodpanda (Videos folder; frames pulled with headless Chrome, no ffmpeg). Preorder.tsx: the photo sits in `.dish-photo-wrap` with a round `.card-add` + at its bottom right. Dishes with no option groups add at once (`onQuantity(item, ±1)`, the plain basket line keyed by the item id) and show `.card-stepper` (bin at 1, − above 1, count, +; bin removes at once, as foodpanda does); the ×N photo badge hides while the pill shows; card gets `.is-in-basket` dark border. Dishes with any option group open the pop-up from the +. Only orderable dishes (available, verified, priced) get the button. Checks: `npm run build`, `npm test` 53/53; headless Chrome driven through the real app at 1280 and 390 px: 142 cards, 92 plain; add -> pill 1 with bin, + -> 2 (basket 2 items), − then bin -> + back and basket empty; + on an options dish opens the pop-up; no console errors. Follow-up (user): the + is black (ink) with a white icon, and the + inside the pill is a black circle. Not checked on the user's phone. Not committed.

## FE-200 - tick optically centred in its box (session 10)

18 Nov 2026, user request (tick looked off-centre). Measured at 8x in headless Chrome: box and tick bounding box were already geometrically centred; the tick reads low-left because its weight is at the bottom corner. OptionGroups.tsx Tick path `m5 12 4 4L19 6` -> `M5.5 11l4 4 10-10` (same shape, 1 unit up, 0.5 right). Checks: before/after 8x renders, `npm run build`, `npm test` 53/53. Not committed. Follow-up (user compared with Grab: still clearly off, and Grab's tick is larger): Tick redrawn to Grab's proportions measured from the user's screenshot: svg covers the whole 22 px box (absolute, border included), path `M5.5 12.25l4.25 4.5L18.5 7`, stroke 2.2, butt caps, miter join. 8x render: tick centre within about 0.25 px of the box centre.

## FE-199 - "Add dishes" matches the Edit button (session 10)

18 Nov 2026, user request. styles.css: `.min-spend-status .strip-edit` joins the FE-176 outlined Edit rule (border, white, pill, hover ink border). Review.tsx: lucide Plus icon before "Add dishes". Follow-up (user: don't make it behave like Edit; chose "different hover"): its hover fills dark (ink background, white text) instead of Edit's border-only hover. Then the user asked for the Edit hover after all, so it uses Edit's hover again (ink border, light paper background); final state matches Edit at rest and on hover. Checks: `npm run build`, `npm test` 53/53. Not screenshotted. Not committed.

## FE-198 - review step uses the same choice rows as the basket (session 10)

18 Nov 2026, user request. New ChoiceLines.tsx renders the FE-197 rows and note; Preorder.tsx and Review.tsx both use it (Review's old `review-selections` text list replaced). styles.css: the FE-197 row rules are now `.choice-list` / `.choice-note` (not basket-only), with review sizes under `.review-lines`. Request payload and staff view unchanged. Checks: `npm run build`, `npm run build:staff`, `npm test` 53/53; headless Chrome render of a sample review line with the built CSS (static page). Changed files touched so the dev server re-transforms them. Not checked on the user's phone. Not committed.

## FE-197 - Odaring-style choices and note in the basket (session 10)

18 Nov 2026, user request with Odaring cart screenshots. options.ts: `evaluateChoices` also returns `parts` (depth, count, name, per-piece price); `summary` (the text in the request for staff) is unchanged. menu.ts `basketLines` passes `parts`. Preorder.tsx: basket rows "x1 NAME" (depth 0), "- NAME" / "- 4x NAME" (inside a set item), italic "+RM x" for priced add-ons, "Note : <strong>" for the remark, each one line with ellipsis and the full text as a tooltip. styles.css: the stepper is absolute on the price row (bottom right) so the text uses the full width; the price row is 26 px tall with right padding for the stepper; FE-196's hidden slot is hidden while the remove row shows. Review step and staff view unchanged. Checks: `npm run build`, `npm test` 53/53 (new parts test); headless Chrome render of sample lines with the built CSS at 440 px (static page, not the live app). Not checked on the user's phone. Not committed. Later the same day the user reported an error on adding a dish: a fresh headless Chrome driven through step 1 and Add reproduced `ReferenceError: summary is not defined`; the dev server was serving a stale transform of Preorder.tsx (old `?t=` timestamp, half of the FE-197 edit), while the file on disk was correct. Touching the changed files fixed it; the same run then added Grill Lamb and Set Empat Sekawan with no error. Same known dev-server issue as session 9.

## FE-196 - Cancel / Remove pills no longer squeeze the dish name (session 10)

18 Nov 2026, user request (screenshot: pressing − at 1 made the dish name wrap onto more lines). Cause: the pills are wider than the − 1 + stepper, so the text column narrowed. First try laid the pills over an invisible stepper; the user found it too tight. Final: Preorder.tsx keeps the stepper's place invisible (`.line-remove-slot`, so the name keeps its width) and puts "Remove this dish?" with Cancel / Remove on its own full-width row under the dish (`.line-remove`, light `--tint` background, rounded). Checks: `npm run build`, `npm test` 52/52; headless Chrome render of three basket lines at 460 px with the built CSS (static page, not the live app): the name wraps the same as on the stepper lines and the prompt row has room. Not checked on the user's phone. Not committed.

## FE-195 - remove confirmation (session 10, undone)

18 Nov 2026, user request; the primary agent removed the per-line Cancel / Remove pills, then Preorder.tsx and styles.css were found restored to the FE-140 pills before the next request, so the confirmation stays and FE-196 fixes its layout instead.

## FE-194 - row lines inside nested option groups (session 10)

18 Nov 2026, user request (Grab reference screenshot). styles.css: `.nested-options .dish-option-group > .dish-option + .dish-option` gets the same 1px `--line` top border as the FE-189 top-level rows, e.g. Briyani option / Remove side dish / Add On under a chosen Nasi Briyani. Checks: `npm run build`, `npm test` 52/52. Not screenshotted; not yet checked on the user's phone. Not committed.

## FE-193 - − 1 + counter back for glass quantity (session 10)

18 Nov 2026, user request (FE-191 had turned "Quantity of sharing glass" into a tick box, but the number of glasses matters). options.ts: `isQuantityOnly(group)`: a group allowing more than one, with a single option that allows more than one. OptionGroups.tsx uses it so those groups keep the round − 1 + counter; every other multi-choice group stays a tick box (FE-191). Full menu scan (Nifayyi Warung, Warung Theater, Seloka) found five such groups: QUANTITY OF SHARING GLASS / GLASS (10 dishes: jugs and Set Empat Sekawan, Pick 1-6), EVIAN (330ML) Glass and EVIAN (750ML) Glass / SHARING GLASS, Evian Glass (330ML) / GLASS (Evian bottles, optional, max 2 or 4), and Seloka SATAY OPTION / NASI HIMPIT (RM1 each, max 10). The Add On lists (nasi kandar, biryani, fresh milk syrups) have many items and stay tick boxes. New test in options.test.mjs pins that list. Checks: `npm run build`, `npm run build:staff`, `npm test` 52/52. Not screenshotted (the dish pop-up needs a completed step 1); not yet checked on the user's phone. Not committed.

## FE-192 - grey Continue to Preorder until step 1 is complete (session 10)

18 Nov 2026, user request, primary agent. App.tsx: the step-1 submit button gets `is-incomplete` while `validateVisit` reports any error (room, date, time, guests); tapping it still runs the FE-128 reveal of the first missing field. styles.css: the FE-185 grey style now applies to any `.primary-button.is-incomplete`, with no hover lift. Checks: `npm run build` (typecheck + build) passes, `npm test` 51/51; headless Chrome screenshot of /warung-kafe at 420 px shows the grey button on an empty form. The dark state after completing the form was not screenshotted. Not yet checked on the user's phone.

