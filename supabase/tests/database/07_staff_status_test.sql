-- Step 2b (BACKEND.md 7.1, BE-033): staff confirm, cancel, complete and set the section only through the four api
-- functions, only on their own outlet's bookings, only along the 4.2 transitions, and every change is logged.
-- Statements under test run as the real role (`set local role authenticated` with JWT claims, or anon).
-- All rows are invented and rolled back.
begin;
select plan(62);

-- Test data, as postgres -----------------------------------------------------------------------------------------
insert into app.outlets (slug, brand, name, accepts_preorders)
values ('status-test-a', 'nifayyi', 'Status Test A', true), ('status-test-b', 'nifayyi', 'Status Test B', true);
insert into app.rooms (outlet_id, slug, name, kind, capacity, min_guests, included_hours, accepts_equipment,
                       deposit_weekday_sen, deposit_weekend_sen)
select id, 'status-test-room', 'Test Room', 'private', 25, 15, 4, true, 0, 0 from app.outlets where slug = 'status-test-a';

-- Malaysia "today" and a date five days ahead.
create temporary table test_dates as
select (now() at time zone 'Asia/Kuala_Lumpur')::date as today,
       (now() at time zone 'Asia/Kuala_Lumpur')::date + 5 as later;
grant select on test_dates to authenticated;

-- Outlet A: NF-1 and NF-2 main dining later, NF-3 main dining today, NF-4 a room booking. Outlet B: NF-5.
insert into app.preorders (reference, brand, outlet_id, room_id, is_weekend_rate, deposit_sen, visit_date, arrival_time,
                           starts_at, guest_count, contact_name, contact_phone, status, subtotal_sen, extras_sen,
                           sst_sen, service_charge_sen, total_sen, sst_rate_bp, service_charge_rate_bp, price_version)
select v.ref, 'nifayyi', o.id, r.id, case when v.room then false end, case when v.room then 0 end,
       case when v.today then d.today else d.later end, time '19:00',
       ((case when v.today then d.today else d.later end) + time '19:00') at time zone 'Asia/Kuala_Lumpur', 15,
       'Test Customer', '+60123456789', 'pending', 1000, 0, 60, 60, 1120, 600, 600, o.price_version
  from (values ('NF-11111111', 'status-test-a', false, false), ('NF-22222222', 'status-test-a', false, false),
               ('NF-33333333', 'status-test-a', true, false), ('NF-44444444', 'status-test-a', false, true),
               ('NF-55555555', 'status-test-b', false, false),
               ('NF-66666666', 'status-test-a', false, false)) as v (ref, slug, today, room)
  join app.outlets as o on o.slug = v.slug
  left join app.rooms as r on v.room and r.outlet_id = o.id
 cross join test_dates as d;

-- Step 3 (BE-036): a room booking always has its room row (inactive while pending), as the website function writes it.
insert into app.room_bookings (preorder_id, room_id, blocked_during, is_active)
select p.id, p.room_id, tstzrange(p.starts_at, p.starts_at + interval '7 hours', '[)'), p.status in ('confirmed', 'completed')
  from app.preorders as p
 where p.room_id is not null
   and not exists (select 1 from app.room_bookings as b where b.preorder_id = p.id);

insert into auth.users (id, email, aud, role)
values ('00000000-0000-0000-0000-00000000020a', 'status-a@staff.test.invalid', 'authenticated', 'authenticated'),
       ('00000000-0000-0000-0000-0000000002ad', 'status-admin@staff.test.invalid', 'authenticated', 'authenticated'),
       ('00000000-0000-0000-0000-0000000002a0', 'status-old@staff.test.invalid', 'authenticated', 'authenticated'),
       ('00000000-0000-0000-0000-00000000020f', 'status-nobody@staff.test.invalid', 'authenticated', 'authenticated');
insert into app.staff_members (user_id, username, display_name, role, outlet_id, is_active)
select '00000000-0000-0000-0000-00000000020a'::uuid, 'status-a', 'Status A', 'staff', id, true from app.outlets where slug = 'status-test-a'
union all
select '00000000-0000-0000-0000-0000000002a0'::uuid, 'status-old', 'Status old', 'staff', id, false from app.outlets where slug = 'status-test-a'
union all
select '00000000-0000-0000-0000-0000000002ad'::uuid, 'status-admin', 'Status admin', 'admin', null, true;
-- Run the end-of-transaction checks for the test data now, as postgres, so they do not fire later under a staff
-- account that cannot see every test row (BE-036).
set constraints all immediate;
set constraints all deferred;

