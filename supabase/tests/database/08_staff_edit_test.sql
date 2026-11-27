-- Step 2c (BACKEND.md 7.1, BE-034): staff edit a booking only through api.staff_edit_preorder, only for their own
-- outlet, only while it is pending or confirmed; prices come from the database, never from the request; every edit
-- writes one activity-log row that names what changed but not the customer's details.
-- Calls under test run as the real role (`set local role authenticated` with JWT claims, or anon).
-- All rows are invented and rolled back.
begin;
select plan(76);

-- Test data, as postgres -----------------------------------------------------------------------------------------
insert into app.menu_imports (brand, source_label, menu_as_of_date, item_count)
values ('nifayyi', 'pgTAP 08', date '2026-11-26', 4);
insert into app.outlets (slug, brand, name, accepts_preorders)
values ('edit-test-a', 'nifayyi', 'Edit Test A', true), ('edit-test-b', 'nifayyi', 'Edit Test B', true);
insert into app.rooms (outlet_id, slug, name, kind, capacity, min_guests, included_hours, accepts_equipment,
                       deposit_weekday_sen, deposit_weekend_sen)
select id, 'edit-test-room', 'Test Room', 'private', 25, 15, 4, false, 0, 0 from app.outlets where slug = 'edit-test-a';
insert into app.extras (outlet_id, slug, name, kind, unit_price_sen, max_quantity)
select id, 'edit-mic', 'Test microphones', 'equipment', 5000, 1 from app.outlets where slug = 'edit-test-a'
union all
select id, 'edit-projector', 'Test projector', 'equipment', 10000, 1 from app.outlets where slug = 'edit-test-a';

-- The set dish's choices, in the website's OptionGroup shape: pick one rice (Nasi lemak +RM2), and up to 3 eggs
-- (+RM1.50 each), each egg needing a style (Boiled +RM0.50). Worked out with the website's evaluateChoices():
-- {"g0/o1":1,"g1/o0":2,"g1/o0/g0/o1":1} -> +550 sen, summary "Nasi lemak", "2 × Egg", "  Boiled".
create temporary table test_groups as select $json$[
  {"title":"Rice","minimum":1,"maximum":1,"options":[
    {"code":"","name":"White rice","description":"","priceSen":0,"available":true,"maximum":1,"image":null,"groups":[]},
    {"code":"","name":"Nasi lemak","description":"","priceSen":200,"available":true,"maximum":1,"image":null,"groups":[]}]},
  {"title":"Add-on","minimum":0,"maximum":0,"options":[
    {"code":"","name":"Egg","description":"","priceSen":150,"available":true,"maximum":3,"image":null,"groups":[
      {"title":"Egg style","minimum":1,"maximum":1,"options":[
        {"code":"","name":"Fried","description":"","priceSen":0,"available":true,"maximum":1,"image":null,"groups":[]},
        {"code":"","name":"Boiled","description":"","priceSen":50,"available":true,"maximum":1,"image":null,"groups":[]}]}]}]}
]$json$::jsonb as groups;

insert into app.menu_items (outlet_id, slug, zeoniq_code, name, category, price_sen, option_groups, is_available,
                            is_verified, menu_import_id)
select o.id, v.slug, v.code, v.name, 'Test', v.price_sen, v.groups, v.is_available, true, m.id
  from (values ('edit-test-a', 'edit-dish', 'E801', 'Plain Dish', 1000, '[]'::jsonb, true),
               ('edit-test-a', 'edit-set', 'E802', 'Set Dish', 1000, (select groups from test_groups), true),
               ('edit-test-a', 'edit-gone', 'E803', 'Old Dish', 1000, '[]'::jsonb, false),
               ('edit-test-b', 'edit-other', 'E804', 'Other Outlet Dish', 1000, '[]'::jsonb, true),
               ('edit-test-a', 'edit-pricey', 'E805', 'Pricey Dish', 200000, '[]'::jsonb, true))
         as v (outlet_slug, slug, code, name, price_sen, groups, is_available)
  join app.outlets as o on o.slug = v.outlet_slug
  join app.menu_imports as m on m.source_label = 'pgTAP 08';

create temporary table test_dates as
select (now() at time zone 'Asia/Kuala_Lumpur')::date as today,
       (now() at time zone 'Asia/Kuala_Lumpur')::date + 5 as later;
grant select on test_dates to authenticated;

