-- Step 2a (BACKEND.md 7.1, S15): staff read their outlet's bookings, the admin reads every outlet, nobody else
-- reads anything, and nobody writes through the API. Statements under test run as the real role
-- (`set local role authenticated` with JWT claims, or anon). All rows are invented and rolled back.
begin;
select plan(27);

-- Test data, as postgres -----------------------------------------------------------------------------------------
insert into app.menu_imports (brand, source_label, menu_as_of_date, item_count)
values ('nifayyi', 'pgTAP staff test', date '2026-11-25', 2);
insert into app.outlets (slug, brand, name, accepts_preorders)
values ('staff-test-a', 'nifayyi', 'Staff Test A', true), ('staff-test-b', 'nifayyi', 'Staff Test B', true);
insert into app.menu_items (outlet_id, slug, name, category, price_sen, is_available, is_verified, menu_import_id)
select o.id, o.slug || '-dish', 'Test Dish', 'Test', 1000, true, true, m.id
  from app.outlets as o join app.menu_imports as m on m.source_label = 'pgTAP staff test'
 where o.slug in ('staff-test-a', 'staff-test-b');

-- One booking per outlet, each with one dish line.
insert into app.preorders (reference, brand, outlet_id, visit_date, arrival_time, starts_at, guest_count,
                           contact_name, contact_phone, status, subtotal_sen, extras_sen, sst_sen,
                           service_charge_sen, total_sen, sst_rate_bp, service_charge_rate_bp, price_version)
select ref, 'nifayyi', o.id, date '2026-12-01', time '19:00', timestamptz '2026-12-01 19:00+08', 15,
       'Test Customer', '+60123456789', 'pending', 1000, 0, 60, 60, 1120, 600, 600, o.price_version
  from (values ('NF-AAAAAAAA', 'staff-test-a'), ('NF-BBBBBBBB', 'staff-test-b')) as v (ref, slug)
  join app.outlets as o on o.slug = v.slug;
insert into app.preorder_items (preorder_id, outlet_id, menu_item_id, item_name, quantity, unit_price_sen, line_total_sen)
select p.id, p.outlet_id, m.id, 'Test Dish', 1, 1000, 1000
  from app.preorders as p join app.menu_items as m on m.outlet_id = p.outlet_id
 where p.reference in ('NF-AAAAAAAA', 'NF-BBBBBBBB');

-- Four users: outlet A staff, admin, an inactive outlet A account, and a signed-in user with no staff row.
insert into auth.users (id, email, aud, role)
values ('00000000-0000-0000-0000-00000000000a', 'staff-a@staff.test.invalid', 'authenticated', 'authenticated'),
       ('00000000-0000-0000-0000-0000000000ad', 'admin@staff.test.invalid', 'authenticated', 'authenticated'),
       ('00000000-0000-0000-0000-0000000000a0', 'old-a@staff.test.invalid', 'authenticated', 'authenticated'),
       ('00000000-0000-0000-0000-00000000000f', 'nobody@staff.test.invalid', 'authenticated', 'authenticated');
insert into app.staff_members (user_id, username, display_name, role, outlet_id, is_active)
select '00000000-0000-0000-0000-00000000000a'::uuid, 'test-a', 'Test A staff', 'staff', id, true from app.outlets where slug = 'staff-test-a'
union all
select '00000000-0000-0000-0000-0000000000a0'::uuid, 'old-a', 'Old A staff', 'staff', id, false from app.outlets where slug = 'staff-test-a'
union all
select '00000000-0000-0000-0000-0000000000ad'::uuid, 'test-admin', 'Test admin', 'admin', null, true;

-- Table rules -----------------------------------------------------------------------------------------------------
select throws_ok($$insert into app.staff_members (user_id, username, display_name, role, outlet_id)
                   values ('00000000-0000-0000-0000-00000000000f', 'bad', 'Bad', 'admin',
                           (select id from app.outlets where slug = 'staff-test-a'))$$,
                 '23514', null, 'an admin row cannot have an outlet');
select throws_ok($$insert into app.staff_members (user_id, username, display_name, role)
                   values ('00000000-0000-0000-0000-00000000000f', 'bad', 'Bad', 'staff')$$,
                 '23514', null, 'an outlet account must have an outlet');
select throws_ok($$insert into app.staff_members (user_id, username, display_name, role)
                   values ('00000000-0000-0000-0000-00000000000f', 'Bad Name', 'Bad', 'admin')$$,
                 '23514', null, 'usernames are lower-case letters, digits, - and _');

