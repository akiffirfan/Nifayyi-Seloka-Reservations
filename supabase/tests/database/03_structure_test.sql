-- BE-009, BACKEND.md S4, S7, S8 and section 7 row 1a: structure checks.
begin;
select * from no_plan();

-- S4: row-level security is on for every table in app.
select ok(c.relrowsecurity, format('RLS enabled on app.%s', c.relname))
from pg_class as c
join pg_namespace as n on n.oid = c.relnamespace and n.nspname = 'app' and c.relkind = 'r';

-- The ten step-1a tables plus staff_members (step 2a, BE-031) exist, and nothing from later steps yet.
select set_eq(
  $$select c.relname::text from pg_class c join pg_namespace n on n.oid = c.relnamespace
     where n.nspname = 'app' and c.relkind = 'r'$$,
  array['outlets', 'rooms', 'extras', 'menu_imports', 'menu_items',
        'preorders', 'preorder_items', 'preorder_extras', 'idempotency_keys', 'rate_limit_counters', 'staff_members',
        'preorder_changes', 'room_bookings'],
  'app holds exactly the step 1a tables, staff_members, preorder_changes (step 2b) and room_bookings (step 3)');
select set_eq($$select c.relname::text from pg_class c join pg_namespace n on n.oid = c.relnamespace
                 where n.nspname = 'api'$$,
              array['staff_me', 'staff_outlets', 'staff_preorders', 'staff_preorder_items', 'staff_preorder_extras',
                    'staff_preorder_changes'],
              'api holds only the staff views (2a, 2b)');
select is((select count(*)::int from pg_class c join pg_namespace n on n.oid = c.relnamespace
            where n.nspname = 'public' and c.relkind in ('r', 'v', 'm', 'f', 'p')), 0, 'nothing in public');

-- Section 7 row 1a: every foreign key has an index whose leading columns are the key's columns
-- (skill rule schema-foreign-key-indexes).
select ok(
  exists (select 1 from pg_index as i
           where i.indrelid = k.conrelid
             and (string_to_array(i.indkey::text, ' ')::int2[])[1:cardinality(k.conkey)] = k.conkey),
  format('foreign key %s is covered by an index', k.conname))
from pg_constraint as k
join pg_namespace as n on n.oid = k.connamespace and n.nspname = 'app'
where k.contype = 'f';

-- S7: GraphQL is off.
select ok(not exists (select 1 from pg_extension where extname = 'pg_graphql'), 'pg_graphql is not installed');

-- S8: no SECURITY DEFINER function in app, private or api.
select is((select count(*)::int from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname in ('app', 'private', 'api') and p.prosecdef), 0, 'no SECURITY DEFINER functions');

