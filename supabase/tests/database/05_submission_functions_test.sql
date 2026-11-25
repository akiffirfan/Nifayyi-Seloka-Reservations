-- BE-015, BACKEND.md section 7 row 1c: the four submission functions, run as the real role.
-- Every call under test runs after `set local role app_submitter` (SEC-PLAN-28); postgres is used
-- only to create test rows and to read back columns app_submitter may not see.
-- All test rows are invented and rolled back; no business values are seeded.
--
-- Not tested here, because one pgTAP transaction cannot do it: two truly concurrent calls with one
-- key, concurrent counter upserts, and the role's statement_timeout (role settings apply only at
-- login, not after `set role`). Those run in tools/test-submission-concurrency.sh against the local
-- stack (BE-015).
begin;
select plan(97);

-- Test-only scaffolding, rolled back with the transaction ----------------------------------------
grant usage on schema extensions to app_submitter;
grant execute on all functions in schema extensions to app_submitter;
grant app_submitter to postgres with inherit false, set true;

-- Test data, inserted as postgres -----------------------------------------------------------------
insert into app.menu_imports (brand, source_label, menu_as_of_date, item_count)
values ('nifayyi', 'pgTAP 05', date '2026-11-20', 5), ('seloka', 'pgTAP 05', date '2026-11-20', 2);
insert into app.outlets (slug, brand, name, accepts_preorders)
values ('t5-nifayyi', 'nifayyi', 'Test 5 Nifayyi', true),
       ('t5-nifayyi-2', 'nifayyi', 'Test 5 Nifayyi 2', true),
       ('t5-closed', 'nifayyi', 'Test 5 Closed', false),
       ('t5-seloka', 'seloka', 'Test 5 Seloka', true);
insert into app.rooms (outlet_id, slug, name, kind, capacity, min_guests, included_hours, accepts_equipment,
                       deposit_weekday_sen, deposit_weekend_sen)
select id, slug || '-room', 'Test Room', 'private', 25, 15, 3, true, 0, 0
  from app.outlets where slug in ('t5-nifayyi', 't5-nifayyi-2');
insert into app.extras (outlet_id, slug, name, kind, unit_price_sen, max_quantity)
select id, slug || '-mic', 'Test Mic', 'equipment', 5000, 1
  from app.outlets where slug in ('t5-nifayyi', 't5-nifayyi-2');
-- Orderable dishes, plus one unverified (like a Station 18 draft) and one no longer on the menu.
insert into app.menu_items (outlet_id, slug, zeoniq_code, name, category, price_sen, is_available, is_verified,
                            menu_import_id)
select o.id, v.slug, v.code, v.name, 'Test', v.price_sen, v.is_available, v.is_verified, m.id
  from (values ('t5-nifayyi', 't5-dish', 'T501', 'Server Dish Name', 1000, true, true),
               ('t5-nifayyi', 't5-unverified', 'T502', 'Draft Dish', 1000, true, false),
               ('t5-nifayyi', 't5-gone', 'T503', 'Old Dish', 1000, false, true),
               ('t5-nifayyi-2', 't5-other-outlet-dish', 'T504', 'Other Outlet Dish', 1000, true, true),
               ('t5-seloka', 't5-seloka-dish', 'T505', 'Seloka Dish', 1000, true, true),
               ('t5-seloka', 't5-seloka-unverified', 'T506', 'Seloka Draft', 1000, true, false))
         as v (outlet_slug, slug, code, name, price_sen, is_available, is_verified)
  join app.outlets as o on o.slug = v.outlet_slug
  join app.menu_imports as m on m.brand = o.brand and m.source_label = 'pgTAP 05';

-- Helpers app_submitter may call. They are SECURITY INVOKER, so inside them app_submitter's own
-- grants and policies still apply.
create schema test_support;
grant usage on schema test_support to app_submitter;

-- One basket line. Defaults: 2 x 1000 sen.
create function test_support.line(p_slug text, p_quantity integer default 2, p_unit_price_sen integer default 1000,
                                  p_choices jsonb default '{}')
