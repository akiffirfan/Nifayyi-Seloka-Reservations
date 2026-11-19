# QA and review progress

Updated 19 Nov 2026 (session 11, QA-017 to QA-020 added). Live record: the backend-related reviews still in force (QA-013 to QA-020). Older QA work (QA-001 to QA-012, 5-16 Nov 2026) is in [history/qa-history.md](history/qa-history.md). Sessions 7-10 had developer checks only (recorded in [frontend.md](frontend.md) and its history), no independent QA review.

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

## QA-019 - independent review of BE-012 (step 1b seeds), 19 Nov 2026

**Independent review.** Same reviewer subagent as QA-017/018; it did not write BE-012. Branch `feat/backend-step-1b`, uncommitted. Local stack only, never the hosted project (S21). No code, config, test or BACKEND.md file was changed. Running the generator rewrote its two outputs, but they came out byte-identical to the files under review.

Reviewed:
- `tools/build-nifayyi-seed.ts`;
- the generated `supabase/seeds/nifayyi.sql` and `supabase/tests/database/04_seed_test.sql`;
- migration `20261119063449_allow_repeated_menu_item_zeoniq_codes.sql`;
- the `config.toml` diff (`[db.seed] sql_paths = ["./seeds/*.sql"]`);
- the fixture change in `02_app_submitter_rls_test.sql`;
- the BACKEND.md diff (header, 4.1, 4.4, Q15 note, 5.4 `item_unavailable`, section 7 row 1b).

Checked against BACKEND.md 3, 4.1, 4.4, 5.4, section 7 row 1b, and PRODUCT.md lines 24-26, 45, 49 and 67-74.

**Verdict: approve with fixes** (0 Critical, 0 High, 0 Medium, 4 Low, 4 Info). The seed only touches `outlets`, `rooms`, `extras`, `menu_imports` and `menu_items`, plus one temporary table, and only Nifayyi rows. It is atomic, an unchanged re-import writes nothing, and the values match PRODUCT.md. Fix L1 (an approver decision on a data question) and L2/L3 (small generator changes) before the first hosted import. L4 can follow.

Findings:

- **QA-019-L1 (Low; data correctness, S2, 4.4 go-live mapping). `20261119063449_allow_repeated_menu_item_zeoniq_codes.sql`; BACKEND.md 4.1.** Dropping `unique (outlet_id, zeoniq_code)` is reasonable for the real data, and price authority is not weakened: the server reprices by `(outlet_id, slug)` row, and every listing comes from the reviewed import. But the stated reason ("the same POS item listed under several categories") is not always true. At Warung Theater, code **DS19** is used for both "GELATO APPLE PEAR SORBET" and "GELATO PINEAPPLE SORBET" (same price, three listings). So an apple-pear order would reach the POS and kitchen ticket under a code that also means pineapple. Other cases:
  - **NK038** has two listings whose option groups differ.
  - **IT20** and **WT11** differ only in name spelling.
  - All 25 repeated codes currently have one price each.

  The unique constraint would have stopped this import. Nothing now flags it. **Fix:** the generator (and the dry-run report) should list every repeated code whose listings differ in name, price or option groups. The approvers (Ms Azreen, Mr Jon) should confirm with Zeoniq whether DS19 is really one item, and the user decides. Optionally, stop the import when repeated codes have different prices. Correct the BACKEND.md 4.1 wording. Do not invent a mapping.
- **QA-019-L2 (Low; 4.4, S17, operational safety). `tools/build-nifayyi-seed.ts` lines 125-174.** Every run of the generated file also upserts the reference data. The outlets upsert sets `accepts_preorders = true` and `brand = excluded.brand`, and the rooms and extras upserts overwrite every value. Re-applying the file after a menu refresh would therefore:
  - silently reopen an outlet someone had closed (`accepts_preorders = false`) by reviewed SQL;
  - revert any room or extra change made outside the script, for example a future section `turnaround_minutes` decided by the user;
  - and the dry run, which reports dishes only, would show none of this.

  A slug clash with another brand's outlet would also be rewritten to `nifayyi` instead of failing. **Fix:** leave `accepts_preorders` and `brand` out of the outlets `do update` (or add `where app.outlets.brand = excluded.brand` so a clash updates nothing and the join below fails visibly). Either make the dry run also report outlet, room and extra differences, or split the reference seed from the repeatable menu import.