-- Outlet A: ED1 pending main dining, ED2 confirmed main dining (section B), ED3 cancelled, ED4 completed,
-- ED6 pending room booking. Outlet B: ED5. Totals as the website would have stored them.
insert into app.preorders (reference, brand, outlet_id, room_id, is_weekend_rate, deposit_sen, visit_date, arrival_time,
                           starts_at, guest_count, contact_name, contact_phone, notes, status, confirmed_at,
                           completed_at, cancelled_at, cancelled_by, cancel_reason, seating_section,
                           subtotal_sen, extras_sen, sst_sen, service_charge_sen, total_sen, sst_rate_bp,
                           service_charge_rate_bp, price_version)
select v.ref, 'nifayyi', o.id, r.id, case when v.room then false end, case when v.room then 0 end,
       d.later, time '19:00', (d.later + time '19:00') at time zone 'Asia/Kuala_Lumpur', 15,
       'Test Customer', '+60123456789', 'Old note', v.status,
       case when v.status in ('confirmed', 'completed') then now() end, case when v.status = 'completed' then now() end,
       case when v.status = 'cancelled' then now() end, case when v.status = 'cancelled' then 'staff' end,
       case when v.status = 'cancelled' then 'Test' end, v.section,
       v.subtotal, 0, v.charge, v.charge, v.subtotal + 2 * v.charge, 600, 600, o.price_version
  from (values ('NF-ED000001', 'edit-test-a', 'pending', false, null, 3000, 180),
               ('NF-ED000002', 'edit-test-a', 'confirmed', false, 'B', 1075, 65),
               ('NF-ED000003', 'edit-test-a', 'cancelled', false, null, 1000, 60),
               ('NF-ED000004', 'edit-test-a', 'completed', false, 'B', 1000, 60),
               ('NF-ED000005', 'edit-test-b', 'pending', false, null, 1000, 60),
               ('NF-ED000006', 'edit-test-a', 'pending', true, null, 1000, 60))
         as v (ref, slug, status, room, section, subtotal, charge)
  join app.outlets as o on o.slug = v.slug
  left join app.rooms as r on v.room and r.outlet_id = o.id
 cross join test_dates as d;

-- Step 3 (BE-036): a room booking always has its room row (inactive while pending), as the website function writes it.
insert into app.room_bookings (preorder_id, room_id, blocked_during, is_active)
select p.id, p.room_id, tstzrange(p.starts_at, p.starts_at + interval '7 hours', '[)'), p.status in ('confirmed', 'completed')
  from app.preorders as p
 where p.room_id is not null
   and not exists (select 1 from app.room_bookings as b where b.preorder_id = p.id);

-- Lines. ED1 was ordered when the plain dish cost RM9 and the set RM12: those stored prices must stay.
insert into app.preorder_items (preorder_id, outlet_id, menu_item_id, item_name, zeoniq_code, quantity, choices,
                                selection_summary, note, unit_price_sen, line_total_sen)
select p.id, p.outlet_id, m.id, m.name, m.zeoniq_code, v.quantity, v.choices::jsonb, v.summary::text[], v.note,
       v.unit, v.unit * v.quantity
  from (values ('NF-ED000001', 'edit-dish', 2, '{}', '{}', 'Secret line note', 900, 1),
               ('NF-ED000001', 'edit-set', 1, '{"g0/o0":1}', '{"White rice"}', null, 1200, 2),
               ('NF-ED000002', 'edit-dish', 1, '{}', '{}', null, 1075, 1),
               ('NF-ED000003', 'edit-dish', 1, '{}', '{}', null, 1000, 1),
               ('NF-ED000004', 'edit-dish', 1, '{}', '{}', null, 1000, 1),
               ('NF-ED000005', 'edit-other', 1, '{}', '{}', null, 1000, 1),
               ('NF-ED000006', 'edit-dish', 1, '{}', '{}', null, 1000, 1))
         as v (ref, slug, quantity, choices, summary, note, unit, position)
  join app.preorders as p on p.reference = v.ref
  join app.menu_items as m on m.outlet_id = p.outlet_id and m.slug = v.slug
 order by v.ref, v.position;

insert into auth.users (id, email, aud, role)
values ('00000000-0000-0000-0000-00000000080a', 'edit-a@staff.test.invalid', 'authenticated', 'authenticated'),
       ('00000000-0000-0000-0000-0000000008ad', 'edit-admin@staff.test.invalid', 'authenticated', 'authenticated'),
       ('00000000-0000-0000-0000-0000000008a0', 'edit-old@staff.test.invalid', 'authenticated', 'authenticated'),
       ('00000000-0000-0000-0000-00000000080f', 'edit-nobody@staff.test.invalid', 'authenticated', 'authenticated');