returns jsonb language sql as $$
  select jsonb_build_object('menu_item_slug', p_slug, 'quantity', p_quantity, 'unit_price_sen', p_unit_price_sen,
                            'choices', p_choices, 'selection_summary', jsonb_build_array('Test: line'),
                            'note', null)
$$;

-- A validated preorder as the Edge Function would pass it. 2 x 1000 sen: subtotal 2000,
-- SST 6% = 120, service charge 6% = 120, total 2240. p_override replaces top-level fields.
create function test_support.basket(p_outlet text default 't5-nifayyi', p_items jsonb default null,
                                    p_total_sen bigint default 2240, p_override jsonb default '{}')
returns jsonb language sql as $$
  select jsonb_build_object(
           'outlet_slug', p_outlet, 'room_slug', null, 'visit_date', '2026-12-24', 'arrival_time', '19:30',
           'guest_count', 20, 'contact_name', 'Test Person', 'contact_phone', '+60123456789',
           'notes', 'Test note', 'items', coalesce(p_items, jsonb_build_array(test_support.line('t5-dish'))),
           'extras', '[]'::jsonb, 'total_sen', p_total_sen)
         || p_override
$$;

-- Calls private.submit_preorder with test values for everything the Edge Function would make.
create function test_support.submit(p_key uuid, p_preorder jsonb, p_brand text default 'nifayyi',
                                    p_payload_sha256 text default null, p_price_version bigint default null,
                                    p_reference text default null, p_phone_bucket text default null,
                                    p_phone_daily_limit integer default 3)
returns table (reference text, is_replay boolean)
language sql as $$
  select * from private.submit_preorder(
    p_brand, p_key, coalesce(p_payload_sha256, repeat('a', 64)),
    coalesce(p_price_version, (select o.price_version from app.outlets as o where o.slug = p_preorder ->> 'outlet_slug')),
    coalesce(p_reference, 'NF-' || upper(substr(md5(random()::text), 1, 8))),
    coalesce(p_phone_bucket, md5(random()::text)), p_phone_daily_limit, 600, 600, p_preorder::text)
$$;

-- Runs a statement and returns 'SQLSTATE|message|constraint|detail', to prove an error carries
-- only a code word and constraint name and no submitted value (S13). Test-only dynamic SQL.
create function test_support.error_of(p_sql text) returns text language plpgsql as $$
declare
  v_state text; v_message text; v_constraint text; v_detail text; v_context text;
begin
  execute p_sql;
  return 'no error';
exception when others then
  get stacked diagnostics v_state = returned_sqlstate, v_message = message_text,
                          v_constraint = constraint_name, v_detail = pg_exception_detail,
                          v_context = pg_exception_context;
  -- The error context must never quote the submitted JSON (QA-021-M1). (It does include this
  -- helper's own statement text, so only Postgres's JSON parser context is looked for.)
  if strpos(v_context, 'JSON data') > 0 then
    return 'context leaks submitted data';
  end if;
  -- concat_ws skips nulls, so an empty constraint or detail adds nothing.
  return concat_ws('|', v_state, v_message, nullif(v_constraint, ''), nullif(v_detail, ''));
end;
$$;
grant execute on all functions in schema test_support to app_submitter;

-- =============================================================================================
-- 1. Function privileges (S22): only app_submitter may execute. PUBLIC is checked in 01_*.
-- =============================================================================================
select ok(has_function_privilege(r, f, 'execute') = (r = 'app_submitter'),
          format('%s %s execute %s', r, case when r = 'app_submitter' then 'may' else 'may not' end, f))
  from unnest(array[
         'private.find_idempotent_reference(text,uuid,text)',
         'private.hit_rate_limits(text[],integer[],integer)',
         'private.pricing_snapshot(text,text,text[],text)',
         'private.submit_preorder(text,uuid,text,bigint,text,text,integer,integer,integer,text)'
       ]) as f,
       unnest(array['anon', 'authenticated', 'service_role', 'app_submitter']) as r;

