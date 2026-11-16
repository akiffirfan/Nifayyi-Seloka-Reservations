# Backend agent progress

Current handoff: 16 November 2026 (Asia/Kuala_Lumpur). Backend decisions live in [BACKEND.md](../../BACKEND.md); business rules in [PRODUCT.md](../../PRODUCT.md). This tracker owns backend task status only.

## Current state / resume here

- Plan only. No Supabase project, schema, migration, Edge Function, secret or backend code exists in the repository.
- BACKEND.md is the single backend source: Supabase Edge Function per brand (`submit-preorder-nifayyi`, later `submit-preorder-seloka`) connecting directly to Postgres as least-privilege role `app_submitter`; submission functions in unexposed `private`, tables in unexposed `app`; `api` exposed only from step 2 (staff); security checklist S1–S26 with grant matrix and test map; steps 0–5; 26 numbered questions (most answered 16 Nov); security review log in section 13.
- BE-005 (16 Nov): user answers recorded; takeaway removed; statuses pending/confirmed/cancelled/completed; customer booking link (S26, role `app_booking_link`); rooms pending until staff confirm; Manager role; S-rules S1–S26. BE-005 reviewed by QA-015 (approve with fixes); fixes made in BE-006, awaiting QA recheck. BE-004 not yet reviewed.
- Blocking before build: the user's choice for a staging project (Q23: local stack only, or free a Free-plan slot) and the user creating projects. Before step 2: Q10 linking option and PIN-only decision. Before rooms: Q1 gap length. Before go-live: Q9 retention period, Q17 company plan, Q18 domains. Next action: QA recheck of BE-006 against QA-015, then step 0.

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

## BE-005 - user answers to BACKEND.md section 9 recorded

16 Nov 2026 (Malaysia), Backend Architect subagent, **ready for security review** (author self-check only, not an independent review). Scope: record the user's 16 Nov answers (relayed by the coordinator, plus coordinator research on nfy-hub and Grab-style cancellation) under each section 9 question, move business decisions into PRODUCT.md, update the plan. Files: BACKEND.md, PRODUCT.md, this tracker. No code, project, migration or checks run; Supabase docs not re-fetched; skills `supabase` and `supabase-postgres-best-practices` read.

BACKEND.md changes: header; 2.2 residual risk (iii); 2.3 Manager and booking link; diagram; section 3 (status example, `app_booking_link`, token-hash and no-default-setting rules); 4.1 rooms gap setting, extras max 6 and equipment, Station 18 on Meru items; 4.2 `order_type` removed (takeaway out, FE-116), statuses with `completed` and transitions, status timestamps, `cancelled_by`, `cancel_reason`, `link_token_sha256`, charges on subtotal + extras, minimum spend before charges, `unique (preorder_id, extra_id)`, `is_active` for confirmed/completed; 4.3 staff roles, audit actor, kitchen sheet/Excel, live availability, reCAPTCHA later; 4.4 import approvers and live daily availability dependency; 5.1–5.4 charges, booking token, `item_unavailable`, `booking_not_found`, `cancel_not_allowed`; 5.5 pending-then-confirm adopted; new 5.6 booking link (status page, cancel, staff cancel reason, `wa.me` message by hand, Grab-style "request to cancel" as a recommendation for the user); S1, S5, S6 matrix row `app_booking_link`, S14 (retention go-live blocker, no phone on kitchen sheet, Excel injection guard), S15 (Manager, nfy-hub facts, open linking options, PIN-only concern), S19, S23, S24, **new S26**; section 7 timing to 22 March 2027 and steps 0–5; section 8 tests; section 9 answers plus new Q24–Q26; section 13 log.

PRODUCT.md: takeaway removed, charges on extras, minimum spend before charges, room bookings pending until staff confirm, Manager and nfy-hub in staff sign-in, new "Decided rules (user, 16 Nov 2026)" block, FE-116 note, Station 18, plan pointer, "To confirm" line rewritten.

Self-check against section 6: S5/S6 grants and policies written for the new role, no SECURITY DEFINER (S8), nothing newly exposed (S7), token never logged or stored raw (S13, S26). Open for the reviewer: that RLS policy expressions work without column `select` on `link_token_sha256` (test planned at step 2), PIN-only sign-in strength (S15).

## BE-006 - QA-015 fixes to BACKEND.md

16 Nov 2026 (Malaysia), Backend Architect subagent, **ready for recheck** by QA. Input: QA-015 in [qa-review.md](qa-review.md) (approve with fixes). Only BACKEND.md and this tracker changed; plan only, no checks run. Fixed: M1 (room-booking update policy `USING` scoped to the token's preorder; constraint trigger raises when the parent preorder is invisible), L1 (customer audit insert limited to own preorder), L2 (`link_token_key_version` so a replay knows whether it may re-derive the token, else `bookingToken: null`), L3 (per-reference-and-IP bucket, none by reference alone), L4 (the two `starts_at` limits marked as proposals pending Q24), L7 (Station 18 item slugs are Meru's frontend ids under outlet `seloka-station-18`). Per-item log in BACKEND.md section 13. L5 and L6 belong to the frontend agent.
