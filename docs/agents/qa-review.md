# QA and review progress

Updated 20 Nov 2026 (session 13). Live record: the step 1b reviews still in force (QA-019, QA-020) the step 1c review (QA-021) and its recheck (QA-022), and the step 1d review (QA-023). Older QA work (QA-001 to QA-018, 5–19 Nov 2026, including the backend plan reviews and the step 1a reviews QA-017/QA-018) is in [history/qa-history.md](history/qa-history.md).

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

> Note (24 Nov 2026): two different reviews carry the id QA-017: the step 1a review (see history/qa-history.md) and the staff prototype review below; read the title when citing it.

## QA-030 - recheck of BE-034 (QA-029 fixes), 26 Nov 2026

Same independent reviewer subagent as QA-029; recorded by the reviewer. **Approve.** M1 resolved: as authenticated staff, setting all five totals to 0, a quantity-only line update and a line delete are each refused with `totals_mismatch` when the deferred trigger fires; the app_submitter skip cannot be reached (authenticated is not a member of app_submitter, authenticator is not either, app_submitter owns no functions, no SECURITY DEFINER function is open to authenticated; skip relies on current_user at commit). L1 resolved (70 KB request: `changes_too_large`). L2 resolved: version goes 1 to 2 on an edit, a second edit from the old copy and a string version get `booking_changed`, 2b section change still works, staff cannot write `version` directly (42501); the row lock makes real concurrent edits serialise onto the same check; the staff site reads `version` through `select('*')` and sends it. L3 resolved (08 now 76 tests). No new issue. Checks: `db reset`, `test db` PASS 8 files 1,767 tests (05 and 07 included), advisors clean, role-membership queries, rolled-back probes; typecheck, `npm test` 81 pass, build:staff, build:nifayyi and its grep clean. Not run: browser, hosted.

## QA-029 - security and code review of BE-034 (step 2c staff editing), 26 Nov 2026

Independent reviewer subagent of the primary agent (not the author); recorded by the reviewer. **Approve with fixes** (no high finding; M1 before any hosted push). Passes: prices only from the database (stored line prices kept, added dishes and new equipment repriced, rounding as submit); other outlet's dish, line or equipment refused, admin uses the booking's outlet; `private` now has USAGE for authenticated but only `evaluate_choices` (invoker, pure) is executable, no SECURITY DEFINER function reachable, global default ACL keeps new functions closed; `api` views not writable; evaluate_choices matched the website on 708 generated cases from the real menu (validity, price, canonical, summary all equal); malformed, deep-nested, wrong-type and huge numbers give short codes only; log row has no name/phone/notes values; customer bundle has no staff strings. **M1**: the new grants let a staff session write `subtotal_sen`..`total_sen` and line quantities directly with nothing tying them to the lines (probe: totals set to 0 accepted); safe only while `app` stays unexposed, so add a trigger that recomputes or checks totals against the lines, and confirm the hosted Data API exposes only `api`. **L1**: no size cap on `p_changes` (5 MB accepted). **L2**: last save wins for date/guests/name/notes (only the line set is checked); add an expected `updated_at`. **L3**: tests miss a direct UPDATE of money totals, a too-big total, and parity beyond one dish. Checks: `db reset`, `test db` PASS 8 files 1,736 tests, advisors clean, privilege/ACL queries, parity script, RPC probes (rolled back); typecheck, `npm test` 81 pass, build:staff, build:nifayyi + grep. Not run: browser/phone check, hosted.

## QA-028 - security and code review of BE-033 (step 2b staff status changes), 26 Nov 2026

Independent reviewer subagent of the primary agent (not the author); recorded by the reviewer. **Approve** (low items optional). Passes: only `api` exposed (config.toml `schemas = ["api"]`), all `api.staff_*` views not updatable (information_schema), so the column grants on `app.preorders` and the insert grant on `app.preorder_changes` are reachable only inside the four functions; functions security invoker with `search_path = ''`, execute only for authenticated (anon/public revoked, S22); other outlet reads as `not_found` (RLS plus explicit check), admin null outlet handled, inactive staff `not_staff`; row locked `for update` before checks; complete uses Asia/Kuala_Lumpur date; trigger is update-only so customer inserts unaffected (05 submission tests pass); frontend shows server refusals as "Not saved", no fake success, publishable key only. Findings (all Low, defence in depth): **L1** migration:70-77 insert policy fixes `changed_by`/username/outlet but lets the inserter choose action, from/to status and details; unreachable while app is unexposed; optionally write the log row from a trigger instead. **L2** migration:106-108 trigger fires only on `update of status`, so clearing `seating_section` on a confirmed booking is not blocked at table level (set_section blocks it). **L3** staff-api.ts `callStaff`: any unknown error (for example a constraint or permission error) reads "check the internet connection"; consider a neutral "Could not save" text. **L4** staff row not locked; deactivation during a call is a negligible race. Checks run: `npx supabase test db` PASS 7 files 1,667 tests; customer-view `typecheck` clean, `npm test` 79 passed; local psql grant, view-updatable and function-ACL queries. Not run: advisors, REST probes, browser, hosted.

