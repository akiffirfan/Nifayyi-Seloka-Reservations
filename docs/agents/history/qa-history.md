# QA history (QA-001 to QA-012)

Moved here from docs/agents/qa-review.md on 18 Nov 2026 (session 10). Unchanged evidence; links to the old archive now mean the pre-5-Nov-2026 archive (moved out of the repo on 18 Nov 2026 to Desktop/Nifayyi old notes).


Current handoff: 5 November 2026 (Asia/Kuala_Lumpur). Prepared by the primary agent at the user's explicit request to update all relevant role records; this is documentation on the role owner's behalf, not a new delegated or independent review.

## Current evidence and review handoff — QA-008

Status: final independent review pending. This snapshot is entered by the primary agent from its actual checks, not a claim that QA independently ran them.

Last executed suite at FE-050: 32 Node tests passed; TypeScript and production build passed. Existing Vite large-JS-chunk warning remains. Documentation-only CO-020 did not rerun tests.

Coverage includes Malaysia dates/times, opening/closing/quarter-hour limits, outlet identity/assets, integer-sen basket maths, required/nested option limits, fixed two-jug bundles, configured variant separation, phone normalisation/validation, contact/request payload validation, stale visit and invalid basket rejection, missing endpoint, mocked receipt/error adapter and once-only optional equipment pricing.

Executed representative BrowserAct checks earlier in this session:
- Theater Dulang +2 glasses: RM103.55; incomplete Kandar choices blocked; completed meal/drink RM17.90 and combined subtotal RM121.45.
- Kafe Set Empat Sekawan: own five components, RM106.70; Escape left draft unadded.
- Review: configured dish/price shown; contact survived edit-preorder round trip;390 px no horizontal overflow; disconnected Submit disabled.
- Photo audit: all 325 originals inspected on labelled sheets, representative desktop/mobile soda/card checks. Rice correction inspected via simulated frame previews. Initial audit did not catch every source-composition problem.

Not yet verified: final equipment UI, email-removal layout, latest rice/gelato/mixed-grill and reverted popup sizing in a fresh rendered run; all 325 popups; complete keyboard/screen-reader/200% zoom; all international phone editing/caret cases; real API/database, duplicate submission across navigation/reloads, backend security or live POS sync. Source tests are not browser interaction tests. No real customer request, contact transmission, payment or POS write performed.

Next review acceptance: two outlet menus remain isolated; cards only open popup; hidden recommendation cards stay absent; required and nested choices cannot bypass validation; per-variant quantities/prices correct; optional AV adds exactly RM150 once and toggles out cleanly; name/phone only; notes auto-grow; drafts persist during editing; expanded summary and AM/PM retained; no false submission success; full photo popup remains natural-height contain. Review actual diff/current source before extending historical statuses.

## QA-009 - overnight report-only checks, 13 Nov 2026 (session 4)

Run by primary-agent-delegated subagents at the user's request, report only: no source edits or commits. Not an independent human review. Reports in tmp/overnight-2026-11-13 (01-06). Build used: master 6a37da3 (tag draft-1-2026-11-13).
- Code review: tsc clean, 38 tests pass. Medium: dish pop-up shows RM 0.00 / "Add for RM 0.00" before a required choice (Preorder.tsx:47,:103,:112; card uses fromPriceSen). Low: Update removes the old line before adding the new one (can lose it); no quantity cap; fromPriceSen ignores nested required choices (no current item affected). Note key encoding proven safe.
- Security: npm audit 0; no XSS sinks, storage or tracked secrets. High once backend exists: server must reprice (request.ts sends client totals). Medium: no vercel.json security headers/CSP; length limits browser-only.
- Accessibility (automated axe + keyboard, desktop keyboard only, no screen reader): flow completes by keyboard, dialog focus OK. Medium: phone order bar hides focused element (20/250 Tab stops). Low: totals not announced, duplicate "Your preorder" label, 43px link, vague time error.
- Viewport sweep (36 flows, 9 widths, Chrome+Edge): no horizontal scroll, all flows complete. High: below 1024 no dishes on step 2 first screen. Fail at 768: order bar squashed ("No d...") - primary agent confirmed from screenshot. 320: subtotal cut off. Body lacks background (white bands). 12px "168 items". Review placeholder uses "e.g." (DESIGN.md disallows).
- Menu data: Kafe 142/142, Theater 183/183 match sources; Seloka outlets have no menu; SET JIMAT WESTERN (2 pax) available but unpriced; data README points to old Theater folder name; 430/1108 option images null.
Not checked: real phone, real screen reader, Safari.

## QA-010 - final check of master bcc34e9, 13 Nov 2026 (session 4)

Subagent, verify only (tmp/overnight-2026-11-13/09-final-check.md). 20 flows (Chrome+Edge x 320/390/768/1024/1440 x Theater/Kafe) all reached Review; basket edit via Update kept totals; no horizontal scroll or page errors. Sticky panel stays at top (101px), search filters and closes (X/Escape), category jump lands below panel. Back to top lands #menu-start at 0px in 20/20. Pop-up from/exact price correct (exact price checked on Theater only). Keyboard 390: 0 fully hidden, 2 partly hidden dish photo buttons under the order bar; none under the panel. axe 0 violations at 390/1440. Open: one console 404 at 320 Theater (URL unknown). Not checked: real phone, Safari, screen reader.

## QA-011 / QA-012 - session 6 checks of the uncommitted branch, 16 Nov 2026

QA-011 (subagent, verify only; tmp/session-6/qa-browser-fe109-fe110.md + 20 screenshots): headless Chrome 390x844 and 1440x900 against vite preview with CSP. FE-110 pass (label plain before pick, accent fill + outlet-card tick + hidden "(done)" after; reverts when an optional pick is removed; nested group). FE-109 pass (WESTERN/LOKAL free-drink sets, no 2-pax set, from RM 24.90/17.90, drink choice does not change price, basket edit keeps one line, no codes shown, note says as of 13 Nov 2026). Theater 168 dishes, pop-up OK. 0 CSP violations; only favicon 404. Minor, owner FE, identified: LOKAL set (menu-options.json nifayyi-warung-kjds01a) has both groups titled "SET JIMAT LOKAL (free drink)" (likely copied from Odaring; ask user before renaming); set description is one food option's text with +RM food prices on RM 0 base; close X partly cut off when the 1440 dialog is scrolled (probably pre-existing). Not checked: screen reader, keyboard-only, Seloka, submit.
QA-012 (subagent, independent security review; tmp/session-6/security-review.md): 0 High new, 1 Medium, 4 Low, 5 Info; npm audit 0. 13 Nov #1 (client prices) still open until backend; #2 headers resolved by FE-111; #5 third-party images limited by CSP. M1 connect-src must include the backend origin (planned). L1 img-src data: and L3 preview header copy resolved in FE-111 (16 Nov). L2 upgrade-insecure-requests on plain-HTTP LAN preview: accepted. L4 draft Seloka menus (incl. Station 18 from Zeoniq export) ship in the public Nifayyi bundle: awaiting user decision.

## Historical record — superseded where inconsistent


Current direction, 4 November 2026: use standard modern CSS/components with The Coconut Club for Seloka and Serai Group for Nifayyi. Preserve rounded, elevated controls and complete customer-facing brand isolation. Older design-tool workflows, schemas, automatic review gates and rigid square-control rules are retired. Primary Coordinator cleaned this record on the role owner's behalf under the user's explicit cleanup instruction; historical test results remain historical.


Updated: 4 November 2026 (Asia/Kuala_Lumpur).
Status: historical source/build evidence retained. Rendered mobile, keyboard and zoom checks remain unverified; no automatic design gate applies.

## Role and required context

- Role: independent QA/reviewer, using [Reality Checker](../../../tools/agency-agents/testing/testing-reality-checker.md).
- Read the project handoff and team/design references (both now in Desktop/Nifayyi old notes), [tracking protocol](../README.md) and relevant peer trackers before each task.
- The primary agent created this record from QA's completed onboarding report after delegated writing hit a usage limit. It is not a new independent code review.
- Adapt generic upstream commands to the actual React project. Do not invent test scripts, assign arbitrary grades, or declare defects without evidence.

## Scope and acceptance requirements

Four-outlet reservations with linked à la carte preorder, including applicable private-room bookings. Buffet is deferred; Odaring remains separate. Preserve the Vite/React/TypeScript foundation and PostgreSQL decision. No invented operating rules or live Zeoniq writes.

- Verify date/time handling in Asia/Kuala_Lumpur, required fields and positive whole guest counts.
- When implemented, verify quantities, subtotal arithmetic and outlet/menu consistency, including outlet switching.
- Distinguish requests, estimates and confirmed reservations; no unsupported availability promises.
- Check keyboard operation, labels, focus, associated errors, mobile overflow, tap targets and empty/error states.
- Check distinct Nifayyi/Seloka identities through shared components, visible outlet identity and approved assets. Confirm Warung Theater identity rather than assuming it.
- Design references: Serai for outlet selection, Coconut Club for Seloka food identity, OpenHouse for Nifayyi atmosphere, Oriental Kopi for menu structure, and De.Wan for service distinctions. Reference assignments are not completed visual audits.

## TODO

- [ ] QA-002 — proposed: agree feature acceptance criteria with the coordinator and design agent. Done when criteria identify observable behavior, scope and unresolved assumptions.
- [ ] QA-003 — proposed: inspect actual implementation and diff once assigned; record reproducible findings with severity and file references.
- [ ] QA-004 — proposed: run checks appropriate to the assigned change; record exact commands/results and browser evidence separately. Mark unavailable checks unverified.
- [ ] QA-005 — proposed: recheck resolved findings and report residual risks. Completion requires evidence for each closed finding.

## DONE

- [x] QA-001 — read the role and both root handoffs fully; reported scope, evidence obligations, reference mappings and unknowns in this conversation.

## Important fixes / findings

No application defects have been reproduced by this role. No application fixes have been verified.

For each future finding record: ID, severity, affected task/file, reproduction, expected/actual behavior, owner, status (identified/in progress/resolved/verified), fix evidence and recheck result. Unverified concerns stay distinct from observed defects.

## Blockers and decisions

Production verification depends on approved assets/menu prices, outlet and room rules, link routing, outlet-switch behavior, preorder cutoffs, Zeoniq interfaces and staff report fields. Supported devices/browsers also need an agreed scope. These do not block documentation onboarding.

## Evidence and handoffs

- Current evidence: QA's completed read-only onboarding report in this session. No code inspection, application tests or browser checks were performed for onboarding or this tracker.
- Historical five-test/build/typecheck passes in the main handoff are earlier reports, not fresh QA evidence. Prior browser verification was incomplete.
- [Coordinator](../coordinator.md): provides scoped task and acceptance criteria; receives findings and verification status.
- [Frontend](../frontend.md): provides changed files/diff, test results and known limitations; receives findings with stable IDs.
- [Design](../design.md): provides visual acceptance criteria, reference inspection and approved assets; receives usability findings.

## Next action and activity

Next action: prepare the acceptance-and-evidence checklist for the next assigned feature. Do not start implementation or certify production readiness from document reading alone.

- 27 October 2026: QA completed document onboarding and reported understanding.
- 27 October 2026: Primary agent recorded QA status and proposed work here; no new test execution or independent review claimed.

## QA-002 — fresh first-screen acceptance preparation

4 November 2026 (Asia/Kuala_Lumpur). Owner: independent QA/Reviewer. Status: in progress — acceptance prepared; waiting for coordinator readiness before app inspection or execution.

Scope received from CO-009: user approved DES-003 and explicitly authorised a fresh customer-view/ Vite + React + TypeScript + CSS foundation. FE-002 is Foundation setup; FE-003 is first-screen implementation. Historical source-recovery prerequisites and historical FE-004 sample preorder do not describe this fresh implementation. No menu, basket, submission, backend or live integration is required in this slice; a clearly described next-step placeholder preserving visit details is acceptable.

Acceptance for QA-003/QA-004: four complete single-select outlet choices; neutral initial state; visible outlet context; shared responsive component hierarchy; distinct provisional Nifayyi/Seloka semantic theme aliases without changing control meaning; native labelled date/time and positive whole guest count; Asia/Kuala_Lumpur past-date/time checks including revalidation; associated errors and first-invalid focus; linked summary and preserved details on return from the honest placeholder. Inspect at 320px/390px/1280px and 200% text sizing where tools allow, keyboard operation, 44px target sizes, actual contrast pairings and no invented hours, capacity, prices or policies.