-- Privileges (S22) ---------------------------------------------------------------------------------------------------
select ok(not has_function_privilege('anon', f, 'execute') and has_function_privilege('authenticated', f, 'execute'),
          format('%s: authenticated may call it, anon may not', f))
  from unnest(array['api.staff_confirm_preorder(text, text)', 'api.staff_cancel_preorder(text, text)',
                    'api.staff_complete_preorder(text)', 'api.staff_set_section(text, text)']) as f;

set local role anon;
select throws_ok($$select * from api.staff_confirm_preorder('NF-11111111', 'B')$$, '42501', null, 'anon cannot confirm');
select throws_ok($$select * from api.staff_cancel_preorder('NF-11111111', 'x')$$, '42501', null, 'anon cannot cancel');
reset role;

-- No staff row, and an inactive staff row ---------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000020f","role":"authenticated"}';
select throws_ok($$select * from api.staff_confirm_preorder('NF-11111111', 'B')$$, 'P0001', 'not_staff',
                 'a signed-in user with no staff row cannot confirm');
select throws_ok($$select * from api.staff_cancel_preorder('NF-11111111', 'x')$$, 'P0001', 'not_staff',
                 'a signed-in user with no staff row cannot cancel');
reset role;
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000002a0","role":"authenticated"}';
select throws_ok($$select * from api.staff_confirm_preorder('NF-11111111', 'B')$$, 'P0001', 'not_staff',
                 'an inactive account cannot confirm');
select throws_ok($$select * from api.staff_set_section('NF-11111111', 'B')$$, 'P0001', 'not_staff',
                 'an inactive account cannot set a section');
select throws_ok($$select * from api.staff_complete_preorder('NF-33333333')$$, 'P0001', 'not_staff',
                 'an inactive account cannot complete');
reset role;

-- Outlet A staff ------------------------------------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000020a","role":"authenticated"}';

-- Confirm: a main dining booking needs a section.
select throws_ok($$select * from api.staff_confirm_preorder('NF-11111111')$$, 'P0001', 'section_required',
                 'confirm without a section is refused');
select throws_ok($$select * from api.staff_confirm_preorder('NF-11111111', '   ')$$, 'P0001', 'section_required',
                 'confirm with a blank section is refused');
select throws_ok(format('select * from api.staff_confirm_preorder(%L, %L)', 'NF-11111111', repeat('x', 61)),
                 'P0001', 'section_too_long', 'a 61-character section is refused');
select results_eq($$select * from api.staff_confirm_preorder('NF-11111111', ' B ')$$,
                  $$values ('NF-11111111'::text, 'confirmed'::text, 'B'::text)$$,
                  'pending -> confirmed with a section, trimmed');
select is((select confirmed_at is not null from api.staff_preorders where reference = 'NF-11111111'), true,
          'confirm sets confirmed_at');
select is((select seating_section from api.staff_preorders where reference = 'NF-11111111'), 'B',
          'the section shows in the bookings view');
select throws_ok($$select * from api.staff_confirm_preorder('NF-11111111', 'B')$$, 'P0001', 'status_not_allowed',
                 'confirmed -> confirmed is refused');
select throws_ok($$select * from api.staff_complete_preorder('NF-11111111')$$, 'P0001', 'too_early_to_complete',
                 'complete before the visit date is refused');

-- Set section on a confirmed booking; a blank one is refused; the same value writes nothing.
select results_eq($$select * from api.staff_set_section('NF-11111111', 'C3-C5')$$,
                  $$values ('NF-11111111'::text, 'confirmed'::text, 'C3-C5'::text)$$, 'section changed on a confirmed booking');
select throws_ok($$select * from api.staff_set_section('NF-11111111', '')$$, 'P0001', 'section_required',
                 'a section cannot be removed');
select lives_ok($$select * from api.staff_set_section('NF-11111111', 'C3-C5')$$, 'saving the same section is fine');

-- Cancel: needs a reason of 1 to 200 characters.
select throws_ok($$select * from api.staff_cancel_preorder('NF-11111111', null)$$, 'P0001', 'reason_required',
                 'cancel without a reason is refused');
select throws_ok($$select * from api.staff_cancel_preorder('NF-11111111', '  ')$$, 'P0001', 'reason_required',
                 'cancel with a blank reason is refused');
