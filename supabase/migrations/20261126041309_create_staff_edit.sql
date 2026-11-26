-- Step 2c (BACKEND.md 7.1, BE-034): staff edit a pending or confirmed booking through one checked function,
-- api.staff_edit_preorder(reference, changes). One function, not several, because an edit is saved as a whole: the
-- totals depend on every line at once, and one save makes one activity-log row.
--
-- What staff may change (PRODUCT.md, user 24 and 25 Nov 2026): visit date, arrival time, guests (any whole number,
-- no website minimum or room capacity), customer name and phone, notes, section, line quantities (0 removes a line),
-- added dishes with their choices, and the one equipment option. Not yet: the seating (room or area) and room terms,
-- because rooms stay closed until step 3 (S24); the function refuses a seating change with seating_change_not_open.
--
-- Money (S2, section 3). Nothing the browser says about prices is used. Existing lines keep their stored unit price
-- (16 Nov rule); an added dish is priced now from app.menu_items with private.evaluate_choices, a line-for-line copy of
-- the website's evaluateChoices (customer-view/src/options.ts); new equipment is priced from app.extras. SST and
-- service charge use the booking's stored rates, each rounded once: (base * rate_bp + 5000) / 10000, base = menu
-- subtotal + extras (Q4), as private.submit_preorder does.
--
-- How the rules are kept: like 2b, security invoker (S8), so the caller's grants and RLS apply. The new write rights
-- below are reachable only through this function because schema app is never exposed (S7). Policies repeat the key
-- rules as a backstop: rows only for the caller's outlet, only while the booking is pending or confirmed, dish lines
-- at no less than the menu price, equipment at exactly the listed price.
--
-- Errors are short codes (S13: never row values): not_staff, not_found, status_not_allowed, validation_failed,
-- changes_too_large, booking_changed, order_changed, date_invalid, date_in_past, time_invalid, guests_invalid, name_invalid, phone_invalid, notes_too_long,
-- section_required, section_too_long, section_not_for_rooms, seating_change_not_open, quantity_invalid,
-- item_unavailable, choice_invalid, order_empty, too_many_lines, extra_unavailable, total_too_large, no_changes.

-- 1. Activity log: a new action, and room for a longer list of changes ----------------------------------------------
alter table app.preorder_changes drop constraint preorder_changes_action_check;
alter table app.preorder_changes add constraint preorder_changes_action_check
  check (action in ('confirm', 'cancel', 'complete', 'set_section', 'edit'));
-- An edit lists each change (at most 100 lines plus a few fields), so the technical cap grows from 2,000 bytes.
alter table app.preorder_changes drop constraint preorder_changes_details_check;
alter table app.preorder_changes add constraint preorder_changes_details_check
  check (jsonb_typeof(details) = 'object' and pg_column_size(details) <= 32000);

-- 1b. A version number on each booking, for the edit's "someone else changed it" check (QA-029-L2) -----------------
-- Every update of a booking adds one, whatever changed it (2b status changes, the section, an edit). The staff site
-- sends the number it loaded; an edit made on an older copy is refused with booking_changed.
alter table app.preorders add column version integer not null default 1
  constraint preorders_version_check check (version >= 1);
comment on column app.preorders.version is 'Goes up by one on every update; the staff edit sends the one it loaded. BE-034.';
create function private.bump_preorder_version()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  new.version := old.version + 1;
  return new;
end;
$$;
revoke all on function private.bump_preorder_version() from public, anon, authenticated;
create trigger bump_preorder_version
  before update on app.preorders
  for each row execute function private.bump_preorder_version();

-- 2. The website's choice rules, in SQL -----------------------------------------------------------------------------
-- Same walk as evaluateChoices(): for each group gN and option oM, the chosen count is choices["gN/oM"]; nested groups
-- use the option's path as prefix. Returns whether the choices are valid, the extra price in sen, the canonical
-- choices (only real, chosen options) and the summary lines ("2 × Egg", children indented by two spaces).
create function private.evaluate_choices(p_groups jsonb, p_choices jsonb, p_prefix text default '')
returns table (is_valid boolean, price_sen bigint, canonical jsonb, summary text[])
language plpgsql
immutable
security invoker
set search_path = ''
as $$
declare
  v_ok boolean := true;
  v_price numeric := 0;
  v_canonical jsonb := '{}';
  v_summary text[] := '{}';
  v_group jsonb;
  v_group_index bigint;
  v_option jsonb;
  v_option_index bigint;
  v_group_path text;
  v_path text;
  v_value jsonb;
  v_quantity numeric;
  v_count numeric;
  v_units numeric;
  v_shown numeric;
  v_child record;
