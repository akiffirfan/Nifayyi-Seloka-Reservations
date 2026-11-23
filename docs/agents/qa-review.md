# QA and review progress

Updated 18 Nov 2026 (session 10). Live record: the backend-related reviews still in force (QA-013 to QA-016). Older QA work (QA-001 to QA-012, 5-16 Nov 2026) is in [history/qa-history.md](history/qa-history.md). Sessions 7-10 had developer checks only (recorded in [frontend.md](frontend.md) and its history), no independent QA review.

## QA-025 - hands-on page review of FE-240 to FE-256, 23 Nov 2026

Hands-on QA subagent of the primary agent (CO-073), real running page input by input; recorded by the primary agent. Evidence: `tmp/session-15/qa-025/` (git-ignored). The phone dropped off adb after the first command (its tab was left on localhost:5199), so phone width ran in headless Chrome at 375x720 with touch input. **Verdict: mostly works; no fake success possible.** Defects: **H** (375 px) step 3 line Edit for a dish far down the menu (Warung Kafe TEH O/TEH C) opens step 2 at the top with the panel ~13,000 px below; likely App.tsx showStep scroll (~line 165) racing Preorder.tsx dish scroll (~line 143); desktop passed. **M** Back after Remove all reaches step 3 with an empty basket (App.tsx popstate 91-97 checks the visit only; submit still guarded). **M** after Add the panel folds while the scroll stays, leaving the view in a later section (inconsistent with other Adds). **M** set option prices shown as add-ons (Kandar Kaw Kaw "from RM 17.90", option "+RM 19.90", real total RM 20.70). **L** editing a basket line moves it to the bottom; desktop confirm sheet shifts the page ~15 px (scrollbar); after a search the view stays at the last result. Passed: step 1 inputs, opening/closing dishes, plain dish stepper, folds, pick/unpick, red box, sharing glasses 0-1-0 (cap 6), quantity, note, totals, basket + / - / remove / clear all / Edit, phone bar, search, tabs, step 3 edits and phone formatting, Submit disabled with no success, no sideways scroll at 375 and 1366. Not tested: real phone, Kafe desktop, Theater at phone width, phone auto-advance.

## QA-017 - independent review of the staff prototype (FE-227 to FE-232), 23 Nov 2026

Three fresh subagents (Code Reviewer, Reality Checker, Accessibility Auditor; role sources in tools/agency-agents), read-only, recorded by the primary agent on their behalf. Recheck by the same reviewers is marked when it returns.

| ID | Severity | Finding | State |
| --- | --- | --- | --- |
| CR-01 | High | "Keep editing" saved the edit | resolved |
| CR-02 | High | Typed dates wrong on Busy days, history entry per key | resolved |
| CR-03 | Medium | Second Escape discarded changes | resolved |
| CR-04 | Medium | Browser Back lost an edit | resolved |
| CR-05 | Medium | Audit lines ambiguous for the same dish on two lines | resolved |
| CR-06 | Medium | "Today" stale after Malaysia midnight | resolved |
| CR-07 | Medium | Tests missed 12 of 13 mutations | resolved |
| CR-08 to CR-11 | Low | Truncated numbers, focus jump on Ctrl+click, hidden field error, bad day address opened sign-in | resolved |
| RC-01 | High | Phone typed into notes printed on the kitchen sheet | resolved |
| RC-02 | Medium | Printed notes lost line breaks or were clipped | resolved |
| RC-03 | Medium | "Next 7 days" count differed from its list, eight dates | resolved |
| RC-04 | Medium | Reference search hidden by other filters | resolved |
| RC-05 | Medium | Confirm did not say to tell the customer | resolved |
| RC-06 | Medium | One click completed irreversibly | resolved |
| RC-07 to RC-10 | Low | Equipment, sign-in and charges copy; sample times in the future | resolved |

Reality Checker recheck, 23 Nov: RC-02 to RC-10 verified. RC-01 failed on other phone formats and, after three rounds of fixes, is verified. RC-11 (low, date filters at midnight), RC-12 (low, double-click on Confirm opened Cancel) and RC-13 (high, the first rewrite removed digits from neighbouring numbers) were found in recheck and are verified. Accepted low limits of phone hiding: numbers with words or letters in them, other people's numbers, and a foreign local-form number with an extra touching digit (listed in staff-logic.ts).

Accessibility review (A11Y, no screen reader run). All verified on recheck, with five issues found in that recheck (N1-N5: click moved a field, forced-colour focus, print outlet, double scrollbar, repeated announcements) also verified:

| ID | Severity | Finding | State |
| --- | --- | --- | --- |
| A11Y-01 | Medium | Booking row overlap at 901-950 px | verified |
| A11Y-02 | Medium | Focused day clipped in the phone strip | verified |
| A11Y-03 | Medium | Focused editor field under the footer | verified |
| A11Y-04 | Medium | Busy-day changes not announced | verified |
| A11Y-05 | Medium | Empty cancel reason silent (older code) | verified |
| A11Y-06 to A11Y-12 | Low | Descriptions, focus after Keep editing, alert timing, short screens, forced colours, targets, print | verified |

 Final state, 23 Nov: CR-01 to CR-11 and RV-01 to RV-04 verified by the Code Reviewer (RV-04, high: navigation froze after the first RV-01 fix; stress test 401 steps clean). RV-05 (low, blocked typed address unnumbered): resolved with the reviewer's tested fix and checked by the developer, not independently rechecked. RC-01 to RC-13 and A11Y-01 to A11Y-12 with N1 to N5 verified by their reviewers, RC-01 with the documented low limits. The tables above show the state before recheck where they say "resolved". Not checked by anyone: screen readers, real phones, Safari, Firefox, physical printing. Reviewers verified on the builds of their time; the developer's suites (284 browser checks) ran on the final tree.

After QA-017 the user's 23 Nov decisions and fixes (FE-233 to FE-238) were checked by the developer only; no independent review.

Business questions from the reviews: coordinator.md session 14.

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