select is(
  (select count(*)::int from pg_proc as p join pg_namespace as n on n.oid = p.pronamespace
    where n.nspname = 'private' and p.prosecdef),
  0, 'no SECURITY DEFINER function in private (S8)');
select is(
  (select count(*)::int from pg_proc as p join pg_namespace as n on n.oid = p.pronamespace
    where n.nspname = 'private'
      and p.proname in ('find_idempotent_reference', 'hit_rate_limits', 'pricing_snapshot', 'submit_preorder')
      and not ('search_path=""' = any (p.proconfig))),
  0, 'all four functions set search_path to empty');

-- =============================================================================================
-- 2. pricing_snapshot
-- =============================================================================================
set local role app_submitter;

select is(private.pricing_snapshot('seloka', 't5-nifayyi', array['t5-dish'], null), null,
          'snapshot: Nifayyi outlet asked for by the Seloka brand -> null');
select is(private.pricing_snapshot('nifayyi', 't5-closed', array['t5-dish'], null), null,
          'snapshot: outlet not accepting preorders -> null');
select is(private.pricing_snapshot('nifayyi', 'no-such-outlet', array['t5-dish'], null), null,
          'snapshot: unknown outlet -> null');
select is(
  (select jsonb_agg(i ->> 'slug')
     from jsonb_array_elements(private.pricing_snapshot('nifayyi', 't5-nifayyi',
            array['t5-dish', 't5-unverified', 't5-gone', 't5-seloka-dish', 't5-other-outlet-dish'], null) -> 'items') as i),
  '["t5-dish"]'::jsonb,
  'snapshot: only orderable dishes of this outlet (not unverified, off-menu, Seloka or other-outlet)');
select is(private.pricing_snapshot('nifayyi', 't5-nifayyi', array['t5-dish'], null) #>> '{items,0,name}',
          'Server Dish Name', 'snapshot: dish name comes from the database');
select is(private.pricing_snapshot('nifayyi', 't5-nifayyi', array['t5-dish'], 't5-nifayyi-2-room') -> 'room',
          'null'::jsonb, 'snapshot: a room of another outlet -> room null');
select is(private.pricing_snapshot('nifayyi', 't5-nifayyi', array['t5-dish'], 't5-nifayyi-room') #>> '{room,slug}',
          't5-nifayyi-room', 'snapshot: own room returned');
select is(private.pricing_snapshot('nifayyi', 't5-nifayyi', array['t5-dish'], null) #>> '{outlet,is_room_required}',
          'true', 'snapshot: is_room_required for an outlet with rooms');
select is(
  (select jsonb_agg(e ->> 'slug') from jsonb_array_elements(
     private.pricing_snapshot('nifayyi', 't5-nifayyi', array['t5-dish'], null) -> 'extras') as e),
  '["t5-nifayyi-mic"]'::jsonb, 'snapshot: only this outlet''s extras');
select is(private.pricing_snapshot('nifayyi', 't5-nifayyi',
            (select array_agg('slug-' || g) from generate_series(1, 101) as g), null),
          null, 'snapshot: more than 100 slugs -> null');

-- =============================================================================================
-- 3. hit_rate_limits
-- =============================================================================================
select is(private.hit_rate_limits(array['t5-ip', 't5-brand'], array[2, 100], 600), false, 'rate: hit 1 of 2 -> not limited');
select is(private.hit_rate_limits(array['t5-ip', 't5-brand'], array[2, 100], 600), false, 'rate: hit 2 of 2 -> not limited');
select is(private.hit_rate_limits(array['t5-ip', 't5-brand'], array[2, 100], 600), true, 'rate: hit 3 of 2 -> limited');
select is(private.hit_rate_limits(array['t5-brand'], array[100], 600), false, 'rate: other bucket counted on its own');
select is(
  (select hit_count from app.rate_limit_counters where bucket = 't5-brand'), 4,
  'rate: every call counted, including the limited one');
