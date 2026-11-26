-- BE-009 / BE-010, BACKEND.md S5 / S16: behaviour as the real role. Tests run as postgres bypass
-- grants and RLS, so every statement under test runs after `set local role app_submitter`
-- (SEC-PLAN-28). All test rows are invented and rolled back; no business values are seeded.
--
-- now() is the start time of this transaction, so rows app_submitter inserts here get
-- created_at = now(). "Older" rows (a customer's earlier booking) are inserted by postgres with a
-- created_at in the past, which is how they look to a later transaction.
begin;
select plan(48);

-- Test-only scaffolding, rolled back with the transaction ----------------------------------------
-- app_submitter may call the pgTAP functions (they live in schema extensions).
grant usage on schema extensions to app_submitter;
grant execute on all functions in schema extensions to app_submitter;
-- On Supabase `postgres` is not a superuser, so it may switch to app_submitter only as a member.
-- It created the role, so it can grant this to itself.
grant app_submitter to postgres with inherit false, set true;

-- Test data, inserted as postgres -----------------------------------------------------------------
-- Two Nifayyi outlets (to test cross-outlet rows) and one Seloka outlet (cross-brand rows).
insert into app.menu_imports (brand, source_label, menu_as_of_date, item_count)
values ('nifayyi', 'pgTAP test', date '2026-11-19', 2), ('seloka', 'pgTAP test', date '2026-11-19', 1);
insert into app.outlets (slug, brand, name, accepts_preorders)
values ('test-nifayyi', 'nifayyi', 'Test Nifayyi', true),
       ('test-nifayyi-2', 'nifayyi', 'Test Nifayyi 2', true),
       -- Open, so a Seloka preorder at a Seloka outlet passes the insert policy (BE-015).
       ('test-seloka', 'seloka', 'Test Seloka', true);
insert into app.rooms (outlet_id, slug, name, kind, capacity, min_guests, included_hours, accepts_equipment,
                       deposit_weekday_sen, deposit_weekend_sen)
select id, slug || '-room', 'Test Room', 'private', 25, 15, 3, true, 0, 0
  from app.outlets where slug in ('test-nifayyi', 'test-nifayyi-2');
insert into app.extras (outlet_id, slug, name, kind, unit_price_sen, max_quantity)
select id, slug || '-mic', 'Test Mic', 'equipment', 5000, 1
  from app.outlets where slug in ('test-nifayyi', 'test-nifayyi-2');
-- BE-036: an extra that is not equipment, for the foreign-key test below.
insert into app.extras (outlet_id, slug, name, kind, unit_price_sen, max_quantity)
select id, slug || '-hour', 'Test Hour', 'extra_hour', 10000, 6 from app.outlets where slug = 'test-nifayyi-2';
insert into app.menu_items (outlet_id, slug, name, category, price_sen, is_available, is_verified, menu_import_id)
select o.id, o.slug || '-dish', 'Test Dish', 'Test', 1000, true, true, m.id
  from app.outlets as o join app.menu_imports as m on m.brand = o.brand and m.source_label = 'pgTAP test'
 where o.slug in ('test-nifayyi', 'test-nifayyi-2', 'test-seloka'); -- BE-012: only the test's own rows, seeded data is present

-- Builds a preorder insert statement. p_room is a room slug or null; the extra arguments add columns.
create function pg_temp.preorder_sql(p_brand text, p_outlet text, p_room text, p_status text,
                                     p_extra_columns text default '', p_extra_values text default '')
returns text language sql as $$
  select format(
    'insert into app.preorders (reference, brand, outlet_id, room_id, visit_date, arrival_time, starts_at,
       guest_count, contact_name, contact_phone, status,
       is_weekend_rate, min_spend_sen, deposit_sen, subtotal_sen, extras_sen, sst_sen, service_charge_sen,
       total_sen, sst_rate_bp, service_charge_rate_bp, price_version %s)
     values (%L, %L, (select id from app.outlets where slug = %L), %s, date ''2026-12-01'', time ''19:07'',
       timestamptz ''2026-12-01 19:07+08'', 20, ''Test Person'', ''+60123456789'', %L,
       %s, null, %s, 1000, 0, 60, 100, 1160, 600, 1000,
       (select price_version from app.outlets where slug = %L) %s)',
    p_extra_columns,
    case when p_brand = 'seloka' then 'SL-' else 'NF-' end || upper(substr(md5(random()::text), 1, 8)),
    p_brand, p_outlet,
    case when p_room is null then 'null' else format('(select id from app.rooms where slug = %L)', p_room) end,
    p_status,
    case when p_room is null then 'null' else 'false' end,
    case when p_room is null then 'null' else '0' end,
    p_outlet, p_extra_values);