insert into app.staff_members (user_id, username, display_name, role, outlet_id, is_active)
select '00000000-0000-0000-0000-00000000080a'::uuid, 'edit-a', 'Edit A', 'staff', id, true from app.outlets where slug = 'edit-test-a'
union all
select '00000000-0000-0000-0000-0000000008a0'::uuid, 'edit-old', 'Edit old', 'staff', id, false from app.outlets where slug = 'edit-test-a'
union all
select '00000000-0000-0000-0000-0000000008ad'::uuid, 'edit-admin', 'Edit admin', 'admin', null, true;
-- Run the end-of-transaction checks for the test data now, as postgres, so they do not fire later under a staff
-- account that cannot see every test row (BE-036).
set constraints all immediate;
set constraints all deferred;

-- The booking as it is now, in the shape the staff site sends. Tests change one or more keys with ||.
-- Security invoker: under authenticated it reads only what RLS lets the caller see.
create schema test_edit;
grant usage on schema test_edit to authenticated;
create function test_edit.base(p_reference text)
returns jsonb language sql stable as $$
  select jsonb_build_object(
    'version', p.version, 'visit_date', p.visit_date, 'arrival_time', to_char(p.arrival_time, 'HH24:MI'), 'guest_count', p.guest_count,
    'contact_name', p.contact_name, 'contact_phone', p.contact_phone, 'notes', p.notes,
    'seating_section', p.seating_section, 'room_slug', r.slug,
    'lines', coalesce((select jsonb_agg(jsonb_build_object('line_id', i.id, 'quantity', i.quantity) order by i.id)
                         from app.preorder_items as i where i.preorder_id = p.id), '[]'::jsonb),
    'added', '[]'::jsonb,
    'equipment_slug', (select x.slug from app.preorder_extras as e join app.extras as x on x.id = e.extra_id
                        where e.preorder_id = p.id and x.kind = 'equipment'),
    'extra_hours', coalesce((select e.quantity from app.preorder_extras as e join app.extras as x on x.id = e.extra_id
                              where e.preorder_id = p.id and x.kind = 'extra_hour'), 0))
    from app.preorders as p left join app.rooms as r on r.id = p.room_id
   where p.reference = p_reference
$$;
-- The same, with each line's quantity replaced in order (null keeps it).
create function test_edit.with_quantities(p_reference text, p_quantities integer[])
returns jsonb language sql stable as $$
  select test_edit.base(p_reference) || jsonb_build_object('lines', (
    select jsonb_agg(jsonb_build_object('line_id', i.id, 'quantity', coalesce(p_quantities[i.n], i.quantity)) order by i.n)
      from (select x.id, x.quantity, row_number() over (order by x.id) as n
              from app.preorder_items as x join app.preorders as p on p.id = x.preorder_id
             where p.reference = p_reference) as i))
$$;
create function test_edit.edit(p_reference text, p_changes jsonb)
returns setof text language sql as $$
  select e.status from api.staff_edit_preorder(p_reference, p_changes::text) as e
$$;
-- A direct table write followed by the end-of-transaction checks, all in one call so a refusal undoes the write.
create function test_edit.direct(p_sql text)
returns void language plpgsql as $$
begin
  execute p_sql;
  set constraints all immediate;
  set constraints all deferred;
end;
$$;
grant execute on all functions in schema test_edit to authenticated, anon;

-- The SQL copy of the website's choice rules ------------------------------------------------------------------------
select results_eq(
  $$select is_valid, price_sen, canonical, summary
      from private.evaluate_choices((select groups from test_groups), '{"g0/o1":1,"g1/o0":2,"g1/o0/g0/o1":1}')$$,
  $$values (true, 550::bigint, '{"g0/o1":1,"g1/o0":2,"g1/o0/g0/o1":1}'::jsonb, array['Nasi lemak', '2 × Egg', '  Boiled'])$$,
  'evaluate_choices gives the same price, choices and summary as the website');
-- Two more shapes, checked against the website's evaluateChoices(): an option counted in units (6 glasses for 3
-- taps of "2 glasses"), and a sold-out option.
select results_eq(
  $$select is_valid, price_sen, summary from private.evaluate_choices(
      '[{"title":"Glasses","minimum":0,"maximum":0,"options":[{"code":"","name":"Glass","description":"","priceSen":300,
         "available":true,"maximum":0,"units":2,"image":null,"groups":[]}]}]', '{"g0/o0":3}')$$,
  $$values (true, 1800::bigint, array['6 × Glass'])$$,
  'evaluate_choices counts units like the website (3 x 2 glasses at RM3 = RM18, "6 × Glass")');
