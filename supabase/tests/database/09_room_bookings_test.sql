-- Step 3 (BACKEND.md 4.2, 5.5, 7; BE-036): event room bookings.
-- Website requests run as app_submitter; staff calls as authenticated with JWT claims; postgres only creates test rows,
-- reads back what the roles may not see, and runs the end-of-transaction checks between parts.
-- Rules under test (user, 26 Nov 2026): a pending request holds nothing; confirming holds start + included hours +
-- extra hours + the cleanup gap; an overlapping confirm is refused (room_unavailable); back-to-back is fine;
-- cancelling frees the time; one equipment option; extra hours up to the listed maximum.
-- Not tested here: two confirms at the same moment from two sessions (one pgTAP transaction cannot do that); see
-- tools/test-room-confirm-concurrency.sh (BE-037), which runs them in two real sessions.
-- All rows are invented and rolled back.
begin;
select plan(44);
-- Small invented totals in RM500 rooms: the strict minimum spend (BE-044, tested in 13_min_spend_test.sql) is
-- switched off for this file only; the rollback restores it.
alter table app.preorders disable trigger preorders_check_min_spend;

-- Test-only scaffolding ---------------------------------------------------------------------------------------------
grant usage on schema extensions to app_submitter;
grant execute on all functions in schema extensions to app_submitter;
grant app_submitter to postgres with inherit false, set true;

insert into app.menu_imports (brand, source_label, menu_as_of_date, item_count)
values ('nifayyi', 'pgTAP 09', date '2026-11-26', 1);
insert into app.outlets (slug, brand, name, accepts_preorders) values ('r9-outlet', 'nifayyi', 'Room Test', true);
insert into app.rooms (outlet_id, slug, name, kind, capacity, max_guests_on_request, min_guests, included_hours,
                       accepts_equipment, min_spend_weekday_sen, min_spend_weekend_sen, deposit_weekday_sen,
                       deposit_weekend_sen, turnaround_minutes)
select o.id, v.slug, v.name, v.kind, v.capacity, null, v.min_guests, 3, true, 50000, 100000, 30000, 50000, v.gap
  from (values ('r9-room', 'Test Private Room', 'private', 25, 15, 180),
               ('r9-hall', 'Test Dining Hall', 'hall', 60, 40, 180),
               ('r9-closed', 'Test Closed Room', 'private', 25, 15, null))
         as v (slug, name, kind, capacity, min_guests, gap)
  cross join app.outlets as o where o.slug = 'r9-outlet';
insert into app.extras (outlet_id, slug, name, kind, unit_price_sen, max_quantity)
select o.id, v.slug, v.name, v.kind, v.price, v.max
  from (values ('r9-mic', 'Test mics', 'equipment', 5000, 1), ('r9-projector', 'Test projector', 'equipment', 10000, 1),
               ('r9-hour', 'Extra hour', 'extra_hour', 10000, 6)) as v (slug, name, kind, price, max)
  cross join app.outlets as o where o.slug = 'r9-outlet';
insert into app.menu_items (outlet_id, slug, zeoniq_code, name, category, price_sen, is_available, is_verified,
                            menu_import_id)
select o.id, 'r9-dish', 'R901', 'Room Test Dish', 'Test', 1000, true, true, m.id
  from app.outlets as o join app.menu_imports as m on m.source_label = 'pgTAP 09' where o.slug = 'r9-outlet';

insert into auth.users (id, email, aud, role)
values ('00000000-0000-0000-0000-00000000090a', 'room-a@staff.test.invalid', 'authenticated', 'authenticated'),
       ('00000000-0000-0000-0000-00000000090f', 'room-nobody@staff.test.invalid', 'authenticated', 'authenticated');
insert into app.staff_members (user_id, username, display_name, role, outlet_id, is_active)
select '00000000-0000-0000-0000-00000000090a'::uuid, 'room-a', 'Room A', 'staff', id, true
  from app.outlets where slug = 'r9-outlet';

create schema test_room;
grant usage on schema test_room to app_submitter, authenticated;
-- A website request as the Edge Function passes it: 2 x RM10 of food, plus the given room, time and extras.
-- The total is worked out here the same way (6% SST and 6% service charge on food + extras) unless given.
create function test_room.basket(p_room text, p_extras jsonb default '[]', p_date text default '2026-12-24',
                                 p_time text default '19:30', p_guests integer default 20, p_total bigint default null)
