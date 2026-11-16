# QA and review progress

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

## Historical record — superseded where inconsistent


Current direction, 4 November 2026: use standard modern CSS/components with The Coconut Club for Seloka and Serai Group for Nifayyi. Preserve rounded, elevated controls and complete customer-facing brand isolation. Older design-tool workflows, schemas, automatic review gates and rigid square-control rules are retired. Primary Coordinator cleaned this record on the role owner's behalf under the user's explicit cleanup instruction; historical test results remain historical.


Updated: 4 November 2026 (Asia/Kuala_Lumpur).
Status: historical source/build evidence retained. Rendered mobile, keyboard and zoom checks remain unverified; no automatic design gate applies.

## Role and required context

- Role: independent QA/reviewer, using [Reality Checker](../../tools/agency-agents/testing/testing-reality-checker.md).
- Read [project handoff](../../NIFAYYI_PROJECT_HANDOFF.md), [team/design references](../../NIFAYYI_AGENT_TEAM_AND_DESIGN_REFERENCES.md), [tracking protocol](README.md) and relevant peer trackers before each task.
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
- [Coordinator](coordinator.md): provides scoped task and acceptance criteria; receives findings and verification status.
- [Frontend](frontend.md): provides changed files/diff, test results and known limitations; receives findings with stable IDs.
- [Design](design.md): provides visual acceptance criteria, reference inspection and approved assets; receives usability findings.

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

[Preserved qa-review record](../archive/2026-11-05-before-cleanup/docs/agents/qa-review.md). Consult by task ID when needed. Archived TODOs are not current assignments.
