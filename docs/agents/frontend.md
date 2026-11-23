# Frontend agent progress

Current handoff: 23 November 2026 (Asia/Kuala_Lumpur), session 14 (FE-227 to FE-232, uncommitted). Earlier note, 18 Nov: This file holds the implementation map and the current session's tasks only (session 10: FE-192 to FE-210, all committed and pushed at session close; final checks: build, staff build, 53 tests pass). Session 9 and earlier were committed (FE-155 to FE-191 as fff9ed8, FE-192 as 25a27c1) and their evidence moved to [history/frontend-history.md](history/frontend-history.md) on 18 Nov 2026. Prepared by the primary agent; developer checks only, not an independent review.

## Current implementation map / resume here

Updated 23 Nov 2026 (session 14). Older task evidence (FE-001 to FE-191) is in [history/frontend-history.md](history/frontend-history.md); open it only to answer a specific question.

- main.tsx: `/` front page (OutletChooser.tsx), `/warung-kafe` and `/warung-theater` render App for one outlet (FE-146); vercel.json rewrites those paths. Each step is a history entry; a guard entry gives the leave sheet on phone Back with dishes (FE-151, FE-154). DatePicker.tsx is the own calendar (FE-153); scroll-lock.ts locks the page under sheets (FE-156).
- App.tsx: steps 1-3; parent-held visit, basket, contact, extras. Step 1: room/section cards (Theater; RoomGallery.tsx), date, guests (from 15), ArrivalTime.tsx (hour / minute / AM-PM sheet, any minute, FE-171/FE-177); Continue to Preorder is grey until valid (FE-192). Refresh resets state.
- visit.ts: Malaysia dates, 3 days ahead, 15-guest minimum, soft room capacity notes; chargesOn = 6% SST + 6% service charge on menu subtotal + extras.
- Preorder.tsx / CategoryBar.tsx: sticky outlet bar with search and category tabs; menu cards with a round + on the photo (FE-201): plain dishes add at once and show bin/− · count · +, dishes with options open a panel in place under their row (FE-240; no pop-up), − takes one off the last-added line (FE-202, FE-203). Basket (desktop panel, phone screen) with Odaring-style choice rows (ChoiceLines.tsx, FE-197) and a "Remove this dish?" row at 1 (FE-196).
- Dish pop-up: OptionGroups.tsx (radio / tick boxes, Grab-style badges, − 1 + only for one-item quantity groups such as sharing glass, FE-193; tick drawn like Grab, FE-200); Add grey until complete (FE-185).
- menu.ts / options.ts: outlet menus, recursive options, integer-sen prices, basket keys `id[::choices][::note]`; evaluateChoices returns `summary` (text sent to staff) and `parts` (display rows).
- Review.tsx / request.ts / phone.ts: same choice rows (FE-198), name + phone, notes; Submit disabled until a real endpoint; never simulate a receipt.
- rooms.ts: Theater Private Room 25 (30 on request), Dining Hall 40-60, one main dining area per outlet (Theater RM300 deposit, Kafe none, no minimum spend); weekday/weekend minimum spend and deposit; AV extras and extra hours.
- staff/: prototype with sample data. Logic in staff-logic.ts, busy-days.ts, edit-request.ts; screens RequestList, RequestDetail, BusyDays, EditRequest. StaffApp numbers history entries for the unsaved-changes guard: use popstate, not hashchange.
- data/: menu.json (142 Kafe, 183 Theater), menu-options.json (captured Odaring options), photo-framing.json. Data rules: [customer-view/src/data/README.md](../../customer-view/src/data/README.md).

Commands and API boundaries: [application guide](../../customer-view/README.md). QA evidence: [qa-review.md](qa-review.md).

## FE-262 - group badge stays beside the title on phones (session 15, ready for review)

23 Nov 2026, user phone screenshot (Theater Family Feast): "Completed" dropped under long group titles. styles.css: group legends no longer wrap; the title takes the remaining width and wraps itself; the badge stays on the right. Checks: real page 375 px, Theater Family Feast open: screenshot shows "Completed" and "Pick 1" on the right of two-line titles; page width 375 (no sideways scroll). My automatic same-row measurement also counted foldable groups and was not conclusive; the screenshot is the evidence. Not committed.

## FE-261 - small location pill and button on the phone banner (session 15, ready for review)

