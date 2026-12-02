-- Step 3 seating (BACKEND.md 4.2, 5.5, 7.1; BE-037): the staff edit moves a booking between the main dining area and
-- the event rooms, and changes its extra hours. The room row, the room terms, the totals and the held time follow.
-- Calls run as authenticated with JWT claims; postgres only creates test rows and reads back. All rows are invented
-- and rolled back.
begin;
select plan(50);
-- Small invented totals in RM500 rooms: the strict minimum spend (BE-044, tested in 13_min_spend_test.sql) is
-- switched off for this file only; the rollback restores it.
alter table app.preorders disable trigger preorders_check_min_spend;

-- Test data, as postgres -----------------------------------------------------------------------------------------
insert into app.menu_imports (brand, source_label, menu_as_of_date, item_count)
values ('nifayyi', 'pgTAP 10', date '2026-11-27', 1);
insert into app.outlets (slug, brand, name, accepts_preorders)
values ('s10-outlet', 'nifayyi', 'Seating Test', true), ('s10-other', 'nifayyi', 'Seating Other', true);
insert into app.rooms (outlet_id, slug, name, kind, capacity, min_guests, included_hours, accepts_equipment,
                       min_spend_weekday_sen, min_spend_weekend_sen, deposit_weekday_sen, deposit_weekend_sen,
                       turnaround_minutes)
select o.id, v.slug, v.name, v.kind, 60, 15, v.hours, true, v.ms_wd, v.ms_we, v.dep_wd, v.dep_we, v.gap
  from (values ('s10-outlet', 's10-room', 'Test Room', 'private', 3, 50000, 100000, 30000, 50000, 180),
               ('s10-outlet', 's10-hall', 'Test Hall', 'hall', 3, 60000, 120000, 40000, 60000, 180),
               ('s10-outlet', 's10-closed', 'Test Closed', 'private', 3, 50000, 100000, 30000, 50000, null),
               ('s10-outlet', 's10-untimed', 'Test Untimed', 'private', null, 50000, 100000, 30000, 50000, 180),
               ('s10-other', 's10-other-room', 'Other Room', 'private', 3, 50000, 100000, 30000, 50000, 180))
         as v (outlet_slug, slug, name, kind, hours, ms_wd, ms_we, dep_wd, dep_we, gap)
  join app.outlets as o on o.slug = v.outlet_slug;
insert into app.extras (outlet_id, slug, name, kind, unit_price_sen, max_quantity)
select o.id, v.slug, v.name, v.kind, v.price, v.max
  from (values ('s10-mic', 'Test mics', 'equipment', 5000, 1), ('s10-hour', 'Extra hour', 'extra_hour', 10000, 6))
         as v (slug, name, kind, price, max)
  cross join app.outlets as o where o.slug = 's10-outlet';
insert into app.menu_items (outlet_id, slug, zeoniq_code, name, category, price_sen, is_available, is_verified,
                            menu_import_id)
select o.id, 's10-dish', 'S1001', 'Seating Dish', 'Test', 1000, true, true, m.id
  from app.outlets as o join app.menu_imports as m on m.source_label = 'pgTAP 10' where o.slug in ('s10-outlet', 's10-other');

-- A Thursday at least a week away, and the Saturday after it (Saturday and Sunday are the weekend).
create temporary table test_dates as
select d as thursday, d + 2 as saturday
  from (select t + 7 + ((4 - extract(isodow from t + 7)::int + 7) % 7) as d
          from (select (now() at time zone 'Asia/Kuala_Lumpur')::date as t) as x) as y;
grant select on test_dates to authenticated;