select is((select is_valid from private.evaluate_choices(
      '[{"title":"Side","minimum":0,"maximum":1,"options":[{"code":"","name":"Fries","description":"","priceSen":0,
         "available":false,"maximum":1,"image":null,"groups":[]}]}]', '{"g0/o0":1}')),
  false, 'evaluate_choices: a sold-out option is invalid');
select is((select is_valid from private.evaluate_choices((select groups from test_groups), '{"g1/o0":1,"g1/o0/g0/o0":1}')),
          false, 'evaluate_choices: a required group left empty is invalid');
select is((select is_valid from private.evaluate_choices((select groups from test_groups), '{"g0/o0":1,"g1/o0":4,"g1/o0/g0/o0":1}')),
          false, 'evaluate_choices: more than an option''s maximum is invalid');

-- Privileges (S22) --------------------------------------------------------------------------------------------------
select ok(not has_function_privilege('anon', 'api.staff_edit_preorder(text, text)', 'execute')
          and has_function_privilege('authenticated', 'api.staff_edit_preorder(text, text)', 'execute'),
          'authenticated may call staff_edit_preorder, anon may not');
select ok(not has_function_privilege('anon', 'private.evaluate_choices(jsonb, jsonb, text)', 'execute'),
          'anon cannot run evaluate_choices');

set local role anon;
select throws_ok($$select * from api.staff_edit_preorder('NF-ED000001', '{}')$$, '42501', null, 'anon cannot edit');
reset role;

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000080f","role":"authenticated"}';
select throws_ok($$select * from api.staff_edit_preorder('NF-ED000001', '{}')$$, 'P0001', 'not_staff',
                 'a signed-in user with no staff row cannot edit');
reset role;
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000008a0","role":"authenticated"}';
select throws_ok($$select * from api.staff_edit_preorder('NF-ED000001', '{}')$$, 'P0001', 'not_staff',
                 'an inactive account cannot edit');
reset role;

-- Outlet A staff: refusals --------------------------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000080a","role":"authenticated"}';

select throws_ok($$select test_edit.edit('NF-ED000005', '{"guest_count": 3}')$$, 'P0001', 'not_found',
                 'another outlet''s booking reads as not found');
select throws_ok($$select test_edit.edit('NF-ED000003', '{}')$$, 'P0001', 'status_not_allowed',
                 'a cancelled booking cannot be edited');
select throws_ok($$select test_edit.edit('NF-ED000004', '{}')$$, 'P0001', 'status_not_allowed',
                 'a completed booking cannot be edited');
select throws_ok($$select * from api.staff_edit_preorder('NF-ED000001', 'not json')$$, 'P0001', 'validation_failed',
                 'text that is not JSON is refused');
select throws_ok($$select test_edit.edit('NF-ED000001', test_edit.base('NF-ED000001') - 'notes')$$, 'P0001',
                 'validation_failed', 'a missing key is refused');
select throws_ok($$select * from api.staff_edit_preorder('NF-ED000001', repeat(' ', 65537))$$, 'P0001',
                 'changes_too_large', 'an edit over 64 KB is refused before it is read');
select throws_ok($$select test_edit.edit('NF-ED000001', test_edit.base('NF-ED000001') || '{"version": 0, "guest_count": 3}')$$,
                 'P0001', 'booking_changed', 'an edit made on an older copy of the booking is refused');
select throws_ok($$select test_edit.edit('NF-ED000001', test_edit.base('NF-ED000001')
                   || '{"added": [{"menu_item_slug": "edit-pricey", "quantity": 999, "choices": {}, "note": null}]}')$$,
                 'P0001', 'total_too_large', 'a total over RM1,000,000 is refused');
select throws_ok($$select test_edit.edit('NF-ED000001', test_edit.base('NF-ED000001'))$$, 'P0001', 'no_changes',
                 'an edit that changes nothing is refused');
select throws_ok($$select test_edit.edit('NF-ED000001', test_edit.base('NF-ED000001') || '{"visit_date": "2026-02-30"}')$$,
                 'P0001', 'date_invalid', 'a date that does not exist is refused');
select throws_ok($$select test_edit.edit('NF-ED000001', test_edit.base('NF-ED000001') || '{"visit_date": "tomorrow"}')$$,
                 'P0001', 'date_invalid', 'a date in the wrong format is refused');
