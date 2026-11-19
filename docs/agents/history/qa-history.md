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

