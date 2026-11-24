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

## QA-027 - recheck of BE-024 (QA-026 fixes), 23 Nov 2026

Same security reviewer subagent as QA-026 (independent of the developer); recorded by the primary agent. **Approve**: L1, I1, I2, I3, I5 resolved, no new issue (L1 URL check tried against postgres.js parsing: multi-host, `?host=`, look-alike and unparseable URLs are refused or connect to the checked host; `count` is a plain number). I4 stays with the user before the first `db push`. Checks: Deno 47 passed, check and lint clean; `db reset` + `test db` PASS 5 files 1,275 tests; concurrency PASS. Not run: local end-to-end, advisors, hosted. Notes appended to `tmp/session-15/qa-026-security-review.md`.

## QA-026 - security review of BE-021 to BE-023, 23 Nov 2026

Independent security reviewer subagent of the primary agent (CO-073); recorded by the primary agent. Full review: `tmp/session-15/qa-026-security-review.md`. **Approve with fixes**; nothing blocks a local merge; L1 fixed or accepted before any hosted deploy. Passes: S3 (each main dining id only at its own outlet; other outlet's id and event rooms 409; no room or extras reachable: `room_slug` null, extras empty, extras charge 0, database still refuses rooms), event rooms cannot skip pending, no internal detail in errors, S20 stronger. Findings: **L1** `config.ts:83` hosted config with `CLIENT_IP_SOURCE=none` plus `ALLOW_NO_CLIENT_IP=local` starts silently; accept `none` only when the flag is set and the database host is local (reuse `sslFor(url) === false`), add a hosted-URL test. **I1** `handler.ts:54` key `MAIN_DINING_ROOM_IDS` by brand. **I2** `handler.ts:131` once-per-isolate log gives no ongoing signal; add a counter or one line per window. **I3** BACKEND.md S20 to mention `verify-ca` to `verify-full`. **I4** before the first `db push`, confirm the hosted migration history lacks the step 1a migration (in-place edit). **I5** `03_structure_test.sql:124` check the `rooms_kind_check` message. Checks (reviewer): Deno 44 passed, check and lint clean (with `--config supabase/functions/submit-preorder-nifayyi/deno.json`); `db reset` + `test db` PASS 5 files 1,275 tests; concurrency PASS. Not run: local end-to-end, advisors, hosted, staging IP, pooler TLS.

## QA-024 - independent review of BE-018 (1d review fixes) and BE-017 (booking link removal), 23 Nov 2026

Independent reviewer subagent of the primary agent (CO-073); recorded by the primary agent. Full review: `tmp/session-15/qa-024-review.md` (git-ignored). **BE-018: approve with fixes**; all seven fixes behave as the 1d security review asked, each with a test (parity test confirmed to fail on a changed seed price). Findings: **L1** `config.ts:75-79`, `handler.ts:114-120`: hosted config still accepts `CLIENT_IP_SOURCE=none` (all customers share one IP budget); reject it unless a local-only flag is set, or add a go-live check and an alert on `client_ip_missing`. **I1** `handler.ts:117` logs `client_ip_missing` on every request; log once per isolate or after the throttle. **I2** `handler.ts:47` treats any `E[A-Z_]{2,}` code as transient; list network codes explicitly. **I3** `db.ts:99` maps `sslmode=verify-ca` to `require`; map to `verify-full`. **I4** `seed_parity_test.ts:111-123` checks website to seed only; add seed to website. **I5** tracker wording (fixed by the primary agent the same day). **BE-017: approve**: no token column, parameter, response field, setting, grant or test left; in-place migration edit acceptable only because step 1a never reached a hosted project. Checks run by the reviewer: Deno 40 passed; `deno check`, `deno lint` clean; `db reset` + `supabase test db` PASS 5 files 1,273 tests; concurrency PASS 12 checks. Not run: hosted deploy, staging IP/CORS, pooler TLS, advisors, edge-runtime smoke test; Supabase skills not loaded (Postgres judgement limited to BE-017 grants, covered by pgTAP).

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

## QA-021 - independent review of BE-015 (step 1c submission functions), 20 Nov 2026

**Independent review.** Reviewer subagent (reality-checker style); it did not write BE-015. Worktree `.claude/worktrees/backend`, branch `feat/backend-step-1b`, uncommitted. Local stack only (S21). No migration, test, script or BACKEND.md file was changed. Every probe ran in a rolled-back transaction as `app_submitter` (`grant app_submitter to postgres with inherit false, set true; set local role app_submitter`), except the concurrency script, which logs in as the real role. No `db reset` was run.

Reviewed: migration `20261119190853_create_submission_functions.sql`; test `05_submission_functions_test.sql`; the `01_privileges_test.sql` edit; `tools/test-submission-concurrency.sh`; `.gitattributes` and the regenerated `04_seed_test.sql`. Checked against BACKEND.md 3, 4.2, 5.1-5.4, 6 (S2, S3, S5, S6 matrix, S8, S9, S10, S13, S22), section 7 row 1c, BE-015's design choices, and the Supabase Postgres skill (security-privileges, security-rls-basics, data-upsert, lock-deadlock-prevention, lock-short-transactions).

**Verdict: approve with fixes** (0 Critical, 1 High, 1 Medium, 1 Low, 8 Info). The functions match BACKEND.md: SECURITY INVOKER, `search_path = ''`, fully qualified names, no dynamic SQL, EXECUTE only for `app_submitter`, key claimed first, atomic counters, section 3 rounding, `created_at` never set by hand. Every error raised inside the four functions carries only a code word and a constraint name. Fix H1 before merging (trivial); decide M1 before step 1d.

Findings:

- **QA-021-H1 (High; evidence, row 1c gate). `supabase/tests/database/05_submission_functions_test.sql:11`.** `select plan(102)`, but the file has 82 assertions. `supabase test db --local` today reports **FAIL** ("Bad plan. You planned 102 tests but ran 82"); all 82 that run pass. BE-015 records "PASS, 5 files, 1,257 tests (05 passed on its first run)", which does not match the current file (file saved 03:25, tracker 03:28). **Fix:** `plan(82)` (or `no_plan()` as in 01), rerun the suite, correct the BE-015 evidence.
- **QA-021-M1 (Medium; S13). `20261119190853_create_submission_functions.sql:291` (`p_preorder jsonb`).** A personal-data path the exception block cannot catch: the `jsonb` parameter is parsed at bind time, before the function starts. A string holding a lone UTF-16 surrogate (`\ud800`) or `\u0000` makes Postgres return, and write to its own log, `CONTEXT: JSON data, line 1: ...` with the JSON text up to the bad character. Probed with a bound parameter (psql `\bind`): the context showed the test phone and test name. JavaScript's `JSON.parse` accepts a lone surrogate and `JSON.stringify` writes it back as `\ud800`, so it reaches the database unless the Edge Function rejects it. 5.2 rejects `\u0000` and control characters but does not name lone surrogates, and S13's never-log list does not name the error's context (`where`) field. (`p_key uuid` has the same shape, `invalid input syntax for type uuid: "<value>"`, but the key is not personal and is checked in 5.1 step 1.) **Fix (owner/user to choose):** take `p_preorder text` and cast it to `jsonb` inside the exception block (caught as 22P02/22P05, nothing logged), or add to 5.2 "reject lone surrogates in every string" with a test. Either way, add the error context (`where`) to S13's never-log list.
- **QA-021-L1 (Low; defence in depth, 4.2). `20261119190853_create_submission_functions.sql:439`.** The reference prefix is not tied to the brand: a Nifayyi preorder with `p_reference = 'SL-...'` was saved. The Edge Function makes the reference and the prefix is a proposal (Q19), so this is hardening: check `left(p_reference, 2)` against `p_brand` (or a table check) once Q19 is answered.
- **QA-021-I1 (Info; S5/S8, answering BE-015's question).** The functions give a leaked `app_submitter` login nothing it lacked: each reads or writes only what the role's own grants and policies allow (`pricing_snapshot` reads reference tables; `find_idempotent_reference` reads granted `preorders` columns). The 1a residual remains, confirmed by probe: a direct `insert into app.preorders` with consistent but arbitrary totals and `status = 'confirmed'` succeeds, bypassing repricing and the phone limit. Closing it would need SECURITY DEFINER (S8 deviation). Recommend the user records acceptance of this residual (section 11 or 13), with password rotation (S1) as the control.
- **QA-021-I2 (Info; S13, positive).** Even uncaught, a check violation raised directly as `app_submitter` carries no `DETAIL: Failing row contains`, because the role lacks `select` on those columns: a second layer behind the exception blocks.
- **QA-021-I3 (Info). `20261119190853_create_submission_functions.sql:115-121`.** Two-dimensional arrays passed to `hit_rate_limits` raise `0A000` from `array_position` (fixed Postgres text, no values), outside the caught classes, so the Edge Function would answer 500. It always passes 1-D arrays; optionally add `array_ndims(...) = 1` to the guard.
- **QA-021-I4 (Info; section 3).** Rounding at lines 401-402 is the section 3 formula in bigint (truncating division of non-negative values = floor). 05 checks only 2000 sen -> 120; consider a half-sen case (25 sen at 600 bp -> 2) so the `+ 5000` cannot silently go.
- **QA-021-I5 (Info).** The function does not re-check the Edge Function's field rules: a numeric `contact_name` was stored as text and a 2020 `visit_date` was accepted. This is BE-015's stated split (5.2 in TypeScript, DB checks as backstop); noted so step 1d's tests cover them.
- **QA-021-I6 (Info; naming, section 3).** `pricing_snapshot` returns `outlet.has_rooms`; section 3 forbids `has_` for boolean columns. It is a JSON key, not a column, but "one spelling per idea" suggests `is_room_required` or similar.
- **QA-021-I7 (Info; tests).** 05 lines 14-15 grant `app_submitter` EXECUTE on every `extensions` function (rolled back; needed for pgTAP); the functions under test use none, so nothing is masked. The script's timeout check uses `pg_sleep(6)`, not a slow function call; acceptable. Row 1c's "insert with `status` outside the S5 policies" is covered by 02 as `app_submitter`; `is_active` waits for step 3.
- **QA-021-I8 (Info; concurrency).** No deadlock path found: a submission locks its key, then the phone counter, then the new preorder's unique values; same-key callers wait on the key (then replay or claim), same-phone callers wait on the counter, and `hit_rate_limits` inserts sorted, de-duplicated buckets. A same-key wait counts against `lock_timeout` 2s. A key claimed by a leaked login and left without a preorder gives `find` no row and `submit` `idempotency_key_reused`; only a known key can be squatted. For 1d: call `hit_rate_limits` and `submit_preorder` in separate short transactions, so the hot brand-bucket row is never held during a submission.

Also checked (no finding):
- Every row 1c item runs as `app_submitter`: success, replay, mismatch, wrong-brand outlet, Seloka dish at Nifayyi, other-outlet dish, cross-outlet extra (FK 23503), unverified dish, unit price below base, stale `price_version`, forced check violation without values (05); concurrent same key, rollback then claim, atomic counter, phone limit under concurrency, role timeouts (script, real login).
- S13 probes inside the functions, each answered with only SQLSTATE + `validation_failed` (+ constraint): quantity 99999999999, `int` overflow in a line total, null unit price on one of two lines (23502), float and object `total_sen`, scalar item element (22023), string and uneven nested `selection_summary`, non-numeric `guest_count`, garbage date and time, phone pattern, oversized object `notes`, array `choices`, empty item note, empty and 201-character buckets; 100,000 lines -> P0001 `validation_failed`; negative SST rate -> `price_changed`.
- Grants: only `postgres` and `app_submitter` hold EXECUTE on the four functions; none is SECURITY DEFINER; all set `search_path=""`; 01's exclusion lists exactly the four signatures. No `execute` or `format()` in the migration.
- ON CONFLICT with column-level insert grants and the `created_at = now()` policies works in one transaction (QA-018-I2); the `ik.created_at = p.created_at` follow-up is in `find_idempotent_reference`; a refused submission leaves its key and phone count unclaimed.
- `.gitattributes` `-text` on the two generated files: hashes `1bba243d...` and `908f62a9...` equal the reviewed ones; `git ls-files --eol` shows the 04 working copy `w/mixed` (the deliberate CR) with `-text`, so the next commit keeps it; 04 passes.

Checks run (local, CLI 2.122.1):
- `npx supabase test db --local`: **FAIL** (05 bad plan, H1); 01-04 pass. 05 run through psql with pgTAP loaded inside its transaction: 82/82 ok.
- `bash tools/test-submission-concurrency.sh`: PASS, 12 checks.
- `npx supabase db advisors --local --type all --level warn`: "No issues found".
- About 35 rolled-back probes as `app_submitter` (above), the bound-parameter JSON probe (M1), and catalog queries for ACLs, `prosecdef`, `proconfig`, role settings and unique keys.

Not run: `/security-review`; the S22 HTTP check (local Data API off); anything hosted. Nothing committed.

## QA-022 - recheck of the QA-021 and 1c security review fixes (BE-015 "Review fixes"), 20 Nov 2026

**Independent recheck.** Reviewer subagent; it did not write BE-015 or its fixes. Worktree `.claude/worktrees/backend`, branch `feat/backend-step-1b`, uncommitted. Local stack only (S21), all 8 migrations applied (checked in `supabase_migrations.schema_migrations`). No migration, test, script or BACKEND.md file was changed; no `db reset`. Probes ran as `app_submitter` (`grant app_submitter to postgres with inherit false, set true; set local role app_submitter`) inside `begin ... rollback`; test-only helpers (one SECURITY DEFINER trigger function to simulate a race) were created inside the same rolled-back transactions. `supabase/functions/` (step 1d, in progress) was not reviewed.

Reviewed: `20261119190853_create_submission_functions.sql` (as changed), the new `20261119193506_tighten_app_submitter_policies.sql`, the 01, 02 and 05 test changes, `tools/test-submission-concurrency.sh`, BACKEND.md 5.3 "As built in step 1c" and S13, against QA-021 and `tmp/session-13/security-review-1c.md`.

**Verdict: approve step 1c** (0 Critical, 0 High, 0 Medium, 2 Low, 3 Info new). Every original finding below is resolved or correctly handed on. The two new Lows do not block merging 1c; handle L1 in step 1d (or with a one-line handler in the function), and L2 before the user records the residual.

Recheck of the original findings:

- **QA-021-H1: resolved.** `plan(96)` in 05 and `plan(49)` in 02 match the files; `supabase test db --local` PASS, 5 files, 1,282 tests (matches BE-015).
- **QA-021-M1: resolved.** `p_preorder_json text` is cast inside the function. Probed with text holding `\ud800`, an escaped NUL and broken JSON: `22P02` / `22P05` / `22P02` `validation_failed`, empty constraint, context only the function name and line. Control: the same text cast to `jsonb` outside the function still shows `CONTEXT: JSON data, line 1: {"contact_name":"<name>"...`. The old `jsonb` signature no longer exists (42883). S13 now names the error context (`where`). 3 tests in 05.
- **QA-021-L1 / security L3: resolved.** `preorders_reference_brand_check`. Through the function an `SL-` reference on a Nifayyi preorder gives `23514 validation_failed preorders_reference_brand_check` (test); a direct insert gives the same 23514 with no `DETAIL` (probe).
- **QA-021-I3: resolved.** `array_ndims(...) <> 1` in the guard; 2-D arrays give `P0001 validation_failed` (test and probe).
- **QA-021-I6: resolved.** `is_room_required` in `pricing_snapshot` and its test; no `has_rooms` left outside `supabase/functions/`.
- **Security L1: resolved; residual wording open (QA-022-L2).** Probed as `app_submitter`: a direct preorder at a closed outlet, at `price_version` - 1 and + 1: 42501 each; a line with a made-up name, below the menu price or for an unverified dish: 42501 (tests); an extra above `max_quantity` or at another price: 42501; a matching room preorder plus an extra within `max_quantity`: accepted, so step 3's path is not blocked (`app_submitter` has `select` on every column the policies read). The legitimate function path still passes (suite, script, control call).
- **Security L2: resolved.** Table `update` revoked, column `update (hit_count)` only; changing `bucket` or `window_started_at`: 42501; `hit_count = 2000000000` or `= 0`: `P0001 validation_failed`; `+ 1` accepted (accepted residual). The trigger function needs **no EXECUTE grant**: `has_function_privilege('app_submitter', ..., 'execute')` is false and its ACL is `postgres` only, yet it fires for `app_submitter` (refusing the direct update) and lets `hit_rate_limits` count 1, 2, 3 and the script's 20 concurrent hits. Postgres checks EXECUTE on a trigger function only at `create trigger`, not when it fires.
- **Security L4: resolved.** 05 adds a Nifayyi request to a Seloka outlet, a Seloka request with a Nifayyi dish and the Nifayyi snapshot of a Seloka outlet; 02 adds a Nifayyi dish on a Seloka preorder.
- **Security I1: resolved.** `jsonb_array_length(items) not between 1 and 100` comes before any line is read (the `jsonb_typeof` test before it means a scalar `items` gives `validation_failed`, probed). The text is still parsed in full first, bounded by `statement_timeout`.
- **Security I6: resolved.** The script selects the container with `grep -x 'supabase_db_Nifayyi_Reservation_Customer_Project'` and stops when it is missing.

Specific questions:

- **02's owner-run foreign-key tests really bypass RLS.** The `app` tables are owned by `postgres`, `relforcerowsecurity` is false, and `postgres` has `rolbypassrls`. Also, Postgres checks the RLS `with check` before constraints and foreign keys, and no policy names `postgres`; if RLS applied, those inserts would fail with 42501, not 23503. The 23503 results therefore prove the foreign keys.
- **No new value leaks (S13).** The new errors are an RLS refusal (42501, table name only), the trigger's `P0001 validation_failed`, column permission denied, and the caught 23514. None carries a `DETAIL` or a value. Locally `log_parameter_max_length_on_error` is 0, so a logged failing statement does not log bound parameters (step 1d must bind values, not inline them).

New findings:

- **QA-022-L1 (Low; error contract 5.4; S13 safe). `20261119190853_create_submission_functions.sql:358-378` and `:441-477`, with the new insert policies.** Under READ COMMITTED each statement in the function takes a new snapshot. If a menu import commits between the function's outlet/dish check and its inserts (price bump, dish made unavailable, outlet closed), the insert policy refuses the row with **uncaught `42501` "new row violates row-level security policy for table "preorders"** (or `preorder_items`). Reproduced in a rolled-back transaction by bumping `price_version` from a test trigger fired by the phone-counter upsert; the control call without the bump saved. The message and context hold only the table name and the function's own SQL text, no values, and nothing is saved (the whole transaction rolls back). Before this change the row would have been saved at the old prices; now the customer gets 500 `server_error` instead of 409 `price_changed`, although a retry would succeed. The window is milliseconds and imports are rare. **Fix (owner to choose):** add `when insufficient_privilege then raise exception using errcode = 'P0001', message = 'price_changed';` to `submit_preorder`'s handler (the role's grants are fixed, so inside this function a 42501 can only come from a policy), or have the step 1d Edge Function map 42501 from `submit_preorder` to 409 `price_changed`. Add a test either way (the trigger technique above works in pgTAP).
- **QA-022-L2 (Low; S5 residual wording, for the user's acceptance). BACKEND.md 2.2 (ii), the 5.3 "Direct inserts meet the same rules" bullet and the new migration's header.** They describe the residual as "well-formed bookings with any contact details" and "+1 to counters". Probed, a leaked login can still: save a `confirmed` preorder with no lines and all money and rates 0; add a line at 999,999 sen x 50 with free `selection_summary`/`note` text (totals need not match the lines); and save a `pending` room preorder with valid extras at an open outlet, although the function refuses all rooms until step 3 (the security review's interim `room_id is null` / extras `with check (false)` was not adopted). 2.2 (ii) still says "prices are not re-derived by RLS", now partly wrong. **Fix:** list these in 2.2 (ii) and the 5.3 note (the security review's list: contact data, free text, prices above menu, totals vs lines, plus room preorders) before the user records acceptance; optionally add `room_id is null` to the preorders insert policy until step 3.
- **QA-022-I1 (Info; operations).** `check_rate_limit_increment` fires for every role, `postgres` included: a direct `update ... set hit_count = 0` as owner is refused too. Deletes are not affected (the planned purge jobs and the script's cleanup use `delete`). Note it in the runbook so a support correction uses `delete`.
- **QA-022-I2 (Info; tests).** No test covers a direct preorder insert at a closed outlet or at a stale `price_version`, or the accepted extras path (probed here: refused, refused, accepted). Worth adding to 02 or 05 so a later policy edit cannot silently drop those conditions.
- **QA-022-I3 (Info; docs).** BACKEND.md 5.1 step 8 still shows the planned `submit_preorder(..., p_preorder jsonb)` signature. The 5.3 note supersedes it, but a short pointer would stop a step 1d reader from using the old shape.

Checks run (local, CLI 2.122.1):
- `npx supabase test db --local`: **PASS, 5 files, 1,282 tests**.
- `bash tools/test-submission-concurrency.sh`: **PASS, 12 checks**.
- `npx supabase db advisors --local --type all --level warn`: "No issues found".
- About 30 rolled-back probes as `app_submitter` (race simulation, M1 text cases, trigger and column grant, direct-insert policy cases, residual inserts) and catalog queries (migrations applied, table owners and `relforcerowsecurity`, `rolbypassrls`, function ACLs, `prosecdef`, `proconfig`, triggers, policies, `app_submitter` column privileges, logging settings).

Not run: `/security-review`; the S22 HTTP check (local Data API off); anything hosted; step 1d code. Nothing committed.

## QA-023 - independent review of BE-016 (step 1d `submit-preorder-nifayyi` Edge Function), 20 Nov 2026

**Independent review.** Reviewer subagent (reality-checker style); it did not write BE-016. A security reviewer worked in parallel (read-only); this entry is the QA review only. Worktree `.claude/worktrees/backend`, branch `feat/backend-step-1b`, uncommitted. Local stack only (S21). No function, test, migration or BACKEND.md file was changed; no `db reset`, no deploy, nothing committed. **Local-only state changed:** the earlier `db reset` had cleared `app_submitter`'s password, so the reviewer set a new random LOCAL-only one (psql as `postgres` in the local container) and wrote it only into the git-ignored `supabase/functions/.env` connection string (`git check-ignore` confirmed; `git status` unchanged). Remove with `alter role app_submitter password null;` or the next `db reset`. Test preorders with fake contact details were added to the local database.

Reviewed: `supabase/functions/submit-preorder-nifayyi/` (`index.ts`, `deno.json`), `supabase/functions/_shared/submit-preorder/` (all nine files; `validate.ts`, `reprice.ts`, `handler.ts`, `http.ts`, `db.ts` in full), the tests and fixtures, and the developer notes `tmp/session-13/be-016-notes.md`, against BACKEND.md 5.1-5.6 and section 7 row 1d, and the frontend contract (`request.ts` `prepareRequest`/`sendRequest`, `Review.tsx`, `App.tsx` step 2, `menu.ts` `changeQuantity`/`basketLines`, `options.ts`, `phone.ts`, `visit.ts`; the worktree copies equal the main checkout apart from line endings).

**Verdict: approve with fixes** (0 Critical, 0 High, 1 Medium, 2 Low, 7 Info). The developer's claims hold where re-run: 36/36 Deno tests, `deno check`, lint, and the local end-to-end results. The real frontend's dish baskets are accepted and repriced to the same total, including every option price, against the **database** menu, not only against the frontend's own data. The 5.2 refusals and the 5.4 statuses and bodies match. M1 is a product decision the user must make before step 1e connects the site; it does not block merging 1d.

Findings:

- **QA-023-M1 (Medium; contract with the real frontend, 5.2 `items[]`). `validate.ts:227` (`items` length < 1 → 422 `items:required`), against `App.tsx:207` and `request.ts:37`.** The live frontend lets a customer go to Review with no dishes: the order bar says "No dishes yet" / "Add dishes or continue", Review shows "No dishes selected." with Submit enabled, and `prepareRequest()` sends `items: []`. The server refuses that with 422 (and `submit_preorder` refuses 0 lines too). Run end to end: a real `prepareRequest()` payload with an empty basket → **422 `{"path":"items","code":"required"}`**. `sendRequest()` then shows its generic "We couldn't submit your request ... Please try again", and retrying always fails. PRODUCT.md does not say whether a reservation without a preorder is allowed. **Fix (user to decide, not invented here):** either the frontend requires at least one dish before Review/Submit (with approved wording), or BACKEND.md 5.2 and the database allow 0 lines. Decide before 1e.
- **QA-023-L1 (Low; contract, step 3 gate). `validate.ts:292` (> 50 choice keys → `too_many`) and `reprice.ts:377-379` (> 50 summary lines → `choice_invalid`), against the Theater menu.** The 50-key (5.2) and 50-summary-line (DB backstop) caps are not frontend limits. `theater-source-5` ("Theater Family Feast", orderable) has valid frontend choice sets with **111 keys and 111 summary lines**: `evaluateChoices` returns no errors, `basketLines` accepts it, and the server refuses it. No Warung Kafe dish can go above 6 lines. Not reachable today, because every Theater submission is refused with 409 `room_booking_not_open` before this check. A few such lines would also come near the 64 KB body cap. **Fix before rooms open (step 3):** raise the key/summary caps (and the `preorder_items` checks) above the largest real menu, or add the same caps to the frontend. Add a test that runs the largest valid choice set of every orderable dish through `validateRequest` + `reprice`.
- **QA-023-L2 (Low; contract, 5.2 text rules). `validate.ts:64-66, 124`.** The server refuses tab and C0/C1 control characters in `contact.name`, and C1 (U+0080-U+009F) and other C0 except newline/tab in `notes` and item notes. `validateContact()` checks only length. A pasted name with a tab inside, or text with a stray C1 character, passes the browser and gets 422 (`invalid_character`), which the customer sees as the generic failure with no field hint. This is correct per 5.2, but the two sides differ. **Fix:** strip or refuse the same characters in the frontend (`validateContact`) so the customer sees a field error, or map 422 field paths to field messages in the 1e error-wording work.
- **QA-023-I1 (Info; positive, key check).** Repricing against the real database: for both Nifayyi outlets, all 325 orderable dishes' `price_sen`, `option_groups` (deep-equal), `is_available` and `is_verified` in local `app.menu_items` equal `getMenu()`. In total, 2,448 real baskets went through `changeQuantity` → `prepareRequest` → `validateRequest` → `reprice`, using the DB's snapshot data: default choices plus each option set to 1/max, nested set items included, with an item note. Results: **0 refusals and 0 total mismatches.** End to end, a 25-line basket with 13 lines carrying paid options, newline item notes and a newline/tab in `notes` → 200, stored total = client total (110,824 sen), 25 lines.
- **QA-023-I2 (Info; tests).** The tests import the real frontend modules as claimed (`prepareRequest`, `changeQuantity`, `getMenu`, `evaluateChoices`/`initialChoices`, `visit.ts` constants and `chargesOn`). However, `fixtures.ts:38` `snapshotFor()` builds the "database" snapshot from the same frontend data, so "server total equals frontend total" is equal by construction. I1 closes that gap once; consider keeping a DB-backed parity check (for example in the seed or 1c tests) so a later menu import that drifts from the site's JSON is caught.
- **QA-023-I3 (Info; S11, confirms developer open item 1).** Through local Kong every answer carries `Access-Control-Allow-Origin: *`, including 403 `origin_not_allowed`, and a preflight from `https://evil.example` gets **200 with `*`**. The function's own CORS headers are checked only by unit tests. Row 1d "disallowed-origin preflight gets no ACAO" must be shown on staging.
- **QA-023-I4 (Info; S10).** A concurrent double tap that arrives before the first request commits is not a replay, so it takes a second `submit_ip` slot (and goes through validation). With the bucket near its limit, the second tap of a pair got 429 while the first saved (observed; one key row, one preorder). The frontend's `pending` guard stops double submits in one tab, and a later retry is a replay (not counted), so this is acceptable. Note it for the Q16 limit values. Repeated in a fresh window: two concurrent real requests with one key → **both 200, the same reference, 1 key row, 1 preorder** (confirms the developer's double-tap result).
- **QA-023-I5 (Info; 1e planning).** Warung Theater requires a room or section, and rooms are closed, so **every** real Theater submission gets 409 `room_booking_not_open` (end to end: Private Room with projector and 2 extra hours passed the allow-list, then 409). Before 1e connects the site, Theater must be hidden or say it is not open yet (copy needs user approval).
- **QA-023-I6 (Info; runtime).** The tests run on Deno 2.5.6, while the local edge runtime is 1.77.8 ("compatible with Deno v2.1.4"). The served function worked end to end (lookbehind regex, `Intl`, Web Crypto, streams). Run the tests on the hosted runtime's Deno version too, if the CLI allows it.
- **QA-023-I7 (Info; frontend, outside 1d). `customer-view/src/menu.ts:33-35`.** `note.trim().slice(0, 200)` can cut an emoji in half, and `encodeURIComponent` then throws `URIError` (checked in Node), so tapping Add silently fails for a 200-character note ending in an emoji. The server would refuse that lone surrogate anyway. Record it in the frontend tracker.

Also checked (no finding):
- 5.1 order in `handler.ts`: config fail-closed → OPTIONS → 405 → 403 → 415 → streamed 64 KB cap → key → hash → throttle → `lookup_ip` → replay → `submit_ip` → brand alert → parse → validate → room 409 → snapshot / `is_room_required` → reprice → compare → write with `reference_taken` retry. Replay runs before limits and validation; a reused key with a different body gets 409 from `find_idempotent_reference` before the IP bucket.
- 5.2: allow-list at every level, ignored fields type-checked, `orderType` → 422 `body:unknown_field` (end to end), `visit` rules equal `visit.ts` (minute arrival times, 12:00-23:00, 3 days, 15 guests), phone re-normalised with the same `libphonenumber-js@1.13.15` as `package-lock.json`. The strict choice key-set check is safe for the real frontend: `basketLines` sends `evaluated.canonical`, so the key sets always match. Charges use `floor((base*bp+5000)/10000)` on subtotal + extras (developer test: equal to `chargesOn` for 0..2,000,000 sen).
- 5.4 statuses and bodies, end to end: 200 `{reference, bookingToken}` (43 chars), replay 200 with the same reference, 409 `idempotency_key_reused`, 409 `price_changed` (total − 100 sen), 409 `room_booking_not_open`, 422 `headers.idempotency-key:invalid`, 415, 413 (70 KB), 405 (GET), 403, and 429 with `Retry-After` on the 6th counted request. Error bodies echo no values. `Cache-Control: no-store` and `nosniff` are set in `json()`. 42501 → 500 is safe now that `submit_preorder` maps the policy race to `price_changed` (QA-022-L1).
- Imports: the function imports only `options.ts` and `phone.ts` from the frontend (no `rooms.ts`, no menu JSON); `deno.json` pins `postgres@3.4.9` and `libphonenumber-js@1.13.15`.
- S13: the `functions serve` log for this session holds only the fixed JSON log lines (code, brand, ms, outlet, reference). A grep for the test name, phone (+60 / local form), note text and private IP prefixes found **0** matches.

Checks run (local, CLI via npx, edge runtime 1.77.8):
- `npx --yes deno@2.5.6 test --config supabase/functions/submit-preorder-nifayyi/deno.json supabase/functions/tests/`: **ok, 36 passed, 0 failed**.
- `deno check` of `index.ts`: passed (13 files); `deno lint supabase/functions`: clean (13 files).
- DB parity script (I1): a scratch Deno script with the function's import map, comparing `app.menu_items` (dumped as `postgres`) with `getMenu()`, plus 2,448 baskets through `validateRequest`/`reprice`. Worst-case choice-set script (L1).
- `npx supabase functions serve --env-file supabase/functions/.env --no-verify-jwt`, with requests built by real `prepareRequest()` through Kong at `127.0.0.1:54321` (results above), then database queries as `postgres` for stored totals, lines, notes, priced-option lines, and key/preorder counts.

Not run: the S10 IP-spoofing test and the S11 CORS check (both need staging); the 40-request random-key flood end to end (unit test only); `/security-review` (parallel reviewer); anything hosted. Nothing committed.