## QA-027 - recheck of BE-024 (QA-026 fixes), 23 Nov 2026

Same security reviewer subagent as QA-026 (independent of the developer); recorded by the primary agent. **Approve**: L1, I1, I2, I3, I5 resolved, no new issue (L1 URL check tried against postgres.js parsing: multi-host, `?host=`, look-alike and unparseable URLs are refused or connect to the checked host; `count` is a plain number). I4 stays with the user before the first `db push`. Checks: Deno 47 passed, check and lint clean; `db reset` + `test db` PASS 5 files 1,275 tests; concurrency PASS. Not run: local end-to-end, advisors, hosted. Notes appended to `tmp/session-15/qa-026-security-review.md`.

## QA-026 - security review of BE-021 to BE-023, 23 Nov 2026

Independent security reviewer subagent of the primary agent (CO-073); recorded by the primary agent. Full review: `tmp/session-15/qa-026-security-review.md`. **Approve with fixes**; nothing blocks a local merge; L1 fixed or accepted before any hosted deploy. Passes: S3 (each main dining id only at its own outlet; other outlet's id and event rooms 409; no room or extras reachable: `room_slug` null, extras empty, extras charge 0, database still refuses rooms), event rooms cannot skip pending, no internal detail in errors, S20 stronger. Findings: **L1** `config.ts:83` hosted config with `CLIENT_IP_SOURCE=none` plus `ALLOW_NO_CLIENT_IP=local` starts silently; accept `none` only when the flag is set and the database host is local (reuse `sslFor(url) === false`), add a hosted-URL test. **I1** `handler.ts:54` key `MAIN_DINING_ROOM_IDS` by brand. **I2** `handler.ts:131` once-per-isolate log gives no ongoing signal; add a counter or one line per window. **I3** BACKEND.md S20 to mention `verify-ca` to `verify-full`. **I4** before the first `db push`, confirm the hosted migration history lacks the step 1a migration (in-place edit). **I5** `03_structure_test.sql:124` check the `rooms_kind_check` message. Checks (reviewer): Deno 44 passed, check and lint clean (with `--config supabase/functions/submit-preorder-nifayyi/deno.json`); `db reset` + `test db` PASS 5 files 1,275 tests; concurrency PASS. Not run: local end-to-end, advisors, hosted, staging IP, pooler TLS.

## QA-024 - independent review of BE-018 (1d review fixes) and BE-017 (booking link removal), 23 Nov 2026

Independent reviewer subagent of the primary agent (CO-073); recorded by the primary agent. Full review: `tmp/session-15/qa-024-review.md` (git-ignored). **BE-018: approve with fixes**; all seven fixes behave as the 1d security review asked, each with a test (parity test confirmed to fail on a changed seed price). Findings: **L1** `config.ts:75-79`, `handler.ts:114-120`: hosted config still accepts `CLIENT_IP_SOURCE=none` (all customers share one IP budget); reject it unless a local-only flag is set, or add a go-live check and an alert on `client_ip_missing`. **I1** `handler.ts:117` logs `client_ip_missing` on every request; log once per isolate or after the throttle. **I2** `handler.ts:47` treats any `E[A-Z_]{2,}` code as transient; list network codes explicitly. **I3** `db.ts:99` maps `sslmode=verify-ca` to `require`; map to `verify-full`. **I4** `seed_parity_test.ts:111-123` checks website to seed only; add seed to website. **I5** tracker wording (fixed by the primary agent the same day). **BE-017: approve**: no token column, parameter, response field, setting, grant or test left; in-place migration edit acceptable only because step 1a never reached a hosted project. Checks run by the reviewer: Deno 40 passed; `deno check`, `deno lint` clean; `db reset` + `supabase test db` PASS 5 files 1,273 tests; concurrency PASS 12 checks. Not run: hosted deploy, staging IP/CORS, pooler TLS, advisors, edge-runtime smoke test; Supabase skills not loaded (Postgres judgement limited to BE-017 grants, covered by pgTAP).

Older entries: QA-019 to QA-023 (backend step 1 reviews, committed) moved to [history/qa-history.md](history/qa-history.md) on 25 Nov 2026 (session close, tracker over 30 KB).
