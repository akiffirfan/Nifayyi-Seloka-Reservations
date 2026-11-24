-- BACKEND.md step 1a (BE-009), section 4.1: reference data.
-- What can be booked and ordered, and at what price. The server's menu is the only price authority (4.4).
-- No rows are inserted here: values arrive in step 1b from PRODUCT.md and the reviewed menu import.
--
-- Naming follows BACKEND.md section 3: plural tables, `_sen` money in integer sen, `is_`/`accepts_`
-- booleans, `min_`/`max_` limits, constraints named `<table>_<col>_check|key|fkey`.
-- Every table has row-level security on from the moment it is created (S4).

-- ---------------------------------------------------------------------------------------------
-- outlets: one row per restaurant. `slug` matches the frontend outlet id.
-- ---------------------------------------------------------------------------------------------
create table app.outlets (
  id bigint generated always as identity primary key,
  slug text not null
    constraint outlets_slug_key unique
    constraint outlets_slug_check check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) <= 60),
  brand text not null
    constraint outlets_brand_check check (brand in ('nifayyi', 'seloka')),
  name text not null
    constraint outlets_name_check check (char_length(name) between 1 and 120),
  -- Seloka outlets stay false until the user approves the Seloka site and menus (2.4).
  accepts_preorders boolean not null default false,
  -- Bumped once per statement when menu_items, rooms or extras change (trigger below), so a
  -- submission built on old prices is refused with `price_changed` (5.4).
  price_version bigint not null default 1
    constraint outlets_price_version_check check (price_version >= 1),
  created_at timestamptz not null default now(),
  -- Target of the composite foreign key from preorders (brand separation, 2.4 layer 3).
  constraint outlets_id_brand_key unique (id, brand)
);
alter table app.outlets enable row level security;
comment on table app.outlets is 'Restaurants. Brand separation: preorders reference (id, brand). BACKEND.md 4.1.';

-- ---------------------------------------------------------------------------------------------
-- rooms: bookable event rooms at an outlet. Warung Theater: Private Room and Dining Hall. The main
-- dining area is not a room: its bookings are stored with no room (user, 23 Nov 2026), and the
-- Sections A, C and S were dropped (user's supervisor, 20 Nov 2026; BE-023), so kind 'section' is gone.
-- ---------------------------------------------------------------------------------------------
create table app.rooms (
  id bigint generated always as identity primary key,
  outlet_id bigint not null
    constraint rooms_outlet_id_fkey references app.outlets (id),
  slug text not null
    constraint rooms_slug_check check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) <= 60),
  name text not null
    constraint rooms_name_check check (char_length(name) between 1 and 120),
  kind text not null
    constraint rooms_kind_check check (kind in ('private', 'hall')),
  -- Usual most guests; null = no maximum. A soft limit: the
  -- server never rejects a larger group (user, 17 Nov 2026).
  capacity integer
    constraint rooms_capacity_check check (capacity is null or capacity >= 1),
  -- Most guests when the customer asks, above `capacity` (Private Room 30, crowded).
  max_guests_on_request integer
    constraint rooms_max_guests_on_request_check
      check (max_guests_on_request is null or (capacity is not null and max_guests_on_request > capacity)),
  -- Fewest guests for this room (Dining Hall 40); the 15-guest outlet minimum is checked by the server.
  min_guests integer not null
    constraint rooms_min_guests_check check (min_guests >= 1 and (capacity is null or min_guests <= capacity)),
  -- Hours included in the booking; null = no fixed time, so no extra hours.
  included_hours integer
    constraint rooms_included_hours_check check (included_hours is null or included_hours between 1 and 24),
  accepts_equipment boolean not null,
  -- Null = no minimum spend. Minimum spend is guidance, never a rejection reason.
  min_spend_weekday_sen integer
    constraint rooms_min_spend_weekday_sen_check
      check ((min_spend_weekday_sen is null) = (min_spend_weekend_sen is null)
             and (min_spend_weekday_sen is null or min_spend_weekday_sen >= 0)),
  min_spend_weekend_sen integer
    constraint rooms_min_spend_weekend_sen_check check (min_spend_weekend_sen is null or min_spend_weekend_sen >= 0),
  deposit_weekday_sen integer not null
    constraint rooms_deposit_weekday_sen_check check (deposit_weekday_sen >= 0),
  deposit_weekend_sen integer not null
    constraint rooms_deposit_weekend_sen_check check (deposit_weekend_sen >= 0),
  -- Preparation/cleanup gap. No default: null means "not confirmed", and the server refuses room
  -- bookings while it is null (section 3, S24). Set by a reviewed SQL change, never guessed.
  turnaround_minutes integer
    constraint rooms_turnaround_minutes_check check (turnaround_minutes >= 0),
  is_active boolean not null default true,
  constraint rooms_outlet_id_slug_key unique (outlet_id, slug),
  -- Target of the composite foreign key from preorders: the room must belong to the preorder's outlet.
  constraint rooms_id_outlet_id_key unique (id, outlet_id)
);
alter table app.rooms enable row level security;
comment on table app.rooms is 'Event rooms (not the main dining area). Values from PRODUCT.md (BE-008, BE-023). BACKEND.md 4.1.';

