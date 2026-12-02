# Coordinator - current session handoff

Updated: 26 November 2026 (Asia/Kuala_Lumpur). Primary agent acting as coordinator.

## Where work stopped

1 Dec 2026, session 23 closed (CO-083). All uncommitted. Done: Seloka money check (BE-041); speed fixes FE-334 to FE-336 and FE-339; staff list summaries and 1,000-row fix (FE-337, BE-042); staff menu split (FE-338); strong passwords, sign-up off, no demo logins in builds (FE-340); calendar section and day dishes (FE-341); Kaw Kaw names (FE-342). Test plan written ([docs/TEST-PLAN.md](../TEST-PLAN.md)) and run ([results](../test-runs/2026-12-01-phone.md)): money to the sen on phone and desktop, server/security, 10 simulations, keyboard; findings F1-F4, F6 fixed (FE-343 to FE-345), F5 closed (Excel keeps the phone). Test scripts only in the scratchpad (not saved).

## Next assignment

1. User is choosing the outlet logins/passwords (their draft follows a login + "#77" pattern; advice given, user decides). Nothing created yet. Then: create them locally on request, set the online password rule by hand (Authentication settings; keep the Email provider on).
2. Save the test scripts into `tools/test-plan/`, then commit in topic batches when the user says; supervisor guide and zip later.

## Session 22 - 30 Nov and 1 Dec 2026

CO-082, primary agent. Seloka online steps (a) to (d) with the user's OK; charges checked at source (Odaring, Zeoniq dine-in cart); Warung Theater photo, Seloka icons; Nifayyi Vercel ignoreCommand over 256 characters fixed; menu check; integration needs explained; pre-handover checks. Commits 7c1fd47 to 6daa9cc pushed.

## Session 20 - 27 November 2026

CO-080, primary agent. BE-037 tested in the browser locally (Playwright, the user's tester out of tokens), applied to the dev project, merged and pushed. Then FE-319 to FE-323 at the user's requests, with subagents for a typography review and a three-agent group discussion on fonts (read-only); all merged and live (dfa8d02). Closed at the user's request; backend.md shortened (BE-025 to BE-030 moved to history).

## Session 19 - 26 November 2026

CO-079, primary agent. Room rules decided (pending holds nothing, confirm holds event + extra hours + 3 h gap, clash refused, no calendar, no room limit, minimum spend food only); step 3 built (BE-036), security review no findings, local and live tests by the user's tester (Gemini), merged and pushed; BE-037 by a developer subagent, reviewed by a reviewer subagent; staff list layout change tried and reverted at the user's request (not kept).

## Session 18 - 26 November 2026

CO-078, primary agent. Beta site fixed (Production redeploy without cache), then link renamed and allowed origins updated; step 2a merged; step 2b and 2c built by developer subagents, reviewed by reviewer subagents (QA-028; QA-029 approve with fixes, fixes by the developer, QA-030 approve), applied and merged; staff site moved to master Production with a public domain; fixes FE-314 to FE-317 (phone search, Excel #NAME?, Malaysian 015 numbers and layout, tab title). User tested live (part with another AI tool, checked against the database by the primary agent). Decisions in PRODUCT.md "Decided rules (user, 26 Nov 2026)".

## Session 17 - 25 November 2026

CO-077, primary agent. Staff view committed and polished (FE-284 to FE-313), BE-029 to BE-032, step 2a built and set up on the dev project (BE-031), step 2 plan in BACKEND.md 7.1 with the user's answers (shared outlet accounts, admin full power, hand-made accounts, username and password, stay signed in, leavers later). One review subagent (security review of 2a, no findings at confidence 8 or above). Test bookings NF-S3CM62PG and NF-ECXV6A2B deleted; NF-MM69GFK2 (user's own test, real name) still in the dev project.

## Session 16 - 24 and 25 November 2026

CO-076, primary agent (main session; two subagents: one anti-AI-look design review, read-only). Backend: BE-026 to BE-029 (dev project deployed and tested from PC, phone and Vercel preview; S10 IP test; Q16 limits decided; website bookings now pending). Customer site: FE-264 to FE-266 (name capitals, Submit grey until ready, standalone success screen). Staff view: FE-267 to FE-283 (see frontend.md); user decisions recorded in PRODUCT.md "Decided rules (user, 24 Nov 2026)". Test bookings in the dev project were deleted after each round. Trackers shortened at close: FE-240 to FE-263, BE-008 to BE-024 and QA-019 to QA-023 moved to history/.

## Session 15 - 23 November 2026

CO-072, primary agent. User asked where work stopped, then (supervisor still not answering) to replace the dish pop-up with the in-place panel for the whole menu and revamp it: scroll on to the next section once after a choice, optional groups behind a chevron. Done as FE-240; not committed.

CO-073 (23 Nov 2026, 13:10 Malaysia), primary agent: user said "commit this then continue for the backend until the context ends", stop by 14:19, agents allowed, user on a break. Frontend FE-240 to FE-254 committed on master as a8f83b6 (builds and 71 tests pass; not pushed). Backend resumed in the worktree `.claude/worktrees/backend` (`feat/backend-step-1b`, 611c5d0): BE-018 apply the approved BE-016 review fixes (developer agent), BE-019 reflect the 23 Nov decisions in BACKEND.md (docs agent), then QA-024 independent review of BE-018 and BE-017 (reviewer agent). Backend work stays uncommitted (commit only when asked); Docker Desktop started for the local stack.

CO-074 (23 Nov 2026, afternoon), primary agent: user decisions: main dining bookings stored with no room; Dining Hall 40 website wording only (may change); empty basket cannot be submitted; set main-choice prices without "+"; use the user's own hosted Supabase dev project (their personal account, not the company's) for deploying and testing. Frontend FE-255 to FE-262 (QA-025 hands-on review, its defects fixed in FE-258) and backend BE-021 to BE-024 (QA-026, QA-027 approve) committed; next: merge master into the backend branch, deploy to the dev project, connect Submit, test end to end.