select throws_ok($$select private.hit_rate_limits(array['a', 'b'], array[1], 600)$$, 'P0001', 'validation_failed',
                 'rate: arrays of different length refused');
select throws_ok($$select private.hit_rate_limits(array['a'], array[0], 600)$$, 'P0001', 'validation_failed',
                 'rate: limit 0 refused');
select throws_ok($$select private.hit_rate_limits(array['a'], array[1], 0)$$, 'P0001', 'validation_failed',
                 'rate: window 0 refused');
select throws_ok($$select private.hit_rate_limits(array[null::text], array[1], 60)$$, 'P0001', 'validation_failed',
                 'rate: null bucket refused');
select throws_ok($$select private.hit_rate_limits((select array_agg(g::text) from generate_series(1, 11) as g),
                                                 (select array_agg(1) from generate_series(1, 11)), 60)$$,
                 'P0001', 'validation_failed', 'rate: more than 10 buckets refused');
select is(test_support.error_of($$select private.hit_rate_limits(array[repeat('x', 201)], array[1], 60)$$),
          '23514|validation_failed|rate_limit_counters_bucket_check',
          'rate: bucket over 200 characters -> code and constraint only');
select is(test_support.error_of($$select private.hit_rate_limits(array['dup', 'dup'], array[5, 5], 60)$$),
          '21000|validation_failed', 'rate: the same bucket twice in one call refused');

-- =============================================================================================
-- 4. submit_preorder and find_idempotent_reference: success and replay
-- =============================================================================================
select is((select count(*)::int from private.find_idempotent_reference(
             'nifayyi', '00000000-0000-4000-8000-000000000001', repeat('a', 64))),
          0, 'find: a new key -> no row');

select results_eq(
  $$select * from test_support.submit('00000000-0000-4000-8000-000000000001', test_support.basket(),
                                      p_reference => 'NF-00000001')$$,
  $$values ('NF-00000001'::text, false)$$,
  'submit: success returns the reference, not a replay');

select results_eq(
  $$select * from private.find_idempotent_reference('nifayyi', '00000000-0000-4000-8000-000000000001', repeat('a', 64))$$,
  $$values ('NF-00000001'::text)$$,
  'find: same key and body -> the stored reference');

select results_eq(
  $$select * from test_support.submit('00000000-0000-4000-8000-000000000001', test_support.basket(),
                                      p_reference => 'NF-00000002')$$,
  $$values ('NF-00000001'::text, true)$$,
  'submit: same key and body again -> the first reference, marked as a replay');

select throws_ok(
  $$select * from private.find_idempotent_reference('nifayyi', '00000000-0000-4000-8000-000000000001', repeat('b', 64))$$,
  'P0001', 'idempotency_key_reused', 'find: same key, different body -> idempotency_key_reused');
select throws_ok(
  $$select * from test_support.submit('00000000-0000-4000-8000-000000000001', test_support.basket(),
                                      p_payload_sha256 => repeat('b', 64))$$,
  'P0001', 'idempotency_key_reused', 'submit: same key, different body -> idempotency_key_reused');
select is((select count(*)::int from private.find_idempotent_reference(
             'seloka', '00000000-0000-4000-8000-000000000001', repeat('a', 64))),
          0, 'find: keys are per brand');

-- What was stored (read as postgres, because app_submitter cannot see these columns).
reset role;
select is((select count(*)::int from app.preorders where reference in ('NF-00000001', 'NF-00000002')), 1,
          'replay wrote no second preorder');
select results_eq(
  $$select status, starts_at, guest_count, subtotal_sen, extras_sen, sst_sen, service_charge_sen, total_sen,
           sst_rate_bp, service_charge_rate_bp, room_id is null, notes
      from app.preorders where reference = 'NF-00000001'$$,
  $$values ('pending'::text, timestamptz '2026-12-24 19:30+08', 20, 2000, 0, 120, 120, 2240, 600, 600, true,
            'Test note'::text)$$,
  'stored preorder: pending (no room; BE-029), Malaysia start time, totals recalculated');