select throws_ok($$select test_edit.edit('NF-ED000001', test_edit.base('NF-ED000001')
                   || jsonb_build_object('visit_date', (select today - 1 from test_dates)))$$,
                 'P0001', 'date_in_past', 'a new date in the past is refused');
select throws_ok($$select test_edit.edit('NF-ED000001', test_edit.base('NF-ED000001') || '{"arrival_time": "11:00"}')$$,
                 'P0001', 'time_invalid', 'a time before noon is refused');
select throws_ok($$select test_edit.edit('NF-ED000001', test_edit.base('NF-ED000001') || '{"guest_count": 0}')$$,
                 'P0001', 'guests_invalid', 'zero guests is refused');
select throws_ok($$select test_edit.edit('NF-ED000001', test_edit.base('NF-ED000001') || '{"guest_count": 2.5}')$$,
                 'P0001', 'guests_invalid', 'a part guest is refused');
select throws_ok($$select test_edit.edit('NF-ED000001', test_edit.base('NF-ED000001') || '{"contact_name": "   "}')$$,
                 'P0001', 'name_invalid', 'a blank name is refused');
select throws_ok($$select test_edit.edit('NF-ED000001', test_edit.base('NF-ED000001') || '{"contact_phone": "012-345 6789"}')$$,
                 'P0001', 'phone_invalid', 'a phone number not in +60... form is refused');
select throws_ok($$select test_edit.edit('NF-ED000001', test_edit.base('NF-ED000001') || jsonb_build_object('notes', repeat('x', 2001)))$$,
                 'P0001', 'notes_too_long', 'notes over 2,000 characters are refused');
select throws_ok($$select test_edit.edit('NF-ED000001', test_edit.base('NF-ED000001') || '{"room_slug": "edit-test-room"}')$$,
                 'P0001', 'room_booking_not_open', 'moving into a room with no cleanup gap set is refused (BE-037)');
select throws_ok($$select test_edit.edit('NF-ED000006', test_edit.base('NF-ED000006') || '{"seating_section": "B"}')$$,
                 'P0001', 'section_not_for_rooms', 'a room booking gets no section');
select throws_ok($$select test_edit.edit('NF-ED000002', test_edit.base('NF-ED000002') || '{"seating_section": " "}')$$,
                 'P0001', 'section_required', 'a confirmed main dining booking keeps a section');
select throws_ok($$select test_edit.edit('NF-ED000001', test_edit.base('NF-ED000001')
                   || jsonb_build_object('lines', (test_edit.base('NF-ED000001') -> 'lines') - 1))$$,
                 'P0001', 'order_changed', 'a list that leaves out a line is refused (the editor is out of date)');
select throws_ok($$select test_edit.edit('NF-ED000001', test_edit.with_quantities('NF-ED000001', array[-1]))$$,
                 'P0001', 'quantity_invalid', 'a negative quantity is refused');
select throws_ok($$select test_edit.edit('NF-ED000001', test_edit.with_quantities('NF-ED000001', array[1000]))$$,
                 'P0001', 'quantity_invalid', 'a quantity over 999 is refused');
select throws_ok($$select test_edit.edit('NF-ED000001', test_edit.with_quantities('NF-ED000001', array[0, 0]))$$,
                 'P0001', 'order_empty', 'removing every line is refused');
select throws_ok($$select test_edit.edit('NF-ED000001', test_edit.base('NF-ED000001')
                   || '{"added": [{"menu_item_slug": "no-such-dish", "quantity": 1, "choices": {}, "note": null}]}')$$,
                 'P0001', 'item_unavailable', 'an unknown dish is refused');
select throws_ok($$select test_edit.edit('NF-ED000001', test_edit.base('NF-ED000001')
                   || '{"added": [{"menu_item_slug": "edit-other", "quantity": 1, "choices": {}, "note": null}]}')$$,
                 'P0001', 'item_unavailable', 'another outlet''s dish is refused');
select throws_ok($$select test_edit.edit('NF-ED000001', test_edit.base('NF-ED000001')
                   || '{"added": [{"menu_item_slug": "edit-gone", "quantity": 1, "choices": {}, "note": null}]}')$$,
                 'P0001', 'item_unavailable', 'a dish no longer on the menu is refused');
select throws_ok($$select test_edit.edit('NF-ED000001', test_edit.base('NF-ED000001')
                   || '{"added": [{"menu_item_slug": "edit-dish", "quantity": 0, "choices": {}, "note": null}]}')$$,
                 'P0001', 'quantity_invalid', 'an added dish needs at least 1');