- **QA-019-L3 (Low; S3, quoting). `tools/build-nifayyi-seed.ts` lines 32-45.** `text()` doubles single quotes and relies on `standard_conforming_strings = on`, which holds locally and is the Postgres and Supabase default. I ran a harness using the same rule over 16 hostile strings and 4 JSON objects (quotes, backslashes, `$$`/`$tag$`, `--`, `/* */`, `E'...'`, a fake `'); delete ...; --`, CR/LF/tab, emoji, U+2028). With the setting on, all 20 round-tripped exactly, and the 04 test's own tricky string also passes. With the setting **off**, a value ending in a backslash followed by a quote breaks out of the literal: Postgres reported "trailing junk", which is the shape of an injection. The seed already contains backslashes (JSON escapes such as `\"` and `\n` in one option description), and those would be silently changed. The seed is only applied by the user, and the data comes from the repository, so this is hardening. **Fix:** add `set local standard_conforming_strings = on;` right after `begin;` in the seed and in test 04. For the single-statement dry run, emit `E'...'` literals that double both backslashes and quotes, which works under either setting. Dollar quoting does not collide: the seed uses none. In test 04, the only `$$` blocks wrap room and extra slugs and kinds (fixed values checked against PRODUCT.md), never menu text, and the tricky string sits outside them.
- **QA-019-L4 (Low; section 7 row 1b, tests prove less than they claim). `04_seed_test.sql`.**
  - "An unchanged re-import rewrites nothing" stages its data **from the database itself**, so it is circular. It cannot catch a difference between the website data and what Postgres stores (jsonb normalisation, `''` versus null, numeric types).
  - "A price change bumps that outlet once" updates `menu_items` directly, so it tests the trigger, not the import path.
  - Nothing proves that the missing-dish update leaves other brands alone.

  I closed the first gap by hand: re-applying the **real** seed file inside a rolled-back transaction rewrote 0 dishes and moved no `price_version`. The dry run also reported 0 changed. **Fix:** in 04, stage the same VALUES as the seed (the generator already has them) and assert 0 rows rewritten. Change one staged price and apply it, then assert exactly one bump at that outlet and none at the other. Insert a Seloka outlet and dish in the test, run apply, and assert the dish is untouched.
- QA-019-I1 (Info; dry run). `execFileSync(process.execPath, [cli, 'db', 'query', '--local', ..., '-f', file])` uses no shell, and its arguments are constants. Data reaches only the SQL file, through the same quoting as L3. The query is one prepared statement, so nothing can be stacked onto it, and it only reads. But "read-only" is by construction, not enforced: it runs as `postgres`, so it is only as safe as L3's quoting. It targets `--local` only. Approvers currently see a local difference, not the hosted one (the developer already notes this).
- QA-019-I2 (Info; 4.4 wording). One import can bump an outlet's `price_version` more than once, because the rooms, extras, dishes and missing-dish statements each fire the statement trigger. After a fresh seed, the versions are 2 (Warung Kafe) and 4 (Warung Theater). This is harmless because only the change matters, but "bumps once per outlet" holds per statement, not per import.
- QA-019-I3 (Info; S24). The seed sets `turnaround_minutes = 180` for the Private Room and Dining Hall, as the user decided (PRODUCT.md lines 26 and 49), and null for sections. That lifts the first S24 gate in data. The remaining gates (staff list/confirm in step 2, room rate limits) must still keep room submissions closed in the 1c/1d code. `accepts_preorders = true` for both Nifayyi outlets is fine on the dev project; the production launch still waits for step 2 (S23).
- QA-019-I4 (Info). The 02 fixture change only limits the test's menu rows to its own outlets and import. No assertion was weakened: every 02 lookup is by test slug, or by `created_at` for the same-transaction rules. The developer already noted the stale `rooms.ts` comment ("restaurant has not set a maximum").

Checks against the focus list:

- **S16 / S17 (brand and scope):** the seed contains only `insert`/upsert into the five reference and menu tables, one temporary table, and one `update` of `menu_items` filtered to `o.brand = 'nifayyi'` and the outlets in this import. There is no grant, alter, drop, delete or truncate, and 0 occurrences of "seloka". The generator imports only `nifayyi-menu.ts` (`data/menu.json`, `menu-options.json`), `menu.ts`, `options.ts`, `rooms.ts`, `visit.ts` and `nifayyi-site.ts`, never `data/seloka/`, and it stops on any item id starting with `seloka`. Unverified dishes would be stored with `is_verified` false, and every dish in this snapshot is verified and priced.
- **One transaction:** I ran a copy of the seed with the first outlet renamed and one dish price set to -1, through psql **without** ON_ERROR_STOP. The check violation aborted the transaction, the final `commit` became ROLLBACK, the outlet name and `price_version` were unchanged, and there was still exactly 1 `menu_imports` row. Afterwards the local DB matched its pre-test state.
- **Unchanged re-import:** the real seed re-applied in a rolled-back transaction rewrote 0 dishes, left `price_version` at 2 and 4, kept 0 dishes off the menu, and added 1 extra `menu_imports` row (provenance, by design).
- **Missing items:** never deleted; set to `is_available = false` and stamped with the new import id; only Nifayyi outlets in this import are affected (test 04 covers one case).
- **Values vs PRODUCT.md** (line 24: packages, line 26 and 49: gap, line 45: extra hours, lines 67-74: sections):
  - Private Room: 25, 30 on request, minimum 15, 3 h, min spend RM500/RM1,000, deposit RM300/RM500, gap 180.
  - Dining Hall: 60, minimum 40, 3 h, RM1,200/RM3,000, deposit RM600/RM1,500, gap 180.
  - Sections A/C/S: no maximum, minimum 15, no fixed time, no minimum spend, RM300 deposit every day, equipment in S only, gap null (undecided).
  - Extras: microphones RM50, projector RM100, projector-microphone RM150 (each at most 1), extra hour RM100 with a maximum of 6.
  - All match, and the generator stops on any mismatch.
- **Naming (section 3):** `menu_items_outlet_id_zeoniq_code_idx`, slugs `extra-hour`, `theater-*`, `outlet_id`; the temporary table `nifayyi_menu_import` is not a schema object. Pass.
- **BACKEND.md versus code:** 4.4 steps 2-4, 5.4 and section 7 row 1b match the generator. The 4.1 Zeoniq wording is contradicted by DS19 (L1).
- **Config:** seeds load only on local `db reset`/`start`; `db push` does not apply them unless asked. Pass.
- S1: no `password` in the generator, seed or new migration. S8: none added. Privileges, policies and grants are unchanged by 1b (the new migration only swaps a unique constraint for a plain index).

Checks run (local, CLI 2.122.1):

- Generator run twice: byte-identical outputs each time, and identical to the files under review (sha256 compared). Output: 2 outlets, 5 rooms/sections, 4 extras, 325 dishes (142 + 183).
- `npx --no-install supabase migration list --local`: 6 migrations applied.
- `npx --no-install supabase test db --local`: PASS, 4 files, 1,135 tests.
- `npx --no-install supabase db advisors --local --type all --level warn`: "No issues found".
- Dry run (`--dry-run`): nifayyi-warung 142 unchanged and warung-theater 183 unchanged; 0 new, changed or missing.
- Rolled-back real re-seed (idempotence), forced-failure seed copy (atomicity), quoting harness (scratchpad `quote.mjs`), and the repeated-code query (L1).

Not run: `/security-review`; any hosted check; a dry run against a hosted project (not built). I did not run the generator against crafted frontend data, because that would mean editing the website data. Its quoting was tested through an identical harness instead. Nothing committed.

## QA-020 - recheck of QA-019 fixes (BE-013), 19 Nov 2026

**Independent recheck.** Same reviewer as QA-019; it did not write BE-012 or BE-013. Local stack only, never the hosted project (S21). No code, config, test or BACKEND.md file was changed. The generator rewrote its two outputs byte-identically. I ran a local `supabase db reset` so the database held the current seed. Every probe ran in a rolled-back transaction.

One slip on my side: one mutation run created the `pgtap` extension outside a transaction. I dropped it straight away, and the local database is back to its earlier state (0 `pgtap` rows, outlets and rooms unchanged, 1 `menu_imports` row).

Read: BE-013 in backend.md, the rewritten `tools/build-nifayyi-seed.ts`, the regenerated seed and test 04, and BACKEND.md 4.1, 4.4 and Q27.

**Verdict for step 1b: approve.** All four QA-019 Lows are resolved. One new Low (QA-020-L1) is a small hardening fix in the generator's comment header. It does not block, but it should be fixed before the first hosted import. Two items still sit with people, not code:
- Q27: the approvers (Ms Azreen, Mr Jon) confirm the repeated codes with Zeoniq, then the user decides.
- QA-017-L5: the hosted Data API switch before `db push`.

QA-019 findings:

- **L1 resolved.** The generator, the seed header and the dry run list the same 4 repeated codes whose listings differ, all with one price each:
  - IT20 and WT11: name differs;
  - DS19: apple pear versus pineapple sorbet;
  - NK038: options differ.

  These match my own query in QA-019. Codes are never changed or mapped; the migration is unchanged. BACKEND.md 4.1 now says a repeat is "usually, not always" the same item, and that the POS mapping goes per listing (slug), never by code alone. Open question 27 is in section 9 and not answered.