select results_eq(
  $$select i.item_name, i.zeoniq_code, i.quantity, i.unit_price_sen, i.line_total_sen, i.selection_summary
      from app.preorder_items as i join app.preorders as p on p.id = i.preorder_id
     where p.reference = 'NF-00000001'$$,
  $$values ('Server Dish Name'::text, 'T501'::text, 2, 1000, 2000, array['Test: line'])$$,
  'stored line: name and code from the database, line total recalculated');
select ok((select ik.preorder_id = p.id and ik.created_at = p.created_at
             from app.idempotency_keys as ik join app.preorders as p on p.reference = 'NF-00000001'
            where ik.key = '00000000-0000-4000-8000-000000000001'),
          'key filled with its preorder, same created_at');
set local role app_submitter;

-- Lines keep the basket order (rows from ... with ordinality).
select lives_ok(
  $$select * from test_support.submit('00000000-0000-4000-8000-000000000002',
      test_support.basket(p_items => jsonb_build_array(test_support.line('t5-dish', 1), test_support.line('t5-dish', 3)),
                          p_total_sen => 4480),
      p_reference => 'NF-00000003')$$,
  'submit: two lines of the same dish (different choices are separate lines)');
reset role;
select results_eq(
  $$select i.quantity from app.preorder_items as i join app.preorders as p on p.id = i.preorder_id
     where p.reference = 'NF-00000003' order by i.id$$,
  $$values (1), (3)$$, 'lines stored in basket order');
set local role app_submitter;

-- =============================================================================================
-- 5. submit_preorder: refusals
-- =============================================================================================
select throws_ok($$select * from test_support.submit(gen_random_uuid(), test_support.basket(), p_brand => 'seloka')$$,
                 'P0001', 'outlet_unavailable', 'Nifayyi outlet under the Seloka brand -> refused');
select throws_ok($$select * from test_support.submit(gen_random_uuid(),
                     test_support.basket('t5-seloka', jsonb_build_array(test_support.line('t5-seloka-dish'))))$$,
                 'P0001', 'outlet_unavailable', 'Seloka outlet under the Nifayyi brand -> refused (S16 reverse)');
select throws_ok($$select * from test_support.submit(gen_random_uuid(),
                     test_support.basket('t5-seloka', jsonb_build_array(test_support.line('t5-dish'))),
                     p_brand => 'seloka', p_reference => 'SL-00000002')$$,
                 'P0001', 'item_unavailable', 'Nifayyi dish at a Seloka outlet -> refused (S16 reverse)');
select is(private.pricing_snapshot('nifayyi', 't5-seloka', array['t5-seloka-dish'], null), null,
          'snapshot: Seloka outlet asked for by the Nifayyi brand -> null (S16 reverse)');
select throws_ok($$select * from test_support.submit(gen_random_uuid(), test_support.basket('t5-closed'),
                                                     p_price_version => 1)$$,
                 'P0001', 'outlet_unavailable', 'outlet not accepting preorders -> refused');
select throws_ok($$select * from test_support.submit(gen_random_uuid(),
                     test_support.basket(p_items => jsonb_build_array(test_support.line('t5-seloka-dish'))))$$,
                 'P0001', 'item_unavailable', 'Seloka dish at a Nifayyi outlet -> refused');
select throws_ok($$select * from test_support.submit(gen_random_uuid(),
                     test_support.basket(p_items => jsonb_build_array(test_support.line('t5-other-outlet-dish'))))$$,
                 'P0001', 'item_unavailable', 'dish of another Nifayyi outlet -> refused');
select throws_ok($$select * from test_support.submit(gen_random_uuid(),
                     test_support.basket(p_items => jsonb_build_array(test_support.line('t5-unverified'))))$$,
                 'P0001', 'item_unavailable', 'unverified dish (Station 18 draft) -> refused');
select throws_ok($$select * from test_support.submit(gen_random_uuid(),
                     test_support.basket('t5-seloka', jsonb_build_array(test_support.line('t5-seloka-unverified'))),
                     p_brand => 'seloka', p_reference => 'SL-00000001')$$,
                 'P0001', 'item_unavailable', 'unverified dish at a Seloka outlet -> refused');
