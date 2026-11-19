# Coordinator - current session handoff

Updated: 18 November 2026 (Asia/Kuala_Lumpur). Primary agent acting as coordinator.

## Where work stopped

18 Nov 2026, session 10 closed. Everything is committed and pushed to master (last session-10 commit: "feat: step 1 section bands, red destructive confirms, grey card headings (FE-205 to FE-210)"). Session 10 shipped FE-192 to FE-210: grey Continue until step 1 is valid, glass − 1 + counter, Odaring-style choice rows in basket and review, remove-confirmation row, Grab-style tick, foodpanda-style + / pill / count circle on menu cards, step 1 grey section bands (none between room groups on phones), unbolded menu prices, red Remove all / Remove / Leave, grey card heading bands (sage colour tried and reverted). Final checks: build, staff build, 53 tests pass. Not yet checked on the user's phone: FE-201 to FE-210. Details: [frontend.md](frontend.md). No backend built.

## Next assignment

The user tests the live site on iPhone and Android (menu card pill and count circle, step 1 bands, grey card headings, red confirms). Then BACKEND.md step 1a (Docker Desktop, `npx supabase start`), carrying the new rules into BACKEND.md: any-minute arrival times, Dining Hall 40 minimum, Private Room 25 usual / 30 on request, 15-guest minimum, sections.

## Session 11 - 19 November 2026

CO-061, primary agent as coordinator. Session started at the user's request. First request: advice only (frontend-design skill) on the supervisor's wish to show every dish's options and note on the menu page instead of in a dish modal. Recommended expanding the dish in place in the list, with a quick test on users to settle it; no code changed. Then the user asked for the prototype: FE-211 (`?menu=inline`), then FE-212 moved it to its own folder (customer-view/src/preorder-inline) with the original Preorder.tsx untouched; FE-213 removed option thumbnails in both versions; FE-214 moved the in-place version to the git branch `inline-menu` (Vercel preview link for the supervisor) so master has one version, and dropped the unused image host from the CSP; see [frontend.md](frontend.md).

## Session 10 - 18 November 2026

CO-059, primary agent as coordinator. User asked to commit everything and push: build and 51 tests passed first, then FE-155 to FE-191 were committed and pushed as fff9ed8. Then FE-192 (grey Continue to Preorder until step 1 is complete), committed and pushed on the user's same request (25a27c1). Then FE-193 (glass quantity keeps the − 1 + counter) FE-194 (row lines in nested option groups), FE-195 (remove confirmation dropped, then found undone in the code) and FE-196 (the remove confirmation is its own row under the dish so the name does not re-wrap) FE-197 (Odaring-style choices and note in the basket) FE-198 (same rows on the review step) FE-199 (Add dishes button like Edit) FE-200 (tick redrawn like Grab) FE-201 (foodpanda-style + on menu cards) FE-202 (one in-basket feedback on cards) and FE-203 (− on options dishes), not committed; details in [frontend.md](frontend.md).

Later: FE-204 to FE-210 (card count circle, step 1 bands, unbolded prices, sage tried and reverted after a taste-skill review, red destructive confirms, grey card heading bands). Working rules the user set this session, saved in memory: ask only when crucial (a council of agents is allowed), light checks per fix with full checks at wrap-up, move tracker entries to history only past 30 KB or 5 days.

CO-060 (user request): documentation audit to keep session context small. See the session-guide note "Where things live"; live trackers 171 KB -> about 27 KB, nothing deleted.

## Session 9 - 18 November 2026

CO-058, primary agent as coordinator; delegated agents for FE-167 (front page) and FE-169 (booking-page copy), both checked by the primary agent (build, tests, screenshots), not an independent QA review. User decisions recorded in PRODUCT.md (room guest numbers; any-minute arrival) and DESIGN.md (FE-167 to FE-189 lines). Anthropic's frontend-design skill was cloned from github.com/anthropics/skills and installed project-only at .claude/skills/frontend-design (advisory, per AGENTS.md). The user reversed several suggestions (front-page wording, photo tagline, review single surface, list time picker, grey option area, ring-and-dot radios); the trackers record each final state. Videos from the user were read by pulling frames with headless Chrome (no ffmpeg installed). Twice the dev server served a stale module ("Pencil is not defined", "ringgit is not defined"); touching the file fixed it and the code was correct.

Earlier sessions (1-8, CO-001 to CO-057, including the university proposal work) are in [history/coordinator-history.md](history/coordinator-history.md).