$$;
grant execute on function pg_temp.preorder_sql(text, text, text, text, text, text) to app_submitter;

-- A customer's earlier bookings: created in a previous transaction (created_at in the past).
do $$
begin
  execute pg_temp.preorder_sql('nifayyi', 'test-nifayyi', null, 'confirmed', ', created_at', ', now() - interval ''1 hour''');
  execute pg_temp.preorder_sql('nifayyi', 'test-nifayyi', 'test-nifayyi-room', 'pending', ', created_at, notes', ', now() - interval ''1 hour'', ''old''');
end;
$$;
-- An idempotency key claimed in an earlier transaction and still unfilled.
insert into app.idempotency_keys (brand, key, payload_sha256, created_at)
values ('nifayyi', '00000000-0000-4000-8000-0000000000aa', repeat('c', 64), now() - interval '1 hour');

set local role app_submitter;

-- 1. S5 insert policy: the only allowed starting state. BE-029 (user, 25 Nov 2026): every website booking arrives
-- 'pending', with or without a room (no room was 'confirmed' on submission until then).
select lives_ok(pg_temp.preorder_sql('nifayyi', 'test-nifayyi', null, 'pending'),
  'no room + pending: accepted');
select lives_ok(pg_temp.preorder_sql('nifayyi', 'test-nifayyi', 'test-nifayyi-room', 'pending'),
  'room + pending: accepted');
select throws_ok(pg_temp.preorder_sql('nifayyi', 'test-nifayyi', null, 'confirmed'), '42501', null,
  'no room + confirmed: refused by RLS');
select throws_ok(pg_temp.preorder_sql('nifayyi', 'test-nifayyi', 'test-nifayyi-room', 'confirmed'), '42501', null,
  'room + confirmed: refused by RLS');
select throws_ok(pg_temp.preorder_sql('nifayyi', 'test-nifayyi', null, 'pending', ', confirmed_at', ', now()'),
  '42501', null, 'confirmed_at set at insert: refused by RLS');
select throws_ok(pg_temp.preorder_sql('nifayyi', 'test-nifayyi', null, 'cancelled',
  ', cancelled_at, cancelled_by', ', now(), ''customer'''), '42501', null,
  'insert as cancelled: refused by RLS');
select throws_ok(pg_temp.preorder_sql('nifayyi', 'test-nifayyi', null, 'pending',
  ', created_at', ', now() - interval ''1 day'''), '42501', null,
  'preorder with a past created_at: refused by RLS');

-- 2. Column privileges on preorders ---------------------------------------------------------------
select throws_ok('select contact_name from app.preorders', '42501', null, 'contact_name: permission denied');
select throws_ok('select contact_phone from app.preorders', '42501', null, 'contact_phone: permission denied');
select throws_ok('select notes from app.preorders', '42501', null, 'notes: permission denied');
select throws_ok('select * from app.preorders', '42501', null, 'select * on preorders: permission denied');
select lives_ok('select id, brand, reference, status, room_id, outlet_id, created_at from app.preorders',
  'granted preorders columns are readable');
select is((select count(*)::int from app.preorders where created_at = now()), 2,
  'app_submitter sees its two new preorders');

-- 3. No update or delete of preorders, no provenance, no writes to reference data ---------------
select throws_ok('update app.preorders set status = ''cancelled''', '42501', null, 'update preorders: permission denied');
select throws_ok('delete from app.preorders', '42501', null, 'delete preorders: permission denied');
select throws_ok('select * from app.menu_imports', '42501', null, 'menu_imports: permission denied');
select throws_ok('insert into app.outlets (slug, brand, name) values (''x'', ''nifayyi'', ''X'')', '42501', null,
  'insert into outlets: permission denied');