select throws_ok(format('select * from api.staff_cancel_preorder(%L, %L)', 'NF-11111111', repeat('x', 201)),
                 'P0001', 'reason_too_long', 'a 201-character reason is refused');
select results_eq($$select * from api.staff_cancel_preorder('NF-11111111', 'Customer asked on WhatsApp')$$,
                  $$values ('NF-11111111'::text, 'cancelled'::text, 'C3-C5'::text)$$, 'confirmed -> cancelled');
select results_eq($$select cancelled_by, cancel_reason, cancelled_at is not null from api.staff_preorders where reference = 'NF-11111111'$$,
                  $$values ('staff'::text, 'Customer asked on WhatsApp'::text, true)$$, 'cancel records staff, the reason and the time');

-- cancelled is final.
select throws_ok($$select * from api.staff_cancel_preorder('NF-11111111', 'again')$$, 'P0001', 'status_not_allowed',
                 'cancelled -> cancelled is refused');
select throws_ok($$select * from api.staff_confirm_preorder('NF-11111111', 'B')$$, 'P0001', 'status_not_allowed',
                 'cancelled -> confirmed is refused');
select throws_ok($$select * from api.staff_complete_preorder('NF-11111111')$$, 'P0001', 'status_not_allowed',
                 'cancelled -> completed is refused');
select throws_ok($$select * from api.staff_set_section('NF-11111111', 'D')$$, 'P0001', 'status_not_allowed',
                 'a cancelled booking''s section cannot change');

-- pending -> completed is refused; pending -> cancelled works.
select throws_ok($$select * from api.staff_complete_preorder('NF-22222222')$$, 'P0001', 'status_not_allowed',
                 'pending -> completed is refused');
select results_eq($$select status from api.staff_cancel_preorder('NF-22222222', 'Double booking')$$,
                  $$values ('cancelled'::text)$$, 'pending -> cancelled');

-- Today's booking: section saved first, then confirm with no section uses it, then complete.
select results_eq($$select * from api.staff_set_section('NF-33333333', 'S')$$,
                  $$values ('NF-33333333'::text, 'pending'::text, 'S'::text)$$, 'section saved on a pending booking');
select results_eq($$select status, seating_section from api.staff_confirm_preorder('NF-33333333')$$,
                  $$values ('confirmed'::text, 'S'::text)$$, 'confirm uses the section already saved');
select results_eq($$select status from api.staff_complete_preorder('NF-33333333')$$,
                  $$values ('completed'::text)$$, 'confirmed -> completed on the visit date');
select is((select completed_at is not null from api.staff_preorders where reference = 'NF-33333333'), true,
          'complete sets completed_at');
select throws_ok($$select * from api.staff_cancel_preorder('NF-33333333', 'late')$$, 'P0001', 'status_not_allowed',
                 'completed -> cancelled is refused');
select throws_ok($$select * from api.staff_complete_preorder('NF-33333333')$$, 'P0001', 'status_not_allowed',
                 'completed -> completed is refused');

-- Room booking (step 3, BE-036): it takes no section; confirming holds the room, cancelling frees it.
select throws_ok($$select * from api.staff_confirm_preorder('NF-44444444', 'B')$$, 'P0001', 'section_not_for_rooms',
                 'a room booking cannot be given a section when confirmed');
select throws_ok($$select * from api.staff_set_section('NF-44444444', 'B')$$, 'P0001', 'section_not_for_rooms',
                 'a room booking has no section');
select results_eq($$select status, seating_section from api.staff_confirm_preorder('NF-44444444')$$,
                  $$values ('confirmed'::text, null::text)$$, 'a pending room booking can be confirmed without a section');
select is((select b.is_active from app.room_bookings as b join app.preorders as p on p.id = b.preorder_id
            where p.reference = 'NF-44444444'), true, 'confirming holds the room');
select results_eq($$select status, seating_section from api.staff_cancel_preorder('NF-44444444', 'Room closed')$$,
                  $$values ('cancelled'::text, null::text)$$, 'a confirmed room booking can be cancelled');
select is((select b.is_active from app.room_bookings as b join app.preorders as p on p.id = b.preorder_id
            where p.reference = 'NF-44444444'), false, 'cancelling frees the room');

-- Another outlet's booking, and an unknown reference, look the same: not found.
select throws_ok($$select * from api.staff_confirm_preorder('NF-55555555', 'B')$$, 'P0001', 'not_found',
                 'outlet A staff cannot confirm outlet B''s booking');
