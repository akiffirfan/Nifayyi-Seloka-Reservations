-- Step 2a (BACKEND.md 7.1, user 25 Nov 2026): staff sign in with Supabase Auth and read their outlet's bookings.
--
-- Who may read what is decided only by app.staff_members (S15), never by JWT metadata:
--   * an active outlet account (role 'staff') sees its own outlet;
--   * the active admin account (role 'admin', no outlet) sees every outlet (user, 25 Nov 2026: full power, early
--     development);
--   * a signed-in user with no active staff_members row sees nothing; anon sees nothing.
-- Accounts are shared per outlet for now (user, 25 Nov 2026). Rows are created by reviewed SQL, never through the API.
--
-- The staff site reads through views in schema api, created with security_invoker so the caller's RLS applies
-- (a view without it would run as its owner and skip RLS). authenticated therefore gets select on the app tables the
-- views read, and RLS limits the rows. Nothing here lets staff write: status changes and edits come in 2b and 2c as
-- checked functions. No security definer (S8).

-- 1. Staff accounts ------------------------------------------------------------------------------------------------
create table app.staff_members (
  user_id uuid primary key
    constraint staff_members_user_id_fkey references auth.users (id) on delete cascade,
  username text not null
    constraint staff_members_username_key unique
    constraint staff_members_username_check check (username ~ '^[a-z0-9][a-z0-9_-]{1,29}$'),
  display_name text not null
    constraint staff_members_display_name_check check (char_length(display_name) between 1 and 60),
  role text not null
    constraint staff_members_role_check check (role in ('staff', 'admin')),
  outlet_id bigint
    constraint staff_members_outlet_id_fkey references app.outlets (id),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  -- An outlet account has exactly one outlet; the admin account has none (it covers every outlet).
  constraint staff_members_outlet_role_check check ((role = 'admin') = (outlet_id is null))
);
alter table app.staff_members enable row level security;
comment on table app.staff_members is
  'Staff site accounts (step 2a). Decides which outlet each signed-in user may read. BACKEND.md S15, 7.1.';
create index staff_members_outlet_id_idx on app.staff_members (outlet_id);

-- A signed-in user may read only their own row (the site shows the name and outlet; the policies below use it).
create policy staff_members_select_self on app.staff_members
  for select to authenticated
  using (user_id = (select auth.uid()));

-- 2. Read policies by outlet ---------------------------------------------------------------------------------------
-- The same rule on every table: an active staff row for this user whose outlet matches, or the active admin row.
create policy outlets_select_staff on app.outlets
  for select to authenticated
  using (exists (select 1 from app.staff_members as s
                  where s.user_id = (select auth.uid()) and s.is_active
                    and (s.outlet_id is null or s.outlet_id = outlets.id)));

create policy rooms_select_staff on app.rooms
  for select to authenticated
  using (exists (select 1 from app.staff_members as s
                  where s.user_id = (select auth.uid()) and s.is_active
                    and (s.outlet_id is null or s.outlet_id = rooms.outlet_id)));

create policy menu_items_select_staff on app.menu_items
  for select to authenticated
  using (exists (select 1 from app.staff_members as s
                  where s.user_id = (select auth.uid()) and s.is_active
                    and (s.outlet_id is null or s.outlet_id = menu_items.outlet_id)));

create policy preorders_select_staff on app.preorders
  for select to authenticated
  using (exists (select 1 from app.staff_members as s
                  where s.user_id = (select auth.uid()) and s.is_active
                    and (s.outlet_id is null or s.outlet_id = preorders.outlet_id)));

create policy preorder_items_select_staff on app.preorder_items
  for select to authenticated
  using (exists (select 1 from app.staff_members as s
                  where s.user_id = (select auth.uid()) and s.is_active
                    and (s.outlet_id is null or s.outlet_id = preorder_items.outlet_id)));

create policy preorder_extras_select_staff on app.preorder_extras
  for select to authenticated
  using (exists (select 1 from app.staff_members as s
                  where s.user_id = (select auth.uid()) and s.is_active
                    and (s.outlet_id is null or s.outlet_id = preorder_extras.outlet_id)));

-- 3. Views the staff site reads (schema api, the only schema the Data API exposes) ---------------------------------
create view api.staff_me with (security_invoker = true) as
select s.username, s.display_name, s.role, o.slug as outlet_slug
  from app.staff_members as s
  left join app.outlets as o on o.id = s.outlet_id
 where s.user_id = (select auth.uid()) and s.is_active;
comment on view api.staff_me is 'The signed-in staff account: name, role and outlet (null for admin).';

create view api.staff_outlets with (security_invoker = true) as
select o.slug, o.brand, o.name
  from app.outlets as o;
comment on view api.staff_outlets is 'Outlets this account may see (one, or all for admin).';

create view api.staff_preorders with (security_invoker = true) as
select p.reference, p.brand, o.slug as outlet_slug, r.slug as room_slug, r.name as room_name,
       p.visit_date, p.arrival_time, p.guest_count, p.contact_name, p.contact_phone, p.notes, p.status,
       p.confirmed_at, p.completed_at, p.cancelled_at, p.cancelled_by, p.cancel_reason,
       p.is_weekend_rate, p.min_spend_sen, p.deposit_sen,
       p.subtotal_sen, p.extras_sen, p.sst_sen, p.service_charge_sen, p.total_sen, p.created_at
  from app.preorders as p
  join app.outlets as o on o.id = p.outlet_id
  left join app.rooms as r on r.id = p.room_id;
comment on view api.staff_preorders is 'Bookings of the outlet(s) this account may see. Personal data: contact_*, notes.';

create view api.staff_preorder_items with (security_invoker = true) as
select p.reference, i.id as line_id, m.slug as menu_item_slug, i.item_name, i.zeoniq_code, i.quantity, i.choices,
       i.selection_summary, i.note, i.unit_price_sen, i.line_total_sen
  from app.preorder_items as i
  join app.preorders as p on p.id = i.preorder_id
  join app.menu_items as m on m.id = i.menu_item_id;
comment on view api.staff_preorder_items is 'Dish lines of the bookings this account may see, in basket order (line_id).';

create view api.staff_preorder_extras with (security_invoker = true) as
select p.reference, e.extra_name, x.slug as extra_slug, e.quantity, e.unit_price_sen, e.line_total_sen
  from app.preorder_extras as e
  join app.preorders as p on p.id = e.preorder_id
  join app.extras as x on x.id = e.extra_id;
comment on view api.staff_preorder_extras is 'Equipment and extra hours on the bookings this account may see.';

-- 4. Grants (S6): read only, authenticated only -------------------------------------------------------------------
grant usage on schema app, api to authenticated;
grant select on app.staff_members, app.outlets, app.rooms, app.extras, app.menu_items,
                app.preorders, app.preorder_items, app.preorder_extras to authenticated;
grant select on api.staff_me, api.staff_outlets, api.staff_preorders, api.staff_preorder_items,
                api.staff_preorder_extras to authenticated;

-- app.extras has RLS but no authenticated policy yet; the extras view needs its rows for staff of that outlet.
create policy extras_select_staff on app.extras
  for select to authenticated
  using (exists (select 1 from app.staff_members as s
                  where s.user_id = (select auth.uid()) and s.is_active
                    and (s.outlet_id is null or s.outlet_id = extras.outlet_id)));
