# QA and review progress

Updated 19 Nov 2026 (session 11). Live record: the step 1b reviews still in force (QA-019, QA-020). Older QA work (QA-001 to QA-018, 5–19 Nov 2026, including the backend plan reviews and the step 1a reviews QA-017/QA-018) is in [history/qa-history.md](history/qa-history.md).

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