Reference carry-through: Serai branch clarity; Coconut Club Seloka food heritage; OpenHouse Nifayyi hospitality; Oriental Kopi future preorder continuity. These are documentary assignments, not new reference-site visual observations. Approved assets/final fonts/palettes and Warung Theater identity remain unresolved; verify provisional choices are documented honestly.

Evidence at preparation: read AGENTS.md, tracking board, Reality Checker role, both root handoffs, PRODUCT.md, DESIGN.md and coordinator/design/frontend/QA records. No work-in-progress app files inspected and no application commands executed. QA owns this record and any narrow evidence artifacts; frontend retains app ownership. Next: await coordinator readiness, inspect final implementation, independently execute appropriate checks, then record reproducible findings and actual limits. No production-readiness certification is implied.

### QA-003 — independent source inspection (in progress)

Coordinator authorised source review while dependency installation is pending. Inspected App.tsx, visit.ts, outlets.ts, styles.css, main.tsx, index.html, tsconfig.json, package.json, README.md and validation tests. Confirmed four named native-radio choices, neutral unselected context, neutral Warung Theater pending identity, semantic Nifayyi/Seloka switching, persistent names, summary and honest preorder placeholder with retained React state. Validator uses explicit Asia/Kuala_Lumpur parts, strict calendar/time formats, safe positive integer guests and rechecks on Continue. Errors have associated IDs/alerts and first-invalid focus. No material source defect identified at this stage; rendered/native-control behaviour remains to test.

QA-004 partial evidence: ran a read-only Node calculation parsing CSS theme values and calculating WCAG relative-luminance contrast for text/canvas, muted text/canvas+surface, action/selected, white/action+hover, border/canvas+surface, focus/canvas+surface and error/canvas across neutral/Nifayyi/Seloka. All sampled text pairs exceeded 4.5:1 (lowest 5.83:1 for muted Seloka on canvas); sampled border/focus pairs exceeded 3:1 (lowest 3.48:1 neutral border/canvas). These are static specified-value calculations, not complete rendered accessibility certification or OS-native radio contrast measurements. Browser available through Brave CUA with responsive viewport support; waiting for dev URL. No npm command run by QA during frontend install.


### QA-004 — bounded verification and handoff

4 November 2026: independently executed `node --experimental-strip-types --test tests/visit.test.mjs` from customer-view/. Result: 5/5 tests passed, zero failures. Covers Malaysia date rollover independent of host timezone, past dates/same-day past time, future-date early times, impossible/malformed date/time, valid outlet and positive safe whole guest input, and revalidation after midnight.

Current review outcome: source-level first-screen contracts inspected and sampled specified theme contrast calculations passed. No material defect reproduced in these bounded checks. This does not certify rendered interaction, full accessibility, build success or production readiness.

Dependency installation requires an escalation approval currently pending with the user. As directed by Coordinator, QA stops here without bypassing it. TypeScript check, production build, HTTP/dev-server reachability, browser interactions, 320px/390px/1280px screenshots, 200% text sizing, keyboard/radio native behaviour, actual error-focus behaviour and rendered overflow remain unverified. Brave browser and viewport capability were prepared, but no local app was opened because no dev server was ready. Native app helper was unavailable; browser extension was available. No external reference-site audit performed.

Handoff to Coordinator/Frontend: after dependency approval and successful install, run typecheck/build; provide dev URL so QA can finish responsive/render/keyboard checks. QA owns this record; no app code or frontend tracker changed. QA-002 acceptance preparation is done; QA-003 bounded source review done; QA-004 remains partial pending dependency/tool execution; QA-005 recheck is not yet needed because no reproducible defect has been raised. Final brand assets/fonts/palettes, Warung Theater identity and business rules remain future production dependencies.

### QA-004 resumed — final build evidence and browser limitation

4 November 2026: dependency installation approval was granted and frontend completed installation. The earlier pending-approval limitation is superseded by this evidence. Coordinator resumed independent QA after frontend readiness at http://127.0.0.1:5173/.

Independently executed from customer-view/: `npm.cmd run typecheck` PASS (tsc --noEmit, exit 0); `npm.cmd run build` PASS (TypeScript then Vite v8.3.5 production bundle, exit 0; 18 modules transformed). Existing direct Node validation run remains 5/5 passing. HTTP GET of the local preview returned 200 and contained the expected page title and entry module. No npm installation or app mutation performed by QA.

Browser verification was attempted through available Brave CUA browser controls. The earlier browser connection became unavailable; refreshed inventory exposed its replacement connection. Documented tab creation/navigation then failed with a tool error reading timeoutMs on undefined; the created blank tab could not be reclaimed, and a bounded recovery with explicit tab options reported unsupported visibility capability. Read browser troubleshooting guidance before recovery. These are browser-tool failures, not reproduced application defects. No app screenshot or rendered interaction was obtained. No alternative browser package installed to bypass this limitation.

Final bounded result: source review, validation tests, TypeScript and production build pass; sampled specified CSS contrast pairings pass. Rendered 320/390/1280 responsiveness, native date/time control sizing, actual keyboard/error focus, 200% zoom, OS-native radio contrast and screenshot review remain unverified. No material source/build/test defect reproduced. First screen is ready for user preview with those evidence limits; no production readiness claim. QA-002 and source review portion of QA-003 are done; QA-004 required build/test checks are done with browser limitations explicitly recorded. QA-005 not applicable until a finding requires recheck.

Handoff: Coordinator may report the implemented fresh first-screen foundation and passing required build/typecheck checks. Frontend can retain its ready-for-review state and link this independent evidence. Next evidence task is manual/working-browser viewport and keyboard QA; final approved brand assets/fonts/palettes and Warung Theater identity remain product dependencies. No app code changed by QA.

## QA-006 / QA-007 - historical visual-review attempts

4 November 2026. Prior review attempts did not obtain rendered desktop/mobile screenshots because browser access failed. No visual, keyboard, crop or zoom approval was established; parent-reported build/test results were not independently rerun in those attempts. This records an evidence limit, not a required automated gate for future work.

Current QA approach: inspect the actual pages against the user-approved restaurant brief, test brand isolation and reservation behaviour, and record only executed checks. No retired workflow, automatic disposition system or schema controls acceptance.

## Historical task evidence

Preserved qa-review record: the pre-5-Nov-2026 archive (moved out of the repo on 18 Nov 2026 to Desktop/Nifayyi old notes). Consult by task ID when needed. Archived TODOs are not current assignments.

<!-- Moved from qa-review.md on 19 Nov 2026 (session 11, tracker over 30 KB). Text unchanged. -->

## QA-013 - independent security review of the backend plan, 16 Nov 2026

Subagent (Security Architect + AppSec role sources), plan review only, nothing executed (tmp/session-6/backend-plan-security-review.md). Round 1 on BE-001: approve with changes, 25 findings (0 Critical, 3 High: function EXECUTE open to everyone, unbounded extra hours, instant room bookings open to spam). Round 2 on BE-002: 3 Highs fixed, new SEC-PLAN-26 to 34 (2 Medium: app_submitter password handling, column privileges/test role). Round 3 on BE-003: **approve**; nothing Critical to Low open. Info: SEC-PLAN-35 (SSO plan tier unverified), SEC-PLAN-36 (staff list maintained by the user via reviewed SQL, never an agent). Verified online: custom role via the pooler as [ROLE].[PROJECT-REF], transaction mode 6543. Still for build time: step-0 pooler test, step-1d client-IP header test, open questions in BACKEND.md section 9.

## QA-014 - GitHub exposure audit, 16 Nov 2026