returns jsonb language sql as $$
  select jsonb_build_object(
    'outlet_slug', 'r9-outlet', 'room_slug', p_room, 'visit_date', p_date, 'arrival_time', p_time,
    'guest_count', p_guests, 'contact_name', 'Test Person', 'contact_phone', '+60123456789', 'notes', '',
    'items', jsonb_build_array(jsonb_build_object('menu_item_slug', 'r9-dish', 'quantity', 2, 'unit_price_sen', 1000,
                                                  'choices', '{}'::jsonb, 'selection_summary', '[]'::jsonb, 'note', null)),
    'extras', p_extras,
    'total_sen', coalesce(p_total, (
      select (2000 + x) + 2 * (((2000 + x) * 600 + 5000) / 10000)
        from (select coalesce(sum(e.unit_price_sen * (l.value ->> 'quantity')::int), 0) as x
                from jsonb_array_elements(p_extras) as l
                left join app.extras as e on e.slug = l.value ->> 'extra_slug') as s)))
$$;
create function test_room.submit(p_reference text, p_preorder jsonb)
returns text language sql as $$
  select s.reference from private.submit_preorder(
    'nifayyi', gen_random_uuid(), repeat('a', 64), (select price_version from app.outlets where slug = 'r9-outlet'),
    p_reference, md5(random()::text), 10, 600, 600, p_preorder::text) as s
$$;
-- A direct table write followed by the end-of-transaction checks, so a refusal undoes the write.
create function test_room.direct(p_sql text)
returns void language plpgsql as $$
begin
  execute p_sql;
  set constraints all immediate;
  set constraints all deferred;
end;
$$;
grant execute on all functions in schema test_room to app_submitter, authenticated;
-- Room rows, read as postgres.
create view test_room.held as
select p.reference, b.is_active, b.blocked_during from app.room_bookings as b join app.preorders as p on p.id = b.preorder_id;

-- 1. Website requests (app_submitter) ---------------------------------------------------------------------------------
set local role app_submitter;
-- Microphones RM50 + 2 extra hours RM200 = RM250 of extras; base 2000 + 25000 = 27000; 6% + 6% = 1620 each.
select is(test_room.submit('NF-R9000001', test_room.basket('r9-room',
            '[{"extra_slug": "r9-mic", "quantity": 1}, {"extra_slug": "r9-hour", "quantity": 2}]')),
          'NF-R9000001', 'a room request with equipment and extra hours is saved');
select is(test_room.submit('NF-R9000002', test_room.basket('r9-room', p_date => '2026-12-26')),
          'NF-R9000002', 'a weekend room request is saved');
-- Overlaps NF-R9000001, but pending requests hold nothing, so it is accepted.
select is(test_room.submit('NF-R9000003', test_room.basket('r9-room', p_time => '20:00')),
          'NF-R9000003', 'an overlapping request is accepted while the first is only pending');
-- Dining Hall: 12:00 and 18:00 (exactly 3 h + 3 h gap later), and one at 17:59 that overlaps the noon booking's gap.
select is(test_room.submit('NF-R9000004', test_room.basket('r9-hall', p_time => '12:00', p_guests => 20)),
          'NF-R9000004', 'the Dining Hall takes a group below its recommended 40 (user, 23 Nov 2026)');
select is(test_room.submit('NF-R9000005', test_room.basket('r9-hall', p_time => '18:00', p_guests => 40)),
          'NF-R9000005', 'a second Dining Hall request on the same day is saved');
select is(test_room.submit('NF-R9000006', test_room.basket('r9-hall', p_time => '17:59', p_guests => 40)),
          'NF-R9000006', 'a third Dining Hall request is saved');
select is(test_room.submit('NF-R9000007', test_room.basket('r9-room', p_date => '2026-12-30')),
          'NF-R9000007', 'a request on a free day is saved');

select throws_ok($$select test_room.submit('NF-R9000010', test_room.basket('r9-room',
                     '[{"extra_slug": "r9-mic", "quantity": 1}, {"extra_slug": "r9-projector", "quantity": 1}]'))$$,
                 'P0001', 'validation_failed', 'two equipment options are refused (one per booking)');
select throws_ok($$select test_room.submit('NF-R9000011', test_room.basket('r9-room',
                     '[{"extra_slug": "r9-hour", "quantity": 1}, {"extra_slug": "r9-hour", "quantity": 1}]'))$$,
                 'P0001', 'validation_failed', 'the same extra twice is refused');
