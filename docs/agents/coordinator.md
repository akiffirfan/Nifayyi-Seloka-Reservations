# Coordinator - current session handoff

Updated: 23 November 2026 (Asia/Kuala_Lumpur). Primary agent acting as coordinator.

## Where work stopped

23 Nov 2026, session 15 (CO-072, CO-073). Frontend FE-240 to FE-254 committed on master (a8f83b6), not pushed (master 2 ahead; pushing deploys the customer site). Backend resumed in `.claude/worktrees/backend` (`feat/backend-step-1b`), all uncommitted: BE-018 review fixes (QA-024 approve with fixes), BE-017 approved, BE-019/BE-020 BACKEND.md aligned with the 20 and 23 Nov decisions. Blocking for go-live: the backend refuses the main dining room id the site sends (BE-020).

## Next assignment

User decides: commit the backend worktree; how main dining bookings are stored (BE-020, Q28) and QA-023-M1/L1. Then apply QA-024 L1 and I1-I4, merge master into the backend branch and re-run the seed parity test. See [backend.md](backend.md).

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

## Session 10 - 18 November 2026

CO-059, primary agent as coordinator. User asked to commit everything and push: build and 51 tests passed first, then FE-155 to FE-191 were committed and pushed as fff9ed8. Then FE-192 (grey Continue to Preorder until step 1 is complete), committed and pushed on the user's same request (25a27c1). Then FE-193 (glass quantity keeps the − 1 + counter) FE-194 (row lines in nested option groups), FE-195 (remove confirmation dropped, then found undone in the code) and FE-196 (the remove confirmation is its own row under the dish so the name does not re-wrap) FE-197 (Odaring-style choices and note in the basket) FE-198 (same rows on the review step) FE-199 (Add dishes button like Edit) FE-200 (tick redrawn like Grab) FE-201 (foodpanda-style + on menu cards) FE-202 (one in-basket feedback on cards) and FE-203 (− on options dishes), not committed; details in [frontend.md](frontend.md).

Later: FE-204 to FE-210 (card count circle, step 1 bands, unbolded prices, sage tried and reverted after a taste-skill review, red destructive confirms, grey card heading bands). Working rules the user set this session, saved in memory: ask only when crucial (a council of agents is allowed), light checks per fix with full checks at wrap-up, move tracker entries to history only past 30 KB or 5 days.

CO-060 (user request): documentation audit to keep session context small. See the session-guide note "Where things live"; live trackers 171 KB -> about 27 KB, nothing deleted.

## Session 9 - 18 November 2026

CO-058, primary agent as coordinator; delegated agents for FE-167 (front page) and FE-169 (booking-page copy), both checked by the primary agent (build, tests, screenshots), not an independent QA review. User decisions recorded in PRODUCT.md (room guest numbers; any-minute arrival) and DESIGN.md (FE-167 to FE-189 lines). Anthropic's frontend-design skill was cloned from github.com/anthropics/skills and installed project-only at .claude/skills/frontend-design (advisory, per AGENTS.md). The user reversed several suggestions (front-page wording, photo tagline, review single surface, list time picker, grey option area, ring-and-dot radios); the trackers record each final state. Videos from the user were read by pulling frames with headless Chrome (no ffmpeg installed). Twice the dev server served a stale module ("Pencil is not defined", "ringgit is not defined"); touching the file fixed it and the code was correct.

Earlier sessions (1-8, CO-001 to CO-057, including the university proposal work) are in [history/coordinator-history.md](history/coordinator-history.md).