-- Bookings, all on the Thursday, 2 x RM10 of food, 6% SST + 6% service charge (120 + 120):
--   SE1 pending main (section B)      SE2 confirmed main (section A)    SE3 confirmed in the room at 19:00 (held)
--   SE4 pending in the room           SE5 pending main                  SE6 confirmed in the hall at 12:00 (held)
--   SE9 pending at the other outlet
insert into app.preorders (reference, brand, outlet_id, room_id, is_weekend_rate, min_spend_sen, deposit_sen,
                           visit_date, arrival_time, starts_at, guest_count, contact_name, contact_phone, notes, status,
                           confirmed_at, seating_section, subtotal_sen, extras_sen, sst_sen, service_charge_sen,
                           total_sen, sst_rate_bp, service_charge_rate_bp, price_version)
select v.ref, 'nifayyi', o.id, r.id, case when r.id is not null then false end,
       case when r.id is not null then r.min_spend_weekday_sen end, case when r.id is not null then r.deposit_weekday_sen end,
       d.thursday, v.at, (d.thursday + v.at) at time zone 'Asia/Kuala_Lumpur', 20,
       'Secret Customer', '+60123456789', 'Secret note', v.status,
       case when v.status = 'confirmed' then now() end, v.section, 2000, 0, 120, 120, 2240, 600, 600, o.price_version
  from (values ('NF-SE000001', 's10-outlet', null, 'pending', 'B', time '19:00'),
               ('NF-SE000002', 's10-outlet', null, 'confirmed', 'A', time '19:00'),
               ('NF-SE000003', 's10-outlet', 's10-room', 'confirmed', null, time '19:00'),
               ('NF-SE000004', 's10-outlet', 's10-room', 'pending', null, time '12:00'),
               ('NF-SE000005', 's10-outlet', null, 'pending', null, time '19:00'),
               ('NF-SE000006', 's10-outlet', 's10-hall', 'confirmed', null, time '12:00'),
               ('NF-SE000009', 's10-other', null, 'pending', null, time '19:00'))
         as v (ref, outlet_slug, room_slug, status, section, at)
  join app.outlets as o on o.slug = v.outlet_slug
  left join app.rooms as r on r.slug = v.room_slug
 cross join test_dates as d;
insert into app.preorder_items (preorder_id, outlet_id, menu_item_id, item_name, zeoniq_code, quantity, choices,
                                selection_summary, note, unit_price_sen, line_total_sen)
select p.id, p.outlet_id, m.id, m.name, m.zeoniq_code, 2, '{}', '{}', null, 1000, 2000
  from app.preorders as p join app.menu_items as m on m.outlet_id = p.outlet_id and m.slug = 's10-dish'
 where p.reference like 'NF-SE%';
insert into app.room_bookings (preorder_id, room_id, blocked_during, is_active)
select p.id, p.room_id, private.room_block(p.starts_at, 3, 0, 180), p.status = 'confirmed'
  from app.preorders as p where p.reference like 'NF-SE%' and p.room_id is not null;

insert into auth.users (id, email, aud, role)
values ('00000000-0000-0000-0000-00000000100a', 'seat-a@staff.test.invalid', 'authenticated', 'authenticated');
insert into app.staff_members (user_id, username, display_name, role, outlet_id, is_active)
select '00000000-0000-0000-0000-00000000100a'::uuid, 'seat-a', 'Seat A', 'staff', id, true
  from app.outlets where slug = 's10-outlet';
set constraints all immediate;
set constraints all deferred;

create schema test_seat;
grant usage on schema test_seat to authenticated;
-- The booking as it is now, in the shape the staff site sends.
create function test_seat.base(p_reference text)
returns jsonb language sql stable as $$
  select jsonb_build_object(
    'version', p.version, 'visit_date', p.visit_date, 'arrival_time', to_char(p.arrival_time, 'HH24:MI'),
    'guest_count', p.guest_count, 'contact_name', p.contact_name, 'contact_phone', p.contact_phone, 'notes', p.notes,
    'seating_section', p.seating_section, 'room_slug', r.slug,
    'lines', (select jsonb_agg(jsonb_build_object('line_id', i.id, 'quantity', i.quantity))
                from app.preorder_items as i where i.preorder_id = p.id),
    'added', '[]'::jsonb,
    'equipment_slug', (select x.slug from app.preorder_extras as e join app.extras as x on x.id = e.extra_id
                        where e.preorder_id = p.id and x.kind = 'equipment'),
    'extra_hours', coalesce((select e.quantity from app.preorder_extras as e join app.extras as x on x.id = e.extra_id
                              where e.preorder_id = p.id and x.kind = 'extra_hour'), 0))
    from app.preorders as p left join app.rooms as r on r.id = p.room_id
   where p.reference = p_reference