select throws_ok($$select test_room.submit('NF-R9000012', test_room.basket('r9-room', '[{"extra_slug": "r9-hour", "quantity": 7}]'))$$,
                 'P0001', 'validation_failed', '7 extra hours are refused (6 at most)');
select throws_ok($$select test_room.submit('NF-R9000013', test_room.basket('r9-room', '[{"extra_slug": "r9-none", "quantity": 1}]'))$$,
                 'P0001', 'validation_failed', 'an unknown extra is refused');
select throws_ok($$select test_room.submit('NF-R9000014', test_room.basket('r9-room', '[{"extra_slug": "r9-mic", "quantity": 1}]', p_total => 2240))$$,
                 'P0001', 'price_changed', 'a total that leaves out the extras is refused');
select throws_ok($$select test_room.submit('NF-R9000015', test_room.basket(null, '[{"extra_slug": "r9-mic", "quantity": 1}]'))$$,
                 'P0001', 'validation_failed', 'extras without a room are refused');
select throws_ok($$select test_room.submit('NF-R9000016', test_room.basket('r9-closed'))$$,
                 'P0001', 'room_booking_not_open', 'a room without a cleanup gap stays closed');
select throws_ok($$select test_room.submit('NF-R9000017', test_room.basket('r9-nowhere'))$$,
                 'P0001', 'validation_failed', 'an unknown room is refused');
select throws_ok($$insert into app.room_bookings (preorder_id, room_id, blocked_during, is_active)
                   values (1, 1, tstzrange(now(), now() + interval '1 hour'), true)$$,
                 '42501', null, 'the website role cannot write a held room row');
reset role;
select lives_ok($$set constraints all immediate$$, 'the saved requests pass the room-row check');
set constraints all deferred;

-- What was stored (as postgres) ---------------------------------------------------------------------------------------
select results_eq($$select status, extras_sen, total_sen, is_weekend_rate, min_spend_sen, deposit_sen
                      from app.preorders where reference = 'NF-R9000001'$$,
                  $$values ('pending'::text, 25000, 30240, false, 50000, 30000)$$,
                  'the request is pending, with extras priced from the database and weekday terms');
select results_eq($$select x.slug, e.quantity, e.line_total_sen from app.preorder_extras as e
                      join app.extras as x on x.id = e.extra_id
                      join app.preorders as p on p.id = e.preorder_id where p.reference = 'NF-R9000001' order by x.slug$$,
                  $$values ('r9-hour'::text, 2, 20000), ('r9-mic', 1, 5000)$$, 'both extras are stored');
select results_eq($$select is_weekend_rate, min_spend_sen, deposit_sen from app.preorders where reference = 'NF-R9000002'$$,
                  $$values (true, 100000, 50000)$$, 'Saturday uses the weekend terms');
select results_eq($$select is_active, blocked_during from test_room.held where reference = 'NF-R9000001'$$,
                  $$values (false, tstzrange('2026-12-24 19:30+08', '2026-12-25 03:30+08', '[)'))$$,
                  'the room row is inactive and covers 3 h + 2 extra hours + the 3 h gap');

-- 2. Staff confirm and cancel -----------------------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000090a","role":"authenticated"}';
select results_eq($$select status from api.staff_confirm_preorder('NF-R9000001')$$, $$values ('confirmed'::text)$$,
                  'staff confirm the first request');
select throws_ok($$select * from api.staff_confirm_preorder('NF-R9000003')$$, 'P0001', 'room_unavailable',
                 'an overlapping confirm is refused');
select is((select status from api.staff_preorders where reference = 'NF-R9000003'), 'pending',
          'the refused booking stays pending');
select results_eq($$select status from api.staff_confirm_preorder('NF-R9000004')$$, $$values ('confirmed'::text)$$,
                  'the noon Dining Hall booking is confirmed');
select results_eq($$select status from api.staff_confirm_preorder('NF-R9000005')$$, $$values ('confirmed'::text)$$,
                  'a booking starting exactly when the gap ends is confirmed too (noon and evening on one day)');
select throws_ok($$select * from api.staff_confirm_preorder('NF-R9000006')$$, 'P0001', 'room_unavailable',
                 'a booking one minute inside the gap is refused');
select results_eq($$select status from api.staff_confirm_preorder('NF-R9000002')$$, $$values ('confirmed'::text)$$,
                  'another day is free');
select results_eq($$select status from api.staff_cancel_preorder('NF-R9000001', 'Customer changed plans')$$,
                  $$values ('cancelled'::text)$$, 'staff cancel the confirmed booking');
