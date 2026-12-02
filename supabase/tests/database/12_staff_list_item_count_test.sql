-- FE-337 / BE-042 (user, 1 Dec 2026): the staff list reads summaries only, with each booking's dish count
-- (api.staff_preorders.item_count). The count must equal the booking's lines, must follow the same outlet rule as
-- before (security_invoker: staff see their own outlet, admin all), and anon still sees nothing.
-- All rows are invented and rolled back.
begin;
select plan(10);

-- Test data, as postgres -----------------------------------------------------------------------------------------
insert into app.menu_imports (brand, source_label, menu_as_of_date, item_count)
values ('nifayyi', 'pgTAP 12', date '2026-12-01', 2);
insert into app.outlets (slug, brand, name, accepts_preorders)
values ('count-test-a', 'nifayyi', 'Count Test A', true), ('count-test-b', 'nifayyi', 'Count Test B', true);
insert into app.menu_items (outlet_id, slug, zeoniq_code, name, category, price_sen, option_groups, is_available,
                            is_verified, menu_import_id)
select o.id, 'count-dish-' || o.slug, null, 'Count Dish', 'Test', 1000, '[]'::jsonb, true, true, m.id
  from app.outlets as o join app.menu_imports as m on m.source_label = 'pgTAP 12'
 where o.slug in ('count-test-a', 'count-test-b');

-- NF-CA000001 (outlet A): lines of 3 and 4 = 7 dishes, subtotal RM70. NF-CB000001 (outlet B): one line of 2.
insert into app.preorders (reference, brand, outlet_id, visit_date, arrival_time, starts_at, guest_count, contact_name,
                           contact_phone, status, subtotal_sen, extras_sen, sst_sen, service_charge_sen, total_sen,
                           sst_rate_bp, service_charge_rate_bp, price_version)
select v.ref, 'nifayyi', o.id, current_date + 5, time '19:00', (current_date + 5 + time '19:00') at time zone 'Asia/Kuala_Lumpur',
       15, 'Test Customer', '+60123456789', 'pending', v.sub, 0, floor((v.sub * 600 + 5000) / 10000),
       floor((v.sub * 600 + 5000) / 10000), v.sub + 2 * floor((v.sub * 600 + 5000) / 10000), 600, 600, o.price_version
  from (values ('NF-CA000001', 'count-test-a', 7000), ('NF-CB000001', 'count-test-b', 2000)) as v (ref, slug, sub)
  join app.outlets as o on o.slug = v.slug;
insert into app.preorder_items (preorder_id, outlet_id, menu_item_id, item_name, quantity, choices, selection_summary,
                                unit_price_sen, line_total_sen)
select p.id, p.outlet_id, m.id, m.name, v.qty, '{}'::jsonb, '{}'::text[], 1000, 1000 * v.qty
  from (values ('NF-CA000001', 3), ('NF-CA000001', 4), ('NF-CB000001', 2)) as v (ref, qty)
  join app.preorders as p on p.reference = v.ref
  join app.menu_items as m on m.outlet_id = p.outlet_id and m.slug like 'count-dish-%';

insert into auth.users (id, email, aud, role)
values ('00000000-0000-0000-0000-00000000120a', 'count-a@staff.test.invalid', 'authenticated', 'authenticated'),
       ('00000000-0000-0000-0000-0000000012ad', 'count-admin@staff.test.invalid', 'authenticated', 'authenticated');
insert into app.staff_members (user_id, username, display_name, role, outlet_id, is_active)
select '00000000-0000-0000-0000-00000000120a'::uuid, 'count-a', 'Count A', 'staff', id, true from app.outlets where slug = 'count-test-a'
union all
select '00000000-0000-0000-0000-0000000012ad'::uuid, 'count-admin', 'Count admin', 'admin', null, true;
set constraints all immediate;
set constraints all deferred;

-- The column itself ------------------------------------------------------------------------------------------------
select col_type_is('api', 'staff_preorders', 'item_count', 'integer', 'item_count is an integer');
select is((select reloptions from pg_class where oid = 'api.staff_preorders'::regclass), array['security_invoker=true'],
          'the list view still runs with the caller''s rights (RLS applies)');
select is((select attname::text from pg_attribute where attrelid = 'api.staff_preorders'::regclass and attnum > 0
            and not attisdropped order by attnum desc limit 1), 'item_count', 'item_count was added at the end');

-- anon sees nothing ------------------------------------------------------------------------------------------------
set local role anon;
select throws_ok($$select item_count from api.staff_preorders$$, '42501', null, 'anon cannot read the staff list');
reset role;

-- Outlet A staff -----------------------------------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-00000000120a","role":"authenticated"}';
select is((select item_count from api.staff_preorders where reference = 'NF-CA000001'), 7,
          'the dish count is the sum of the booking''s line quantities (3 + 4)');
select is((select count(*)::int from api.staff_preorders where reference = 'NF-CB000001'), 0,
          'outlet A staff do not see outlet B''s booking or its count');
select is((select sum(quantity)::int from api.staff_preorder_items where reference = 'NF-CA000001'),
          (select item_count from api.staff_preorders where reference = 'NF-CA000001'),
          'the count equals what the opened booking shows');
select is((select count(*)::int from api.staff_preorder_items where reference = 'NF-CB000001'), 0,
          'outlet A staff cannot open outlet B''s lines by reference');
reset role;

-- Admin --------------------------------------------------------------------------------------------------------------
set local role authenticated;
set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-0000000012ad","role":"authenticated"}';
select is((select item_count from api.staff_preorders where reference = 'NF-CB000001'), 2, 'admin sees outlet B''s count');
select is((select item_count from api.staff_preorders where reference = 'NF-CA000001'), 7, 'admin sees outlet A''s count');
reset role;

select * from finish();
rollback;