select throws_ok($$select * from test_support.submit(gen_random_uuid(),
                     test_support.basket(p_items => jsonb_build_array(test_support.line('t5-gone'))))$$,
                 'P0001', 'item_unavailable', 'dish no longer on the menu -> refused');
select throws_ok($$select * from test_support.submit(gen_random_uuid(),
                     test_support.basket(p_items => jsonb_build_array(test_support.line('t5-dish', 2, 900)),
                                         p_total_sen => 2016))$$,
                 'P0001', 'price_changed', 'unit price below the menu price -> price_changed');
select throws_ok($$select * from test_support.submit(gen_random_uuid(), test_support.basket(),
                     p_price_version => (select price_version + 1 from app.outlets where slug = 't5-nifayyi'))$$,
                 'P0001', 'price_changed', 'stale price_version -> price_changed');
select throws_ok($$select * from test_support.submit(gen_random_uuid(), test_support.basket(p_total_sen => 2239))$$,
                 'P0001', 'price_changed', 'total that does not add up -> price_changed');
select throws_ok($$select * from test_support.submit(gen_random_uuid(),
                     test_support.basket(p_override => '{"room_slug": "t5-nifayyi-room"}'))$$,
                 'P0001', 'room_booking_not_open', 'room requested -> room_booking_not_open (step 3, S24)');
select throws_ok($$select * from test_support.submit(gen_random_uuid(),
                     test_support.basket(p_override => '{"extras": [{"extra_slug": "t5-nifayyi-mic", "quantity": 1}]}'))$$,
                 'P0001', 'validation_failed', 'extras without a room -> refused');
select throws_ok($$select * from test_support.submit(gen_random_uuid(),
                     test_support.basket(p_items => '[]', p_total_sen => 0))$$,
                 'P0001', 'validation_failed', 'no lines -> refused');
select throws_ok($$select * from test_support.submit(gen_random_uuid(),
                     test_support.basket(p_items => (select jsonb_agg(test_support.line('t5-dish', 1))
                                                       from generate_series(1, 101))))$$,
                 'P0001', 'validation_failed', 'more than 100 lines -> refused');
select throws_ok($$select * from test_support.submit(gen_random_uuid(), test_support.basket(),
                                                     p_reference => 'NF-00000001')$$,
                 'P0001', 'reference_taken', 'reference clash -> reference_taken (Edge Function retries)');

-- Constraint and type errors: only the code, the word validation_failed and the constraint name
-- come back; no DETAIL with the failing row (S13).
select is(test_support.error_of($$select * from test_support.submit(gen_random_uuid(),
            test_support.basket(p_override => jsonb_build_object('contact_name', repeat('N', 121))))$$),
          '23514|validation_failed|preorders_contact_name_check',
          'name too long: check violation raised with a code only, no row values');
select is(test_support.error_of($$select * from test_support.submit(gen_random_uuid(),
            test_support.basket(p_override => '{"arrival_time": "11:00"}'))$$),
          '23514|validation_failed|preorders_arrival_time_check', 'arrival before noon -> check, code only');
select is(test_support.error_of($$select * from test_support.submit(gen_random_uuid(),
            test_support.basket(p_override => '{"visit_date": "2026-02-30"}'))$$),
          '22008|validation_failed', 'a date that does not exist -> data error, code only');
select is(test_support.error_of($$select * from test_support.submit(gen_random_uuid(),
            test_support.basket(p_override => '{"guest_count": "many"}'))$$),
          '22P02|validation_failed', 'guest count not a number -> data error, code only');
select is(test_support.error_of($$select * from test_support.submit(gen_random_uuid(),
            test_support.basket(p_items => jsonb_build_array(test_support.line('t5-dish', 2, 1000,
              (select jsonb_object_agg('g' || g || '/o1', 1) from generate_series(1, 400) as g)))))$$),
          '23514|validation_failed|preorder_items_choices_check', 'oversized choices -> check on the line table, code only');