select throws_ok($$select test_edit.edit('NF-ED000001', test_edit.base('NF-ED000001')
                   || '{"added": [{"menu_item_slug": "edit-set", "quantity": 1, "choices": {}, "note": null}]}')$$,
                 'P0001', 'choice_invalid', 'an added set without its required choice is refused');
select throws_ok($$select test_edit.edit('NF-ED000001', test_edit.base('NF-ED000001')
                   || '{"added": [{"menu_item_slug": "edit-set", "quantity": 1, "choices": {"g0/o0": 1, "g9/o9": 1}, "note": null}]}')$$,
                 'P0001', 'choice_invalid', 'an added dish with a made-up choice is refused');
select throws_ok($$select test_edit.edit('NF-ED000001', test_edit.base('NF-ED000001') || '{"equipment_slug": "no-such-extra"}')$$,
                 'P0001', 'extra_unavailable', 'unknown equipment is refused');
select throws_ok($$select test_edit.edit('NF-ED000006', test_edit.base('NF-ED000006') || '{"equipment_slug": "edit-mic"}')$$,
                 'P0001', 'extra_unavailable', 'equipment in a room without equipment is refused');

-- A full edit, with prices tampered with in the request ---------------------------------------------------------------
-- Line 1 (2 × RM9 stored) goes to 3, still at RM9 though the menu now says RM10. Line 2 is removed. Two sets are added
-- at today's price: RM10 + RM5.50 of choices = RM15.50 each. Microphones RM50. The request's own prices are ignored.
-- Subtotal 2700 + 3100 = 5800; extras 5000; SST and service charge 6% of 10800 = 648 each; total 12096 sen.
select lives_ok($$select test_edit.edit('NF-ED000001', test_edit.with_quantities('NF-ED000001', array[3, 0]) || jsonb_build_object(
    'visit_date', (select later + 1 from test_dates), 'arrival_time', '20:30', 'guest_count', 3,
    'contact_name', 'Edited Person', 'contact_phone', '+60198765432', 'notes', 'New private note',
    'seating_section', ' C3-C5 ', 'equipment_slug', 'edit-mic', 'total_sen', 1, 'subtotal_sen', 1,
    'added', jsonb_build_array(jsonb_build_object('menu_item_slug', 'edit-set', 'quantity', 2, 'unit_price_sen', 1,
             'price_sen', 1, 'choices', '{"g0/o1":1,"g1/o0":2,"g1/o0/g0/o1":1}'::jsonb, 'note', 'Added secret note'))))$$,
  'staff can edit every field of a pending booking at once');
select lives_ok($$set constraints all immediate$$, 'the saved edit passes the totals check');
set constraints all deferred; -- back to checking at the end, as in real use
select is((select version from api.staff_preorders where reference = 'NF-ED000001') > 1, true,
          'the booking''s version went up');
select throws_ok($$select test_edit.edit('NF-ED000001', test_edit.base('NF-ED000001') || '{"version": 1, "guest_count": 4}')$$,
                 'P0001', 'booking_changed', 'the copy opened before that edit can no longer be saved');
select results_eq(
  $$select visit_date, arrival_time, guest_count, contact_name, contact_phone, notes, seating_section, status
      from api.staff_preorders where reference = 'NF-ED000001'$$,
  $$select later + 1, time '20:30', 3, 'Edited Person'::text, '+60198765432'::text, 'New private note'::text,
           'C3-C5'::text, 'pending'::text from test_dates$$,
  'the date, time, guests (any number), contact, notes and section are saved; it stays pending');
select results_eq(
  $$select subtotal_sen, extras_sen, sst_sen, service_charge_sen, total_sen from api.staff_preorders where reference = 'NF-ED000001'$$,
  $$values (5800, 5000, 648, 648, 12096)$$,
  'totals are recalculated from database prices with the website''s maths; tampered prices are ignored');
select is((select starts_at from app.preorders where reference = 'NF-ED000001'),
          (select ((later + 1) + time '20:30') at time zone 'Asia/Kuala_Lumpur' from test_dates),
          'starts_at follows the new date and time in Malaysia time');
select results_eq(
  $$select menu_item_slug, quantity, unit_price_sen, line_total_sen, selection_summary, choices, note
      from api.staff_preorder_items where reference = 'NF-ED000001' order by line_id$$,
  $$values ('edit-dish'::text, 3, 900, 2700, '{}'::text[], '{}'::jsonb, 'Secret line note'::text),
           ('edit-set', 2, 1550, 3100, array['Nasi lemak', '2 × Egg', '  Boiled'], '{"g0/o1":1,"g1/o0":2,"g1/o0/g0/o1":1}'::jsonb,
            'Added secret note')$$,
  'the kept line keeps its stored price, the removed line is gone, the added set is priced and described by the server');