Subagent (secrets/credential role source), read-only over all pushed branches and full history (tmp/session-6/github-exposure-audit.md). No secrets, tokens, keys, .env, .docx/.pdf/.xlsx/.csv, tmp/, .claude/ or dist ever pushed; photos have no GPS; npm audit --omit=dev 0. Low: a non-dummy phone example in frontend.md FE-074 (replaced with 017-000 0000 in the current tree by the coordinator; remains in history, user chose not to rewrite history); personal Gmail as commit author email (optional noreply); owner path/first name in old handoff history (no action); .gitignore gaps (added *.pem, *.key, *.p12, .npmrc, .vercel/, supabase/.temp/, supabase/.branches/, *.csv). Info: never use git push --mirror (local refs/codex/* contain tmp files). Not run: exiftool, gitleaks, GitHub-side settings.

## QA-015 - independent review of BE-005 (plan) and FE-116 (code), 16 Nov 2026

Subagent, independent of the BE-005/FE-116 authors (AppSec role source, BACKEND.md sections 6 and 8, skills `supabase` and `supabase-postgres-best-practices`). Reviewed the uncommitted diff on master. Plan review only for BE-005: no database, policy or Edge Function exists, so no S-rule test could run; every S26/S5 point below is reasoning, not evidence. **Verdict: approve with fixes** (0 Critical, 0 High, 1 Medium, 7 Low, 4 Info). M-1 should be fixed in BACKEND.md before step 2 starts; nothing blocks step 0/1.

Executed (customer-view): `npm test` 46/46 pass; `npm run build` pass; `npm run build:staff` pass (both run tsc; usual >500 kB chunk warning only). Built `dist/nifayyi` and `staff/dist` contain 0 "takeaway"; `dist/nifayyi` contains no "seloka". Grep of src/tests/staff for takeaway/orderType/"Collection time": only the new guard tests and one doc comment.

Findings (severity order):
- **QA-015-M1 (Medium, BACKEND.md S5/4.2, S26).** `room_bookings_update_app_booking_link` has a WITH CHECK but no USING, and relies on the deferred SECURITY INVOKER constraint trigger to refuse `is_active = false` on a confirmed booking. Run as `app_booking_link`, that trigger reads `app.preorders` under RLS, which shows only the token's row, so for any other booking the preorder is invisible and a "status must agree" check can pass silently. A leaked `BOOKING_LINK_DB_URL` could then free any confirmed room (contradicts 2.2 (iii)). Fix: `using (exists (select 1 from app.preorders p where p.id = room_bookings.preorder_id))` (RLS scopes it to the token row), and specify that the trigger raises when the parent preorder is not visible. Add both to the S26 test row.
- QA-015-L1 (Low, S5). `preorder_changes` insert for `app_booking_link` accepts any `preorder_id`; add the same `exists (...)` check so a leaked URL cannot write customer audit rows for other bookings (2.2 (iii) accepts this today).
- QA-015-L2 (Low, 5.4/5.6 item 12). "`bookingToken` is null on a replay only if the key was rotated" cannot be implemented as written: the replay path runs as `app_submitter`, which has no `select` on `link_token_sha256`, so it cannot detect a mismatch. Store a key version (e.g. `link_token_key_version`) or drop the claim.
- QA-015-L3 (Low, 5.6 item 5). The per-reference bucket (30/day) lets anyone who knows a reference (it appears in WhatsApp messages) lock the real customer out of status/cancel for a day; brute force of a 256-bit token is not a real threat. Count only failed (404) attempts per reference, or drop that bucket.
- QA-015-L4 (Low, invented rules). Two transition limits are not traceable to a user answer: `confirmed → completed` only after `starts_at`, and customer cancel only before `starts_at` (the plan quotes the user as saying "before the event", but PRODUCT.md lists the cut-off as undecided). Mark both as proposals or record the user's words.
- QA-015-L5 (Low, FE-116 stale copy). Review.tsx still says "Whether charges apply to extras is still to be confirmed"; visit.ts comment and the staff detail fine print say the same. The user has decided extras are charged (PRODUCT.md). The calculation change is tied to the backend release (BACKEND.md 5.1), but the wording is now wrong; customer copy needs the user's approval.
- QA-015-L6 (Low, staff prototype drift). `staff-logic.ts` `PreorderStatus` lacks `completed` and its comment cites the old 4.2; `sample-data.ts` still says statuses await Q7/Q21.
- QA-015-L7 (Low, Station 18 slugs). Station 18 now shows Meru items whose ids are `seloka-meru-*`; BACKEND.md 4.1 seeds Station 18 rows with slug = frontend item id, so Station 18 rows will carry `seloka-meru-*` slugs. Works (unique per outlet) but should be stated in 4.1, or the frontend should remap ids. Brand separation holds (Seloka data stays in seloka-menu.ts).
- Info: token entropy (256-bit HMAC), hash-only storage, fragment delivery, POST-only cancel, neutral 404, no personal data on the status page, and no column grant on the hash are sound. Policy quals are added after the column-privilege check, so RLS can compare `link_token_sha256` without a grant (consistent with Postgres behaviour; the planned step-2 test must still prove it). Hash equality leaks no useful timing. Transaction-local `set_config` is fine on the transaction pooler; an unset setting returns ''/null, which never matches the 64-hex check.
- Info: per-IP buckets for the booking-link endpoints are advisory until the S10 client-IP test is done.
- Info: PIN/nfy-hub is properly left open (S15, Q10, step 2 gate, section 8 S15 check). PDPA retention is flagged as a go-live blocker in S14, Q9, step 5, section 8 and PRODUCT.md.
- Info: sample data uses fake names ("Sample Customer N") and +6012000NNNN numbers; no real personal data. No prices, capacities, gap values or refund wording invented (gap stays null; rate limits labelled proposals; refunds explicitly not mentioned).

Small documentation fixes made by QA-015 (provenance noted in each file): BACKEND.md S10 now grants `hit_rate_limits` EXECUTE to `app_booking_link` too (matched the S6 matrix); section 8 item 2 and the S4/S5/S6/S22 row now include `app_booking_link` in the roles tested; PRODUCT.md 16 Nov block marks "extra-hour price stays RM100/hour" as the plan's reading, to confirm (BACKEND.md Q2 already said so); frontend.md FE-116 note "BACKEND.md 4.x still lists it" annotated as aligned by BE-005. Not fixed (minor, owner's call): PRODUCT.md "Implemented frontend" item 3 still says "dine-in service charge"; Q10 first paragraph still reads "Event department and Admin" (superseded by its own further answers).

Not run: any Supabase, SQL, RLS or Edge Function test (nothing built); browser check of FE-116. Handoff: Backend Architect fixes M1, L1-L4 in BACKEND.md; Frontend handles L5 (with user-approved copy), L6, and L7 with Backend. Nothing committed.

## QA-016 - recheck of QA-015 fixes (BE-006, FE-117), 16 Nov 2026

Same independent subagent as QA-015. Plan recheck plus code read and checks; nothing in Supabase exists, so S26 is still verified by reasoning only. **Final verdict: approve** (no open Medium or High; all QA-015 findings resolved in the plan or code).

Executed (customer-view): `npm test` 46/46 pass; `npm run build` pass; `npm run build:staff` pass.

- M1 resolved: `room_bookings_update_app_booking_link` now has `using (exists (... app.preorders ...))`, which RLS scopes to the token's preorder. The constraint trigger raises when the parent preorder is not visible. Both are tested in the section 8 S26 row.
- L1 resolved: the `preorder_changes` insert check now uses the same `exists`.
- L2 resolved: `link_token_key_version smallint not null` is readable by `app_submitter` (S6 row updated) and is not secret. `BOOKING_LINK_KEY_VERSION` must be bumped with each key rotation (S1). The replay path re-derives the token only when the versions match, otherwise it returns `null`. This is sound. The residual risk is operational: if someone rotates the key but forgets to bump the version, a replay returns a token that does not work. A wrong token only produces a 404, so this is not a security issue.
- L3 resolved: the bucket is now an HMAC of reference + IP, and there is no bucket for a reference alone. A known reference can no longer lock out the customer from another IP. Per-IP limits stay advisory until the S10 client-IP test is done.
- L4 resolved: both `starts_at` limits are labelled proposals pending Q24 in 4.2, 5.6, S5, S26 and the staff UI note.
- L5/L6 resolved (FE-117): `chargesOn(subtotal + extras)` in Review, request payload and sample data matches PRODUCT.md and BACKEND.md 5.1 (same `Math.round`, which BACKEND.md proves equal to the basis-point formula for 0-2,000,000 sen; Info: the server caps totals at 100,000,000 sen, so the server tests should cover larger values too). Staff statuses add `completed`.
- L7 resolved: 4.1 states Station 18 rows use `seloka-meru-*` slugs.
- Prices: none invented. RM100/hour, room terms and extras come from the existing rooms.ts / PRODUCT.md package figures, and the charge rates are the decided 6% + 6%.
- Info (copy): the customer extra-hour line and the staff note say "RM100 per hour (price to be confirmed)". The package already lists RM100/hour; only whether it applies on weekends is open. QA-016 narrowed the PRODUCT.md qualifier to say exactly this. The copy itself needs the user's approval (FE-117 already notes this).

Not run: browser check of FE-117; any database or Edge Function test. Nothing committed.

## QA-017 - independent security review of BE-009 (step 1a), 19 Nov 2026

**Independent review.** Subagent acting as AppSec reviewer (role source `tools/agency-agents/security/security-appsec-engineer.md`; skills `supabase` and `supabase-postgres-best-practices` loaded). It did not write BE-009. Scope: the four step-1a migrations, the step-0 role migration (context), `supabase/tests/database/01-03`, and the `supabase/config.toml` diff, checked against BACKEND.md 2.2, 3, 4.1, 4.2, 5.2, 6, 7 (row 1a) and 8. Local stack only; nothing was run against the hosted project (S21). No migration, test, config or BACKEND.md file was changed. All probes ran as `app_submitter` (via `set local role`) inside transactions that were rolled back, with made-up rows.

**Verdict: approve with fixes** (0 Critical, 0 High, 2 Medium, 5 Low, 6 Info). The S6 revokes match BACKEND.md word for word. The `app_submitter` grants match its matrix row, and the column grants keep `contact_name`, `contact_phone`, `notes` and `link_token_sha256` unreadable (proved as the real role). RLS is on for all 10 tables, there is no SECURITY DEFINER, and the Data API is unreachable locally. The two Mediums are policies that are still `with check (true)` / `using (true)`: they meet the letter of S5, but they let someone with a leaked `PREORDER_DB_URL` do more than 2.2 (ii) allows. Fix M1 before step 1c builds `find_idempotent_reference` and `submit_preorder` on top of them, and before the user's `db push`. For M2, fix it or have the user record it as an accepted residual in 2.2 (ii).

Findings (severity order):

- **QA-017-M1 (Medium; S5, S9, S26, 2.2 (ii)). `supabase/migrations/20261119042119_grant_app_submitter.sql` lines 64-72 (with `20261119042111_create_submission_tables.sql` lines 189-201).** `app_submitter` can read every `idempotency_keys` row, including the raw `key` and its `preorder_id`. It can insert a row with any `preorder_id` and any `created_at`, and it can repoint the `preorder_id` of any existing row (`update ... using (true) with check (true)`). The booking-link token is `HMAC(server key, brand:reference:idempotency key)` (5.6 item 1), and 5.1 step 2 re-derives that token on a replay. **Failure scenario:** someone with a leaked `PREORDER_DB_URL` reads a victim's key K and preorder id now. After the 7-day purge (S9) deletes the victim's row, they insert `(brand, K, sha256(their own body), victim preorder_id)` and send that body to the Edge Function with `Idempotency-Key: K`. The replay path returns the victim's reference **and the victim's real booking token**, which lets them cancel the booking through `cancel-preorder-*`. This contradicts 2.2 (ii) ("cannot ... update preorders") and the S26 guarantee for any booking more than 7 days ahead. Before the purge, the same repointing makes a real customer's retry return someone else's reference (integrity problem). Proven locally: as `app_submitter`, reading key + reference, inserting a key row that points at another preorder with a backdated `created_at`, and updating another key's `preorder_id` all succeeded. **Suggested fix:** (a) `grant insert (brand, key, payload_sha256)` only (so `preorder_id` and `created_at` cannot be set at insert; drop the table-wide insert); (b) `idempotency_keys_update_app_submitter ... using (preorder_id is null and created_at = now()) with check (exists (select 1 from app.preorders p where p.id = preorder_id and p.created_at = now()))`, which ties the fill to the transaction that claimed the key and created the preorder. This needs `select (created_at)` on `preorders` (not personal; add it to the S6 row) and a test proving the subquery works under column grants. (c) In 1c, `find_idempotent_reference` also requires `ik.created_at = p.created_at`. Alternatively, or as well, store `key_sha256` instead of the raw key so a database reader never learns K. Add a test: "a key row pointing at another preorder is refused".
- **QA-017-M2 (Medium; S5, 2.2 (ii), S2). `20261119042119_grant_app_submitter.sql` lines 58-61.** `preorder_items_insert_app_submitter` and `preorder_extras_insert_app_submitter` are `with check (true)`, so a leaked connection can add lines to **any existing customer's preorder**, not only to its own junk rows. Proven locally: a 50 × RM0 dish line was inserted into a preorder created earlier by another role. The kitchen sheet and staff detail would then show dishes the customer never ordered, and the lines no longer add up to `subtotal_sen`. 2.2 (ii) accepts "insert preorders and lines" but describes the response as "remove the inserted rows". Silently changing real bookings is a different risk, and BACKEND.md does not record it. **Suggested fix:** `with check (exists (select 1 from app.preorders p where p.id = preorder_id and p.created_at = now()))` on both (same `select (created_at)` grant as M1), with a test that inserting into an older preorder is refused. Otherwise the user should state in 2.2 (ii) that this is accepted.
- QA-017-L1 (Low; S6, S22, test gap). `supabase/tests/database/01_privileges_test.sql` lines 15-19 and 70-76 use `has_table_privilege`, which returns **false when only column-level privileges exist**. Column-level grants are checked only for `app_submitter` `select` on `preorders`, `update` on `idempotency_keys`, and `select` on lines. A stray `grant select (contact_phone) on app.preorders to authenticated`, or a column `insert`/`update`/`references` grant on another table, would pass every test (shown locally: `has_table_privilege` false, `has_any_column_privilege` true). Fix: add `has_any_column_privilege` checks for `select`, `insert`, `update` and `references` for anon, authenticated, service_role and PUBLIC on every `app` table, and the same for `app_submitter` on every table/privilege its matrix row does not list.
- QA-017-L2 (Low; S3, BACKEND.md 4 intro). `20261119042111_create_submission_tables.sql` line 136. `selection_summary text[]` has no per-element `char_length <= 300` cap, which BACKEND.md section 4 requires. Nothing caps the array length or the `choices` size either. The 64 KB body cap protects the normal path, but a leaked connection can store very large rows. Fix: `cardinality(selection_summary) <= 50`, a per-element length check through an immutable helper function (check constraints cannot contain subqueries), and `pg_column_size(choices) <= 8192` (values to agree).
- QA-017-L3 (Low; S16). `20261119042111_create_submission_tables.sql` lines 197-198. `idempotency_keys.preorder_id` references `preorders (id)` alone, so a `nifayyi` key can point at a `seloka` preorder. Fix: `unique (id, brand)` on `preorders` and a composite FK `(preorder_id, brand) -> preorders (id, brand)` with a matching index. This is the same layer-3 pattern as 2.4.
- QA-017-L4 (Low; S16, S22, tests that prove less than they say). `02_app_submitter_rls_test.sql` covers S16 in one direction only (Nifayyi preorder at a Seloka outlet, Seloka dish on a Nifayyi preorder). S16 asks for "the reverse" and for extras. Cross-outlet extras (`preorder_extras_extra_id_outlet_id_fkey`) and a room from another outlet (`preorders_room_id_outlet_id_fkey`) are not tested, although the FKs exist. `03_structure_test.sql` line 69 ("updated_at is set") passes vacuously, because `updated_at` is `not null default now()`. It does not prove the `set_updated_at` trigger. Fix: insert with an old `updated_at`, update, then assert it changed. Also, `01` checks privileges only on objects that exist now. Add a test that creates a table, sequence and function in `app`/`private`/`api` inside the transaction and asserts that anon, authenticated, service_role, app_submitter and PUBLIC have nothing on them (QA-017 ran this by hand; it passes).
- QA-017-L5 (Low; S7, process). The S7 state is proven **locally only** (`[api] enabled = false`). `config.toml` does not affect the hosted project, which by default exposes `public`/`graphql_public`. The hosted Dashboard check (exposed list empty or Data API off, new tables not auto-exposed) must be done by the user before `db push`. The developer also left three BACKEND.md updates undone (decision 4: `preorders_outlet_id_brand_idx` in 4.2; decision 6: `outlets.created_at` in 4.1; decision 8: local `enabled = false` in S7). Fix: the user does the Dashboard check and records it; the Backend Architect updates BACKEND.md. After the push, rerun the 01/03 catalog queries read-only on the dev project, because hosted default ACLs (owned by `supabase_admin`) were not verified here.
- QA-017-I1 (Info; 2.2 (ii)). A leaked connection can `lock table app.rate_limit_counters in access exclusive mode` (it holds `update`; proven) or use up the 20-connection limit and block every submission. The role's timeouts guard against bugs, not attackers: `statement_timeout` and `idle_in_transaction_session_timeout` are user-settable, so a session can `set` them to 0. This is covered by the existing response (rotate, S1); BACKEND.md could say so.
- QA-017-I2 (Info). Through PUBLIC defaults, `app_submitter` has `TEMP` on `postgres` and `CONNECT` on `_supabase`, `storage_vectors` and the template databases. What it can read there was not checked (not run). On the hosted project the pooler may not route those databases. Consider checking on the dev project after the push.
- QA-017-I3 (Info; naming, section 3). `rate_limit_counters.window_start` is an instant without `_at`. BACKEND.md 4.2 itself uses this name, so fix the plan or rename the column (for example `window_started_at`) before 1c uses it. All other identifiers, constraints (`<table>_<cols>_key|check|fkey`), indexes (`<table>_<columns>_idx`) and policies (`<table>_<command>_<role>`) follow section 3. The per-event trigger names `bump_price_version_on_*` are a documented deviation that Postgres requires.
- QA-017-I4 (Info; S3). No check ties `starts_at` to `visit_date + arrival_time` in Asia/Kuala_Lumpur. The S26 cancel cutoff and the status rules depend on `starts_at`. Consider a check, or a step-1c test asserting it.
- QA-017-I5 (Info). Inserting a duplicate `link_token_sha256` returns `23505` naming `preorders_link_token_sha256_key`. Postgres suppresses the key value (verified with verbose errors), so the only leak is "this hash exists", which is useless for 256-bit tokens.
- QA-017-I6 (Info; S6). The three per-schema `alter default privileges ... revoke ... from anon, authenticated` statements create no `pg_default_acl` rows, because Postgres had granted nothing there. They are harmless no-ops. Closure comes from the global `postgres=X/postgres` function default (PUBLIC removed, confirmed in `pg_default_acl`) and Postgres's owner-only table defaults. Objects created in `app`, `private` and `api` in a rolled-back transaction had empty ACLs, and no role had any privilege on them. `preorders_outlet_id_brand_idx` duplicates the leading column of `preorders_outlet_id_visit_date_idx`, which already serves the `(outlet_id, brand)` FK lookups. Keep it only if the developer's stricter "full key covered" test is wanted (say so in 4.2).

S-rules checked:

- S1 pass: `grep -in password` over migrations and tests finds only the two step-0 comment lines; no secrets in the diff.
- S2 not applicable in 1a (no pricing code); M2 notes that RLS does not protect line integrity.
- S3 partial pass: DB checks match 5.2 for guests, phone (E.164, at most 16 characters), name, notes, item note, quantity, arrival time, total cap, reference format and extras quantity. `selection_summary` caps are missing (L2). No dynamic SQL (grep for `execute`/`format(` finds only trigger `execute function` clauses and comments).
- S4 pass: `relrowsecurity` is true on all 10 `app` tables (test 03); each table's RLS is enabled in the migration that creates it.
- S5 pass to the letter, with M1 and M2 noted: 14 policies, all `TO app_submitter`, none for anon or authenticated (`pg_policies`). The preorders insert WITH CHECK matches S5 exactly, and test 02 proves the refused starting states as the real role. Update policies exist only on `idempotency_keys` and `rate_limit_counters`, each with USING and WITH CHECK.
- S6 pass: revokes verbatim (schemas migration lines 21-33). The `app_submitter` grants equal the matrix row for objects that exist in 1a. Column `select` on preorders covers exactly `id, brand, reference, status, room_id, outlet_id, link_token_key_version`. As `app_submitter`, `select contact_name|contact_phone|notes|link_token_sha256`, `select *`, and `where contact_phone like ...` all give 42501 (test 02 plus QA probe). No schema usage outside `app`, `private`, `public`, `pg_catalog` and `information_schema`; no create anywhere; no tables outside `app` reachable (the `extensions.pg_stat_statements` ACL is unreachable without schema usage). Trigger functions have `proacl {postgres=X/postgres}`. Test gap: L1.
- S7 pass locally, hosted not done (L5): `pg_graphql` is not installed, and REST root, REST table (`Accept-Profile: app`), REST rpc and GraphQL GET/POST with the local publishable key all return 503 (key not printed).
- S8 pass: no `security definer` in the migrations; `prosecdef` is false for both `private` functions; `search_path=""` is set on both.
- S9 to S15 not applicable in 1a (tables only; M1 affects the future S9/S26 design).
- S16 pass at the DB level (composite FKs for preorders `(outlet_id, brand)`, lines, extras and rooms; test 02 cross-brand cases are refused with 23503). L3 and L4 remain.
- S17 pass: `is_available`/`is_verified` default false, and `menu_items_is_verified_check` requires a price.
- S18 pass: no extension version pinned; no dependencies added.
- S19 not applicable.
- S20 pass: the reference check constraint matches 4.2.
- S21 pass for this review (local only). The developer's statement that nothing reached the hosted project was not independently verifiable (not run).
- S22 pass for the functions that exist: both trigger functions are non-executable for anon, authenticated, service_role, app_submitter and PUBLIC (test 01); the REST rpc path returns 503.
- S23 to S26 not applicable in 1a (M1 affects S26 later).

Checks run (local, CLI 2.122.1):

- `npx --no-install supabase test db --local`: PASS, 3 files, 527 tests. File 02 prints two harmless warnings ("no privileges were granted for grant_pg_cron_access / grant_pg_net_access") from its test-only `grant execute on all functions in schema extensions`, which is rolled back.
- `npx --no-install supabase db advisors --local --type all --level info`: no ERROR or WARN; INFO only: 10 `unused_index` and `rls_enabled_no_policy` on `app.menu_imports`. This matches the BE-009 report.
- Catalog queries: `pg_default_acl` (I6); `pg_policies`; owners (all `postgres`, `relforcerowsecurity` false, which is fine because owner access is the admin path); schema, database, table and function reach for `app_submitter`. After the test run, `app_submitter` has no extensions usage and only the automatic creator membership (`postgres`, admin option, no set/inherit), so the test scaffolding did not persist.
- Rolled-back probes as `app_submitter` (via psql in the local DB container): M1 and M2 abuse paths succeeded; personal-column filter refused; `lock table` on `rate_limit_counters` succeeded, on `idempotency_keys`/`preorders` refused; temp table creation succeeded; `has_any_column_privilege` versus `has_table_privilege` demonstration (L1); new-object default privileges (I6).
- HTTP to the local API with the local publishable key: 503 on all Data API paths.
- `grep` for `password`, `security definer`, `execute`, `format(`.

Not run: `/security-review`; any hosted-project check (Dashboard Data API settings, hosted default ACLs, hosted pooler); what `app_submitter` can read in the `_supabase`/`storage_vectors` databases; reproducing the developer's observation that `schemas = []` still exposes `public` (it would need a config change); the role-timeout override (I1 relies on documented Postgres behaviour and was not executed). Nothing committed.

## QA-018 - recheck of QA-017 fixes (BE-010), 19 Nov 2026

**Independent recheck.** Same subagent as QA-017; it did not write BE-009 or BE-010. Local stack only, never the hosted project (S21). No migration, test, config or BACKEND.md file was changed. Probes ran as `app_submitter` (via `set local role`) inside rolled-back transactions with made-up rows. Read: BE-010 in backend.md, the four edited 1a migrations, the three rewritten tests, and the matching BACKEND.md text (sections 3, 4.2, S5, the S6 `app_submitter` row, S7, section 13).

**Verdict: approve with one small fix.** Both Mediums are resolved, and no Critical, High or Medium finding is open. One new Low (QA-018-L1) is a gap in the L2 fix: changing the array's start index skips the length cap. It does not block 1b/1c. It should be fixed, and covered by a test, before the user's `db push`, because the migrations are still unpushed and can be edited in place.

QA-017 findings:

- **M1 resolved.** Probes as `app_submitter`, all against an old preorder and an old filled key written by the admin role:
  - Repointing the filled key: `UPDATE 0`.
  - Inserting a key with `preorder_id`: 42501 (the column grant is now `insert (brand, key, payload_sha256)`).
  - Inserting a key with an explicit `created_at`, even `now()`: 42501.
  - After a simulated purge (the admin deleted the old key), claiming the same key value and filling it with the old victim preorder: refused by the WITH CHECK (42501).
  So the post-purge token-recovery path from QA-017 is closed at the database level. The legitimate flow still works in one transaction: claim with `on conflict do nothing returning`, then a room preorder (`returning reference`), a line, an extra, and the fill (`UPDATE 1`). A second fill gives `UPDATE 0`, and a duplicate claim gives `INSERT 0 0` with no error. The 1c follow-up (`ik.created_at = p.created_at` in `find_idempotent_reference`) is recorded in the migration comment and in BACKEND.md 4.2.
- **M2 resolved.** As `app_submitter`, a line or an extra into an older preorder is refused by RLS. A preorder with a backdated `created_at` is refused by the new `created_at = now()` in `preorders_insert_app_submitter`. Lines into this transaction's preorder are accepted.
- **L1 resolved.** I ran test 01 seven times, each with one stray grant injected in the rolled-back transaction. Every run failed at least one assertion:
  - `select (contact_phone)` to authenticated: 1 failure.
  - `update (status)` on preorders to app_submitter: 1.
  - `references (id)` on outlets to anon: 1.
  - `insert (created_at)` on idempotency_keys to app_submitter: 1.
  - `select (notes)` to PUBLIC: 6.
  - `select (link_token_sha256)` to app_submitter: 2.
  - `update (hit_count)` to service_role: 1.
  The baseline run had 0 failures out of 1,025.
- **L2 partly resolved; see new QA-018-L1.** Boundaries hold for normal arrays (start index 1):
  - Accepted: 300 characters, 50 × 300, 300 multibyte characters (char_length, not bytes), choices of exactly 4,000 bytes.
  - Refused (23514): 301 characters, 301 at position 50, 51 lines, a null element, an empty element, a JSON array as `choices`.
  - 4,001 bytes of `choices` fails the live `pg_get_constraintdef` expression.
- **L3 resolved.** As admin, a `nifayyi` key pointing at a `seloka` preorder fails `idempotency_keys_preorder_id_brand_fkey` (23503). As `app_submitter`, filling a nifayyi key with a seloka preorder created in the same transaction is refused by RLS (`p.brand = brand`).
- **L4 resolved, and the new tests are not vacuous.**
  - The `set_updated_at` tests start from a 2020 value, with the trigger disabled while that value is set, then assert `now()` after a real update.
  - The "earlier customer" line and extra tests select rows with `created_at < now()`. If no such row existed, the insert would affect 0 rows and `throws_ok` would fail, so these tests cannot pass by accident.
  - "Fill a key claimed in an earlier transaction" targets a key the test seeds one hour back (`...0000aa`).
  - The cross-brand fill uses a seloka preorder that the test actually creates.
  - Test 01 now creates a table, sequence and functions in `app`/`private`/`api` and checks nobody gets them.
  - S16 is now tested both ways, plus cross-outlet line, extra and room.
- **L5 open (user action, unchanged):** the hosted Dashboard Data API switch before `db push`, and a read-only catalog rerun on the dev project afterwards. BACKEND.md S7, 4.1 and 4.2 now record decisions 4, 6 and 8.
- **I3 resolved.** `window_start` remains only in historical text (the BACKEND.md section 3 rename note, backend.md BE-010, and an old `tmp/session-6` review). Migrations, tests and BACKEND.md use `window_started_at`, `(bucket, window_started_at)` and `rate_limit_counters_window_started_at_idx`.
- I1, I2, I4, I5, I6: unchanged Info, as BE-010 states.

BACKEND.md versus code (spot check): S5 matches the four changed policies in `20261119042119_grant_app_submitter.sql` (preorders `created_at = now()`; lines and extras `exists ... p.created_at = now()`; key insert `preorder_id is null and created_at = now()`; key update USING and WITH CHECK with `p.brand = brand`). The S6 `app_submitter` row matches the grants exactly: preorders `select` on 8 columns including `created_at`; `insert (brand, key, payload_sha256)` and `update (preorder_id)` on idempotency_keys. 4.2 lists `preorders_id_brand_key`, the brand-scoped key FK and both caps. Section 13 records QA-017 and BE-010.

New findings:

- **QA-018-L1 (Low; S3, BACKEND.md 4 intro). `supabase/migrations/20261119042111_create_submission_tables.sql`, `preorder_items_selection_summary_check`.** The check tests positions 1 to 50 by subscript, but a Postgres array can start at any index. A one-element array `'[51:51]={<100,000 characters>}'` was **accepted**, as were `[0:0]` and `[-100:-100]` arrays holding a 301-character element. `cardinality` is 1 and positions 1-50 are null, so `coalesce(..., true)` passes. The size cap can therefore be bypassed by someone with a leaked connection (the same threat as QA-017-L2). The server builds normal arrays, so the normal path is unaffected. Separately, a 2-D array makes `array_position` raise 0A000 ("multidimensional arrays not supported"). It is still refused, but with an unmapped error code instead of 23514. **Fix:** add `and (cardinality(selection_summary) = 0 or (array_ndims(selection_summary) = 1 and array_lower(selection_summary, 1) = 1))` before the other terms. All three functions are immutable. Add tests in 03 for `[51:51]`, `[0:0]` and a 2-D array.
- **QA-018-I1 (Info; M1/M2 design limit).** The same-transaction rule rests on `now()` being the transaction start time. Two transactions that start in the same microsecond share `now()`. An attacker holding up to 20 connections cannot choose that timing, so this is not practical, but it is the theoretical bound of the design. The 1c follow-up `ik.created_at = p.created_at` keeps working under it.
- **QA-018-I2 (Info; for 1c/1d).** The policies now rely on the whole submission running in **one** transaction: claim key, insert preorder, lines, extras, fill. That matches 5.3. `submit_preorder` must never set `created_at` explicitly, never split the claim into an earlier transaction, and the Edge Function must not run its statements in autocommit mode. If any of these happen, every legitimate fill or line insert will fail with 42501 (fail-closed, not a hole). Worth one 1c test that runs the real function as `app_submitter`.
- Checked, no issue: `app_submitter` cannot give someone else's row `created_at = now()`. It has no `update` on preorders, and its only update column on idempotency_keys is `preorder_id`. `created_at` select on preorders exposes no personal data. `on conflict do nothing returning` works with the column-level insert grant.

Checks run (local, CLI 2.122.1):

- `npx --no-install supabase test db --local`: PASS, 3 files, 1,110 tests (the same two harmless scaffolding warnings in 02).
- `npx --no-install supabase db advisors --local --type all --level info`: no ERROR or WARN; INFO only: 9 `unused_index` and `rls_enabled_no_policy` on `app.menu_imports`. This matches BE-010.
- Probe script (scratchpad `probe4.sql`, rolled back) as `app_submitter`: the M1, M2, L3 and legitimate-flow results above. As admin: the L2 boundary matrix and the array-bounds bypass.
- Test 01 with seven injected stray grants (L1 results above), with pgTAP created inside the rolled-back transaction.
- `grep`: `password` only in the step-0 migration comments; no `security definer` statement. The `config.toml` diff is unchanged from QA-017.
- HTTP with the local publishable key: REST root, REST table and GraphQL all 503.

Not run: `/security-review`; any hosted check (L5); a real `submit_preorder` run (does not exist until 1c). Nothing committed.

**QA-018-L1 recheck (BE-011): resolved.** The live constraint now begins with `(cardinality(selection_summary) = 0 or (array_ndims(selection_summary) = 1 and array_lower(selection_summary, 1) = 1))` (`pg_get_constraintdef`). Probe `probe5.sql` ran as `app_submitter` (`current_user` confirmed) in a rolled-back transaction, inserting lines into a preorder created in that same transaction:

- **Accepted:** an empty `{}`, one 300-character line, 50 × 300, and `array_prepend` onto `{}`.
- **Refused with 23514:**
  - Out-of-range start index: `[51:51]` with 100,000 characters; `[0:0]` and `[-100:-100]` with 301 characters; `[2:2]` and `[0:1]` with short valid text; `array_append` onto a `[51:51]` array.
  - Wrong shape: a 2-D 2×2 array, a 2-D 1×1 array with 301 characters, a 3-D array, and a 2-D `[1:1][51:51]` array.
  - Too many or wrong elements: cardinality 51 and 100,000; 49 valid lines plus a null; `[1:2]` with a 301-character second element.

The 2-D case now returns 23514 instead of 0A000. Postgres does not promise the order in which it evaluates `and`, so a future planner could reach `array_position` first and raise 0A000 again. The row would still be refused, so this is Info only. The 03 tests now cover `[51:51]`, `[0:0]` and a 2-D array.

Checks:
- `npx --no-install supabase test db --local`: PASS, 3 files, 1,115 tests.
- `npx --no-install supabase db advisors --local --type all --level warn`: "No issues found".

**Final QA verdict for step 1a: approve.** No Critical, High, Medium or Low finding remains open in the code. Two items remain before the migrations reach the hosted project:
- QA-017-L5 (user action, required before `db push`): turn off the Data API, or empty its exposed-schema list, in the hosted Dashboard. Afterwards, rerun the catalog checks read-only on the dev project.
- QA-018-I2 (carried into 1c): the submission must run in one transaction.

Info items QA-017-I1, I2, I4, I5, I6 and QA-018-I1 are recorded and accepted as they stand. `/security-review` was not run. Nothing committed.

<!-- Moved from qa-review.md on 25 Nov 2026 (session 16 close), unchanged. -->

## QA-019 - independent review of BE-012 (step 1b seeds), 19 Nov 2026

**Independent review.** Same reviewer subagent as QA-017/018; it did not write BE-012. Branch `feat/backend-step-1b`, uncommitted. Local stack only, never the hosted project (S21). No code, config, test or BACKEND.md file was changed. Running the generator rewrote its two outputs, but they came out byte-identical to the files under review.

Reviewed:
- `tools/build-nifayyi-seed.ts`;
- the generated `supabase/seeds/nifayyi.sql` and `supabase/tests/database/04_seed_test.sql`;
- migration `20261119063449_allow_repeated_menu_item_zeoniq_codes.sql`;
- the `config.toml` diff (`[db.seed] sql_paths = ["./seeds/*.sql"]`);
- the fixture change in `02_app_submitter_rls_test.sql`;
- the BACKEND.md diff (header, 4.1, 4.4, Q15 note, 5.4 `item_unavailable`, section 7 row 1b).

Checked against BACKEND.md 3, 4.1, 4.4, 5.4, section 7 row 1b, and PRODUCT.md lines 24-26, 45, 49 and 67-74.

**Verdict: approve with fixes** (0 Critical, 0 High, 0 Medium, 4 Low, 4 Info). The seed only touches `outlets`, `rooms`, `extras`, `menu_imports` and `menu_items`, plus one temporary table, and only Nifayyi rows. It is atomic, an unchanged re-import writes nothing, and the values match PRODUCT.md. Fix L1 (an approver decision on a data question) and L2/L3 (small generator changes) before the first hosted import. L4 can follow.

Findings:

- **QA-019-L1 (Low; data correctness, S2, 4.4 go-live mapping). `20261119063449_allow_repeated_menu_item_zeoniq_codes.sql`; BACKEND.md 4.1.** Dropping `unique (outlet_id, zeoniq_code)` is reasonable for the real data, and price authority is not weakened: the server reprices by `(outlet_id, slug)` row, and every listing comes from the reviewed import. But the stated reason ("the same POS item listed under several categories") is not always true. At Warung Theater, code **DS19** is used for both "GELATO APPLE PEAR SORBET" and "GELATO PINEAPPLE SORBET" (same price, three listings). So an apple-pear order would reach the POS and kitchen ticket under a code that also means pineapple. Other cases:
  - **NK038** has two listings whose option groups differ.
  - **IT20** and **WT11** differ only in name spelling.
  - All 25 repeated codes currently have one price each.

  The unique constraint would have stopped this import. Nothing now flags it. **Fix:** the generator (and the dry-run report) should list every repeated code whose listings differ in name, price or option groups. The approvers (Ms Azreen, Mr Jon) should confirm with Zeoniq whether DS19 is really one item, and the user decides. Optionally, stop the import when repeated codes have different prices. Correct the BACKEND.md 4.1 wording. Do not invent a mapping.
- **QA-019-L2 (Low; 4.4, S17, operational safety). `tools/build-nifayyi-seed.ts` lines 125-174.** Every run of the generated file also upserts the reference data. The outlets upsert sets `accepts_preorders = true` and `brand = excluded.brand`, and the rooms and extras upserts overwrite every value. Re-applying the file after a menu refresh would therefore:
  - silently reopen an outlet someone had closed (`accepts_preorders = false`) by reviewed SQL;
  - revert any room or extra change made outside the script, for example a future section `turnaround_minutes` decided by the user;
  - and the dry run, which reports dishes only, would show none of this.

  A slug clash with another brand's outlet would also be rewritten to `nifayyi` instead of failing. **Fix:** leave `accepts_preorders` and `brand` out of the outlets `do update` (or add `where app.outlets.brand = excluded.brand` so a clash updates nothing and the join below fails visibly). Either make the dry run also report outlet, room and extra differences, or split the reference seed from the repeatable menu import.
- **QA-019-L3 (Low; S3, quoting). `tools/build-nifayyi-seed.ts` lines 32-45.** `text()` doubles single quotes and relies on `standard_conforming_strings = on`, which holds locally and is the Postgres and Supabase default. I ran a harness using the same rule over 16 hostile strings and 4 JSON objects (quotes, backslashes, `$$`/`$tag$`, `--`, `/* */`, `E'...'`, a fake `'); delete ...; --`, CR/LF/tab, emoji, U+2028). With the setting on, all 20 round-tripped exactly, and the 04 test's own tricky string also passes. With the setting **off**, a value ending in a backslash followed by a quote breaks out of the literal: Postgres reported "trailing junk", which is the shape of an injection. The seed already contains backslashes (JSON escapes such as `\"` and `\n` in one option description), and those would be silently changed. The seed is only applied by the user, and the data comes from the repository, so this is hardening. **Fix:** add `set local standard_conforming_strings = on;` right after `begin;` in the seed and in test 04. For the single-statement dry run, emit `E'...'` literals that double both backslashes and quotes, which works under either setting. Dollar quoting does not collide: the seed uses none. In test 04, the only `$$` blocks wrap room and extra slugs and kinds (fixed values checked against PRODUCT.md), never menu text, and the tricky string sits outside them.
- **QA-019-L4 (Low; section 7 row 1b, tests prove less than they claim). `04_seed_test.sql`.**
  - "An unchanged re-import rewrites nothing" stages its data **from the database itself**, so it is circular. It cannot catch a difference between the website data and what Postgres stores (jsonb normalisation, `''` versus null, numeric types).
  - "A price change bumps that outlet once" updates `menu_items` directly, so it tests the trigger, not the import path.
  - Nothing proves that the missing-dish update leaves other brands alone.

  I closed the first gap by hand: re-applying the **real** seed file inside a rolled-back transaction rewrote 0 dishes and moved no `price_version`. The dry run also reported 0 changed. **Fix:** in 04, stage the same VALUES as the seed (the generator already has them) and assert 0 rows rewritten. Change one staged price and apply it, then assert exactly one bump at that outlet and none at the other. Insert a Seloka outlet and dish in the test, run apply, and assert the dish is untouched.
- QA-019-I1 (Info; dry run). `execFileSync(process.execPath, [cli, 'db', 'query', '--local', ..., '-f', file])` uses no shell, and its arguments are constants. Data reaches only the SQL file, through the same quoting as L3. The query is one prepared statement, so nothing can be stacked onto it, and it only reads. But "read-only" is by construction, not enforced: it runs as `postgres`, so it is only as safe as L3's quoting. It targets `--local` only. Approvers currently see a local difference, not the hosted one (the developer already notes this).
- QA-019-I2 (Info; 4.4 wording). One import can bump an outlet's `price_version` more than once, because the rooms, extras, dishes and missing-dish statements each fire the statement trigger. After a fresh seed, the versions are 2 (Warung Kafe) and 4 (Warung Theater). This is harmless because only the change matters, but "bumps once per outlet" holds per statement, not per import.
- QA-019-I3 (Info; S24). The seed sets `turnaround_minutes = 180` for the Private Room and Dining Hall, as the user decided (PRODUCT.md lines 26 and 49), and null for sections. That lifts the first S24 gate in data. The remaining gates (staff list/confirm in step 2, room rate limits) must still keep room submissions closed in the 1c/1d code. `accepts_preorders = true` for both Nifayyi outlets is fine on the dev project; the production launch still waits for step 2 (S23).
- QA-019-I4 (Info). The 02 fixture change only limits the test's menu rows to its own outlets and import. No assertion was weakened: every 02 lookup is by test slug, or by `created_at` for the same-transaction rules. The developer already noted the stale `rooms.ts` comment ("restaurant has not set a maximum").

Checks against the focus list:

- **S16 / S17 (brand and scope):** the seed contains only `insert`/upsert into the five reference and menu tables, one temporary table, and one `update` of `menu_items` filtered to `o.brand = 'nifayyi'` and the outlets in this import. There is no grant, alter, drop, delete or truncate, and 0 occurrences of "seloka". The generator imports only `nifayyi-menu.ts` (`data/menu.json`, `menu-options.json`), `menu.ts`, `options.ts`, `rooms.ts`, `visit.ts` and `nifayyi-site.ts`, never `data/seloka/`, and it stops on any item id starting with `seloka`. Unverified dishes would be stored with `is_verified` false, and every dish in this snapshot is verified and priced.
- **One transaction:** I ran a copy of the seed with the first outlet renamed and one dish price set to -1, through psql **without** ON_ERROR_STOP. The check violation aborted the transaction, the final `commit` became ROLLBACK, the outlet name and `price_version` were unchanged, and there was still exactly 1 `menu_imports` row. Afterwards the local DB matched its pre-test state.
- **Unchanged re-import:** the real seed re-applied in a rolled-back transaction rewrote 0 dishes, left `price_version` at 2 and 4, kept 0 dishes off the menu, and added 1 extra `menu_imports` row (provenance, by design).
- **Missing items:** never deleted; set to `is_available = false` and stamped with the new import id; only Nifayyi outlets in this import are affected (test 04 covers one case).
- **Values vs PRODUCT.md** (line 24: packages, line 26 and 49: gap, line 45: extra hours, lines 67-74: sections):
  - Private Room: 25, 30 on request, minimum 15, 3 h, min spend RM500/RM1,000, deposit RM300/RM500, gap 180.
  - Dining Hall: 60, minimum 40, 3 h, RM1,200/RM3,000, deposit RM600/RM1,500, gap 180.
  - Sections A/C/S: no maximum, minimum 15, no fixed time, no minimum spend, RM300 deposit every day, equipment in S only, gap null (undecided).
  - Extras: microphones RM50, projector RM100, projector-microphone RM150 (each at most 1), extra hour RM100 with a maximum of 6.
  - All match, and the generator stops on any mismatch.
- **Naming (section 3):** `menu_items_outlet_id_zeoniq_code_idx`, slugs `extra-hour`, `theater-*`, `outlet_id`; the temporary table `nifayyi_menu_import` is not a schema object. Pass.
- **BACKEND.md versus code:** 4.4 steps 2-4, 5.4 and section 7 row 1b match the generator. The 4.1 Zeoniq wording is contradicted by DS19 (L1).
- **Config:** seeds load only on local `db reset`/`start`; `db push` does not apply them unless asked. Pass.
- S1: no `password` in the generator, seed or new migration. S8: none added. Privileges, policies and grants are unchanged by 1b (the new migration only swaps a unique constraint for a plain index).

Checks run (local, CLI 2.122.1):

- Generator run twice: byte-identical outputs each time, and identical to the files under review (sha256 compared). Output: 2 outlets, 5 rooms/sections, 4 extras, 325 dishes (142 + 183).
- `npx --no-install supabase migration list --local`: 6 migrations applied.
- `npx --no-install supabase test db --local`: PASS, 4 files, 1,135 tests.
- `npx --no-install supabase db advisors --local --type all --level warn`: "No issues found".
- Dry run (`--dry-run`): nifayyi-warung 142 unchanged and warung-theater 183 unchanged; 0 new, changed or missing.
- Rolled-back real re-seed (idempotence), forced-failure seed copy (atomicity), quoting harness (scratchpad `quote.mjs`), and the repeated-code query (L1).

Not run: `/security-review`; any hosted check; a dry run against a hosted project (not built). I did not run the generator against crafted frontend data, because that would mean editing the website data. Its quoting was tested through an identical harness instead. Nothing committed.

## QA-020 - recheck of QA-019 fixes (BE-013), 19 Nov 2026

**Independent recheck.** Same reviewer as QA-019; it did not write BE-012 or BE-013. Local stack only, never the hosted project (S21). No code, config, test or BACKEND.md file was changed. The generator rewrote its two outputs byte-identically. I ran a local `supabase db reset` so the database held the current seed. Every probe ran in a rolled-back transaction.

One slip on my side: one mutation run created the `pgtap` extension outside a transaction. I dropped it straight away, and the local database is back to its earlier state (0 `pgtap` rows, outlets and rooms unchanged, 1 `menu_imports` row).

Read: BE-013 in backend.md, the rewritten `tools/build-nifayyi-seed.ts`, the regenerated seed and test 04, and BACKEND.md 4.1, 4.4 and Q27.

**Verdict for step 1b: approve.** All four QA-019 Lows are resolved. One new Low (QA-020-L1) is a small hardening fix in the generator's comment header. It does not block, but it should be fixed before the first hosted import. Two items still sit with people, not code:
- Q27: the approvers (Ms Azreen, Mr Jon) confirm the repeated codes with Zeoniq, then the user decides.
- QA-017-L5: the hosted Data API switch before `db push`.

QA-019 findings:

- **L1 resolved.** The generator, the seed header and the dry run list the same 4 repeated codes whose listings differ, all with one price each:
  - IT20 and WT11: name differs;
  - DS19: apple pear versus pineapple sorbet;
  - NK038: options differ.

  These match my own query in QA-019. Codes are never changed or mapped; the migration is unchanged. BACKEND.md 4.1 now says a repeat is "usually, not always" the same item, and that the POS mapping goes per listing (slug), never by code alone. Open question 27 is in section 9 and not answered.
- **L2 resolved.** Outlets, rooms and extras use `on conflict ... do nothing`. I re-applied the real seed in a rolled-back transaction after closing warung-theater and changing a section's `min_guests`:
  - the outlet stayed closed and `min_guests` kept the SQL value;
  - 0 dishes were rewritten and neither `price_version` moved.

  With nifayyi-warung moved to brand `seloka`, the seed's `do $brand_check$` block raised P0001 ("belongs to another brand; nothing was changed") inside the transaction. I ran the dry run's reference query after four local changes (closed outlet, section `min_guests` and `deposit_weekend_sen`, extra-hour `max_quantity`, a deleted extra). It named every one: `outlet warung-theater: accepts_preorders`, `room theater-section-c: min_guests, deposit_weekend_sen`, `extra extra-hour: max_quantity`, `extra projector: missing (the seed adds it)`.
- **L3 resolved.**
  - The seed and test 04 run `set local standard_conforming_strings = on` right after `begin;`.
  - The dry run uses `E'...'` literals.
  - I copied the new `text()` and `escapedText()` into my harness (`quote2.mjs`) and ran 18 hostile strings and 4 JSON objects (22 values). Standard literals with the setting on: 22/22 round-trip. `E''` literals with the setting on: 22/22. `E''` literals with the setting off: 22/22. Standard literals with the setting off still break, as expected, which is why the seed sets it.
  - The generator's own 10-string self-check and test 04's 20 Postgres checks (10 on, 10 `E''` with off) also pass.
- **L4 resolved, and the tests are not vacuous.** Test 04 re-applies the seed's own values and covers:
  - an imported price change (that outlet +1, the other unchanged);
  - a missing dish;
  - an untouched Seloka fixture dish;
  - the L2 cases.

  I checked it with mutants, each run in a rolled-back transaction with `pgtap` loaded:
  - outlet upsert that reopens the outlet again: 3 of 44 tests fail;
  - room upsert that overwrites `min_guests` again: 5 fail;
  - missing-dish step disabled: 4 fail;
  - dish upsert that always rewrites: 6 fail;
  - unmodified test: 0 failures.

New finding:

- **QA-020-L1 (Low; S3, generation safety). `tools/build-nifayyi-seed.ts` line 177.** The approver report is written as `-- ` comment lines **above `begin;`** in the seed. Names go through `oneLine()`, and ids and outlet slugs are validated, but the Zeoniq **code** is inserted raw. A code containing a line break would end the comment, and the rest of that line would run as SQL, as `postgres`, outside the seed's transaction. Today all 265 codes in `menu.json` match `^[A-Za-z0-9_-]{1,40}$`, and the data comes from the repository, so this is hardening only. **Fix:** validate codes against that pattern in the generator's checks (it stops on a mismatch), or pass them through `oneLine()`. Optionally, move the report below `begin;`.

Also checked (nothing broken by the rewrite):
- Determinism: two runs gave identical sha256 values (seed `1bba243d...`, test `908f62a9...`), equal to BE-013's.
- Values vs PRODUCT.md: the constants are unchanged from QA-019, and the generator still stops on any mismatch.
- One transaction: the brand-clash raise aborted the whole seed.
- Scope: the seed's statements are `begin`, `set local`, the brand-check `do` block, inserts into `outlets`, `rooms`, `extras`, `menu_imports` and `menu_items`, one temporary table, the `menu_items` upsert and the Nifayyi-only missing-dish `update`, then `commit`. There is no grant, alter, drop, delete or truncate, and no Seloka row.
- Dollar quoting: the `$brand_check$` and `$brand_test$` blocks contain only validated slugs.

Checks run (local, CLI 2.122.1):
- Generator twice: byte-identical.
- `npx --no-install supabase db reset --local`: 6 migrations and the seed applied.
- `npx --no-install supabase test db --local`: PASS, 4 files, 1,159 tests.
- `npx --no-install supabase db advisors --local --type all --level warn`: "No issues found".
- Dry run: 142 and 183 dishes unchanged, reference differences "none", 4 flagged codes.
- Rolled-back probes for L2 (re-seed, brand clash, reference report), the quoting harness, the 4 test mutants, and a check of the code character set in `menu.json`.

Not run: `/security-review`; anything hosted; a hosted dry run (not built). Nothing committed.

## QA-021 - independent review of BE-015 (step 1c submission functions), 20 Nov 2026

**Independent review.** Reviewer subagent (reality-checker style); it did not write BE-015. Worktree `.claude/worktrees/backend`, branch `feat/backend-step-1b`, uncommitted. Local stack only (S21). No migration, test, script or BACKEND.md file was changed. Every probe ran in a rolled-back transaction as `app_submitter` (`grant app_submitter to postgres with inherit false, set true; set local role app_submitter`), except the concurrency script, which logs in as the real role. No `db reset` was run.

Reviewed: migration `20261119190853_create_submission_functions.sql`; test `05_submission_functions_test.sql`; the `01_privileges_test.sql` edit; `tools/test-submission-concurrency.sh`; `.gitattributes` and the regenerated `04_seed_test.sql`. Checked against BACKEND.md 3, 4.2, 5.1-5.4, 6 (S2, S3, S5, S6 matrix, S8, S9, S10, S13, S22), section 7 row 1c, BE-015's design choices, and the Supabase Postgres skill (security-privileges, security-rls-basics, data-upsert, lock-deadlock-prevention, lock-short-transactions).

**Verdict: approve with fixes** (0 Critical, 1 High, 1 Medium, 1 Low, 8 Info). The functions match BACKEND.md: SECURITY INVOKER, `search_path = ''`, fully qualified names, no dynamic SQL, EXECUTE only for `app_submitter`, key claimed first, atomic counters, section 3 rounding, `created_at` never set by hand. Every error raised inside the four functions carries only a code word and a constraint name. Fix H1 before merging (trivial); decide M1 before step 1d.

Findings:

- **QA-021-H1 (High; evidence, row 1c gate). `supabase/tests/database/05_submission_functions_test.sql:11`.** `select plan(102)`, but the file has 82 assertions. `supabase test db --local` today reports **FAIL** ("Bad plan. You planned 102 tests but ran 82"); all 82 that run pass. BE-015 records "PASS, 5 files, 1,257 tests (05 passed on its first run)", which does not match the current file (file saved 03:25, tracker 03:28). **Fix:** `plan(82)` (or `no_plan()` as in 01), rerun the suite, correct the BE-015 evidence.
- **QA-021-M1 (Medium; S13). `20261119190853_create_submission_functions.sql:291` (`p_preorder jsonb`).** A personal-data path the exception block cannot catch: the `jsonb` parameter is parsed at bind time, before the function starts. A string holding a lone UTF-16 surrogate (`\ud800`) or `\u0000` makes Postgres return, and write to its own log, `CONTEXT: JSON data, line 1: ...` with the JSON text up to the bad character. Probed with a bound parameter (psql `\bind`): the context showed the test phone and test name. JavaScript's `JSON.parse` accepts a lone surrogate and `JSON.stringify` writes it back as `\ud800`, so it reaches the database unless the Edge Function rejects it. 5.2 rejects `\u0000` and control characters but does not name lone surrogates, and S13's never-log list does not name the error's context (`where`) field. (`p_key uuid` has the same shape, `invalid input syntax for type uuid: "<value>"`, but the key is not personal and is checked in 5.1 step 1.) **Fix (owner/user to choose):** take `p_preorder text` and cast it to `jsonb` inside the exception block (caught as 22P02/22P05, nothing logged), or add to 5.2 "reject lone surrogates in every string" with a test. Either way, add the error context (`where`) to S13's never-log list.
- **QA-021-L1 (Low; defence in depth, 4.2). `20261119190853_create_submission_functions.sql:439`.** The reference prefix is not tied to the brand: a Nifayyi preorder with `p_reference = 'SL-...'` was saved. The Edge Function makes the reference and the prefix is a proposal (Q19), so this is hardening: check `left(p_reference, 2)` against `p_brand` (or a table check) once Q19 is answered.
- **QA-021-I1 (Info; S5/S8, answering BE-015's question).** The functions give a leaked `app_submitter` login nothing it lacked: each reads or writes only what the role's own grants and policies allow (`pricing_snapshot` reads reference tables; `find_idempotent_reference` reads granted `preorders` columns). The 1a residual remains, confirmed by probe: a direct `insert into app.preorders` with consistent but arbitrary totals and `status = 'confirmed'` succeeds, bypassing repricing and the phone limit. Closing it would need SECURITY DEFINER (S8 deviation). Recommend the user records acceptance of this residual (section 11 or 13), with password rotation (S1) as the control.
- **QA-021-I2 (Info; S13, positive).** Even uncaught, a check violation raised directly as `app_submitter` carries no `DETAIL: Failing row contains`, because the role lacks `select` on those columns: a second layer behind the exception blocks.
- **QA-021-I3 (Info). `20261119190853_create_submission_functions.sql:115-121`.** Two-dimensional arrays passed to `hit_rate_limits` raise `0A000` from `array_position` (fixed Postgres text, no values), outside the caught classes, so the Edge Function would answer 500. It always passes 1-D arrays; optionally add `array_ndims(...) = 1` to the guard.
- **QA-021-I4 (Info; section 3).** Rounding at lines 401-402 is the section 3 formula in bigint (truncating division of non-negative values = floor). 05 checks only 2000 sen -> 120; consider a half-sen case (25 sen at 600 bp -> 2) so the `+ 5000` cannot silently go.
- **QA-021-I5 (Info).** The function does not re-check the Edge Function's field rules: a numeric `contact_name` was stored as text and a 2020 `visit_date` was accepted. This is BE-015's stated split (5.2 in TypeScript, DB checks as backstop); noted so step 1d's tests cover them.
- **QA-021-I6 (Info; naming, section 3).** `pricing_snapshot` returns `outlet.has_rooms`; section 3 forbids `has_` for boolean columns. It is a JSON key, not a column, but "one spelling per idea" suggests `is_room_required` or similar.
- **QA-021-I7 (Info; tests).** 05 lines 14-15 grant `app_submitter` EXECUTE on every `extensions` function (rolled back; needed for pgTAP); the functions under test use none, so nothing is masked. The script's timeout check uses `pg_sleep(6)`, not a slow function call; acceptable. Row 1c's "insert with `status` outside the S5 policies" is covered by 02 as `app_submitter`; `is_active` waits for step 3.
- **QA-021-I8 (Info; concurrency).** No deadlock path found: a submission locks its key, then the phone counter, then the new preorder's unique values; same-key callers wait on the key (then replay or claim), same-phone callers wait on the counter, and `hit_rate_limits` inserts sorted, de-duplicated buckets. A same-key wait counts against `lock_timeout` 2s. A key claimed by a leaked login and left without a preorder gives `find` no row and `submit` `idempotency_key_reused`; only a known key can be squatted. For 1d: call `hit_rate_limits` and `submit_preorder` in separate short transactions, so the hot brand-bucket row is never held during a submission.

Also checked (no finding):
- Every row 1c item runs as `app_submitter`: success, replay, mismatch, wrong-brand outlet, Seloka dish at Nifayyi, other-outlet dish, cross-outlet extra (FK 23503), unverified dish, unit price below base, stale `price_version`, forced check violation without values (05); concurrent same key, rollback then claim, atomic counter, phone limit under concurrency, role timeouts (script, real login).
- S13 probes inside the functions, each answered with only SQLSTATE + `validation_failed` (+ constraint): quantity 99999999999, `int` overflow in a line total, null unit price on one of two lines (23502), float and object `total_sen`, scalar item element (22023), string and uneven nested `selection_summary`, non-numeric `guest_count`, garbage date and time, phone pattern, oversized object `notes`, array `choices`, empty item note, empty and 201-character buckets; 100,000 lines -> P0001 `validation_failed`; negative SST rate -> `price_changed`.
- Grants: only `postgres` and `app_submitter` hold EXECUTE on the four functions; none is SECURITY DEFINER; all set `search_path=""`; 01's exclusion lists exactly the four signatures. No `execute` or `format()` in the migration.
- ON CONFLICT with column-level insert grants and the `created_at = now()` policies works in one transaction (QA-018-I2); the `ik.created_at = p.created_at` follow-up is in `find_idempotent_reference`; a refused submission leaves its key and phone count unclaimed.
- `.gitattributes` `-text` on the two generated files: hashes `1bba243d...` and `908f62a9...` equal the reviewed ones; `git ls-files --eol` shows the 04 working copy `w/mixed` (the deliberate CR) with `-text`, so the next commit keeps it; 04 passes.

Checks run (local, CLI 2.122.1):
- `npx supabase test db --local`: **FAIL** (05 bad plan, H1); 01-04 pass. 05 run through psql with pgTAP loaded inside its transaction: 82/82 ok.
- `bash tools/test-submission-concurrency.sh`: PASS, 12 checks.
- `npx supabase db advisors --local --type all --level warn`: "No issues found".
- About 35 rolled-back probes as `app_submitter` (above), the bound-parameter JSON probe (M1), and catalog queries for ACLs, `prosecdef`, `proconfig`, role settings and unique keys.

Not run: `/security-review`; the S22 HTTP check (local Data API off); anything hosted. Nothing committed.

## QA-022 - recheck of the QA-021 and 1c security review fixes (BE-015 "Review fixes"), 20 Nov 2026

**Independent recheck.** Reviewer subagent; it did not write BE-015 or its fixes. Worktree `.claude/worktrees/backend`, branch `feat/backend-step-1b`, uncommitted. Local stack only (S21), all 8 migrations applied (checked in `supabase_migrations.schema_migrations`). No migration, test, script or BACKEND.md file was changed; no `db reset`. Probes ran as `app_submitter` (`grant app_submitter to postgres with inherit false, set true; set local role app_submitter`) inside `begin ... rollback`; test-only helpers (one SECURITY DEFINER trigger function to simulate a race) were created inside the same rolled-back transactions. `supabase/functions/` (step 1d, in progress) was not reviewed.

Reviewed: `20261119190853_create_submission_functions.sql` (as changed), the new `20261119193506_tighten_app_submitter_policies.sql`, the 01, 02 and 05 test changes, `tools/test-submission-concurrency.sh`, BACKEND.md 5.3 "As built in step 1c" and S13, against QA-021 and `tmp/session-13/security-review-1c.md`.

**Verdict: approve step 1c** (0 Critical, 0 High, 0 Medium, 2 Low, 3 Info new). Every original finding below is resolved or correctly handed on. The two new Lows do not block merging 1c; handle L1 in step 1d (or with a one-line handler in the function), and L2 before the user records the residual.

Recheck of the original findings:

- **QA-021-H1: resolved.** `plan(96)` in 05 and `plan(49)` in 02 match the files; `supabase test db --local` PASS, 5 files, 1,282 tests (matches BE-015).
- **QA-021-M1: resolved.** `p_preorder_json text` is cast inside the function. Probed with text holding `\ud800`, an escaped NUL and broken JSON: `22P02` / `22P05` / `22P02` `validation_failed`, empty constraint, context only the function name and line. Control: the same text cast to `jsonb` outside the function still shows `CONTEXT: JSON data, line 1: {"contact_name":"<name>"...`. The old `jsonb` signature no longer exists (42883). S13 now names the error context (`where`). 3 tests in 05.
- **QA-021-L1 / security L3: resolved.** `preorders_reference_brand_check`. Through the function an `SL-` reference on a Nifayyi preorder gives `23514 validation_failed preorders_reference_brand_check` (test); a direct insert gives the same 23514 with no `DETAIL` (probe).
- **QA-021-I3: resolved.** `array_ndims(...) <> 1` in the guard; 2-D arrays give `P0001 validation_failed` (test and probe).
- **QA-021-I6: resolved.** `is_room_required` in `pricing_snapshot` and its test; no `has_rooms` left outside `supabase/functions/`.
- **Security L1: resolved; residual wording open (QA-022-L2).** Probed as `app_submitter`: a direct preorder at a closed outlet, at `price_version` - 1 and + 1: 42501 each; a line with a made-up name, below the menu price or for an unverified dish: 42501 (tests); an extra above `max_quantity` or at another price: 42501; a matching room preorder plus an extra within `max_quantity`: accepted, so step 3's path is not blocked (`app_submitter` has `select` on every column the policies read). The legitimate function path still passes (suite, script, control call).
- **Security L2: resolved.** Table `update` revoked, column `update (hit_count)` only; changing `bucket` or `window_started_at`: 42501; `hit_count = 2000000000` or `= 0`: `P0001 validation_failed`; `+ 1` accepted (accepted residual). The trigger function needs **no EXECUTE grant**: `has_function_privilege('app_submitter', ..., 'execute')` is false and its ACL is `postgres` only, yet it fires for `app_submitter` (refusing the direct update) and lets `hit_rate_limits` count 1, 2, 3 and the script's 20 concurrent hits. Postgres checks EXECUTE on a trigger function only at `create trigger`, not when it fires.
- **Security L4: resolved.** 05 adds a Nifayyi request to a Seloka outlet, a Seloka request with a Nifayyi dish and the Nifayyi snapshot of a Seloka outlet; 02 adds a Nifayyi dish on a Seloka preorder.
- **Security I1: resolved.** `jsonb_array_length(items) not between 1 and 100` comes before any line is read (the `jsonb_typeof` test before it means a scalar `items` gives `validation_failed`, probed). The text is still parsed in full first, bounded by `statement_timeout`.
- **Security I6: resolved.** The script selects the container with `grep -x 'supabase_db_Nifayyi_Reservation_Customer_Project'` and stops when it is missing.

Specific questions:

- **02's owner-run foreign-key tests really bypass RLS.** The `app` tables are owned by `postgres`, `relforcerowsecurity` is false, and `postgres` has `rolbypassrls`. Also, Postgres checks the RLS `with check` before constraints and foreign keys, and no policy names `postgres`; if RLS applied, those inserts would fail with 42501, not 23503. The 23503 results therefore prove the foreign keys.
- **No new value leaks (S13).** The new errors are an RLS refusal (42501, table name only), the trigger's `P0001 validation_failed`, column permission denied, and the caught 23514. None carries a `DETAIL` or a value. Locally `log_parameter_max_length_on_error` is 0, so a logged failing statement does not log bound parameters (step 1d must bind values, not inline them).

New findings:

- **QA-022-L1 (Low; error contract 5.4; S13 safe). `20261119190853_create_submission_functions.sql:358-378` and `:441-477`, with the new insert policies.** Under READ COMMITTED each statement in the function takes a new snapshot. If a menu import commits between the function's outlet/dish check and its inserts (price bump, dish made unavailable, outlet closed), the insert policy refuses the row with **uncaught `42501` "new row violates row-level security policy for table "preorders"** (or `preorder_items`). Reproduced in a rolled-back transaction by bumping `price_version` from a test trigger fired by the phone-counter upsert; the control call without the bump saved. The message and context hold only the table name and the function's own SQL text, no values, and nothing is saved (the whole transaction rolls back). Before this change the row would have been saved at the old prices; now the customer gets 500 `server_error` instead of 409 `price_changed`, although a retry would succeed. The window is milliseconds and imports are rare. **Fix (owner to choose):** add `when insufficient_privilege then raise exception using errcode = 'P0001', message = 'price_changed';` to `submit_preorder`'s handler (the role's grants are fixed, so inside this function a 42501 can only come from a policy), or have the step 1d Edge Function map 42501 from `submit_preorder` to 409 `price_changed`. Add a test either way (the trigger technique above works in pgTAP).
- **QA-022-L2 (Low; S5 residual wording, for the user's acceptance). BACKEND.md 2.2 (ii), the 5.3 "Direct inserts meet the same rules" bullet and the new migration's header.** They describe the residual as "well-formed bookings with any contact details" and "+1 to counters". Probed, a leaked login can still: save a `confirmed` preorder with no lines and all money and rates 0; add a line at 999,999 sen x 50 with free `selection_summary`/`note` text (totals need not match the lines); and save a `pending` room preorder with valid extras at an open outlet, although the function refuses all rooms until step 3 (the security review's interim `room_id is null` / extras `with check (false)` was not adopted). 2.2 (ii) still says "prices are not re-derived by RLS", now partly wrong. **Fix:** list these in 2.2 (ii) and the 5.3 note (the security review's list: contact data, free text, prices above menu, totals vs lines, plus room preorders) before the user records acceptance; optionally add `room_id is null` to the preorders insert policy until step 3.
- **QA-022-I1 (Info; operations).** `check_rate_limit_increment` fires for every role, `postgres` included: a direct `update ... set hit_count = 0` as owner is refused too. Deletes are not affected (the planned purge jobs and the script's cleanup use `delete`). Note it in the runbook so a support correction uses `delete`.
- **QA-022-I2 (Info; tests).** No test covers a direct preorder insert at a closed outlet or at a stale `price_version`, or the accepted extras path (probed here: refused, refused, accepted). Worth adding to 02 or 05 so a later policy edit cannot silently drop those conditions.
- **QA-022-I3 (Info; docs).** BACKEND.md 5.1 step 8 still shows the planned `submit_preorder(..., p_preorder jsonb)` signature. The 5.3 note supersedes it, but a short pointer would stop a step 1d reader from using the old shape.

Checks run (local, CLI 2.122.1):
- `npx supabase test db --local`: **PASS, 5 files, 1,282 tests**.
- `bash tools/test-submission-concurrency.sh`: **PASS, 12 checks**.
- `npx supabase db advisors --local --type all --level warn`: "No issues found".
- About 30 rolled-back probes as `app_submitter` (race simulation, M1 text cases, trigger and column grant, direct-insert policy cases, residual inserts) and catalog queries (migrations applied, table owners and `relforcerowsecurity`, `rolbypassrls`, function ACLs, `prosecdef`, `proconfig`, triggers, policies, `app_submitter` column privileges, logging settings).

Not run: `/security-review`; the S22 HTTP check (local Data API off); anything hosted; step 1d code. Nothing committed.

## QA-023 - independent review of BE-016 (step 1d `submit-preorder-nifayyi` Edge Function), 20 Nov 2026

**Independent review.** Reviewer subagent (reality-checker style); it did not write BE-016. A security reviewer worked in parallel (read-only); this entry is the QA review only. Worktree `.claude/worktrees/backend`, branch `feat/backend-step-1b`, uncommitted. Local stack only (S21). No function, test, migration or BACKEND.md file was changed; no `db reset`, no deploy, nothing committed. **Local-only state changed:** the earlier `db reset` had cleared `app_submitter`'s password, so the reviewer set a new random LOCAL-only one (psql as `postgres` in the local container) and wrote it only into the git-ignored `supabase/functions/.env` connection string (`git check-ignore` confirmed; `git status` unchanged). Remove with `alter role app_submitter password null;` or the next `db reset`. Test preorders with fake contact details were added to the local database.

Reviewed: `supabase/functions/submit-preorder-nifayyi/` (`index.ts`, `deno.json`), `supabase/functions/_shared/submit-preorder/` (all nine files; `validate.ts`, `reprice.ts`, `handler.ts`, `http.ts`, `db.ts` in full), the tests and fixtures, and the developer notes `tmp/session-13/be-016-notes.md`, against BACKEND.md 5.1-5.6 and section 7 row 1d, and the frontend contract (`request.ts` `prepareRequest`/`sendRequest`, `Review.tsx`, `App.tsx` step 2, `menu.ts` `changeQuantity`/`basketLines`, `options.ts`, `phone.ts`, `visit.ts`; the worktree copies equal the main checkout apart from line endings).

**Verdict: approve with fixes** (0 Critical, 0 High, 1 Medium, 2 Low, 7 Info). The developer's claims hold where re-run: 36/36 Deno tests, `deno check`, lint, and the local end-to-end results. The real frontend's dish baskets are accepted and repriced to the same total, including every option price, against the **database** menu, not only against the frontend's own data. The 5.2 refusals and the 5.4 statuses and bodies match. M1 is a product decision the user must make before step 1e connects the site; it does not block merging 1d.

Findings:

- **QA-023-M1 (Medium; contract with the real frontend, 5.2 `items[]`). `validate.ts:227` (`items` length < 1 → 422 `items:required`), against `App.tsx:207` and `request.ts:37`.** The live frontend lets a customer go to Review with no dishes: the order bar says "No dishes yet" / "Add dishes or continue", Review shows "No dishes selected." with Submit enabled, and `prepareRequest()` sends `items: []`. The server refuses that with 422 (and `submit_preorder` refuses 0 lines too). Run end to end: a real `prepareRequest()` payload with an empty basket → **422 `{"path":"items","code":"required"}`**. `sendRequest()` then shows its generic "We couldn't submit your request ... Please try again", and retrying always fails. PRODUCT.md does not say whether a reservation without a preorder is allowed. **Fix (user to decide, not invented here):** either the frontend requires at least one dish before Review/Submit (with approved wording), or BACKEND.md 5.2 and the database allow 0 lines. Decide before 1e.
- **QA-023-L1 (Low; contract, step 3 gate). `validate.ts:292` (> 50 choice keys → `too_many`) and `reprice.ts:377-379` (> 50 summary lines → `choice_invalid`), against the Theater menu.** The 50-key (5.2) and 50-summary-line (DB backstop) caps are not frontend limits. `theater-source-5` ("Theater Family Feast", orderable) has valid frontend choice sets with **111 keys and 111 summary lines**: `evaluateChoices` returns no errors, `basketLines` accepts it, and the server refuses it. No Warung Kafe dish can go above 6 lines. Not reachable today, because every Theater submission is refused with 409 `room_booking_not_open` before this check. A few such lines would also come near the 64 KB body cap. **Fix before rooms open (step 3):** raise the key/summary caps (and the `preorder_items` checks) above the largest real menu, or add the same caps to the frontend. Add a test that runs the largest valid choice set of every orderable dish through `validateRequest` + `reprice`.
- **QA-023-L2 (Low; contract, 5.2 text rules). `validate.ts:64-66, 124`.** The server refuses tab and C0/C1 control characters in `contact.name`, and C1 (U+0080-U+009F) and other C0 except newline/tab in `notes` and item notes. `validateContact()` checks only length. A pasted name with a tab inside, or text with a stray C1 character, passes the browser and gets 422 (`invalid_character`), which the customer sees as the generic failure with no field hint. This is correct per 5.2, but the two sides differ. **Fix:** strip or refuse the same characters in the frontend (`validateContact`) so the customer sees a field error, or map 422 field paths to field messages in the 1e error-wording work.
- **QA-023-I1 (Info; positive, key check).** Repricing against the real database: for both Nifayyi outlets, all 325 orderable dishes' `price_sen`, `option_groups` (deep-equal), `is_available` and `is_verified` in local `app.menu_items` equal `getMenu()`. In total, 2,448 real baskets went through `changeQuantity` → `prepareRequest` → `validateRequest` → `reprice`, using the DB's snapshot data: default choices plus each option set to 1/max, nested set items included, with an item note. Results: **0 refusals and 0 total mismatches.** End to end, a 25-line basket with 13 lines carrying paid options, newline item notes and a newline/tab in `notes` → 200, stored total = client total (110,824 sen), 25 lines.
- **QA-023-I2 (Info; tests).** The tests import the real frontend modules as claimed (`prepareRequest`, `changeQuantity`, `getMenu`, `evaluateChoices`/`initialChoices`, `visit.ts` constants and `chargesOn`). However, `fixtures.ts:38` `snapshotFor()` builds the "database" snapshot from the same frontend data, so "server total equals frontend total" is equal by construction. I1 closes that gap once; consider keeping a DB-backed parity check (for example in the seed or 1c tests) so a later menu import that drifts from the site's JSON is caught.
- **QA-023-I3 (Info; S11, confirms developer open item 1).** Through local Kong every answer carries `Access-Control-Allow-Origin: *`, including 403 `origin_not_allowed`, and a preflight from `https://evil.example` gets **200 with `*`**. The function's own CORS headers are checked only by unit tests. Row 1d "disallowed-origin preflight gets no ACAO" must be shown on staging.
- **QA-023-I4 (Info; S10).** A concurrent double tap that arrives before the first request commits is not a replay, so it takes a second `submit_ip` slot (and goes through validation). With the bucket near its limit, the second tap of a pair got 429 while the first saved (observed; one key row, one preorder). The frontend's `pending` guard stops double submits in one tab, and a later retry is a replay (not counted), so this is acceptable. Note it for the Q16 limit values. Repeated in a fresh window: two concurrent real requests with one key → **both 200, the same reference, 1 key row, 1 preorder** (confirms the developer's double-tap result).
- **QA-023-I5 (Info; 1e planning).** Warung Theater requires a room or section, and rooms are closed, so **every** real Theater submission gets 409 `room_booking_not_open` (end to end: Private Room with projector and 2 extra hours passed the allow-list, then 409). Before 1e connects the site, Theater must be hidden or say it is not open yet (copy needs user approval).
- **QA-023-I6 (Info; runtime).** The tests run on Deno 2.5.6, while the local edge runtime is 1.77.8 ("compatible with Deno v2.1.4"). The served function worked end to end (lookbehind regex, `Intl`, Web Crypto, streams). Run the tests on the hosted runtime's Deno version too, if the CLI allows it.
- **QA-023-I7 (Info; frontend, outside 1d). `customer-view/src/menu.ts:33-35`.** `note.trim().slice(0, 200)` can cut an emoji in half, and `encodeURIComponent` then throws `URIError` (checked in Node), so tapping Add silently fails for a 200-character note ending in an emoji. The server would refuse that lone surrogate anyway. Record it in the frontend tracker.

Also checked (no finding):
- 5.1 order in `handler.ts`: config fail-closed → OPTIONS → 405 → 403 → 415 → streamed 64 KB cap → key → hash → throttle → `lookup_ip` → replay → `submit_ip` → brand alert → parse → validate → room 409 → snapshot / `is_room_required` → reprice → compare → write with `reference_taken` retry. Replay runs before limits and validation; a reused key with a different body gets 409 from `find_idempotent_reference` before the IP bucket.
- 5.2: allow-list at every level, ignored fields type-checked, `orderType` → 422 `body:unknown_field` (end to end), `visit` rules equal `visit.ts` (minute arrival times, 12:00-23:00, 3 days, 15 guests), phone re-normalised with the same `libphonenumber-js@1.13.15` as `package-lock.json`. The strict choice key-set check is safe for the real frontend: `basketLines` sends `evaluated.canonical`, so the key sets always match. Charges use `floor((base*bp+5000)/10000)` on subtotal + extras (developer test: equal to `chargesOn` for 0..2,000,000 sen).
- 5.4 statuses and bodies, end to end: 200 `{reference, bookingToken}` (43 chars), replay 200 with the same reference, 409 `idempotency_key_reused`, 409 `price_changed` (total − 100 sen), 409 `room_booking_not_open`, 422 `headers.idempotency-key:invalid`, 415, 413 (70 KB), 405 (GET), 403, and 429 with `Retry-After` on the 6th counted request. Error bodies echo no values. `Cache-Control: no-store` and `nosniff` are set in `json()`. 42501 → 500 is safe now that `submit_preorder` maps the policy race to `price_changed` (QA-022-L1).
- Imports: the function imports only `options.ts` and `phone.ts` from the frontend (no `rooms.ts`, no menu JSON); `deno.json` pins `postgres@3.4.9` and `libphonenumber-js@1.13.15`.
- S13: the `functions serve` log for this session holds only the fixed JSON log lines (code, brand, ms, outlet, reference). A grep for the test name, phone (+60 / local form), note text and private IP prefixes found **0** matches.

Checks run (local, CLI via npx, edge runtime 1.77.8):
- `npx --yes deno@2.5.6 test --config supabase/functions/submit-preorder-nifayyi/deno.json supabase/functions/tests/`: **ok, 36 passed, 0 failed**.
- `deno check` of `index.ts`: passed (13 files); `deno lint supabase/functions`: clean (13 files).
- DB parity script (I1): a scratch Deno script with the function's import map, comparing `app.menu_items` (dumped as `postgres`) with `getMenu()`, plus 2,448 baskets through `validateRequest`/`reprice`. Worst-case choice-set script (L1).
- `npx supabase functions serve --env-file supabase/functions/.env --no-verify-jwt`, with requests built by real `prepareRequest()` through Kong at `127.0.0.1:54321` (results above), then database queries as `postgres` for stored totals, lines, notes, priced-option lines, and key/preorder counts.

Not run: the S10 IP-spoofing test and the S11 CORS check (both need staging); the 40-request random-key flood end to end (unit test only); `/security-review` (parallel reviewer); anything hosted. Nothing committed.