-- Malformed JSON text is parsed inside the function, so its error carries no submitted data
-- (QA-021-M1): a lone surrogate, an escaped NUL and broken JSON.
select is(test_support.error_of($$select * from private.submit_preorder('nifayyi', gen_random_uuid(), repeat('a', 64), 1,
            'NF-00000099', 'b', 3, 600, 600,
            '{"contact_name": "Test Person \ud800", "contact_phone": "+60123456789"}')$$),
          '22P02|validation_failed', 'lone surrogate in the JSON -> code only, no data in the context');
select is(test_support.error_of($$select * from private.submit_preorder('nifayyi', gen_random_uuid(), repeat('a', 64), 1,
            'NF-00000099', 'b', 3, 600, 600,
            '{"contact_name": "Test Person \u0000", "contact_phone": "+60123456789"}')$$),
          '22P05|validation_failed', 'escaped NUL in the JSON -> code only, no data in the context');
select is(test_support.error_of($$select * from private.submit_preorder('nifayyi', gen_random_uuid(), repeat('a', 64), 1,
            'NF-00000099', 'b', 3, 600, 600, '{"contact_name": "Test Person", ')$$),
          '22P02|validation_failed', 'broken JSON -> code only, no data in the context');
select throws_ok($$select private.hit_rate_limits(array[['a'], ['b']], array[[1], [1]], 60)$$, 'P0001', 'validation_failed',
                 'rate: two-dimensional arrays refused (QA-021-I3)');

-- A menu import committing between the function's checks and its insert (QA-022-L1). Simulated by a
-- test-only trigger on the phone-counter insert, the statement that runs after the checks and before
-- the preorder insert: it bumps the outlet's price_version, so the insert policy then refuses the
-- row, and the caller gets price_changed instead of a raw 42501.
reset role;
create function test_support.bump_price_version() returns trigger language plpgsql security definer
  set search_path = '' as $$
begin
  update app.outlets set price_version = price_version + 1 where slug = 't5-nifayyi';
  return null;
end;
$$;
create trigger zz_test_bump after insert on app.rate_limit_counters
  for each row when (new.bucket = 't5-phone-bump') execute function test_support.bump_price_version();
set local role app_submitter;
select throws_ok($$select * from test_support.submit(gen_random_uuid(), test_support.basket(),
                                                     p_phone_bucket => 't5-phone-bump')$$,
                 'P0001', 'price_changed', 'prices changed between the check and the insert -> price_changed');
reset role;
drop trigger zz_test_bump on app.rate_limit_counters;
set local role app_submitter;

-- A refused submission leaves nothing behind: its key is not claimed.
select throws_ok($$select * from test_support.submit('00000000-0000-4000-8000-000000000009',
                     test_support.basket(p_total_sen => 1))$$, 'P0001', 'price_changed', 'refused submission');
select is((select count(*)::int from private.find_idempotent_reference(
             'nifayyi', '00000000-0000-4000-8000-000000000009', repeat('a', 64))),
          0, 'a refused submission does not claim its key');

-- =============================================================================================
-- 6. Phone limit (S10): committed bookings per phone per Malaysia day
-- =============================================================================================
select lives_ok($$select * from test_support.submit(gen_random_uuid(), test_support.basket(),
                    p_phone_bucket => 't5-phone-1', p_phone_daily_limit => 1)$$, 'phone: first booking accepted');
select throws_ok($$select * from test_support.submit(gen_random_uuid(), test_support.basket(),
                     p_phone_bucket => 't5-phone-1', p_phone_daily_limit => 1)$$,
                 'P0001', 'rate_limited', 'phone: second booking over a limit of 1 -> rate_limited');
select throws_ok($$select * from test_support.submit(gen_random_uuid(), test_support.basket(p_total_sen => 1),
                     p_phone_bucket => 't5-phone-2', p_phone_daily_limit => 1)$$,
                 'P0001', 'price_changed', 'phone: a refused booking ...');