$$;
-- An edit followed by the end-of-transaction checks, so a refusal at commit shows here too.
create function test_seat.edit(p_reference text, p_override jsonb)
returns text language plpgsql as $$
declare v_status text;
begin
  select e.status into v_status from api.staff_edit_preorder(p_reference, (test_seat.base(p_reference) || p_override)::text) as e;
  set constraints all immediate;
  set constraints all deferred;
  return v_status;
end;
$$;
create function test_seat.direct(p_sql text)
returns void language plpgsql as $$
begin
  execute p_sql;
  set constraints all immediate;
  set constraints all deferred;
end;
$$;
grant execute on all functions in schema test_seat to authenticated;
-- Read back as postgres.
create view test_seat.state as
select p.reference, r.slug as room, p.seating_section, p.is_weekend_rate, p.min_spend_sen, p.deposit_sen,
       p.extras_sen, p.total_sen, b.room_id = p.room_id as row_room_ok, b.is_active,
       upper(b.blocked_during) - lower(b.blocked_during) as held_for
  from app.preorders as p left join app.rooms as r on r.id = p.room_id
  left join app.room_bookings as b on b.preorder_id = p.id;

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000100a","role":"authenticated"}';

-- 1. Main dining area -> room -------------------------------------------------------------------------------------
select is(test_seat.edit('NF-SE000001', '{"room_slug": "s10-room"}'), 'pending', 'a pending main dining booking moves into a room');
select throws_ok($$select test_seat.edit('NF-SE000002', '{"room_slug": "s10-room"}')$$, 'P0001', 'room_unavailable',
                 'a confirmed booking cannot move into a room already held at that time');
select is(test_seat.edit('NF-SE000002', '{"room_slug": "s10-hall", "arrival_time": "18:00"}'), 'confirmed',
          'a confirmed booking moves into a free room (the hall is held until 18:00)');
select throws_ok($$select test_seat.edit('NF-SE000005', '{"room_slug": "s10-closed"}')$$, 'P0001', 'room_booking_not_open',
                 'a room with no cleanup gap set stays closed');
select throws_ok($$select test_seat.edit('NF-SE000005', '{"room_slug": "s10-other-room"}')$$, 'P0001', 'room_booking_not_open',
                 'another outlet''s room is refused (the outlet never changes)');
select throws_ok($$select test_seat.edit('NF-SE000005', '{"room_slug": "s10-nowhere"}')$$, 'P0001', 'room_booking_not_open',
                 'an unknown room is refused');
select throws_ok($$select test_seat.edit('NF-SE000009', '{"room_slug": "s10-other-room"}')$$, 'P0001', 'not_found',
                 'another outlet''s booking is not found');
select throws_ok($$select test_seat.edit('NF-SE000005', '{"extra_hours": 1}')$$, 'P0001', 'extra_hours_need_room',
                 'extra hours in the main dining area are refused');
select throws_ok($$select test_seat.edit('NF-SE000005', '{"room_slug": "s10-untimed", "extra_hours": 1}')$$, 'P0001',
                 'extra_hours_need_room', 'extra hours in a room with no fixed hours are refused');

-- 2. Room -> main dining area, and room -> room ---------------------------------------------------------------------
select throws_ok($$select test_seat.edit('NF-SE000003', '{"room_slug": null}')$$, 'P0001', 'section_required',
                 'a confirmed booking moved to the main dining area needs a section');
