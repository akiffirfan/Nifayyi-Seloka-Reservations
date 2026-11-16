# Backend agent progress

Current handoff: 16 November 2026 (Asia/Kuala_Lumpur). Backend decisions live in [BACKEND.md](../../BACKEND.md); business rules in [PRODUCT.md](../../PRODUCT.md). This tracker owns backend task status only.

## Current state / resume here

- Plan only. No Supabase project, schema, migration, Edge Function, secret or backend code exists in the repository.
- BACKEND.md is the single backend source: Supabase Edge Function per brand (`submit-preorder-nifayyi`, later `submit-preorder-seloka`) connecting directly to Postgres as least-privilege role `app_submitter`; submission functions in unexposed `private`, tables in unexposed `app`; `api` exposed only from step 2 (staff); security checklist S1–S24 with grant matrix and test map; steps 0–5; 23 open questions; security review log in section 13.
- Blocking before build: user/company answers to BACKEND.md section 9 (at least Q1 gap, Q7 statuses, Q9 retention, Q23 staging project), and the user creating the Supabase projects. Q21 is no longer needed at step 0: rooms stay closed until it is answered. Next action: final recheck of BE-003 against the "Recheck, 16 Nov 2026" section of `tmp/session-6/backend-plan-security-review.md`, then step 0.

## BE-001 - BACKEND.md drafted

16 Nov 2026 (Malaysia), Backend Architect subagent, **ready for security review**. Not an independent review; no code, project or migration created; no checks run beyond reading files and Supabase docs.

Files written: `BACKEND.md`, `docs/agents/backend.md`.

Inputs read: AGENTS.md; PRODUCT.md; `tmp/overnight-2026-11-13/06-backend-plan-supabase.md` (13 Nov draft); `tmp/overnight-2026-11-13/02-security.md`; `tmp/session-6/security-review.md`; `customer-view/vercel.json`; `src/request.ts`, `Review.tsx`, `menu.ts`, `nifayyi-menu.ts`, `seloka-menu.ts`, `options.ts`, `visit.ts`, `rooms.ts`, `phone.ts`; `customer-view/README.md` (submission boundary); `src/data/README.md`; menu JSON shapes; `tools/import-zeoniq.py` (header); `.claude/skills/supabase` and `supabase-postgres-best-practices` (+ security, schema, lock, conn, data references); role sources `engineering-backend-architect.md`, `engineering-database-optimizer.md`. Supabase docs fetched online are listed in BACKEND.md section 12.

Changes from the 13 Nov draft (detail in BACKEND.md section 10): outlet slugs corrected to frontend ids; tables moved from `public` to unexposed `app` with `api` as the only exposed schema; `requests` renamed `preorders`, `room_blocks` renamed `room_bookings`; bigint identity keys; check constraints instead of enum; no SECURITY DEFINER (staff self-read policy); `verify_jwt = false` with origin, validation and rate limits; brand separation in four layers (one function per brand, origin allow-list, brand check, composite foreign keys) following the 16 Nov menu split; `price_changed` comparison; payload-hashed idempotency; exact CORS headers incl. `idempotency-key`; CSP `connect-src` tie-in; turnaround null until confirmed; new publishable/secret keys and Data API exposure change; backups, retention, numbered checklist mapped to both security reviews; open question on item availability windows (SET JIMAT LOKAL Odaring `availablePeriods`).

## BE-002 - BACKEND.md revised for the independent security review

16 Nov 2026 (Malaysia), Backend Architect subagent, **ready for recheck**. Input: `tmp/session-6/backend-plan-security-review.md` (approve with changes; 0 Critical, 3 High, 11 Medium, 10 Low, 1 Info). All 25 findings addressed in BACKEND.md; none deferred or rejected; per-finding log in BACKEND.md section 13. Only BACKEND.md and this tracker changed. No code, project or checks run; Supabase docs not re-fetched (the reviewer's online verification is cited in section 12).

Main changes: submission path moved off the Data API (direct connection as `app_submitter` to `private` functions; nothing exposed in step 1; `pg_graphql` off); exact EXECUTE/default-privilege revokes, grant matrix and privilege tests (S6, S22); idempotency replay lookup first; implementable rate-limit function and client-IP spoofing test; hand-written exact-origin CORS; composite FKs for extras and room bookings; server-generated summaries; `price_version`; log hygiene; new rules S21 (AI agents/MCP), S22 (function privileges), S23 (staging for previews), S24 (room-booking gates); staff basics moved before rooms.

Proposals awaiting user/company decision (not business rules): P1 extra hours capped at the existing UI limit of 6 until Q3; P2 room submissions pending with no room block until staff confirm (Q21; PRODUCT.md currently says confirmed on submit); rate-limit values and CAPTCHA (Q16); staging project (Q23); equipment combinations (Q22); staff sign-in method (Q10).

## BE-003 - BACKEND.md revised for the security recheck

16 Nov 2026 (Malaysia), Backend Architect subagent, **ready for recheck**. Input: "Recheck, 16 Nov 2026" in `tmp/session-6/backend-plan-security-review.md` (approve with changes, minor; new SEC-PLAN-26 to 34). Only BACKEND.md and this tracker changed; no code, project or checks run; docs not re-fetched (the reviewer's verified pooler facts are cited in BACKEND.md section 12). Per-item log in BACKEND.md section 13.

Changes: `app_submitter` created without a password, password set out of band with psql `\password`, stored only as an Edge Function secret, with a rotation procedure (27); column grants for triggers and RETURNING and tests run as the real role (28); valid revoke SQL (26); GraphQL-off/app-unexposed standing test (29); role-level timeouts (30); throttled replay lookup (31); leaked-connection residual risks and tighter insert policies (32); rooms closed until Q21 is answered (33); statement-level price-version trigger (34); follow-ups on 05, 11 and 17; pooler facts in section 12. Q10 updated with the user's answer (attendance-system account, Event department and Admin only); S15 now gives conditional options (SSO if supported, otherwise admin-created mirrored accounts) with a `staff_members.department` allow-list and no assumed integration. Step 2 names the staff view prototype (branch `feat/staff-view-prototype`) as the screen design input. S-numbers and naming unchanged.

## BE-003 review outcome (recorded by the coordinator)

16 Nov 2026: final independent recheck (QA-013, [qa-review.md](qa-review.md)) approved BACKEND.md after BE-003; no Critical, High, Medium or Low finding open. Info SEC-PLAN-35 (check whether Supabase SSO needs a paid plan once Q10 names the attendance system) and SEC-PLAN-36 (the user maintains staff_members via reviewed SQL, never an agent). Build-time checks still pending: step-0 pooler connection as app_submitter, step-1d client-IP header test. Status: **approved plan, nothing built**.

## BE-004 - staff view hosting (recorded by the coordinator)

16 Nov 2026, user decision after session 6 close: staff view on its own address, not discoverable from the customer site. Recorded in BACKEND.md section 2 and new rule S25 (with its check in section 8), and PRODUCT.md. Same GitHub repo, second Vercel project; staff project needs its own root directory and vercel.json because customer-view/vercel.json forces the customer build. Not yet security-reviewed (small additive rule; review with the first staff deployment).