23 Nov 2026, user phone screenshot: on the 96 px step 2/3 banner the full-width location bar and 36 px expand button covered most of the photo. styles.css (phones, steps 2 and 3): the location is a pill at the bottom left (12 px text), the button 30 px at the bottom right. Checks: real page 375 px step 2: banner 96 px, pill 169 x 25, button 30, no overlap; screenshot shows both on one bottom line. Not committed.

## FE-260 - Edit on every line, in blue (session 15, ready for review)

23 Nov 2026, user screenshot (two pizzas without Edit; "make the blue like Grab"). Preorder.tsx and Review.tsx: every basket and review line has Edit, plain dishes too (quantity and note). styles.css: Edit is a blue text link (#1a64c8, 4.5:1 on white), no underline, underline on hover. Checks: typecheck; 72 tests; real page 1366 px, two plain dishes: 2 lines, 2 Edit links in rgb(26, 100, 200). Not committed.

## FE-258 - QA-025 defects fixed (session 15, ready for review)

23 Nov 2026, frontend developer subagent of the primary agent (CO-073); recorded by the primary agent. (1) H: step 3 line Edit for a far-down dish opened step 2 at the top on phones: `showStep`'s scroll raced the dish scroll; `moveToStep`/`showStep` take a `scroll` flag, line Edit passes false (Preorder scrolls to the step top if the line is gone). (2) M: Back reached step 3 with an empty basket: popstate now sends a step-3 target with no basket lines to step 2 (`basketRef`, App.tsx). (3) M: after Add the view landed in a later section: `closeDetail` moves the dish row under the sticky bar only when it is not fully on screen (also Update and X). (4) L: Update moved the line to the bottom: new `replaceLine` in menu.ts used by `onReplace`, with a test. (5) L: desktop page shift when a confirm sheet opens: `scrollbar-gutter: stable` on `html`. (6) L: search left the view at the last result: the first result moves under the sticky bar when out of view. Checks: typecheck; 72 tests; real page at 375 and 1366: Kafe TEH O Edit card at 124 px (page 13,109 px down), Theater Soya Milk Cincau at 1366 card 124; Back after Remove all stays on step 2; 9 adds all in view, already-visible rows did not move; edited lines kept their place; sheet shift 0 (14.4 px without the rule); first search result at the sticky bar's bottom. Not checked: step 3 on Dulang Riuh Ayam and a jug drink (test script limit). Not committed.

## FE-259 - a set's main choice shows its price without "+" (session 15, ready for review)

23 Nov 2026, user agreed to the primary agent's proposal after QA-025 (set option prices read as add-ons). OptionGroups.tsx `priceIsChoice` (Preorder passes `detail.priceSen === 0`): in a dish whose own price is RM 0, a top-level required pick-one choice shows "RM 19.90"; real add-ons keep "+RM x". Checks: typecheck; 72 tests; real page 1366 px, Kandar Kaw Kaw: "NASI KANDAR AYAM MADU RM 19.90", add-ons "+RM 3.00", "+RM 8.00", "+RM 2.00". Not committed.

## FE-257 - single line under a dish with no choices (session 15, ready for review)

23 Nov 2026, user screenshot (Sweet & Sour Crispy Chicken Chop): a dish with no choices rendered the empty choices area's top and bottom lines together, a darker double line under the description. styles.css: `.option-groups:empty` drops its top line. Checks: headless Chrome, real app, a no-choice Theater dish at 1366 px and 375 px: borders 0 top, 1 px bottom; screenshot shows single lines. Not committed.

## FE-255 and FE-256 - empty basket cannot be submitted; tight desktop dish panel (session 15, ready for review)

23 Nov 2026, user decisions. FE-255: an empty basket cannot be submitted (backend side BE-022). App.tsx `continueToReview` returns when the basket has no lines; the phone order bar is not shown until there is a dish (its outlined "Continue to Review" and style removed); the desktop basket's Continue is disabled and greyed when empty (Preorder.tsx); Review.tsx `submit` returns with no lines. FE-256 (styles.css, 761px and up): the open dish panel is tight like the phone card: thin lines between groups instead of grey bands, 20 px padding, smaller title and rows. Checks: typecheck; 71 tests; headless Chrome, real app at 1366 px: empty basket gave a disabled Continue and no order bar; Dulang Riuh Ayam open with thin group lines, transparent group background, no horizontal overflow. Not run: phone, step 3 with an emptied basket. Not committed.

## FE-254 - sharing glasses start at 0 (session 15, ready for review)

23 Nov 2026, user: start "Quantity of sharing glass" at 0 so customers are warned to add it. options.ts: `initialChoices` no longer fills a counted-only group (`isQuantityOnly`, e.g. QUANTITY OF SHARING GLASS, 1-6, on 16 jug drinks in the sharing sets); a new third argument `fillCounts` fills it for complete default orders (staff sample data and tests only). OptionGroups.tsx: a counted-only group shows − 0 + from the start (− disabled at 0); its missing line reads "Add at least 1 to continue.". styles.css: on phones a missing group inside a set item no longer touches the card's right border. Evian glass groups (optional) unchanged. Tests updated to use `fillCounts` where they need a complete order; new test: glasses start empty and block Add. Checks: typecheck; 71 tests; on the user's phone with real touch taps (their own 127.0.0.1:5173 tab, Dulang Riuh Ayam): glasses at 0 with − disabled; Add showed the red box with the new line and no focus outlines; + set 1, the box cleared, badge "Completed", "Add for RM 103.55". Not committed.

## FE-253 - no forced scroll when the next part is already on screen (session 15, ready for review)

23 Nov 2026, user: forced auto-scrolling is annoying when the view is visible. Preorder.tsx: a `visibleArea()` helper (below the sticky menu bar, above the phone order bar). Opening a dish scrolls only when its row is under the menu bar or the start of its choices (120 px) is below the visible area; this also covers opening from the basket or step 3, so the old `scrollToCard` flag was removed. After a "Pick 1" group is finished, the page moves on only when the next group's title and first option (or the whole Add area) are not on screen. Checks: typecheck; 70 tests; on the user's phone over USB (375 px, Chrome): opening Kandar Kaw Kaw with its row on screen moved 0 px; choosing the rice with the drink group on screen moved 0 px; choosing the drink with Add off-screen moved 434 px and Add ended at 548 px above the bar at 647 px; editing a basket line from the page end scrolled the row to 124 px. Not committed.

## FE-252 - the open dish reads as one card on phones (session 15, ready for review)

23 Nov 2026, user phone screenshot: the grey bands between the food and drink groups made one dish look like separate parts. styles.css (phones): the open row and its panel share one rounded border (row is the card's top, panel the rest) with 10 px around it; groups inside are separated by a thin line instead of grey bands; the note and the quantity/Add area each sit under a full-width thin line; 12 px inner padding (an earlier double bleed that pushed groups to the card's edges was fixed in the same task). Checks on the user's phone over USB (375 px, Chrome): Kandar Kaw Kaw open showed one card from name to Add; group title and badge 13 px from each card edge; page width 375; card bottom aligns with the Add area. Not committed.

## FE-251 - no repeated price in the phone dish panel; first real-phone test (session 15, ready for review)

23 Nov 2026, user: "from RM 17.90" showed twice (row and panel). styles.css (phones): the panel's price is hidden (the Add button carries the live total); the panel keeps only a right-aligned 36 px X under the open row, with no grey band above it. Checks on the user's phone (Xiaomi 2406APNFAG, Chrome 157, 375 x 720 CSS px, over USB: `adb reverse tcp:5199` for the dev server, `adb forward` to `chrome_devtools_remote`, driven by DevTools Protocol from the PC): menu list and open dish render as intended, page width 375 = screen (FE-250 holds); Kandar Kaw Kaw rice then drink left Add at 631 px above the bar at 647 px; bar "1 View your preorder RM 19.90"; page end clears the bar; basket and step 3 show FE-246 lines with no "each"; step 3 Edit reopened the dish under the menu bar with "Update RM 19.90"; panel price hidden, X 36 px. Typecheck; 70 tests. Not committed.

## FE-250 - phone menu step could be dragged sideways (session 15, ready for review)

23 Nov 2026, user phone video (12.33.39): the menu step shifted left and right by a few pixels. Cause: the sticky menu bar's bleed still used the old clamp(22px, 2.4vw, 38px) while FE-249 made the panel padding 16-20px, so it stuck out 2-6px. Fix (styles.css, phones): the bar bleeds exactly `--panel-pad`; `.restaurant-layout.step-2` has `overflow-x: clip` as a guard (clip keeps the bar sticky). Checks: headless Chrome, real app with Kandar Kaw Kaw open: page width equals the screen at 412, 384 and 360 px (before: 414, 386, 366); the bar still sticks at the top. Note: FE-249's overflow check at 390 px missed this. Not committed.

## FE-249 - Grab-style phone menu: list rows, edge to edge, lighter dish panel (session 15, ready for review)

23 Nov 2026, user phone video (12.23.46, ours vs Grab and foodpanda): the phone menu felt big and crowded. Cause: boxes inside boxes (page edge, panel, bordered cards, bordered dish panel, indented choices) left about 230 px for text. Phones only (max-width 760px, step 2); desktop and tablet unchanged. styles.css: the step-2 page runs edge to edge (no side margin, no panel rounding); the menu is a one-column list (name, two lines of description, price on the left; 104 px photo with its + on the right; thin line between dishes; no card borders); an opened dish spans the full width with grey bands instead of a frame, smaller title and option rows, a smaller indent for set-item choices; the open row shows its full description and the panel does not repeat the name or description (name kept for screen readers, focus target unchanged), keeping a slim row with the live price and X. Preorder.tsx: cards carry `menu-card-description` (hidden above 760px), using the first option's description for dishes whose own text is "from". Checks: typecheck; 70 tests; headless Chrome, real app at 390 px: list rows 133 px high with descriptions, Biryani Kaw Kaw opened with the move-on scroll and inner group, no repeated heading, no horizontal overflow. Not run: tablet widths, a real phone. Not committed.

## FE-248 - red boxes on a missing option group (session 15, ready for review)

23 Nov 2026, user screenshot (BRIYANI OPTION inside Biryani Kaw Kaw, missing after Add). styles.css: in a group still missing a choice after a blocked Add, the empty round and square boxes of that group's own rows get a red outline (top-level and inside a set item), next to the existing red badge and "Choose 1 to continue." line; they turn normal once picked. Follow-up (user reference image): a missing group inside a set item now gets the same rounded red box as a top-level group (replaces FE-186's plain style for nested groups). Checks: headless Chrome at 390 px and 1366 px showed the red box around BRIYANI OPTION; headless Chrome, real app at 390 px: Biryani Kaw Kaw with the rice chosen and Add pressed showed both BRIYANI OPTION circles outlined red (rgb 172 48 43). Not committed.