select is(test_seat.edit('NF-SE000003', '{"room_slug": null, "seating_section": "C"}'), 'confirmed',
          'with a section, the confirmed booking leaves its room');
select is(test_seat.edit('NF-SE000004', '{"room_slug": "s10-hall", "arrival_time": "19:00"}'), 'pending',
          'a pending booking moves from the room to the hall');
-- The room is free again: SE2 (confirmed) can now take it.
select is(test_seat.edit('NF-SE000002', '{"room_slug": "s10-room", "arrival_time": "19:00"}'), 'confirmed',
          'the room the booking left is free for another confirmed booking');

reset role;
select results_eq($$select reference, room, seating_section, is_weekend_rate, min_spend_sen, deposit_sen, row_room_ok,
                           is_active, held_for from test_seat.state where reference in ('NF-SE000001', 'NF-SE000002',
                           'NF-SE000003', 'NF-SE000004') order by reference$$,
                  $$values ('NF-SE000001'::text, 's10-room'::text, null::text, false, 50000, 30000, true, false, interval '6 hours'),
                           ('NF-SE000002', 's10-room', null, false, 50000, 30000, true, true, interval '6 hours'),
                           ('NF-SE000003', null, 'C', null, null, null, null, null, null),
                           ('NF-SE000004', 's10-hall', null, false, 60000, 40000, true, false, interval '6 hours')$$,
                  'room, section, weekday terms and room rows follow the seating (pending inactive, confirmed held)');
select is((select count(*)::int from app.room_bookings as b join app.preorders as p on p.id = b.preorder_id
            where p.reference = 'NF-SE000003'), 0, 'leaving the room removed its room row');
select ok(exists (select 1 from app.preorder_changes as c join app.preorders as p on p.id = c.preorder_id
                   where p.reference = 'NF-SE000001'
                     and c.details -> 'changes' @> '[{"field": "seating", "from": null, "to": "Test Room"}]'),
          'the log names the seating change by room name (null is the main dining area)');
select ok((select bool_and(c.details::text not like '%Secret%') from app.preorder_changes as c), 'the log never holds the name or notes');
select ok(exists (select 1 from app.preorder_changes as c join app.preorders as p on p.id = c.preorder_id
                   where p.reference = 'NF-SE000001' and c.details -> 'changes' @> '[{"field": "section", "from": "B", "to": null}]'),
          'moving into a room clears the section, and the log says so');

-- 3. Extra hours ----------------------------------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000100a","role":"authenticated"}';
select is(test_seat.edit('NF-SE000004', '{"extra_hours": 6}'), 'pending', '6 extra hours are saved');
reset role;
-- Base 2000 + 60000 = 62000; SST and service charge 3720 each; total 69440. Held 3 + 6 + 3 = 12 hours.
select results_eq($$select extras_sen, total_sen, held_for from test_seat.state where reference = 'NF-SE000004'$$,
                  $$values (60000, 69440, interval '12 hours')$$, 'totals and held time follow 6 extra hours');
-- The listed price goes up: a changed quantity keeps the stored unit price, a new line takes today's price.
update app.extras set unit_price_sen = 12000 where slug = 's10-hour';
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000100a","role":"authenticated"}';
select throws_ok($$select test_seat.edit('NF-SE000004', '{"extra_hours": 7}')$$, 'P0001', 'extra_hours_invalid',
                 '7 extra hours are refused (6 at most)');
select throws_ok($$select test_seat.edit('NF-SE000004', '{"extra_hours": -1}')$$, 'P0001', 'extra_hours_invalid',
                 'negative extra hours are refused');
select throws_ok($$select test_seat.edit('NF-SE000004', '{"extra_hours": 1.5}')$$, 'P0001', 'extra_hours_invalid',
                 'part hours are refused');