-- 4. Lines only into a preorder created in this transaction (QA-017-M2) --------------------------
select lives_ok(
  $$insert into app.preorder_items (preorder_id, outlet_id, menu_item_id, item_name, quantity, unit_price_sen, line_total_sen)
    select p.id, p.outlet_id, (select id from app.menu_items where slug = 'test-nifayyi-dish'), 'Test Dish', 1, 1000, 1000
      from app.preorders as p where p.room_id is null and p.created_at = now()$$,
  'dish on this transaction''s preorder: accepted');
select throws_ok(
  $$insert into app.preorder_items (preorder_id, outlet_id, menu_item_id, item_name, quantity, unit_price_sen, line_total_sen)
    select p.id, p.outlet_id, (select id from app.menu_items where slug = 'test-nifayyi-dish'), 'Test Dish', 50, 0, 0
      from app.preorders as p where p.room_id is null and p.created_at < now()$$,
  '42501', null, 'dish on an earlier customer''s preorder: refused by RLS');
select lives_ok(
  $$insert into app.preorder_extras (preorder_id, outlet_id, extra_id, extra_name, quantity, unit_price_sen, line_total_sen)
    select p.id, p.outlet_id, (select id from app.extras where slug = 'test-nifayyi-mic'), 'Test Mic', 1, 5000, 5000
      from app.preorders as p where p.room_id is not null and p.created_at = now()$$,
  'extra on this transaction''s room preorder: accepted');
select throws_ok(
  $$insert into app.preorder_extras (preorder_id, outlet_id, extra_id, extra_name, quantity, unit_price_sen, line_total_sen)
    select p.id, p.outlet_id, (select id from app.extras where slug = 'test-nifayyi-mic'), 'Test Mic', 1, 0, 0
      from app.preorders as p where p.room_id is not null and p.created_at < now()$$,
  '42501', null, 'extra on an earlier customer''s preorder: refused by RLS');

-- 5. Brand and outlet separation (S16), both directions --------------------------------------------
-- Since BE-015 the insert policies refuse these first (42501). The same statements then run as the
-- table owner, which RLS does not apply to, to prove the foreign keys still refuse them (23503).
select throws_ok(pg_temp.preorder_sql('nifayyi', 'test-seloka', null, 'pending'), '42501', null,
  'nifayyi preorder at a seloka outlet: refused by RLS (BE-015 insert policy)');
select throws_ok(pg_temp.preorder_sql('seloka', 'test-nifayyi', null, 'pending'), '42501', null,
  'seloka preorder at a nifayyi outlet: refused by RLS (BE-015 insert policy)');
select lives_ok(pg_temp.preorder_sql('seloka', 'test-seloka', null, 'pending'),
  'seloka preorder at its own outlet: accepted (to test the reverse dish case)');
select throws_ok(
  $$insert into app.preorder_items (preorder_id, outlet_id, menu_item_id, item_name, quantity, unit_price_sen, line_total_sen)
    select p.id, p.outlet_id, (select id from app.menu_items where slug = 'test-seloka-dish'), 'Test Dish', 1, 1000, 1000
      from app.preorders as p where p.brand = 'nifayyi' and p.room_id is null and p.created_at = now()$$,
  '42501', null, 'seloka dish on a nifayyi preorder: refused by RLS (BE-015 insert policy)');
select throws_ok(
  $$insert into app.preorder_items (preorder_id, outlet_id, menu_item_id, item_name, quantity, unit_price_sen, line_total_sen)
    select p.id, p.outlet_id, (select id from app.menu_items where slug = 'test-nifayyi-dish'), 'Test Dish', 1, 1000, 1000
      from app.preorders as p where p.brand = 'seloka' and p.created_at = now()$$,
  '42501', null, 'nifayyi dish on a seloka preorder: refused by RLS (BE-015 insert policy)');