## FE-247 - no scrollbar in the desktop basket panel (session 15, ready for review)

23 Nov 2026, user screenshot: a tall grey Windows scrollbar inside the desktop "Your preorder" panel. styles.css hides the scrollbar of `.preorder-basket .basket-body` (scrollbar-width none, webkit display none); the list still scrolls. CSS only; no check run. Not committed.

## FE-246 - Grab-style basket and review lines (session 15, ready for review)

23 Nov 2026, user (Grab screenshot, foodpanda video 12.00): cart and review lines unclear. ChoiceLines.tsx: choices are plain names, no "x1" and no "-" (user); choices inside a set item indented only; "2 × NAME" when more than one per dish. Basket (Preorder.tsx): name and line total on one row; choices; an underlined "Edit" text on the stepper's row for dishes with options or a note (the whole line was already tappable). Review step (Review.tsx): no "RM x each"; the same Edit link per line returns to step 2 with that line open in place (App.tsx `editKey`, Preorder `editKey` / `onEditOpened`). Checks: typecheck; 70 tests; headless Chrome, real app at 390 px: basket showed Kandar Kaw Kaw / Biryani Kaw Kaw with name and price on one row, nested 1/2 Telur Masin indented, Edit on lines with options, none on Crispy Chicken Chop; step 3 had no "each"; its Edit on Biryani Kaw Kaw opened step 2 with the dish in place under the menu bar and "Update RM 26.90"; the panel's quantity + worked. Not committed.