select is(test_seat.edit('NF-SE000004', '{"extra_hours": 2}'), 'pending', 'extra hours go down to 2');
select is(test_seat.edit('NF-SE000001', '{"extra_hours": 1}'), 'pending', 'a booking in a room gets 1 extra hour');
reset role;
select results_eq($$select p.reference, e.quantity, e.unit_price_sen, e.line_total_sen from app.preorder_extras as e
                      join app.preorders as p on p.id = e.preorder_id
                     where p.reference in ('NF-SE000001', 'NF-SE000004') order by p.reference$$,
                  $$values ('NF-SE000001'::text, 1, 12000, 12000), ('NF-SE000004', 2, 10000, 20000)$$,
                  'a changed quantity keeps its stored price; a new extra-hour line takes today''s price');
select results_eq($$select held_for from test_seat.state where reference = 'NF-SE000004'$$,
                  $$values (interval '8 hours')$$, 'the held time shrinks with the hours');
select ok(exists (select 1 from app.preorder_changes as c join app.preorders as p on p.id = c.preorder_id
                   where p.reference = 'NF-SE000004'
                     and c.details -> 'changes' @> '[{"field": "extra_hours", "from": 6, "to": 2}]'),
          'the log has the extra hours from and to');
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000100a","role":"authenticated"}';
select throws_ok($$select test_seat.edit('NF-SE000004', '{"room_slug": null}')$$, 'P0001', 'extra_hours_need_room',
                 'a booking with extra hours cannot move to the main dining area with them');
select is(test_seat.edit('NF-SE000004', '{"room_slug": "s10-room", "extra_hours": 0, "arrival_time": "12:00"}'), 'pending',
          'room to room with the extra hours removed');
select is(test_seat.edit('NF-SE000004', '{"room_slug": null}'), 'pending', 'then to the main dining area');
reset role;
select results_eq($$select room, extras_sen, total_sen, min_spend_sen, deposit_sen, row_room_ok from test_seat.state
                     where reference = 'NF-SE000004'$$,
                  $$values (null::text, 0, 2240, null::int, null::int, null::boolean)$$,
                  'in the main dining area: no extras, no terms, no room row, total back to food only');

-- 4. Date across the weekend keeps the terms right ------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000100a","role":"authenticated"}';
select is(test_seat.edit('NF-SE000001', jsonb_build_object('visit_date', (select saturday from test_dates))), 'pending',
          'a room booking moves to a Saturday');
reset role;
select results_eq($$select is_weekend_rate, min_spend_sen, deposit_sen, held_for from test_seat.state where reference = 'NF-SE000001'$$,
                  $$values (true, 100000, 50000, interval '7 hours')$$,
                  'the weekend terms apply, and the held time keeps its extra hour');

-- 5. Equipment stays allowed in the main dining area (user, 25 Nov 2026) ---------------------------------------------
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000100a","role":"authenticated"}';
select is(test_seat.edit('NF-SE000005', '{"equipment_slug": "s10-mic"}'), 'pending', 'equipment in the main dining area');
select is(test_seat.edit('NF-SE000005', '{"room_slug": "s10-room"}'), 'pending', 'moving into a room keeps the equipment');

-- 6. Direct table writes cannot bypass the rules --------------------------------------------------------------------
select throws_ok($$select test_seat.direct($q$update app.preorders set room_id = (select id from app.rooms where slug = 's10-hall'),
                     seating_section = null where reference = 'NF-SE000003'$q$)$$, 'P0001', 'room_terms_mismatch',
                 'moving a booking into a room without its terms is refused');
select throws_ok($$select test_seat.direct($q$update app.preorders set room_id = r.id, is_weekend_rate = false,
                     min_spend_sen = r.min_spend_weekday_sen, deposit_sen = r.deposit_weekday_sen, seating_section = null
                     from app.rooms as r where r.slug = 's10-hall' and reference = 'NF-SE000003'$q$)$$,
                 'P0001', 'room_booking_mismatch', 'a booking moved into a room without a room row is refused at commit');
select throws_ok($$select test_seat.direct($q$update app.preorders set min_spend_sen = 1 where reference = 'NF-SE000002'$q$)$$,
                 'P0001', 'room_terms_mismatch', 'room terms cannot be set by hand to other amounts');