select throws_ok(
  $$insert into app.preorder_items (preorder_id, outlet_id, menu_item_id, item_name, quantity, unit_price_sen, line_total_sen)
    select p.id, (select id from app.outlets where slug = 'test-nifayyi-2'),
           (select id from app.menu_items where slug = 'test-nifayyi-2-dish'), 'Test Dish', 1, 1000, 1000
      from app.preorders as p where p.brand = 'nifayyi' and p.room_id is null and p.created_at = now()$$,
  '23503', null, 'line claiming another outlet than its preorder: refused by foreign key (the dish itself passes RLS)');
select throws_ok(
  $$insert into app.preorder_extras (preorder_id, outlet_id, extra_id, extra_name, quantity, unit_price_sen, line_total_sen)
    select p.id, p.outlet_id, (select id from app.extras where slug = 'test-nifayyi-2-mic'), 'Test Mic', 1, 5000, 5000
      from app.preorders as p where p.room_id is not null and p.created_at = now()$$,
  '42501', null, 'extra from another outlet: refused by RLS (BE-015 insert policy)');
reset role;
select throws_ok(pg_temp.preorder_sql('nifayyi', 'test-seloka', null, 'pending'), '23503', null,
  'nifayyi preorder at a seloka outlet: refused by foreign key (as owner, without RLS)');
select throws_ok(pg_temp.preorder_sql('seloka', 'test-nifayyi', null, 'pending'), '23503', null,
  'seloka preorder at a nifayyi outlet: refused by foreign key (as owner, without RLS)');
select throws_ok(
  $$insert into app.preorder_items (preorder_id, outlet_id, menu_item_id, item_name, quantity, unit_price_sen, line_total_sen)
    select p.id, p.outlet_id, (select id from app.menu_items where slug = 'test-seloka-dish'), 'Test Dish', 1, 1000, 1000
      from app.preorders as p where p.brand = 'nifayyi' and p.room_id is null and p.created_at = now()$$,
  '23503', null, 'seloka dish on a nifayyi preorder: refused by foreign key (as owner, without RLS)');
select throws_ok(
  $$insert into app.preorder_items (preorder_id, outlet_id, menu_item_id, item_name, quantity, unit_price_sen, line_total_sen)
    select p.id, p.outlet_id, (select id from app.menu_items where slug = 'test-nifayyi-dish'), 'Test Dish', 1, 1000, 1000
      from app.preorders as p where p.brand = 'seloka' and p.created_at = now()$$,
  '23503', null, 'nifayyi dish on a seloka preorder: refused by foreign key (as owner, without RLS)');
select throws_ok(
  $$insert into app.preorder_items (preorder_id, outlet_id, menu_item_id, item_name, quantity, unit_price_sen, line_total_sen)
    select p.id, (select id from app.outlets where slug = 'test-nifayyi-2'),
           (select id from app.menu_items where slug = 'test-nifayyi-2-dish'), 'Test Dish', 1, 1000, 1000
      from app.preorders as p where p.brand = 'nifayyi' and p.room_id is null and p.created_at = now()$$,
  '23503', null, 'line claiming another outlet than its preorder: refused by foreign key (as owner, without RLS)');
select throws_ok(
  $$insert into app.preorder_extras (preorder_id, outlet_id, extra_id, extra_name, quantity, unit_price_sen, line_total_sen)
    select p.id, p.outlet_id, (select id from app.extras where slug = 'test-nifayyi-2-hour'), 'Test Hour', 1, 10000, 10000
      from app.preorders as p where p.room_id is not null and p.created_at = now()$$,
  '23503', null, 'extra from another outlet: refused by foreign key (as owner, without RLS)');
set local role app_submitter;
select throws_ok(pg_temp.preorder_sql('nifayyi', 'test-nifayyi', 'test-nifayyi-2-room', 'pending'), '23503', null,
  'room from another outlet: refused by foreign key');

-- 6. Idempotency keys (QA-017-M1) ------------------------------------------------------------------
select throws_ok(
  $$insert into app.idempotency_keys (brand, key, payload_sha256, preorder_id)
    values ('nifayyi', '00000000-0000-4000-8000-000000000002', repeat('a', 64),
            (select id from app.preorders where brand = 'nifayyi' and room_id is null and created_at = now()))$$,
  '42501', null, 'key inserted already pointing at a preorder: refused (no insert on preorder_id)');