select results_eq(
  $$select extra_slug, quantity, unit_price_sen, line_total_sen from api.staff_preorder_extras where reference = 'NF-ED000001'$$,
  $$values ('edit-mic'::text, 1, 5000, 5000)$$,
  'equipment is added at its listed price');
select is((select count(*)::integer from api.staff_preorder_changes where reference = 'NF-ED000001' and action = 'edit'), 1,
          'one edit makes one activity-log row');
select results_eq(
  $$select e ->> 'field' from api.staff_preorder_changes as c, jsonb_array_elements(c.details -> 'changes') as e
     where c.reference = 'NF-ED000001'$$,
  $$values ('visit_date'), ('arrival_time'), ('guest_count'), ('contact_name'), ('contact_phone'), ('notes'), ('section'),
           ('line_quantity'), ('line_removed'), ('line_added'), ('equipment'), ('total_sen')$$,
  'the log lists each change, in order');
select ok((select details::text not like '%Edited Person%' and details::text not like '%Test Customer%'
                  and details::text not like '%+60%' and details::text not ilike '%secret%' and details::text not like '%New private%'
             from api.staff_preorder_changes where reference = 'NF-ED000001'),
          'the log says the name, phone and notes changed, never what they are (nor any line note)');
select results_eq(
  $$select e - 'field' from api.staff_preorder_changes as c, jsonb_array_elements(c.details -> 'changes') as e
     where c.reference = 'NF-ED000001' and e ->> 'field' in ('guest_count', 'line_quantity', 'line_removed', 'line_added',
                                                          'equipment', 'total_sen', 'section', 'arrival_time')$$,
  $$values ('{"from": "19:00", "to": "20:30"}'::jsonb),
           ('{"from": 15, "to": 3}'),
           ('{"from": null, "to": "C3-C5"}'),
           ('{"line": 1, "item_name": "Plain Dish", "choices": "", "from": 2, "to": 3}'),
           ('{"line": 2, "item_name": "Set Dish", "choices": "White rice", "quantity": 1}'),
           ('{"item_name": "Set Dish", "choices": "Nasi lemak, 2 × Egg, Boiled", "quantity": 2, "unit_price_sen": 1550}'),
           ('{"from": null, "to": "Test microphones", "unit_price_sen": 5000}'),
           ('{"from": 3360, "to": 12096}')$$,
  'each log entry gives from and to in plain values');

-- Rounding, as the website does it: 3 × RM10.75 = 3225 sen; 6% = 193.5 rounds to 194 (Math.round).
-- Confirmed bookings can be edited too, and any number of guests is accepted (1 here).
select is((select test_edit.edit('NF-ED000002', test_edit.with_quantities('NF-ED000002', array[3]) || '{"guest_count": 1}')),
          'confirmed', 'a confirmed booking can be edited and stays confirmed');
select results_eq(
  $$select guest_count, subtotal_sen, sst_sen, service_charge_sen, total_sen from api.staff_preorders where reference = 'NF-ED000002'$$,
  $$values (1, 3225, 194, 194, 3613)$$,
  'SST and service charge are each rounded once, to the nearest sen, like the website');

-- Unchanged equipment keeps the price it was added at, even after the list price changes.
reset role;
update app.extras set unit_price_sen = 6000 where slug = 'edit-mic';
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000080a","role":"authenticated"}';
select lives_ok($$select test_edit.edit('NF-ED000001', test_edit.base('NF-ED000001') || '{"guest_count": 4}')$$,
                'an edit that leaves the equipment alone');
select results_eq($$select e.unit_price_sen, p.extras_sen from api.staff_preorder_extras as e
                      join api.staff_preorders as p using (reference) where reference = 'NF-ED000001'$$,
                  $$values (5000, 5000)$$, 'the equipment keeps its stored price');

-- Removing equipment, and the log for it.
select lives_ok($$select test_edit.edit('NF-ED000001', test_edit.base('NF-ED000001') || '{"equipment_slug": null}')$$,
                'equipment can be removed');
select results_eq(
  $$select extras_sen, total_sen from api.staff_preorders where reference = 'NF-ED000001'$$,
  $$values (0, 6496)$$, 'without equipment: 5800 + 348 + 348');