select throws_ok($$select test_seat.direct($q$update app.preorders set seating_section = 'X' where reference = 'NF-SE000002'$q$)$$,
                 'P0001', 'section_not_for_rooms', 'a room booking cannot get a section');
select throws_ok($$select test_seat.direct($q$update app.preorders set room_id = null, is_weekend_rate = null,
                     min_spend_sen = null, deposit_sen = null where reference = 'NF-SE000002'$q$)$$,
                 'P0001', 'section_required', 'a confirmed booking cannot leave its room without a section');
select throws_ok($$select test_seat.direct($q$update app.preorders set room_id = (select id from app.rooms where slug = 's10-closed'),
                     min_spend_sen = 50000 where reference = 'NF-SE000001'$q$)$$,
                 'P0001', 'room_booking_not_open', 'a closed room cannot be set by hand');
select throws_ok($$select test_seat.direct($q$delete from app.room_bookings
                     where preorder_id = (select id from app.preorders where reference = 'NF-SE000002')$q$)$$,
                 'P0001', 'room_booking_mismatch', 'a room booking cannot lose its room row');
select throws_ok($$select test_seat.direct($q$insert into app.room_bookings (preorder_id, room_id, blocked_during, is_active)
                     select p.id, r.id, private.room_block(p.starts_at, 3, 0, 180), false
                       from app.preorders as p, app.rooms as r where p.reference = 'NF-SE000003' and r.slug = 's10-hall'$q$)$$,
                 '42501', null, 'a room row for a main dining booking is refused');
select throws_ok($$select test_seat.direct($q$update app.room_bookings
                     set blocked_during = tstzrange(lower(blocked_during), lower(blocked_during) + interval '2 hours', '[)')
                     where preorder_id = (select id from app.preorders where reference = 'NF-SE000002')$q$)$$,
                 'P0001', 'room_booking_mismatch', 'a held time cannot be shortened by hand');
select throws_ok($$select test_seat.direct($q$update app.preorder_extras set quantity = 7, line_total_sen = unit_price_sen * 7
                     where preorder_id = (select id from app.preorders where reference = 'NF-SE000001')$q$)$$,
                 '42501', null, 'extra hours over the maximum are refused by the policy');
select throws_ok($$select test_seat.direct($q$update app.preorder_extras set unit_price_sen = 1
                     where preorder_id = (select id from app.preorders where reference = 'NF-SE000001')$q$)$$,
                 '42501', null, 'an extra''s price cannot be changed');
select throws_ok($$select test_seat.direct($q$insert into app.preorder_extras (preorder_id, outlet_id, extra_id, extra_name,
                     quantity, unit_price_sen, line_total_sen)
                     select p.id, p.outlet_id, x.id, x.name, 1, x.unit_price_sen, x.unit_price_sen
                       from app.preorders as p join app.extras as x on x.slug = 's10-hour' where p.reference = 'NF-SE000003'$q$)$$,
                 '42501', null, 'extra hours cannot be added by hand to a main dining booking');
select throws_ok($$select test_seat.direct($q$insert into app.preorder_extras (preorder_id, outlet_id, extra_id, extra_name,
                     quantity, unit_price_sen, line_total_sen)
                     select p.id, p.outlet_id, x.id, x.name, 1, 1, 1
                       from app.preorders as p join app.extras as x on x.slug = 's10-hour' where p.reference = 'NF-SE000002'$q$)$$,
                 '42501', null, 'extra hours cannot be added by hand below the listed price');
select throws_ok($$select test_seat.direct($q$update app.preorder_extras set quantity = 3, line_total_sen = unit_price_sen * 3
                     where preorder_id = (select id from app.preorders where reference = 'NF-SE000001')$q$)$$,
                 'P0001', null, 'changing extra hours by hand without the totals and held time is refused at commit');
reset role;

select * from finish();
rollback;