- **L2 resolved.** Outlets, rooms and extras use `on conflict ... do nothing`. I re-applied the real seed in a rolled-back transaction after closing warung-theater and changing a section's `min_guests`:
  - the outlet stayed closed and `min_guests` kept the SQL value;
  - 0 dishes were rewritten and neither `price_version` moved.

  With nifayyi-warung moved to brand `seloka`, the seed's `do $brand_check$` block raised P0001 ("belongs to another brand; nothing was changed") inside the transaction. I ran the dry run's reference query after four local changes (closed outlet, section `min_guests` and `deposit_weekend_sen`, extra-hour `max_quantity`, a deleted extra). It named every one: `outlet warung-theater: accepts_preorders`, `room theater-section-c: min_guests, deposit_weekend_sen`, `extra extra-hour: max_quantity`, `extra projector: missing (the seed adds it)`.
- **L3 resolved.**
  - The seed and test 04 run `set local standard_conforming_strings = on` right after `begin;`.
  - The dry run uses `E'...'` literals.
  - I copied the new `text()` and `escapedText()` into my harness (`quote2.mjs`) and ran 18 hostile strings and 4 JSON objects (22 values). Standard literals with the setting on: 22/22 round-trip. `E''` literals with the setting on: 22/22. `E''` literals with the setting off: 22/22. Standard literals with the setting off still break, as expected, which is why the seed sets it.
  - The generator's own 10-string self-check and test 04's 20 Postgres checks (10 on, 10 `E''` with off) also pass.
- **L4 resolved, and the tests are not vacuous.** Test 04 re-applies the seed's own values and covers:
  - an imported price change (that outlet +1, the other unchanged);
  - a missing dish;
  - an untouched Seloka fixture dish;
  - the L2 cases.

  I checked it with mutants, each run in a rolled-back transaction with `pgtap` loaded:
  - outlet upsert that reopens the outlet again: 3 of 44 tests fail;
  - room upsert that overwrites `min_guests` again: 5 fail;
  - missing-dish step disabled: 4 fail;
  - dish upsert that always rewrites: 6 fail;
  - unmodified test: 0 failures.

New finding:

- **QA-020-L1 (Low; S3, generation safety). `tools/build-nifayyi-seed.ts` line 177.** The approver report is written as `-- ` comment lines **above `begin;`** in the seed. Names go through `oneLine()`, and ids and outlet slugs are validated, but the Zeoniq **code** is inserted raw. A code containing a line break would end the comment, and the rest of that line would run as SQL, as `postgres`, outside the seed's transaction. Today all 265 codes in `menu.json` match `^[A-Za-z0-9_-]{1,40}$`, and the data comes from the repository, so this is hardening only. **Fix:** validate codes against that pattern in the generator's checks (it stops on a mismatch), or pass them through `oneLine()`. Optionally, move the report below `begin;`.

Also checked (nothing broken by the rewrite):
- Determinism: two runs gave identical sha256 values (seed `1bba243d...`, test `908f62a9...`), equal to BE-013's.
- Values vs PRODUCT.md: the constants are unchanged from QA-019, and the generator still stops on any mismatch.
- One transaction: the brand-clash raise aborted the whole seed.
- Scope: the seed's statements are `begin`, `set local`, the brand-check `do` block, inserts into `outlets`, `rooms`, `extras`, `menu_imports` and `menu_items`, one temporary table, the `menu_items` upsert and the Nifayyi-only missing-dish `update`, then `commit`. There is no grant, alter, drop, delete or truncate, and no Seloka row.
- Dollar quoting: the `$brand_check$` and `$brand_test$` blocks contain only validated slugs.

Checks run (local, CLI 2.122.1):
- Generator twice: byte-identical.
- `npx --no-install supabase db reset --local`: 6 migrations and the seed applied.
- `npx --no-install supabase test db --local`: PASS, 4 files, 1,159 tests.
- `npx --no-install supabase db advisors --local --type all --level warn`: "No issues found".
- Dry run: 142 and 183 dishes unchanged, reference differences "none", 4 flagged codes.
- Rolled-back probes for L2 (re-seed, brand clash, reference report), the quoting harness, the 4 test mutants, and a check of the code character set in `menu.json`.

Not run: `/security-review`; anything hosted; a hosted dry run (not built). Nothing committed.