## FE-245 - shorter contact wording on the review step (session 15, ready for review)

23 Nov 2026, user (read as AI-made): Review.tsx removes "Tell us how to reach you about your visit. Fields marked * are required." under Your contact details (the * marks stay on the fields); the notes help "Share any dietary needs or arrangements you would like to discuss. Requests are subject to restaurant confirmation." is now "The restaurant will confirm your request." (placeholder "Birthday cake, allergies or seating" unchanged). Checks: typecheck; 70 tests. Not committed.

## FE-244 - no add-on price beside choices (session 15, ready for review)

23 Nov 2026, user review-step screenshot: the "+RM 19.90" beside choices was crowded and, for sets priced by their rice, repeated the "each" price. ChoiceLines.tsx (basket and review step) no longer shows a price beside a choice; line totals and "each" prices already include choices, and the price shows in the dish panel when choosing. The unused `.basket-option-price` rule was removed. Checks: typecheck; 70 tests. No browser check (markup removal only). Not committed.

## FE-243 - same dish lines together; choices no longer cut off (session 15, ready for review)

23 Nov 2026, user phone video (11.14) and review-step screenshot. (1) Two Kandar Kaw Kaw lines with different choices were 2nd and last because lines followed add order; `basketLines` (menu.ts) now groups lines of the same dish where that dish was first added, keeping add order within a dish (FE-203's last-added − still holds). Applies to basket, review step and the request text. (2) Choice rows and notes were one line cut with "…" (FE-197), so customers could not check them; they now wrap in full in the basket and on the review step. Checks: typecheck; 70 tests (new: grouping order); headless Chrome, real app at 390 px: Kandar (Varuval), Crispy Chicken Chop, Kandar (Madu) showed both Kandar lines first in the basket and on the review step, no choice text cut, no horizontal overflow. Not committed.

## FE-242 - basket choices without "x1" (session 15, reverted the same day)

Reverted 23 Nov 2026 (user, Odaring screenshot): direct choices are back to "x1 NAME". The add-on price stays removed (FE-244) and long rows still wrap (FE-243). Checks: typecheck; 70 tests.


23 Nov 2026, user phone screenshot: a line "SOYA MILK (COLD), x1 NO SUGAR, quantity 5" was unclear (one or all five?). Choices apply to every dish in a line (FE-096). ChoiceLines.tsx (basket and review step): the "x1" before direct choices is gone (a count shows only when more than one per dish, "2 × NAME"); choices read as part of the dish, the stepper is the only quantity. An "All 5:" label above the choices was tried and removed (user: too wordy; frontend-design skill: no labels above content). Checks: typecheck; 69 tests; headless Chrome, real app at 390 px (with the label version): 5 Soya Milk with No Sugar plus 1 plain showed as two separate lines. Final version: typecheck and tests only. Review step not looked at in the browser. Not committed.

## FE-241 - foodpanda-style bottom bar on phones; Add no longer hidden (session 15, ready for review)

23 Nov 2026, user phone video (WhatsApp, 10.49): the floating order bar covered the dish panel's Add button after the last choice, and felt off; user asked for a foodpanda-style bar. Primary agent. Cause of the hidden Add: FE-240's move-on check used the screen bottom, not the bar's top; the FE-240 browser test mounted Preorder without App, so it had no order bar and missed this. Fix: below 1024px the order bar (App.tsx) is a white strip fixed to the bottom edge with one button: count, "View your preorder", total (opens the basket screen, which has Continue to Review); with no dishes it is a quiet outlined "Continue to Review". The page gets bottom space to match; the move-on scroll ends above the bar. Checks: typecheck; 69 tests; headless Chrome at 390 px in the real app (step 1 state set, real Continue to Preorder): Kandar Kaw Kaw rice then free drink left Add at 694 px with the bar from 771 px; after Add the bar read "1 View your preorder RM 19.90"; page end clears the bar; the basket screen covers the bar and its Continue reached step 3; no horizontal overflow. Not run: tablet widths, a real phone, full build. Not committed.

## FE-240 - dishes open in place; the pop-up is gone (session 15, ready for review)

23 Nov 2026, user request while the supervisor's answers are pending: use the in-place menu (FE-211, `inline-menu` branch) for the whole menu instead of the pop-up, and revamp the panel. Primary agent. Preorder.tsx: every dish opens in a full-width panel under its row (both Nifayyi outlets); the `<dialog>` and its CSS are removed; tapping a basket line opens that line in the panel under its card (on phones the basket screen closes first, then the card scrolls under the menu bar); finishing a "Pick N" group (exactly N) scrolls the next group, or the quantity/Add bar after the last group, to just under the menu bar, once per group per opened dish and only downwards (`finishedGroups` in options.ts). OptionGroups.tsx: optional groups (remove side, add-ons) fold behind their title with a chevron; folded groups with choices show them in one muted line and start open when editing; required groups always show. Note stays folded behind "Add a note to the restaurant". Checks: typecheck; 69 tests pass; headless Chrome mounting the real Preorder on the dev server (Warung Theater, Nasi Biryani Ayam Goreng) at 390 px and 1366 px: no pop-up, optional groups folded, first pick moved the next group to 124 px from the top, a second pick did not move, folded summary "REMOVE CABBAGE", Add closed the panel, basket line reopened in place with "Update RM 21.90" and the choices, focus on the dish name, no horizontal overflow. Not run: full build, real step 1 to 2 flow, Warung Kafe, a real phone. Not committed. The `inline-menu` branch is now superseded (kept).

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