-- Outlet A staff ---------------------------------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
select results_eq($$select reference from api.staff_preorders where outlet_slug like 'staff-test-%' order by 1$$,
                  $$values ('NF-AAAAAAAA')$$, 'outlet A staff see only outlet A bookings');
select is((select count(*)::int from api.staff_preorders where reference = 'NF-BBBBBBBB'), 0,
          'outlet A staff cannot find outlet B''s booking by reference');
select results_eq($$select reference from api.staff_preorder_items where reference like 'NF-%' and menu_item_slug like 'staff-test-%'$$,
                  $$values ('NF-AAAAAAAA')$$, 'outlet A staff see only outlet A dish lines');
select results_eq($$select slug from api.staff_outlets$$, $$values ('staff-test-a')$$, 'outlet A staff see only outlet A');
select results_eq($$select username, role, outlet_slug from api.staff_me$$,
                  $$values ('test-a', 'staff', 'staff-test-a')$$, 'staff_me shows the account and its outlet');
select is((select count(*)::int from app.staff_members), 1, 'staff see only their own account row');
select throws_ok($$update api.staff_preorders set status = 'confirmed' where reference = 'NF-AAAAAAAA'$$,
                 '55000', null, 'staff cannot update through the view (the joined view is not writable)');
select throws_ok($$delete from api.staff_preorders where reference = 'NF-AAAAAAAA'$$,
                 '55000', null, 'staff cannot delete through the view (the joined view is not writable)');
-- Step 2b (BE-033) lets staff update the status columns and the section (07_*); step 2c (BE-034) the edit's columns,
-- totals included, used only by staff_edit_preorder (08_*). The rest stays closed, for example the charge rates.
select throws_ok($$update app.preorders set sst_rate_bp = 0 where reference = 'NF-AAAAAAAA'$$,
                 '42501', null, 'staff cannot update the bookings table''s other columns');
select throws_ok($$insert into app.staff_members (user_id, username, display_name, role)
                   values ('00000000-0000-0000-0000-00000000000f', 'sneaky', 'Sneaky', 'admin')$$,
                 '42501', null, 'staff cannot make themselves admin');
reset role;

-- Admin ------------------------------------------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000ad","role":"authenticated"}';
select results_eq($$select reference from api.staff_preorders where outlet_slug like 'staff-test-%' order by 1$$,
                  $$values ('NF-AAAAAAAA'), ('NF-BBBBBBBB')$$, 'admin sees every outlet''s bookings');
select results_eq($$select slug from api.staff_outlets where slug like 'staff-test-%' order by 1$$,
                  $$values ('staff-test-a'), ('staff-test-b')$$, 'admin sees every outlet');
select results_eq($$select username, role, outlet_slug from api.staff_me$$,
                  $$values ('test-admin', 'admin', null::text)$$, 'staff_me shows admin with no outlet');
reset role;

-- Inactive account, signed-in user with no staff row, and anon -----------------------------------------------------
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000000a0","role":"authenticated"}';
select is((select count(*)::int from api.staff_preorders), 0, 'an inactive account sees no bookings');
select is((select count(*)::int from api.staff_outlets), 0, 'an inactive account sees no outlets');
select is((select count(*)::int from api.staff_me), 0, 'an inactive account gets no staff_me row');
reset role;

set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000000f","role":"authenticated"}';
select is((select count(*)::int from api.staff_preorders), 0, 'a signed-in user with no staff row sees no bookings');
select is((select count(*)::int from api.staff_preorder_items), 0, 'a signed-in user with no staff row sees no dish lines');
select is((select count(*)::int from api.staff_outlets), 0, 'a signed-in user with no staff row sees no outlets');
reset role;

set local role anon;
select throws_ok($$select * from api.staff_preorders$$, '42501', null, 'anon cannot read bookings');
select throws_ok($$select * from api.staff_me$$, '42501', null, 'anon cannot read staff accounts');
select throws_ok($$select * from app.preorders$$, '42501', null, 'anon cannot read the bookings table');
reset role;

-- Views run as the caller (otherwise they would skip RLS).
select is((select count(*)::int from pg_class as c join pg_namespace as n on n.oid = c.relnamespace
            where n.nspname = 'api' and c.relkind = 'v'
              and not coalesce('security_invoker=true' = any (c.reloptions), false)), 0,
          'every api view is security_invoker');
select is((select count(*)::int from pg_class as c join pg_namespace as n on n.oid = c.relnamespace
            where n.nspname = 'api' and c.relkind = 'v'
              and has_table_privilege('authenticated', c.oid, 'insert, update, delete')), 0,
          'authenticated cannot insert, update or delete on any api view');

select * from finish();
rollback;
