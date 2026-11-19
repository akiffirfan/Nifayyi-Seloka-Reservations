# Coordinator - current session handoff

Updated: 19 November 2026 (Asia/Kuala_Lumpur). Primary agent acting as coordinator.

## Where work stopped

19 Nov 2026, session 11 closed. Master: FE-213 (no option thumbnails, CSP without the thumbnail host, pushed) and FE-215 (step 1 scrolls to Date and guests, 1db7d29; pushed and live 19 Nov 2026, live bundle checked: no in-place menu code). Branch `inline-menu` (pushed, Vercel preview) holds the in-place menu for the supervisor. Backend steps 1a and 1b are built and independently approved (QA-017 to QA-020) on the local stack only: branch `feat/backend-step-1a` (36d9d25) and `feat/backend-step-1b` (built on 1a; 6071684, a9ef550 and the tracker trim), all **unpushed and unmerged**. 1,159 pgTAP tests pass. `/security-review` ran on 1a (no findings), not yet on 1b. Details: [backend.md](backend.md) and [qa-review.md](qa-review.md) on the backend branches.

## Next assignment

Backend step 1c (BACKEND.md section 7): `private.find_idempotent_reference`, `hit_rate_limits`, `pricing_snapshot`, `submit_preorder` (no rooms), built on `feat/backend-step-1b`; carry QA-018-I2 and the 1c notes in BE-009/BE-013. Waiting on others: supervisor's answer on `inline-menu`; Q27 (DS19 code, approvers); Q10 before step 2; hosted Data API off before any `db push`.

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