select lives_ok($$select * from test_support.submit(gen_random_uuid(), test_support.basket(),
                    p_phone_bucket => 't5-phone-2', p_phone_daily_limit => 1)$$,
                '... does not use up the limit (only committed bookings count)');
select is((select hit_count from app.rate_limit_counters where bucket = 't5-phone-1'), 1,
          'phone: counter stays at the limit');
select is((select window_started_at from app.rate_limit_counters where bucket = 't5-phone-1'),
          date_trunc('day', now() at time zone 'Asia/Kuala_Lumpur') at time zone 'Asia/Kuala_Lumpur',
          'phone: window starts at Malaysia midnight');

-- =============================================================================================
-- 7. Composite keys still guard direct writes (SEC-PLAN-08): a cross-outlet extra is refused
-- =============================================================================================
select throws_ok(
  $$insert into app.preorder_extras (preorder_id, outlet_id, extra_id, extra_name, quantity, unit_price_sen, line_total_sen)
    select p.id, p.outlet_id, (select e.id from app.extras as e where e.slug = 't5-nifayyi-2-mic'), 'Mic', 1, 5000, 5000
      from app.preorders as p where p.reference = 'NF-00000001'$$,
  '42501', null, 'extra of another outlet on a preorder without a room -> refused by RLS (02 tests the foreign key)');

-- Direct inserts now meet the same rules as the function (security review L1, L3).
select throws_ok(
  $$insert into app.preorder_items (preorder_id, outlet_id, menu_item_id, item_name, quantity, unit_price_sen, line_total_sen)
    select p.id, p.outlet_id, (select id from app.menu_items where slug = 't5-dish'), 'Made-up Name', 1, 1000, 1000
      from app.preorders as p where p.reference = 'NF-00000001'$$,
  '42501', null, 'direct line with a made-up dish name -> refused by RLS');
select throws_ok(
  $$insert into app.preorder_items (preorder_id, outlet_id, menu_item_id, item_name, zeoniq_code, quantity, unit_price_sen, line_total_sen)
    select p.id, p.outlet_id, (select id from app.menu_items where slug = 't5-dish'), 'Server Dish Name', 'T501', 1, 1, 1
      from app.preorders as p where p.reference = 'NF-00000001'$$,
  '42501', null, 'direct line below the menu price -> refused by RLS');
select throws_ok(
  $$insert into app.preorder_items (preorder_id, outlet_id, menu_item_id, item_name, zeoniq_code, quantity, unit_price_sen, line_total_sen)
    select p.id, p.outlet_id, (select id from app.menu_items where slug = 't5-unverified'), 'Draft Dish', 'T502', 1, 1000, 1000
      from app.preorders as p where p.reference = 'NF-00000001'$$,
  '42501', null, 'direct line with an unverified dish -> refused by RLS');
select lives_ok(
  $$insert into app.preorder_items (preorder_id, outlet_id, menu_item_id, item_name, zeoniq_code, quantity, unit_price_sen, line_total_sen)
    select p.id, p.outlet_id, (select id from app.menu_items where slug = 't5-dish'), 'Server Dish Name', 'T501', 1, 1000, 1000
      from app.preorders as p where p.reference = 'NF-00000001'$$,
  'direct line matching the menu -> accepted (same rules as the function)');
select is(test_support.error_of($$select * from test_support.submit(gen_random_uuid(), test_support.basket(),
                                    p_reference => 'SL-00000003')$$),
          '23514|validation_failed|preorders_reference_brand_check', 'SL- reference on a Nifayyi preorder -> refused');
select throws_ok($$update app.rate_limit_counters set hit_count = 1 where bucket = 't5-brand'$$, 'P0001', 'validation_failed',
                 'counter reset by a direct update -> refused (security review L2)');
select throws_ok($$update app.rate_limit_counters set window_started_at = now() where bucket = 't5-brand'$$, '42501', null,
                 'counter window moved by a direct update -> permission denied');

select * from finish();
rollback;
