-- BE-044 / FE-346 (user, 2 Dec 2026): an event room's minimum spend is a strict rule for website bookings.
-- Counted on dishes only (menu subtotal before SST and service charge; extras do not count), at the visit's
-- weekday or weekend rate. The main dining area and rooms with no minimum spend are not affected.
-- Website requests run as app_submitter through private.submit_preorder. All rows are invented and rolled back.
begin;
select plan(10);
-- Inside the test transaction only (rolled back), as in 09.
grant usage on schema extensions to app_submitter;
grant execute on all functions in schema extensions to app_submitter;
grant app_submitter to postgres with inherit false, set true;

insert into app.menu_imports (brand, source_label, menu_as_of_date, item_count)
values ('nifayyi', 'pgTAP 13', date '2026-12-02', 1);
insert into app.outlets (slug, brand, name, accepts_preorders) values ('m13-outlet', 'nifayyi', 'Min Spend Test', true);
insert into app.rooms (outlet_id, slug, name, kind, capacity, max_guests_on_request, min_guests, included_hours,
                       accepts_equipment, min_spend_weekday_sen, min_spend_weekend_sen, deposit_weekday_sen,
                       deposit_weekend_sen, turnaround_minutes)
select o.id, v.slug, v.name, 'private', 25, null, 15, 3, true, v.weekday, v.weekend, v.deposit, v.deposit, 180
  from (values ('m13-room', 'Test Room', 50000, 100000, 30000),
               ('m13-free', 'Test Room Without Minimum', null::integer, null::integer, 0))
         as v (slug, name, weekday, weekend, deposit)
  cross join app.outlets as o where o.slug = 'm13-outlet';
insert into app.extras (outlet_id, slug, name, kind, unit_price_sen, max_quantity)
select o.id, 'm13-mic', 'Test mics', 'equipment', 5000, 1 from app.outlets as o where o.slug = 'm13-outlet';
insert into app.menu_items (outlet_id, slug, zeoniq_code, name, category, price_sen, is_available, is_verified,
                            menu_import_id)
select o.id, 'm13-dish', 'M131', 'Min Spend Dish', 'Test', 1000, true, true, m.id
  from app.outlets as o join app.menu_imports as m on m.source_label = 'pgTAP 13' where o.slug = 'm13-outlet';

create schema test_min;
grant usage on schema test_min to app_submitter;
-- A website request as the Edge Function passes it: p_count x RM10 of food in the given room (null = main dining
-- area), with an optional microphone. The total is 6% SST and 6% service charge on food + extras.
create function test_min.submit(p_reference text, p_room text, p_count integer, p_date text default '2026-12-24',
                                p_mic boolean default false)
returns text language sql as $$
  select s.reference from private.submit_preorder(
    'nifayyi', gen_random_uuid(), repeat('a', 64), (select price_version from app.outlets where slug = 'm13-outlet'),
    p_reference, md5(random()::text), 10, 600, 600, jsonb_build_object(
      'outlet_slug', 'm13-outlet', 'room_slug', p_room, 'visit_date', p_date, 'arrival_time', '19:30',
      'guest_count', 20, 'contact_name', 'Test Person', 'contact_phone', '+60123456789', 'notes', '',
      'items', jsonb_build_array(jsonb_build_object('menu_item_slug', 'm13-dish', 'quantity', p_count,
                                 'unit_price_sen', 1000, 'choices', '{}'::jsonb, 'selection_summary', '[]'::jsonb,
                                 'note', null)),
      'extras', case when p_mic then '[{"extra_slug": "m13-mic", "quantity": 1}]'::jsonb else '[]'::jsonb end,
      'total_sen', (select b + 2 * ((b * 600 + 5000) / 10000)
                      from (select p_count * 1000 + case when p_mic then 5000 else 0 end as b) as t)
    )::text) as s
$$;
grant execute on all functions in schema test_min to app_submitter;

-- The trigger itself -------------------------------------------------------------------------------------------------
select has_trigger('app', 'preorders', 'preorders_check_min_spend', 'preorders has the minimum spend trigger');
select is((select (tgtype & 28)::integer from pg_trigger where tgname = 'preorders_check_min_spend'), 4,
          'it runs on insert only, so staff edits of an existing booking are not checked');

-- Website requests (app_submitter) -------------------------------------------------------------------------------
set local role app_submitter;
-- Thursday: weekday minimum RM500.
select throws_ok($$select test_min.submit('NF-M1300001', 'm13-room', 49)$$, 'P0001', 'below_min_spend',
                 'a room request RM10 below the weekday minimum spend is refused');
select is(test_min.submit('NF-M1300002', 'm13-room', 50), 'NF-M1300002',
          'a room request exactly at the weekday minimum spend is saved');
-- Saturday: weekend minimum RM1,000.
select throws_ok($$select test_min.submit('NF-M1300003', 'm13-room', 50, '2026-12-26')$$, 'P0001', 'below_min_spend',
                 'the same RM500 on a Saturday is below the weekend minimum spend and is refused');
select is(test_min.submit('NF-M1300004', 'm13-room', 100, '2026-12-26'), 'NF-M1300004',
          'RM1,000 on a Saturday is saved');
-- Extras do not count: RM490 of food + RM50 of microphones is still below RM500.
select throws_ok($$select test_min.submit('NF-M1300005', 'm13-room', 49, p_mic => true)$$, 'P0001', 'below_min_spend',
                 'equipment does not count toward the minimum spend');
select is(test_min.submit('NF-M1300006', 'm13-free', 1), 'NF-M1300006',
          'a room with no minimum spend takes any amount');
select is(test_min.submit('NF-M1300007', null, 1), 'NF-M1300007',
          'the main dining area has no minimum spend');
reset role;

select is((select count(*)::integer from app.preorders where reference like 'NF-M13%'), 4,
          'only the four allowed requests were stored');

select * from finish();
rollback;