select results_eq($$select status from api.staff_confirm_preorder('NF-R9000003')$$, $$values ('confirmed'::text)$$,
                  'the cancelled booking''s time is free again');
select results_eq($$select action from api.staff_preorder_changes where reference = 'NF-R9000001' order by change_id$$,
                  $$values ('confirm'::text), ('cancel')$$, 'confirm and cancel are logged');
reset role;
select lives_ok($$set constraints all immediate$$, 'status and room rows agree after confirm and cancel');
set constraints all deferred;
select results_eq($$select reference, is_active from test_room.held where reference like 'NF-R900000_' order by reference$$,
                  $$values ('NF-R9000001'::text, false), ('NF-R9000002', true), ('NF-R9000003', true),
                           ('NF-R9000004', true), ('NF-R9000005', true), ('NF-R9000006', false), ('NF-R9000007', false)$$,
                  'held rows: only confirmed bookings hold their room');

-- 3. Moving a booking's time (staff edit writes starts_at; the held time follows) -------------------------------------
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000090a","role":"authenticated"}';
select throws_ok($$select test_room.direct($q$update app.preorders set arrival_time = '14:00',
                     starts_at = timestamptz '2026-12-24 14:00+08' where reference = 'NF-R9000005'$q$)$$,
                 'P0001', 'room_unavailable', 'moving a confirmed booking onto another one is refused');
select lives_ok($$select test_room.direct($q$update app.preorders set arrival_time = '18:30',
                     starts_at = timestamptz '2026-12-24 18:30+08' where reference = 'NF-R9000005'$q$)$$,
                'moving it to a free time works');
select is((select blocked_during from app.room_bookings as b join app.preorders as p on p.id = b.preorder_id
            where p.reference = 'NF-R9000005'),
          tstzrange('2026-12-24 18:30+08', '2026-12-25 00:30+08', '[)'), 'the held time moved with it, same length');

-- 4. Backstops --------------------------------------------------------------------------------------------------------
select throws_ok($$select test_room.direct($q$update app.room_bookings set is_active = false
                     where preorder_id = (select id from app.preorders where reference = 'NF-R9000004')$q$)$$,
                 'P0001', 'room_booking_mismatch', 'a confirmed booking cannot quietly release its room');
select throws_ok($$select test_room.direct($q$update app.room_bookings set is_active = true
                     where preorder_id = (select id from app.preorders where reference = 'NF-R9000007')$q$)$$,
                 'P0001', 'room_booking_mismatch', 'a pending booking cannot quietly hold a room');
select throws_ok($$select test_room.direct($q$update app.room_bookings
                     set blocked_during = tstzrange(timestamptz '2026-12-24 15:00+08', timestamptz '2026-12-24 16:00+08')
                     where preorder_id = (select id from app.preorders where reference = 'NF-R9000004')$q$)$$,
                 'P0001', 'room_booking_mismatch', 'a held time that does not start at the booking is refused');
select throws_ok($$select test_room.direct($q$update app.room_bookings
                     set blocked_during = tstzrange(timestamptz '2026-12-24 12:00+08', timestamptz '2026-12-26 12:00+08')
                     where preorder_id = (select id from app.preorders where reference = 'NF-R9000004')$q$)$$,
                 '23514', null, 'a held time over 24 hours is refused');
select throws_ok($$insert into app.room_bookings (preorder_id, room_id, blocked_during)
                   values (1, 1, tstzrange(now(), now() + interval '1 hour'))$$,
                 '42501', null, 'staff cannot insert a room row for a booking in another room (policy, BE-037)');

reset role; -- as owner, past the staff insert policy, to show the index itself refuses it
select throws_ok($$insert into app.preorder_extras (preorder_id, outlet_id, extra_id, extra_name, quantity, unit_price_sen, line_total_sen)
                   select p.id, p.outlet_id, x.id, x.name, 1, x.unit_price_sen, x.unit_price_sen
                     from app.preorders as p join app.extras as x on x.outlet_id = p.outlet_id and x.slug = 'r9-projector'
                    where p.reference = 'NF-R9000001'$$,
                 '23505', null, 'the database refuses a second equipment option on one booking');
select is((select count(*)::int from app.preorder_extras where is_equipment), 1,
          'only the microphones row is marked as equipment');
set local role authenticated;

-- Another account with no staff row sees no room rows.
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000090f","role":"authenticated"}';
select is((select count(*)::int from app.room_bookings), 0, 'a signed-in user without a staff row sees no room rows');
reset role;

select * from finish();
rollback;