select is((select c.details -> 'changes' -> 0 from api.staff_preorder_changes as c
            where c.reference = 'NF-ED000001' order by c.change_id desc limit 1),
          '{"field": "equipment", "from": "Test microphones", "to": null, "unit_price_sen": null}'::jsonb,
          'the log names the equipment removed');

-- QA-029-M1: totals written straight into the table must match the stored lines, or the transaction is refused.
select throws_ok($$select test_edit.direct($q$update app.preorders set subtotal_sen = 0, extras_sen = 0, sst_sen = 0,
                     service_charge_sen = 0, total_sen = 0 where reference = 'NF-ED000001'$q$)$$,
                 'P0001', 'totals_mismatch', 'staff cannot set a booking''s totals to 0 directly');
set constraints all deferred; -- back to checking at the end, as in real use
select throws_ok($$select test_edit.direct($q$update app.preorder_items set quantity = 50, line_total_sen = unit_price_sen * 50
                     where preorder_id = (select id from app.preorders where reference = 'NF-ED000001')$q$)$$,
                 'P0001', 'totals_mismatch', 'staff cannot change a line quantity without the totals following');
set constraints all deferred; -- back to checking at the end, as in real use
select throws_ok($$select test_edit.direct($q$update app.preorder_items set quantity = 1, line_total_sen = unit_price_sen
                     where preorder_id = (select id from app.preorders where reference = 'NF-ED000002')$q$)$$,
                 'P0001', 'totals_mismatch', 'a line change without new totals is refused on a confirmed booking too');
set constraints all deferred; -- back to checking at the end, as in real use
select results_eq($$select total_sen from api.staff_preorders where reference = 'NF-ED000001'$$, $$values (6496)$$,
                  'after the refusals the totals are as the edit saved them');

-- Backstops: the table rights work only for open bookings and at no less than menu prices.
update app.preorder_items set quantity = 5, line_total_sen = unit_price_sen * 5
 where preorder_id = (select id from app.preorders where reference = 'NF-ED000003');
select is((select quantity from api.staff_preorder_items where reference = 'NF-ED000003'), 1,
          'a cancelled booking''s lines cannot be changed, even directly');
select throws_ok($$update app.preorders set guest_count = 99 where reference = 'NF-ED000004'$$, 'P0001', 'status_not_allowed',
                 'a completed booking''s details cannot be changed, even directly');
select throws_ok($$insert into app.preorder_items (preorder_id, outlet_id, menu_item_id, item_name, quantity,
                                                   unit_price_sen, line_total_sen)
                   select p.id, p.outlet_id, m.id, m.name, 1, 1, 1 from app.preorders as p
                     join app.menu_items as m on m.outlet_id = p.outlet_id and m.slug = 'edit-dish'
                    where p.reference = 'NF-ED000001'$$,
                 '42501', null, 'a line below the menu price is refused by the table policy');
select throws_ok($$insert into app.preorder_extras (preorder_id, outlet_id, extra_id, extra_name, quantity,
                                                    unit_price_sen, line_total_sen)
                   select p.id, p.outlet_id, x.id, x.name, 1, 1, 1 from app.preorders as p
                     join app.extras as x on x.outlet_id = p.outlet_id and x.slug = 'edit-projector'
                    where p.reference = 'NF-ED000001'$$,
                 '42501', null, 'equipment at a made-up price is refused by the table policy');
reset role;

-- Admin: any outlet --------------------------------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000008ad","role":"authenticated"}';
select is((select test_edit.edit('NF-ED000005', test_edit.base('NF-ED000005') || '{"guest_count": 40}')), 'pending',
          'the admin account can edit another outlet''s booking');
select is((select changed_by_username from api.staff_preorder_changes where reference = 'NF-ED000005'), 'edit-admin',
          'the log names the account that made the edit');
select lives_ok($$select test_edit.edit('NF-ED000005', test_edit.base('NF-ED000005')
                  || '{"added": [{"menu_item_slug": "edit-other", "quantity": 1, "choices": {}, "note": null}]}')$$,
                'the admin can add a dish from the booking''s own outlet');
select throws_ok($$select test_edit.edit('NF-ED000005', test_edit.base('NF-ED000005')
                   || '{"added": [{"menu_item_slug": "edit-dish", "quantity": 1, "choices": {}, "note": null}]}')$$,
                 'P0001', 'item_unavailable', 'even the admin cannot add another outlet''s dish to a booking');
select lives_ok($$set constraints all immediate$$, 'the admin''s edits pass the totals check');
set constraints all deferred; -- back to checking at the end, as in real use
reset role;

select * from finish();
rollback;