## Session 14 - 23 November 2026

CO-071, primary agent, done (ready for the user's review). User: "go, start with the busy-day view", work unattended until context runs out, agents allowed, skip anything that needs a critical answer from the user; then "finish anything you can". Order: FE-227 to FE-230, independent review (QA-017), fixes. Boundaries: backend stays paused (not resumed by the user), no commit, push or deploy, open business questions are parked here for the user.

Parked list, after the user's answers of 23 Nov (items 1-4 decided, PRODUCT.md "Decided rules (user, 23 Nov 2026)"):

1. Still open: price of an added or swapped dish (Q6); changing room extras or hours, the main dining RM300 deposit, date, time or room.
2. "Mark completed" only from the visit date is an unapproved proposal.
3. Excel export format: waiting on the user.
4. Backend backup: done (user, 23 Nov), 611c5d0 on `feat/backend-step-1b`.
5. Staff accounts are one outlet each (user); whether a manager may later see both outlets is not asked.

Correction to the session 13 stop point: "free room confirmed automatically or waits" is not open. PRODUCT.md (supervisor, 20 Nov) says event rooms stay pending for staff and the main dining area is confirmed at once.

## Session 13 - 20 November 2026

CO-067, primary agent; user asked for autonomous work overnight with agents, no commits. Backend in worktree `.claude/worktrees/backend` (`feat/backend-step-1b`, uncommitted): BE-015 step 1c built, reviewed (QA-021, security review 1c), fixed, rechecked (QA-022: approve) and the QA-022-L1 fix added; also fixed a committed step 1b defect (CR stripped from seed test value 9 by `.gitattributes`). BE-016 step 1d built by a subagent, reviewed (QA-023, security review 1d: approve with fixes); fixes not applied (usage limit). Master: FE-216 (subagent), FE-217. S15 own-staff-accounts proposal drafted by a subagent (tmp only, not adopted). Checks actually run: pgTAP 1,283 PASS; concurrency script 12 PASS; advisors clean; Deno 36 PASS; frontend typecheck PASS. Not run: browser checks, `/security-review`, anything hosted. Local state: Docker and the Supabase stack left running; local-only `app_submitter` password in the git-ignored functions `.env` (any `db reset` removes it).

CO-068 (20 Nov 2026, done, same session continued by the user's request): user decision, after asking their supervisor, to drop the customer booking link (PRODUCT.md "Decided rules (user, 20 Nov 2026)"); customers WhatsApp staff with their reference to cancel. Task: record it in PRODUCT.md and BACKEND.md and remove the booking-link token from the uncommitted backend (BE-017). Step 1d review fixes wait until after.

CO-069 (20 Nov 2026, done): the user's two proposal copies on their Desktop ("(fixed)", the user's own edited copy, and "(tracked fixes)") updated for the 20 Nov decisions: no booking link (reference number, WhatsApp to change or cancel, cancel before the event day), main dining area with staff-chosen section, equipment and extra hours only for event rooms, weekend = Saturday and Sunday, no Warung Kafe deposit, minimum spend on food only, resolved items removed from "still to be confirmed". Tracked copy: new changes as Claude tracked changes; reject view unchanged. Schema validation passed for both; no rendered preview (LibreOffice not installed). Originals kept in the session scratchpad only. Later the same day, two more rounds: no section field for staff; main dining area confirmed at once, rooms pending; room availability described as pending-until-confirmed (customers do not see free times); minimum spend and deposit shown only for event rooms, staff explain the main dining deposit; "available date" removed from staff duties.

CO-070 (20 Nov 2026, done): FE-226 success-screen booking summary (copy checked with the taste-skill copy-lint: 0 FAIL, 0 WARN); session closed; master pushed. The user's simpler proposal was made outside the repo; no proposal file or personal detail is committed (checked with git ls-files, git log and git grep).

## Session 12 - 19 November 2026

CO-066, primary agent, proposal session (user request). The user's internship proposal (a Word file outside the repo) was compared with PRODUCT.md, BACKEND.md and the built code, and corrected copies were made outside the repo; no source code changed. While answering, the user made three development decisions, recorded in PRODUCT.md "Decided rules (user, 19 Nov 2026, proposal session)" and BACKEND.md (Q10 note, section 7 step 4 label): (1) staff editing is a committed feature, no longer "only if time remains"; (2) one staff site serves both brands, each staff account sees only its assigned outlet(s), and Seloka keeps its own customer site, built later by copying Nifayyi's features with Seloka's menu and theme; (3) staff sign in with accounts this system creates (Event/Admin/Manager), the nfy-hub attendance sign-in is dropped and is only a later option if the company asks. Follow-ups not done: staff prototype copy in customer-view/src/staff/SignIn.tsx still says "Sign in with your attendance account"; BACKEND.md S15 and the step 2 design need revisiting for own accounts (who creates them, password/MFA strength, leaver removal) and per-outlet scope; backend.md on the backend branches still lists "Q10 linking option and PIN-only decision" as a step 2 blocker. Checks: none run (docs only). Nothing committed.

## Session 11 - 19 November 2026

CO-061, primary agent as coordinator. Session started at the user's request. First request: advice only (frontend-design skill) on the supervisor's wish to show every dish's options and note on the menu page instead of in a dish modal. Recommended expanding the dish in place in the list, with a quick test on users to settle it; no code changed. Then the user asked for the prototype: FE-211 (`?menu=inline`), then FE-212 moved it to its own folder (customer-view/src/preorder-inline) with the original Preorder.tsx untouched; FE-213 removed option thumbnails in both versions; FE-214 moved the in-place version to the git branch `inline-menu` (Vercel preview link for the supervisor) so master has one version, and dropped the unused image host from the CSP; see [frontend.md](frontend.md).

CO-065 (19 Nov 2026): step 1b (seeds) built by the developer agent and approved by the independent reviewer (QA-019 approve with fixes, QA-020 approve); QA-020-L1 fixed by the primary agent (BE-014); committed on `feat/backend-step-1b` with `.gitattributes` keeping SQL files LF. User asked to commit and end the session; nothing pushed.

CO-064 (19 Nov 2026): step 1a built by a forked developer agent and reviewed by a separate independent reviewer agent (QA-017 approve with fixes; fixes BE-010/BE-011 user-approved; QA-018 final approve), see [backend.md](backend.md) and [qa-review.md](qa-review.md). FE-215 (step 1 scroll to Date and guests) done by the primary agent in parallel. All uncommitted on branch `feat/backend-step-1a`; FE-215 and the session docs belong on master.

CO-063 (user request, 19 Nov 2026): backend skills check. Official Supabase skills are still only `supabase` and `supabase-postgres-best-practices` (supabase.com agent-skills index). The v0.1.9 release archives were downloaded to the scratchpad, checksums matched the index, and their content equals the installed copies (only CRLF line endings differ; the installed CHANGELOG already has the 0.1.9 entry), so nothing was replaced. The built-in `/security-review` is already required by BACKEND.md section 8 item 2. Community Supabase skills not adopted.

CO-062 (user request): deleted five branches, each checked as fully merged into master locally and on GitHub first (tips, to restore with `git branch <name> <sha>`): feat/odaring-style-dish-and-basket 43848c1, feat/staff-view-prototype 088c804, feat/step2-fixes-fe066-067 fde1e11, fix/qa-009-layout-and-pricing 7a0972c (local and GitHub), feat/zeoniq-codes-and-seloka-menu db3bf01 (local only). Kept: master, inline-menu, staff-production-off (staff Vercel production parking branch, never delete). The three missing from Vercel's Active Branches were last pushed before the customer Vercel project was created (16 Nov); zeoniq was never pushed.

CO-075 (24 Nov 2026), primary agent: session closed at the user's request ("wrap up and commit what hasn't"). frontend.md shortened (51 to 27 KB; FE-192 to FE-226 moved to history, sessions 10, 11, 13); coordinator sessions 9 and 10 moved to history. Same-day additions after CO-074: FE-259 to FE-263 (set prices without "+", blue Edit on every line, phone banner pill, badges beside titles, step 3 Edit under the name). The QA review of the hands-on page check (QA-025) found defects fixed in FE-258. Sub-agents used this session: developer, docs, independent reviewer and hands-on QA agents (all subagents of the primary agent; their reports recorded in backend.md, qa-review.md and frontend.md). Not pushed, not deployed; the live Supabase project was never touched (only the user's dev project, read-only and linked).