-- ---------------------------------------------------------------------------------------------
-- extras: equipment and extra hours, priced per outlet.
-- ---------------------------------------------------------------------------------------------
create table app.extras (
  id bigint generated always as identity primary key,
  outlet_id bigint not null
    constraint extras_outlet_id_fkey references app.outlets (id),
  slug text not null
    constraint extras_slug_check check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) <= 60),
  name text not null
    constraint extras_name_check check (char_length(name) between 1 and 120),
  kind text not null
    constraint extras_kind_check check (kind in ('equipment', 'extra_hour')),
  unit_price_sen integer not null
    constraint extras_unit_price_sen_check check (unit_price_sen >= 0),
  -- Most per booking (extra-hour 6; equipment 1). Null means the server refuses the extra (5.2).
  max_quantity integer
    constraint extras_max_quantity_check check (max_quantity is null or max_quantity >= 1),
  is_active boolean not null default true,
  constraint extras_outlet_id_slug_key unique (outlet_id, slug),
  constraint extras_id_outlet_id_key unique (id, outlet_id)
);
alter table app.extras enable row level security;
comment on table app.extras is 'Room equipment and extra hours. BACKEND.md 4.1.';

-- ---------------------------------------------------------------------------------------------
-- menu_imports: one row per reviewed menu snapshot import (provenance only, 4.4).
-- ---------------------------------------------------------------------------------------------
create table app.menu_imports (
  id bigint generated always as identity primary key,
  brand text not null
    constraint menu_imports_brand_check check (brand in ('nifayyi', 'seloka')),
  source_label text not null
    constraint menu_imports_source_label_check check (char_length(source_label) between 1 and 200),
  menu_as_of_date date not null,
  item_count integer not null
    constraint menu_imports_item_count_check check (item_count >= 0),
  created_at timestamptz not null default now()
);
alter table app.menu_imports enable row level security;
comment on table app.menu_imports is 'Reviewed menu snapshot imports (provenance). BACKEND.md 4.4.';

-- ---------------------------------------------------------------------------------------------
-- menu_items: dishes per outlet. Orderable = is_available AND is_verified AND price_sen not null,
-- the same rule as the frontend's buildMenu / changeQuantity.
-- ---------------------------------------------------------------------------------------------
create table app.menu_items (
  id bigint generated always as identity primary key,
  outlet_id bigint not null
    constraint menu_items_outlet_id_fkey references app.outlets (id),
  -- Frontend item id, e.g. 'nifayyi-warung-kjds01a'.
  slug text not null
    constraint menu_items_slug_check check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) <= 120),
  -- POS code from Zeoniq, kept apart from `slug` (section 3).
  zeoniq_code text
    constraint menu_items_zeoniq_code_check check (zeoniq_code is null or char_length(zeoniq_code) between 1 and 40),
  name text not null
    constraint menu_items_name_check check (char_length(name) between 1 and 200),
  category text not null
    constraint menu_items_category_check check (char_length(category) between 1 and 120),
  description text not null default ''
    constraint menu_items_description_check check (char_length(description) <= 2000),
  price_sen integer
    constraint menu_items_price_sen_check check (price_sen is null or price_sen >= 0),
  -- Exactly the frontend OptionGroup[] shape, so the server runs the same evaluateChoices().
  option_groups jsonb not null default '[]'
    constraint menu_items_option_groups_check check (jsonb_typeof(option_groups) = 'array'),
  is_available boolean not null default false,
  -- Unverified drafts (e.g. Station 18) are never orderable (S17). A verified item must have a price.
  is_verified boolean not null default false
    constraint menu_items_is_verified_check check (not is_verified or price_sen is not null),
  menu_import_id bigint not null
    constraint menu_items_menu_import_id_fkey references app.menu_imports (id),
  updated_at timestamptz not null default now(),
  constraint menu_items_outlet_id_slug_key unique (outlet_id, slug),
  constraint menu_items_outlet_id_zeoniq_code_key unique (outlet_id, zeoniq_code),
  -- Target of the composite foreign key from preorder_items: the dish must belong to the order's outlet.
  constraint menu_items_id_outlet_id_key unique (id, outlet_id)
);
alter table app.menu_items enable row level security;
comment on table app.menu_items is 'Dishes and their option groups per outlet; the only price authority. BACKEND.md 4.1, 4.4.';