begin
  if jsonb_typeof(p_groups) is distinct from 'array' or jsonb_typeof(p_choices) is distinct from 'object' then
    return query select false, 0::bigint, '{}'::jsonb, '{}'::text[];
    return;
  end if;
  for v_group, v_group_index in
    select e.value, e.ordinality - 1 from jsonb_array_elements(p_groups) with ordinality as e
  loop
    v_group_path := p_prefix || 'g' || v_group_index;
    v_count := 0;
    for v_option, v_option_index in
      select e.value, e.ordinality - 1
        from jsonb_array_elements(coalesce(v_group -> 'options', '[]'::jsonb)) with ordinality as e
    loop
      v_path := v_group_path || '/o' || v_option_index;
      v_value := p_choices -> v_path;
      -- JavaScript's `choices[path] || 0` skips these values.
      if v_value is null or v_value in ('null'::jsonb, '0'::jsonb, 'false'::jsonb, '""'::jsonb) then continue; end if;
      if jsonb_typeof(v_value) <> 'number' then v_ok := false; continue; end if;
      v_quantity := (v_value #>> '{}')::numeric;
      if v_quantity <> trunc(v_quantity) or v_quantity < 0 or v_quantity > 9007199254740991
         or (v_option ->> 'available') is distinct from 'true'
         or (coalesce((v_option ->> 'maximum')::numeric, 0) > 0 and v_quantity > (v_option ->> 'maximum')::numeric) then
        v_ok := false; continue;
      end if;
      v_count := v_count + v_quantity;
      v_canonical := v_canonical || jsonb_build_object(v_path, v_value);
      select c.* into v_child
        from private.evaluate_choices(coalesce(v_option -> 'groups', '[]'::jsonb), p_choices, v_path || '/') as c;
      v_ok := v_ok and v_child.is_valid;
      v_canonical := v_canonical || v_child.canonical;
      v_units := coalesce((v_option ->> 'units')::numeric, 1);
      v_price := v_price + v_quantity * v_units * coalesce((v_option ->> 'priceSen')::numeric, 0) + v_child.price_sen;
      v_shown := v_quantity * v_units;
      v_summary := array_append(v_summary,
        (case when v_shown > 1 then v_shown::text || ' × ' else '' end) || coalesce(v_option ->> 'name', ''));
      v_summary := v_summary || array(select '  ' || s.line from unnest(v_child.summary) as s (line));
    end loop;
    if v_count < coalesce((v_group ->> 'minimum')::numeric, 0) then v_ok := false; end if;
    if coalesce((v_group ->> 'maximum')::numeric, 0) > 0 and v_count > (v_group ->> 'maximum')::numeric then
      v_ok := false;
    end if;
  end loop;
  return query select v_ok, v_price::bigint, v_canonical, v_summary;
end;
$$;
comment on function private.evaluate_choices(jsonb, jsonb, text) is
  'SQL copy of the website''s evaluateChoices (customer-view/src/options.ts). Keep the two the same. BE-034.';
revoke all on function private.evaluate_choices(jsonb, jsonb, text) from public, anon;
-- authenticated runs it inside staff_edit_preorder (security invoker); private is not exposed, so it is not an endpoint.
grant usage on schema private to authenticated;
grant execute on function private.evaluate_choices(jsonb, jsonb, text) to authenticated;

-- 3. Write rights for the edit, each limited by a policy --------------------------------------------------------------
-- The booking's own columns. The 2b policy (own outlet only) stays as it is: a policy that hid cancelled and completed
-- rows from updates would also hide them from `select ... for update`, and the functions could then no longer say
-- status_not_allowed. Instead a trigger refuses any change to these columns once a booking is cancelled or completed.
create function private.check_edit_open()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if old.status not in ('pending', 'confirmed') then
    raise exception using errcode = 'P0001', message = 'status_not_allowed';
  end if;
  return new;
end;
$$;
revoke all on function private.check_edit_open() from public, anon, authenticated;
create trigger check_edit_open
  before update of visit_date, arrival_time, starts_at, guest_count, contact_name, contact_phone, notes,
                   subtotal_sen, extras_sen, sst_sen, service_charge_sen, total_sen
  on app.preorders
  for each row execute function private.check_edit_open();
grant update (visit_date, arrival_time, starts_at, guest_count, contact_name, contact_phone, notes,
              subtotal_sen, extras_sen, sst_sen, service_charge_sen, total_sen)
  on app.preorders to authenticated;

-- Dish lines: add (at no less than the dish's menu price, only orderable dishes), change the quantity, remove.
create policy preorder_items_insert_staff on app.preorder_items
  for insert to authenticated
  with check (exists (select 1 from app.staff_members as s
                       where s.user_id = (select auth.uid()) and s.is_active
                         and (s.outlet_id is null or s.outlet_id = preorder_items.outlet_id))
              and exists (select 1 from app.preorders as p
                           where p.id = preorder_items.preorder_id and p.status in ('pending', 'confirmed'))
              and exists (select 1 from app.menu_items as m
                           where m.id = preorder_items.menu_item_id and m.outlet_id = preorder_items.outlet_id
                             and m.is_available and m.is_verified and m.price_sen is not null
                             and preorder_items.unit_price_sen >= m.price_sen));
create policy preorder_items_update_staff on app.preorder_items
  for update to authenticated
  using (exists (select 1 from app.staff_members as s
                  where s.user_id = (select auth.uid()) and s.is_active
                    and (s.outlet_id is null or s.outlet_id = preorder_items.outlet_id))
         and exists (select 1 from app.preorders as p
                      where p.id = preorder_items.preorder_id and p.status in ('pending', 'confirmed')))
  with check (exists (select 1 from app.staff_members as s
                       where s.user_id = (select auth.uid()) and s.is_active
                         and (s.outlet_id is null or s.outlet_id = preorder_items.outlet_id)));
create policy preorder_items_delete_staff on app.preorder_items
  for delete to authenticated
  using (exists (select 1 from app.staff_members as s
                  where s.user_id = (select auth.uid()) and s.is_active
                    and (s.outlet_id is null or s.outlet_id = preorder_items.outlet_id))
         and exists (select 1 from app.preorders as p
                      where p.id = preorder_items.preorder_id and p.status in ('pending', 'confirmed')));
grant insert (preorder_id, outlet_id, menu_item_id, item_name, zeoniq_code, quantity, choices, selection_summary,
              note, unit_price_sen, line_total_sen)
  on app.preorder_items to authenticated;
-- Only the quantity changes; the stored unit price never does (line_total_sen = unit_price_sen * quantity).
grant update (quantity, line_total_sen) on app.preorder_items to authenticated;
grant delete on app.preorder_items to authenticated;

-- Equipment: add (an active equipment option at exactly its listed price) or remove.
create policy preorder_extras_insert_staff on app.preorder_extras
  for insert to authenticated
  with check (exists (select 1 from app.staff_members as s
                       where s.user_id = (select auth.uid()) and s.is_active
                         and (s.outlet_id is null or s.outlet_id = preorder_extras.outlet_id))
              and exists (select 1 from app.preorders as p
                           where p.id = preorder_extras.preorder_id and p.status in ('pending', 'confirmed'))
              and exists (select 1 from app.extras as x
                           where x.id = preorder_extras.extra_id and x.outlet_id = preorder_extras.outlet_id
                             and x.is_active and x.kind = 'equipment'
                             and preorder_extras.unit_price_sen = x.unit_price_sen and preorder_extras.quantity = 1));
create policy preorder_extras_delete_staff on app.preorder_extras
  for delete to authenticated
  using (exists (select 1 from app.staff_members as s
                  where s.user_id = (select auth.uid()) and s.is_active
                    and (s.outlet_id is null or s.outlet_id = preorder_extras.outlet_id))
         and exists (select 1 from app.preorders as p
                      where p.id = preorder_extras.preorder_id and p.status in ('pending', 'confirmed')));
grant insert (preorder_id, outlet_id, extra_id, extra_name, quantity, unit_price_sen, line_total_sen)
  on app.preorder_extras to authenticated;
grant delete on app.preorder_extras to authenticated;

-- 4. The edit function ------------------------------------------------------------------------------------------------
-- p_changes is JSON text (parsed inside, so a malformed value never puts the customer's details in an error, as in
-- submit_preorder, QA-021-M1). It is the whole edited booking, every key required:
--   { "visit_date": "2026-12-24", "arrival_time": "19:30", "guest_count": 20, "contact_name": "...",
--     "contact_phone": "+60123456789", "notes": "...", "seating_section": "B" | null, "room_slug": null | "...",
--     "lines": [ { "line_id": 12, "quantity": 3 }, ... ]      -- every existing line once; 0 removes it
--     "added": [ { "menu_item_slug": "...", "quantity": 1, "choices": { "g0/o1": 1 }, "note": null }, ... ],
--     "equipment_slug": null | "projector" }
-- Any price in it is ignored: the keys above are the only ones read.
create function api.staff_edit_preorder(p_reference text, p_changes text)
returns table (reference text, status text, total_sen integer)
language plpgsql
security invoker
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_staff app.staff_members%rowtype;
  v_preorder app.preorders%rowtype;
  v_changes jsonb;
  v_log jsonb := '[]';
  v_today date := (now() at time zone 'Asia/Kuala_Lumpur')::date;
  v_visit_date date;
  v_arrival_time time;
  v_guest_count integer;
  v_name text;
  v_phone text;
  v_notes text;
  v_section text;
  v_room_slug text;
  v_line_count integer;
  v_kept integer;
  v_added jsonb := '[]';
  v_line record;
  v_item app.menu_items%rowtype;
  v_eval record;
  v_quantity numeric;
  v_unit bigint;
  v_old_equipment record;
  v_new_equipment app.extras%rowtype;
  v_equipment_slug text;
  v_subtotal bigint;
  v_extras bigint;
  v_sst bigint;
  v_service bigint;
  v_total bigint;
begin
  select s.* into v_staff from app.staff_members as s where s.user_id = (select auth.uid()) and s.is_active;
  if not found then raise exception using errcode = 'P0001', message = 'not_staff'; end if;

  select p.* into v_preorder from app.preorders as p where p.reference = p_reference for update;
  if not found or (v_staff.outlet_id is not null and v_staff.outlet_id <> v_preorder.outlet_id) then
    raise exception using errcode = 'P0001', message = 'not_found';
  end if;
  if v_preorder.status not in ('pending', 'confirmed') then
    raise exception using errcode = 'P0001', message = 'status_not_allowed';
  end if;

  -- QA-029-L1: a real edit is a few kilobytes; refuse anything far larger before parsing it.
  if p_changes is null or octet_length(p_changes) > 65536 then
    raise exception using errcode = 'P0001', message = 'changes_too_large';
  end if;
  begin
    v_changes := p_changes::jsonb;
  exception when others then
    raise exception using errcode = 'P0001', message = 'validation_failed';
  end;
  if jsonb_typeof(v_changes) is distinct from 'object'
     or not v_changes ?& array['version', 'visit_date', 'arrival_time', 'guest_count', 'contact_name', 'contact_phone', 'notes',
                               'seating_section', 'room_slug', 'lines', 'added', 'equipment_slug']
     or jsonb_typeof(v_changes -> 'lines') <> 'array' or jsonb_typeof(v_changes -> 'added') <> 'array'
     or jsonb_array_length(v_changes -> 'added') > 100 then
    raise exception using errcode = 'P0001', message = 'validation_failed';
  end if;

  -- QA-029-L2: the booking must still be the one the editor opened.
  if jsonb_typeof(v_changes -> 'version') <> 'number' or (v_changes ->> 'version')::numeric <> v_preorder.version then
    raise exception using errcode = 'P0001', message = 'booking_changed';
  end if;

  -- Visit date and time --------------------------------------------------------------------------------------------
  if jsonb_typeof(v_changes -> 'visit_date') <> 'string' or (v_changes ->> 'visit_date') !~ '^\d{4}-\d{2}-\d{2}$' then
    raise exception using errcode = 'P0001', message = 'date_invalid';
  end if;
  begin
    v_visit_date := (v_changes ->> 'visit_date')::date;
  exception when others then
    raise exception using errcode = 'P0001', message = 'date_invalid';
  end;
  -- A new date may not be in the past (Malaysia calendar). The website's 2-day notice does not bind staff.
  if v_visit_date <> v_preorder.visit_date and v_visit_date < v_today then
    raise exception using errcode = 'P0001', message = 'date_in_past';
  end if;
  if jsonb_typeof(v_changes -> 'arrival_time') <> 'string'
     or (v_changes ->> 'arrival_time') !~ '^([01]\d|2[0-3]):[0-5]\d$' then
    raise exception using errcode = 'P0001', message = 'time_invalid';
  end if;
  v_arrival_time := (v_changes ->> 'arrival_time')::time;
  if v_arrival_time not between time '12:00' and time '23:00' then
    raise exception using errcode = 'P0001', message = 'time_invalid';
  end if;

  -- Guests: any whole number (user, 25 Nov 2026), within the technical cap ------------------------------------------
  if jsonb_typeof(v_changes -> 'guest_count') <> 'number'
     or (v_changes ->> 'guest_count')::numeric <> trunc((v_changes ->> 'guest_count')::numeric)
     or (v_changes ->> 'guest_count')::numeric not between 1 and 9999 then
    raise exception using errcode = 'P0001', message = 'guests_invalid';
  end if;
  v_guest_count := (v_changes ->> 'guest_count')::integer;

  -- Contact and notes ----------------------------------------------------------------------------------------------
  v_name := btrim(v_changes ->> 'contact_name');
  if jsonb_typeof(v_changes -> 'contact_name') <> 'string' or char_length(v_name) not between 1 and 120 then
    raise exception using errcode = 'P0001', message = 'name_invalid';
  end if;
  -- E.164, the database's own pattern; the staff site formats it with the website's phone rules first.
  v_phone := v_changes ->> 'contact_phone';
  if jsonb_typeof(v_changes -> 'contact_phone') <> 'string' or v_phone !~ '^\+[1-9][0-9]{6,14}$' then
    raise exception using errcode = 'P0001', message = 'phone_invalid';
  end if;
  if jsonb_typeof(v_changes -> 'notes') <> 'string' then
    raise exception using errcode = 'P0001', message = 'validation_failed';
  end if;
  v_notes := btrim(v_changes ->> 'notes');
  if char_length(v_notes) > 2000 then raise exception using errcode = 'P0001', message = 'notes_too_long'; end if;
  if v_notes = btrim(v_preorder.notes) then v_notes := v_preorder.notes; end if; -- unchanged: keep it exactly

  -- Seating and section ----------------------------------------------------------------------------------------------
  select r.slug into v_room_slug from app.rooms as r where r.id = v_preorder.room_id;
  if jsonb_typeof(v_changes -> 'room_slug') not in ('string', 'null')
     or (v_changes ->> 'room_slug') is distinct from v_room_slug then
    raise exception using errcode = 'P0001', message = 'seating_change_not_open';
  end if;
  if jsonb_typeof(v_changes -> 'seating_section') not in ('string', 'null') then
    raise exception using errcode = 'P0001', message = 'validation_failed';
  end if;
  v_section := nullif(btrim(v_changes ->> 'seating_section'), '');
  if v_section is not null and v_preorder.room_id is not null then
    raise exception using errcode = 'P0001', message = 'section_not_for_rooms';
  end if;
  if char_length(v_section) > 60 then raise exception using errcode = 'P0001', message = 'section_too_long'; end if;
  -- As in 2b: a confirmed main dining booking always keeps a section.
  if v_section is null and v_preorder.room_id is null and v_preorder.status = 'confirmed' then
    raise exception using errcode = 'P0001', message = 'section_required';
  end if;

  -- Existing lines: every line exactly once, each quantity 0 to 999 --------------------------------------------------
  select count(*) into v_line_count from app.preorder_items as i where i.preorder_id = v_preorder.id;
  if jsonb_array_length(v_changes -> 'lines') <> v_line_count
     or exists (select 1 from jsonb_array_elements(v_changes -> 'lines') as e
                 where jsonb_typeof(e) <> 'object' or jsonb_typeof(e -> 'line_id') <> 'number'
                    or jsonb_typeof(e -> 'quantity') <> 'number')
     or (select count(distinct i.id)
           from jsonb_array_elements(v_changes -> 'lines') as e
           join app.preorder_items as i
             on i.preorder_id = v_preorder.id and i.id::numeric = (e ->> 'line_id')::numeric) <> v_line_count then
    raise exception using errcode = 'P0001', message = 'order_changed';
  end if;
  if exists (select 1 from jsonb_array_elements(v_changes -> 'lines') as e
              where (e ->> 'quantity')::numeric <> trunc((e ->> 'quantity')::numeric)
                 or (e ->> 'quantity')::numeric not between 0 and 999) then
    raise exception using errcode = 'P0001', message = 'quantity_invalid';
  end if;
  select count(*) into v_kept from jsonb_array_elements(v_changes -> 'lines') as e
   where (e ->> 'quantity')::integer > 0;

  -- Added dishes: priced now, from the database, with the website's choice rules ---------------------------------------
  for v_line in
    select e.value as line from jsonb_array_elements(v_changes -> 'added') as e
  loop
    if jsonb_typeof(v_line.line) <> 'object' or jsonb_typeof(v_line.line -> 'menu_item_slug') <> 'string'
       or jsonb_typeof(v_line.line -> 'choices') <> 'object'
       or jsonb_typeof(v_line.line -> 'note') not in ('string', 'null') then
      raise exception using errcode = 'P0001', message = 'validation_failed';
    end if;
    if jsonb_typeof(v_line.line -> 'quantity') <> 'number' then
      raise exception using errcode = 'P0001', message = 'quantity_invalid';
    end if;
    v_quantity := (v_line.line ->> 'quantity')::numeric;
    if v_quantity <> trunc(v_quantity) or v_quantity not between 1 and 999 then
      raise exception using errcode = 'P0001', message = 'quantity_invalid';
    end if;
    if char_length(btrim(v_line.line ->> 'note')) > 200 then
      raise exception using errcode = 'P0001', message = 'validation_failed';
    end if;
    select m.* into v_item from app.menu_items as m
     where m.outlet_id = v_preorder.outlet_id and m.slug = v_line.line ->> 'menu_item_slug'
       and m.is_available and m.is_verified and m.price_sen is not null;
    if not found then raise exception using errcode = 'P0001', message = 'item_unavailable'; end if;
    select c.* into v_eval from private.evaluate_choices(v_item.option_groups, v_line.line -> 'choices') as c;
    -- Strict, as the submit function: every key sent must be a real chosen option with the same count.
    if not v_eval.is_valid or v_eval.canonical <> (v_line.line -> 'choices')
       or cardinality(v_eval.summary) > 50
       or exists (select 1 from unnest(v_eval.summary) as s (t) where char_length(s.t) not between 1 and 300)
       or octet_length(v_eval.canonical::text) > 4000 then
      raise exception using errcode = 'P0001', message = 'choice_invalid';
    end if;
    v_unit := v_item.price_sen + v_eval.price_sen;
    if v_unit * v_quantity > 100000000 then raise exception using errcode = 'P0001', message = 'total_too_large'; end if;
    v_added := v_added || jsonb_build_array(jsonb_build_object(
      'menu_item_id', v_item.id, 'item_name', v_item.name, 'zeoniq_code', v_item.zeoniq_code,
      'quantity', v_quantity, 'choices', v_eval.canonical, 'summary', to_jsonb(v_eval.summary),
      'note', nullif(btrim(v_line.line ->> 'note'), ''), 'unit_price_sen', v_unit));
  end loop;

  if v_kept + jsonb_array_length(v_added) = 0 then raise exception using errcode = 'P0001', message = 'order_empty'; end if;
  if v_kept + jsonb_array_length(v_added) > 100 then
    raise exception using errcode = 'P0001', message = 'too_many_lines';
  end if;

  -- Equipment: at most one option (user, 23 Nov 2026) -------------------------------------------------------------------
  if jsonb_typeof(v_changes -> 'equipment_slug') not in ('string', 'null') then
    raise exception using errcode = 'P0001', message = 'validation_failed';
  end if;
  v_equipment_slug := v_changes ->> 'equipment_slug';
  select string_agg(x.slug, ',' order by x.slug) as slugs, string_agg(e.extra_name, ', ' order by x.slug) as names
    into v_old_equipment
    from app.preorder_extras as e join app.extras as x on x.id = e.extra_id
   where e.preorder_id = v_preorder.id and x.kind = 'equipment';
  if v_equipment_slug is distinct from v_old_equipment.slugs and v_equipment_slug is not null then
    select x.* into v_new_equipment from app.extras as x
     where x.outlet_id = v_preorder.outlet_id and x.slug = v_equipment_slug and x.kind = 'equipment' and x.is_active;
    if not found
       or exists (select 1 from app.rooms as r where r.id = v_preorder.room_id and not r.accepts_equipment) then
      raise exception using errcode = 'P0001', message = 'extra_unavailable';
    end if;
  end if;

  -- The list of changes, in words-friendly pieces (never the name, phone or notes themselves) ---------------------------
  if v_visit_date <> v_preorder.visit_date then
    v_log := v_log || jsonb_build_array(jsonb_build_object('field', 'visit_date', 'from', v_preorder.visit_date, 'to', v_visit_date));
  end if;
  if v_arrival_time <> v_preorder.arrival_time then
    v_log := v_log || jsonb_build_array(jsonb_build_object('field', 'arrival_time',
      'from', to_char(v_preorder.arrival_time, 'HH24:MI'), 'to', to_char(v_arrival_time, 'HH24:MI')));
  end if;
  if v_guest_count <> v_preorder.guest_count then
    v_log := v_log || jsonb_build_array(jsonb_build_object('field', 'guest_count', 'from', v_preorder.guest_count, 'to', v_guest_count));
  end if;
  if v_name <> v_preorder.contact_name then v_log := v_log || '[{"field": "contact_name"}]'::jsonb; end if;
  if v_phone <> v_preorder.contact_phone then v_log := v_log || '[{"field": "contact_phone"}]'::jsonb; end if;
  if v_notes <> v_preorder.notes then v_log := v_log || '[{"field": "notes"}]'::jsonb; end if;
  if v_section is distinct from v_preorder.seating_section then
    v_log := v_log || jsonb_build_array(jsonb_build_object('field', 'section', 'from', v_preorder.seating_section, 'to', v_section));
  end if;
  -- Lines are numbered as on screen (basket order) and named with their choices, never their note.
  v_log := v_log || coalesce((
    select jsonb_agg(case when n.quantity = 0
             then jsonb_build_object('field', 'line_removed', 'line', l.number, 'item_name', l.item_name,
                                     'choices', l.choices, 'quantity', l.quantity)
             else jsonb_build_object('field', 'line_quantity', 'line', l.number, 'item_name', l.item_name,
                                     'choices', l.choices, 'from', l.quantity, 'to', n.quantity) end
             order by l.number)
      from (select i.id, i.item_name, i.quantity, row_number() over (order by i.id) as number,
                   left(array_to_string(array(select btrim(s.t) from unnest(i.selection_summary) as s (t)), ', '), 200) as choices
              from app.preorder_items as i where i.preorder_id = v_preorder.id) as l
      join (select (e ->> 'line_id')::bigint as id, (e ->> 'quantity')::integer as quantity
              from jsonb_array_elements(v_changes -> 'lines') as e) as n on n.id = l.id
     where n.quantity <> l.quantity), '[]'::jsonb);
  v_log := v_log || coalesce((
    select jsonb_agg(jsonb_build_object('field', 'line_added', 'item_name', a ->> 'item_name',
             'choices', left(array_to_string(array(select btrim(s.t) from jsonb_array_elements_text(a -> 'summary') as s (t)), ', '), 200),
             'quantity', (a ->> 'quantity')::integer, 'unit_price_sen', (a ->> 'unit_price_sen')::bigint))
      from jsonb_array_elements(v_added) as a), '[]'::jsonb);
  if v_equipment_slug is distinct from v_old_equipment.slugs then
    v_log := v_log || jsonb_build_array(jsonb_build_object('field', 'equipment',
      'from', v_old_equipment.names, 'to', case when v_equipment_slug is null then null else v_new_equipment.name end,
      'unit_price_sen', case when v_equipment_slug is null then null else v_new_equipment.unit_price_sen end));
  end if;
  if jsonb_array_length(v_log) = 0 then raise exception using errcode = 'P0001', message = 'no_changes'; end if;

  -- Write -------------------------------------------------------------------------------------------------------------
  delete from app.preorder_items as i
   using jsonb_array_elements(v_changes -> 'lines') as e
   where i.preorder_id = v_preorder.id and i.id = (e ->> 'line_id')::bigint and (e ->> 'quantity')::integer = 0;
  -- Existing lines keep their stored unit price; only the quantity and its line total change.
  update app.preorder_items as i
     set quantity = (e ->> 'quantity')::integer, line_total_sen = i.unit_price_sen * (e ->> 'quantity')::integer
    from jsonb_array_elements(v_changes -> 'lines') as e
   where i.preorder_id = v_preorder.id and i.id = (e ->> 'line_id')::bigint
     and (e ->> 'quantity')::integer > 0 and (e ->> 'quantity')::integer <> i.quantity;
  -- Added dishes go after the existing lines, in the order staff added them.
  insert into app.preorder_items (preorder_id, outlet_id, menu_item_id, item_name, zeoniq_code, quantity, choices,
                                  selection_summary, note, unit_price_sen, line_total_sen)
  select v_preorder.id, v_preorder.outlet_id, (a.value ->> 'menu_item_id')::bigint, a.value ->> 'item_name',
         a.value ->> 'zeoniq_code', (a.value ->> 'quantity')::integer, a.value -> 'choices',
         array(select jsonb_array_elements_text(a.value -> 'summary')), a.value ->> 'note',
         (a.value ->> 'unit_price_sen')::integer,
         (a.value ->> 'unit_price_sen')::integer * (a.value ->> 'quantity')::integer
    from jsonb_array_elements(v_added) with ordinality as a
   order by a.ordinality;
  -- New equipment replaces the old at today's listed price; unchanged equipment keeps its stored price.
  if v_equipment_slug is distinct from v_old_equipment.slugs then
    delete from app.preorder_extras as e
     using app.extras as x
     where e.preorder_id = v_preorder.id and x.id = e.extra_id and x.kind = 'equipment';
    if v_equipment_slug is not null then
      insert into app.preorder_extras (preorder_id, outlet_id, extra_id, extra_name, quantity, unit_price_sen, line_total_sen)
      values (v_preorder.id, v_preorder.outlet_id, v_new_equipment.id, v_new_equipment.name, 1,
              v_new_equipment.unit_price_sen, v_new_equipment.unit_price_sen);
    end if;
  end if;

  -- Totals, recalculated from the stored lines (section 3; same formula as submit_preorder).
  select coalesce(sum(i.line_total_sen), 0) into v_subtotal from app.preorder_items as i where i.preorder_id = v_preorder.id;
  select coalesce(sum(e.line_total_sen), 0) into v_extras from app.preorder_extras as e where e.preorder_id = v_preorder.id;
  v_sst := ((v_subtotal + v_extras) * v_preorder.sst_rate_bp + 5000) / 10000;
  v_service := ((v_subtotal + v_extras) * v_preorder.service_charge_rate_bp + 5000) / 10000;
  v_total := v_subtotal + v_extras + v_sst + v_service;
  if v_total > 100000000 then raise exception using errcode = 'P0001', message = 'total_too_large'; end if;
  if v_total <> v_preorder.total_sen then
    v_log := v_log || jsonb_build_array(jsonb_build_object('field', 'total_sen', 'from', v_preorder.total_sen, 'to', v_total));
  end if;

  update app.preorders as p
     set visit_date = v_visit_date, arrival_time = v_arrival_time,
         starts_at = (v_visit_date + v_arrival_time) at time zone 'Asia/Kuala_Lumpur',
         guest_count = v_guest_count, contact_name = v_name, contact_phone = v_phone, notes = v_notes,
         subtotal_sen = v_subtotal, extras_sen = v_extras, sst_sen = v_sst, service_charge_sen = v_service,
         total_sen = v_total
   where p.id = v_preorder.id;
  if v_section is distinct from v_preorder.seating_section then
    update app.preorders as p set seating_section = v_section where p.id = v_preorder.id;
  end if;

  insert into app.preorder_changes (preorder_id, outlet_id, changed_by, changed_by_username, action,
                                    from_status, to_status, details)
  values (v_preorder.id, v_preorder.outlet_id, v_staff.user_id, v_staff.username, 'edit',
          v_preorder.status, v_preorder.status, jsonb_build_object('changes', v_log));

  return query select p.reference, p.status, p.total_sen from app.preorders as p where p.id = v_preorder.id;

exception
  when sqlstate 'P0001' then
    raise;
  -- Postgres's own message for these can quote the row (with the customer's details), so only a code leaves (S13).
  when integrity_constraint_violation or data_exception then
    declare
      v_state text;
      v_constraint text;
    begin
      get stacked diagnostics v_state = returned_sqlstate, v_constraint = constraint_name;
      raise exception using errcode = v_state, message = 'validation_failed', constraint = v_constraint;
    end;
end;
$$;
comment on function api.staff_edit_preorder(text, text) is
  'Staff: edit a pending or confirmed booking; totals recalculated from database prices; one log row. BE-034.';

-- S22: only signed-in users may call it (and the body then requires an active staff row).
revoke all on function api.staff_edit_preorder(text, text) from public, anon;
grant execute on function api.staff_edit_preorder(text, text) to authenticated;

-- 5. Totals always match the stored lines (QA-029-M1) -------------------------------------------------------------
-- Staff hold update rights on the totals and line quantities so the edit function can write them. This check makes a
-- direct change useless: at the end of the transaction, a booking whose totals or lines a staff account touched must
-- have totals equal to its stored lines and extras, with its own stored rates and the submit function's rounding.
-- It runs at commit (deferred), because the edit changes the lines first and the totals after. It checks only staff
-- (authenticated) changes: the website's submit path (app_submitter) already reprices on the server and may not read
-- these tables back, and running it there would break it.
create function private.check_preorder_totals()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_preorder_id bigint;
  v_preorder app.preorders%rowtype;
  v_subtotal bigint;
  v_extras bigint;
begin
  if current_user <> 'authenticated' then return null; end if;
  -- Which booking: the row itself, or the line's booking (the old row when it was deleted).
  if tg_table_name = 'preorders' then v_preorder_id := new.id;
  elsif tg_op = 'DELETE' then v_preorder_id := old.preorder_id;
  else v_preorder_id := new.preorder_id;
  end if;
  select p.* into v_preorder from app.preorders as p where p.id = v_preorder_id;
  if not found then return null; end if;
  select coalesce(sum(i.line_total_sen), 0) into v_subtotal from app.preorder_items as i where i.preorder_id = v_preorder_id;
  select coalesce(sum(e.line_total_sen), 0) into v_extras from app.preorder_extras as e where e.preorder_id = v_preorder_id;
  if v_preorder.subtotal_sen <> v_subtotal or v_preorder.extras_sen <> v_extras
     or v_preorder.sst_sen <> ((v_subtotal + v_extras) * v_preorder.sst_rate_bp + 5000) / 10000
     or v_preorder.service_charge_sen <> ((v_subtotal + v_extras) * v_preorder.service_charge_rate_bp + 5000) / 10000 then
    raise exception using errcode = 'P0001', message = 'totals_mismatch';
  end if;
  return null;
end;
$$;
revoke all on function private.check_preorder_totals() from public, anon, authenticated;

create constraint trigger check_preorder_totals
  after update of subtotal_sen, extras_sen, sst_sen, service_charge_sen, total_sen on app.preorders
  deferrable initially deferred
  for each row execute function private.check_preorder_totals();
create constraint trigger check_preorder_totals
  after insert or update or delete on app.preorder_items
  deferrable initially deferred
  for each row execute function private.check_preorder_totals();
create constraint trigger check_preorder_totals
  after insert or update or delete on app.preorder_extras
  deferrable initially deferred
  for each row execute function private.check_preorder_totals();

-- 6. The staff list shows the version (added at the end: create or replace may only add columns there) -------------
create or replace view api.staff_preorders with (security_invoker = true) as
select p.reference, p.brand, o.slug as outlet_slug, r.slug as room_slug, r.name as room_name,
       p.visit_date, p.arrival_time, p.guest_count, p.contact_name, p.contact_phone, p.notes, p.status,
       p.confirmed_at, p.completed_at, p.cancelled_at, p.cancelled_by, p.cancel_reason,
       p.is_weekend_rate, p.min_spend_sen, p.deposit_sen,
       p.subtotal_sen, p.extras_sen, p.sst_sen, p.service_charge_sen, p.total_sen, p.created_at,
       p.seating_section, p.version
  from app.preorders as p
  join app.outlets as o on o.id = p.outlet_id
  left join app.rooms as r on r.id = p.room_id;
