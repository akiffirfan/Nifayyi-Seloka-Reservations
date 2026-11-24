-- BE-015, security review of step 1c (tmp/session-13/security-review-1c.md, findings L1-L3).
--
-- app_submitter keeps its direct INSERT grants: funnelling writes through a SECURITY DEFINER
-- function would break S8. Instead the insert policies now repeat the trusted-data checks of
-- private.submit_preorder, so a leaked PREORDER_DB_URL cannot store what the function would refuse:
-- a closed or other-brand outlet, stale prices, an unorderable dish, a made-up dish name, a price
-- below the menu, or extras without a room. Everything stays SECURITY INVOKER.
--
-- What a leaked login can still do (residual for the user to accept, BACKEND.md 5.3 note,
-- QA-022-L2): store a preorder with no lines or zero money, lines above the menu price with totals
-- that need not match, any contact details, a pending room preorder with extras (it blocks nobody),
-- and add +1 to rate-limit counters. All need the secret connection string; rotating the
-- app_submitter password is the control (S1).

-- ---------------------------------------------------------------------------------------------
-- L3: the reference prefix belongs to the brand (NF- Nifayyi, SL- Seloka; prefix proposal Q19).
-- ---------------------------------------------------------------------------------------------
alter table app.preorders
  add constraint preorders_reference_brand_check
  check ((brand = 'nifayyi' and reference like 'NF-%') or (brand = 'seloka' and reference like 'SL-%'));

-- ---------------------------------------------------------------------------------------------
-- L1: preorders. The outlet must accept preorders, be of the row's brand, and the row must carry
-- the outlet's current price_version (the prices the totals were made with).
-- ---------------------------------------------------------------------------------------------
drop policy preorders_insert_app_submitter on app.preorders;
create policy preorders_insert_app_submitter on app.preorders
  for insert to app_submitter
  with check (
    ((room_id is null and status = 'confirmed') or (room_id is not null and status = 'pending'))
    and confirmed_at is null
    and completed_at is null
    and cancelled_at is null
    and cancelled_by is null
    and cancel_reason is null
    and created_at = now()
    and exists (select 1 from app.outlets as o
                 where o.id = preorders.outlet_id
                   and o.brand = preorders.brand
                   and o.accepts_preorders
                   and o.price_version = preorders.price_version)
  );

-- ---------------------------------------------------------------------------------------------
-- L1: preorder_items. The dish must be orderable at the line's outlet (available, verified,
-- priced; S17), the unit price at least the menu price, and the stored name and Zeoniq code the
-- menu's own (SEC-PLAN-09), so staff never see a made-up dish name.
-- ---------------------------------------------------------------------------------------------
drop policy preorder_items_insert_app_submitter on app.preorder_items;
create policy preorder_items_insert_app_submitter on app.preorder_items
  for insert to app_submitter
  with check (
    exists (select 1 from app.preorders as p
             where p.id = preorder_items.preorder_id and p.created_at = now())
    and exists (select 1 from app.menu_items as mi
                 where mi.id = preorder_items.menu_item_id
                   and mi.outlet_id = preorder_items.outlet_id
                   and mi.is_available
                   and mi.is_verified
                   and mi.price_sen is not null
                   and preorder_items.unit_price_sen >= mi.price_sen
                   and preorder_items.item_name = mi.name
                   and preorder_items.zeoniq_code is not distinct from mi.zeoniq_code)
  );

-- ---------------------------------------------------------------------------------------------
-- L1: preorder_extras. Only on a preorder with a room, only an active extra of that outlet, at
-- its own name and price, and within its max_quantity (null max_quantity = refused, 5.2).
-- ---------------------------------------------------------------------------------------------
drop policy preorder_extras_insert_app_submitter on app.preorder_extras;
create policy preorder_extras_insert_app_submitter on app.preorder_extras
  for insert to app_submitter
  with check (
    exists (select 1 from app.preorders as p
             where p.id = preorder_extras.preorder_id
               and p.created_at = now()
               and p.room_id is not null)
    and exists (select 1 from app.extras as e
                 where e.id = preorder_extras.extra_id
                   and e.outlet_id = preorder_extras.outlet_id
                   and e.is_active
                   and e.name = preorder_extras.extra_name
                   and e.unit_price_sen = preorder_extras.unit_price_sen
                   and e.max_quantity is not null
                   and preorder_extras.quantity <= e.max_quantity)
  );

-- ---------------------------------------------------------------------------------------------
-- L2: rate_limit_counters. app_submitter may change only hit_count, and only by +1 per update,
-- so a leaked login cannot reset every customer's limits or set them to a huge value.
-- (Adding +1 to every row repeatedly is still possible; accepted residual, see above.)
-- ---------------------------------------------------------------------------------------------
revoke update on app.rate_limit_counters from app_submitter;
grant update (hit_count) on app.rate_limit_counters to app_submitter;

create function private.check_rate_limit_increment()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.hit_count is distinct from old.hit_count + 1 then
    raise exception using errcode = 'P0001', message = 'validation_failed';
  end if;
  return new;
end;
$$;
revoke all on function private.check_rate_limit_increment() from public, anon, authenticated, service_role;

create trigger check_rate_limit_increment
  before update on app.rate_limit_counters
  for each row execute function private.check_rate_limit_increment();