-- Foreign keys need their own index on the referencing column (skill rule schema-foreign-key-indexes).
-- outlet_id is already the leading column of each table's (outlet_id, slug) unique index.
create index menu_items_menu_import_id_idx on app.menu_items (menu_import_id);

-- ---------------------------------------------------------------------------------------------
-- Trigger functions. Server-only (schema private), SECURITY INVOKER, empty search_path with fully
-- qualified names, and no EXECUTE for anyone: triggers fire without the caller needing EXECUTE.
-- ---------------------------------------------------------------------------------------------

-- set_updated_at: keeps updated_at current on every row update (section 3).
create function private.set_updated_at()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  new.updated_at := pg_catalog.now();
  return new;
end;
$$;

create trigger set_updated_at
  before update on app.menu_items
  for each row execute function private.set_updated_at();

-- bump_price_version: after menu_items, rooms or extras change, add 1 to the price_version of each
-- outlet whose rows really changed, once per statement (not once per row; SEC-PLAN-20, -34).
-- Postgres allows transition tables only on single-event triggers, so each table gets one trigger
-- per event; the function reads only the transition tables that event provides.
-- An import that upserts with `where ... is distinct from` changes no rows when nothing changed,
-- so its transition tables are empty and no version is bumped (4.4 step 4).
create function private.bump_price_version()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    update app.outlets as o
       set price_version = o.price_version + 1
     where o.id in (select n.outlet_id from new_rows as n);
  elsif tg_op = 'UPDATE' then
    update app.outlets as o
       set price_version = o.price_version + 1
     where o.id in (select n.outlet_id from new_rows as n
                    union
                    select d.outlet_id from old_rows as d);
  elsif tg_op = 'DELETE' then
    update app.outlets as o
       set price_version = o.price_version + 1
     where o.id in (select d.outlet_id from old_rows as d);
  end if;
  return null;
end;
$$;

create trigger bump_price_version_on_insert
  after insert on app.menu_items referencing new table as new_rows
  for each statement execute function private.bump_price_version();
create trigger bump_price_version_on_update
  after update on app.menu_items referencing old table as old_rows new table as new_rows
  for each statement execute function private.bump_price_version();
create trigger bump_price_version_on_delete
  after delete on app.menu_items referencing old table as old_rows
  for each statement execute function private.bump_price_version();

create trigger bump_price_version_on_insert
  after insert on app.rooms referencing new table as new_rows
  for each statement execute function private.bump_price_version();
create trigger bump_price_version_on_update
  after update on app.rooms referencing old table as old_rows new table as new_rows
  for each statement execute function private.bump_price_version();
create trigger bump_price_version_on_delete
  after delete on app.rooms referencing old table as old_rows
  for each statement execute function private.bump_price_version();

create trigger bump_price_version_on_insert
  after insert on app.extras referencing new table as new_rows
  for each statement execute function private.bump_price_version();
create trigger bump_price_version_on_update
  after update on app.extras referencing old table as old_rows new table as new_rows
  for each statement execute function private.bump_price_version();
create trigger bump_price_version_on_delete
  after delete on app.extras referencing old table as old_rows
  for each statement execute function private.bump_price_version();

-- Belt and braces: the default privileges from create_app_schemas already withhold EXECUTE.
revoke all on function private.set_updated_at() from public, anon, authenticated;
revoke all on function private.bump_price_version() from public, anon, authenticated;