select throws_ok(
  $$insert into app.idempotency_keys (brand, key, payload_sha256, created_at)
    values ('nifayyi', '00000000-0000-4000-8000-000000000003', repeat('a', 64), now() - interval '8 days')$$,
  '42501', null, 'key inserted with a made-up created_at: refused (no insert on created_at)');
select lives_ok(
  $$insert into app.idempotency_keys (brand, key, payload_sha256)
    values ('nifayyi', '00000000-0000-4000-8000-000000000001', repeat('a', 64))$$,
  'claim a key in this transaction: accepted');
select results_eq(
  $$update app.idempotency_keys set preorder_id = (select id from app.preorders
                                                    where brand = 'nifayyi' and room_id is null and created_at = now())
     where brand = 'nifayyi' and key = '00000000-0000-4000-8000-000000000001'
    returning key$$,
  $$values ('00000000-0000-4000-8000-000000000001'::uuid)$$,
  'fill it with this transaction''s preorder: accepted (one row)');
select results_eq(
  $$update app.idempotency_keys set preorder_id = (select id from app.preorders
                                                    where brand = 'nifayyi' and room_id is not null and created_at = now())
     where brand = 'nifayyi' and key = '00000000-0000-4000-8000-000000000001'
    returning key$$,
  $$select null::uuid where false$$,
  'repoint an already filled key: no row can be updated');
select results_eq(
  $$update app.idempotency_keys set preorder_id = (select id from app.preorders
                                                    where brand = 'nifayyi' and room_id is null and created_at = now())
     where key = '00000000-0000-4000-8000-0000000000aa'
    returning key$$,
  $$select null::uuid where false$$,
  'fill a key claimed in an earlier transaction: no row can be updated');
select results_eq(
  $$select preorder_id = (select id from app.preorders where brand = 'nifayyi' and room_id is null and created_at = now())
      from app.idempotency_keys where key = '00000000-0000-4000-8000-000000000001'$$,
  $$values (true)$$, 'the filled key still points at its own preorder');
select lives_ok(
  $$insert into app.idempotency_keys (brand, key, payload_sha256)
    values ('nifayyi', '00000000-0000-4000-8000-000000000004', repeat('d', 64))$$,
  'claim a second key: accepted');
select throws_ok(
  $$update app.idempotency_keys set preorder_id = (select id from app.preorders where brand = 'seloka' and created_at = now())
     where brand = 'nifayyi' and key = '00000000-0000-4000-8000-000000000004'$$,
  '42501', null, 'fill a nifayyi key with a seloka preorder: refused by RLS');
select throws_ok(
  $$update app.idempotency_keys set preorder_id = (select id from app.preorders
                                                    where brand = 'nifayyi' and room_id is null and created_at < now())
     where brand = 'nifayyi' and key = '00000000-0000-4000-8000-000000000004'$$,
  '42501', null, 'fill a key with an earlier customer''s preorder: refused by RLS');
select throws_ok(
  $$update app.idempotency_keys set payload_sha256 = repeat('b', 64)$$, '42501', null,
  'payload_sha256 cannot be changed');

-- 7. Rate counters: the atomic upsert private.hit_rate_limits() will use (S10) ---------------------
select results_eq(
  $$insert into app.rate_limit_counters as r (bucket, window_started_at, hit_count)
    values ('test-bucket', timestamptz '2026-11-19 12:00+08', 1)
    on conflict (bucket, window_started_at) do update set hit_count = r.hit_count + 1
    returning r.hit_count$$,
  $$values (1)$$, 'rate counter: first hit inserts 1');
select results_eq(
  $$insert into app.rate_limit_counters as r (bucket, window_started_at, hit_count)
    values ('test-bucket', timestamptz '2026-11-19 12:00+08', 1)
    on conflict (bucket, window_started_at) do update set hit_count = r.hit_count + 1
    returning r.hit_count$$,
  $$values (2)$$, 'rate counter: second hit updates to 2');

select * from finish();
rollback;