select throws_ok($$select * from api.staff_cancel_preorder('NF-55555555', 'x')$$, 'P0001', 'not_found',
                 'outlet A staff cannot cancel outlet B''s booking');
select throws_ok($$select * from api.staff_set_section('NF-55555555', 'B')$$, 'P0001', 'not_found',
                 'outlet A staff cannot set outlet B''s section');
select throws_ok($$select * from api.staff_confirm_preorder('NF-ZZZZZZZZ', 'B')$$, 'P0001', 'not_found',
                 'an unknown reference is not found');

-- The activity log: one row per change, with who, what and the details.
select results_eq(
  $$select action, from_status, to_status, details, changed_by_username from api.staff_preorder_changes
     where reference = 'NF-11111111' order by change_id$$,
  $$values ('confirm'::text, 'pending'::text, 'confirmed'::text, '{"section": "B"}'::jsonb, 'status-a'::text),
           ('set_section', 'confirmed', 'confirmed', '{"section": "C3-C5", "previous_section": "B"}'::jsonb, 'status-a'),
           ('cancel', 'confirmed', 'cancelled', '{"reason": "Customer asked on WhatsApp"}'::jsonb, 'status-a')$$,
  'NF-11111111 has one log row per change (refused calls and the unchanged section write none)');
select results_eq($$select action from api.staff_preorder_changes where reference = 'NF-33333333' order by change_id$$,
                  $$values ('set_section'::text), ('confirm'), ('complete')$$, 'NF-33333333 log rows');
select is((select count(*)::int from api.staff_preorder_changes where reference in ('NF-22222222', 'NF-44444444')), 3,
          'each confirm and cancel writes a log row (NF-2 cancelled; NF-4 confirmed then cancelled)');
select is((select count(*)::int from app.preorder_changes as c join app.preorders as p on p.id = c.preorder_id
            where p.reference = 'NF-55555555'), 0, 'nothing was written for outlet B''s booking');

-- No way around the functions.
select throws_ok($$insert into app.preorder_changes (preorder_id, outlet_id, changed_by, changed_by_username, action,
                                                     from_status, to_status)
                   select id, outlet_id, '00000000-0000-0000-0000-0000000002ad', 'status-admin', 'confirm', 'pending', 'confirmed'
                     from app.preorders where reference = 'NF-11111111'$$,
                 '42501', null, 'staff cannot write a log row in another account''s name');
select throws_ok($$update app.preorders set status = 'pending' where reference = 'NF-11111111'$$,
                 'P0001', 'status_not_allowed', 'the table itself refuses cancelled -> pending');
-- Step 2c (BE-034) opens the totals to staff_edit_preorder; the charge rates and price version stay closed.
select throws_ok($$update app.preorders set sst_rate_bp = 0, price_version = 1 where reference = 'NF-11111111'$$,
                 '42501', null, 'staff cannot change the charge rates or price version');
select throws_ok($$delete from app.preorder_changes$$, '42501', null, 'staff cannot delete log rows');
-- The table's trigger keeps the confirm rule too, even without the functions.
select throws_ok($$update app.preorders set status = 'confirmed', confirmed_at = now() where reference = 'NF-66666666'$$,
                 'P0001', 'section_required', 'the table refuses a main dining confirm without a section');
reset role;

-- Admin: every outlet --------------------------------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000002ad","role":"authenticated"}';
select results_eq($$select * from api.staff_confirm_preorder('NF-55555555', 'A1')$$,
                  $$values ('NF-55555555'::text, 'confirmed'::text, 'A1'::text)$$, 'admin may confirm at any outlet');
select results_eq($$select changed_by_username from api.staff_preorder_changes where reference = 'NF-55555555'$$,
                  $$values ('status-admin'::text)$$, 'the log names the admin account');
reset role;

-- Outlet A staff cannot read outlet B's log.
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000020a","role":"authenticated"}';
select is((select count(*)::int from api.staff_preorder_changes where reference = 'NF-55555555'), 0,
          'outlet A staff cannot read outlet B''s log');
reset role;

-- Structure: every staff function runs as the caller, with a fixed search_path.
select is((select count(*)::int from pg_proc as p join pg_namespace as n on n.oid = p.pronamespace
            where n.nspname = 'api' and p.proname like 'staff\_%'
              and (p.prosecdef or not coalesce('search_path=""' = any (p.proconfig), false))), 0,
          'api staff functions are security invoker with search_path set to empty');

select * from finish();
rollback;