-- Every function in private has a fixed, empty search_path.
select ok(coalesce(p.proconfig @> array['search_path=""'], false), format('private.%s sets search_path = ''''', p.proname))
from pg_proc as p join pg_namespace as n on n.oid = p.pronamespace and n.nspname = 'private';

-- Settings with no confirmed value have no default (section 3): rooms.turnaround_minutes.
select ok(not exists (select 1 from pg_attrdef d join pg_attribute a on a.attrelid = d.adrelid and a.attnum = d.adnum
                       where d.adrelid = 'app.rooms'::regclass and a.attname = 'turnaround_minutes'),
          'rooms.turnaround_minutes has no default');

-- bump_price_version: once per statement per changed outlet; an unchanged upsert bumps nothing.
insert into app.menu_imports (brand, source_label, menu_as_of_date, item_count)
values ('nifayyi', 'pgTAP test', date '2026-11-19', 2);
insert into app.outlets (slug, brand, name) values ('test-outlet', 'nifayyi', 'Test Outlet');
insert into app.menu_items (outlet_id, slug, name, category, price_sen, is_available, is_verified, menu_import_id)
select o.id, s, 'Dish ' || s, 'Test', 1000, true, true, (select max(id) from app.menu_imports)
  from app.outlets o, unnest(array['test-dish-a', 'test-dish-b']) s where o.slug = 'test-outlet';
select is((select price_version from app.outlets where slug = 'test-outlet'), 2::bigint,
  'one insert statement of two dishes bumps price_version once');
update app.menu_items set price_sen = price_sen + 100 where slug in ('test-dish-a', 'test-dish-b');
select is((select price_version from app.outlets where slug = 'test-outlet'), 3::bigint,
  'one update statement of two dishes bumps price_version once');
insert into app.menu_items as m (outlet_id, slug, name, category, price_sen, is_available, is_verified, menu_import_id)
select outlet_id, slug, name, category, price_sen, is_available, is_verified, menu_import_id
  from app.menu_items where slug = 'test-dish-a'
on conflict (outlet_id, slug) do update
  set price_sen = excluded.price_sen
  where m.price_sen is distinct from excluded.price_sen;
select is((select price_version from app.outlets where slug = 'test-outlet'), 3::bigint,
  'an unchanged re-import (upsert with is distinct from) does not bump price_version');
-- set_updated_at: give a dish an old updated_at, change it, and the trigger must move the value to
-- this transaction's time (QA-017-L4: the old "is not null" check passed even without the trigger).
update app.menu_items set updated_at = timestamptz '2020-01-01 00:00+08' where slug = 'test-dish-b';
select is((select updated_at from app.menu_items where slug = 'test-dish-b'), now(),
  'set_updated_at overrides an explicit old value on update');
alter table app.menu_items disable trigger set_updated_at;
update app.menu_items set updated_at = timestamptz '2020-01-01 00:00+08' where slug = 'test-dish-b';
alter table app.menu_items enable trigger set_updated_at;
update app.menu_items set name = 'Dish renamed' where slug = 'test-dish-b';
select is((select updated_at from app.menu_items where slug = 'test-dish-b'), now(),
  'set_updated_at moves updated_at from 2020 to now when a dish changes');

-- preorder_items size caps (QA-017-L2): selection_summary at most 50 lines of 1-300 characters,
-- no null line; choices at most 4,000 bytes of JSON text. 23514 = check constraint violation.
insert into app.preorders (reference, brand, outlet_id, visit_date, arrival_time, starts_at, guest_count,
  contact_name, contact_phone, status, subtotal_sen, extras_sen,
  sst_sen, service_charge_sen, total_sen, sst_rate_bp, service_charge_rate_bp, price_version)
select 'NF-TESTCAP1', 'nifayyi', id, date '2026-12-01', time '19:00', timestamptz '2026-12-01 19:00+08', 20,
       'Test Person', '+60123456789', 'confirmed', 0, 0, 0, 0, 0, 600, 1000, 1
  from app.outlets where slug = 'test-outlet';
create function pg_temp.item_sql(p_summary text, p_choices text) returns text language sql as $$
  select format(
    'insert into app.preorder_items (preorder_id, outlet_id, menu_item_id, item_name, quantity, choices,
       selection_summary, unit_price_sen, line_total_sen)
     select p.id, p.outlet_id, (select id from app.menu_items where slug = ''test-dish-a''), ''Dish'', 1, %s, %s, 0, 0
       from app.preorders p where p.reference = ''NF-TESTCAP1''', p_choices, p_summary);
$$;
select lives_ok(pg_temp.item_sql('array_fill(repeat(''x'', 300), array[50])', '''{"g0/o1": 1}'''),
  'selection_summary: 50 lines of 300 characters accepted');
select throws_ok(pg_temp.item_sql('array_fill(''x''::text, array[51])', '''{}'''), '23514', null,
  'selection_summary: 51 lines refused');
select throws_ok(pg_temp.item_sql('array[''ok'', repeat(''x'', 301)]', '''{}'''), '23514', null,
  'selection_summary: a 301-character line refused');
select throws_ok(pg_temp.item_sql('array[''ok'', '''', ''ok'']', '''{}'''), '23514', null,
  'selection_summary: an empty line refused');
select throws_ok(pg_temp.item_sql('array[''ok'', null, ''ok'']', '''{}'''), '23514', null,
  'selection_summary: a null line refused');
-- QA-018-L1: arrays that do not start at index 1 must not skip the per-line checks
select throws_ok(pg_temp.item_sql(format('%L::text[]', '[51:51]={' || repeat('x', 301) || '}'), '''{}'''), '23514', null,
  'selection_summary: an array starting at index 51 refused');
select throws_ok(pg_temp.item_sql(format('%L::text[]', '[0:0]={' || repeat('x', 301) || '}'), '''{}'''), '23514', null,
  'selection_summary: an array starting at index 0 refused');
select throws_ok(pg_temp.item_sql(format('%L::text[]', '[-100:-100]={x}'), '''{}'''), '23514', null,
  'selection_summary: an array starting at a negative index refused');
select throws_ok(pg_temp.item_sql('''{{a,b},{c,d}}''::text[]', '''{}'''), '23514', null,
  'selection_summary: a two-dimensional array refused');
select lives_ok(pg_temp.item_sql('''{}''', '''{}'''),
  'selection_summary: an empty array still accepted');
select throws_ok(pg_temp.item_sql('''{}''', '''[1, 2]'''), '23514', null,
  'choices: a JSON array (not an object) refused');
select throws_ok(pg_temp.item_sql('''{}''', format('%L', jsonb_build_object('g0/o1', repeat('9', 4000)))), '23514', null,
  'choices: more than 4,000 bytes refused');

-- BE-023: Sections A, C and S were dropped (20 Nov 2026) and the main dining area is not a room
-- (23 Nov 2026), so only event rooms exist and kind 'section' is refused.
select throws_ok($$insert into app.rooms (outlet_id, slug, name, kind, min_guests, accepts_equipment,
                     deposit_weekday_sen, deposit_weekend_sen)
                   select id, 'be023-section', 'Section', 'section', 15, false, 0, 0 from app.outlets limit 1$$,
  '23514', 'new row for relation "rooms" violates check constraint "rooms_kind_check"',
  'rooms: kind section refused by rooms_kind_check');
select is((select count(*)::int from app.rooms where kind not in ('private', 'hall') or slug like '%section%'), 0,
  'rooms: no section rows remain');

select * from finish();
rollback;
