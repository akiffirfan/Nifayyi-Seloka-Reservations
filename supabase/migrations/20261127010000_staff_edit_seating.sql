-- Step 3 (BACKEND.md 4.2, 5.5, 7.1; BE-037): the staff edit may change the seating and the extra hours.
--
-- Rules (PRODUCT.md, user 24 to 26 Nov 2026): staff may change everything except the outlet. A pending or confirmed
-- booking may move between the main dining area (no room) and an event room of its own outlet, or from one room to
-- another. The room must be active and have a cleanup gap set (else room_booking_not_open, as on the website).
--   * Room terms (weekend rate, minimum spend, deposit) follow the new room and the visit date (Saturday and Sunday
--     are the weekend); the main dining area has none. A date edit that moves a room booking between weekday and
--     weekend now also switches the terms (the 2c function kept the old ones: fixed here). Otherwise the stored
--     terms stay as they were.
--   * Moving into a room clears the section (rooms take none). A confirmed booking moved to the main dining area
--     needs a section (section_required), as at confirm.
--   * The room row follows: created when moving into a room (held at once when the booking is confirmed, so a clash
--     is refused with room_unavailable), removed when moving to the main dining area, replaced when switching rooms.
--   * Extra hours (key extra_hours, 0 to the extra's max_quantity) only with a room that has fixed hours; the held
--     time grows or shrinks with them. Equipment stays allowed in the main dining area (user, 25 Nov 2026).
--
-- Price of extra hours (S2, section 3): a new extra-hour line is priced from app.extras today; a changed quantity
-- keeps the line's stored unit price, the same rule as a dish line's quantity (16 Nov 2026). Unchanged lines keep
-- their price.
--
-- Foreign key choice: app.room_bookings (preorder_id, room_id) references app.preorders (id, room_id). It is not
-- deferrable, so a booking's room_id cannot change while its room row points at the old room. Rather than making the
-- key deferrable (which weakens it for every other writer), the edit deletes the old row first, changes the booking,
-- and inserts a new row for the new room, all in one transaction. The deferred check check_room_booking_matches still
-- proves at commit that the booking and its row agree.
--
-- Backstops for direct writes (schema app is never exposed, S7, but staff hold the grants the function uses):
--   * private.check_room_terms (before update on preorders, staff only): new room active with a gap, no section in a
--     room, a confirmed main dining booking keeps its section, terms equal the room's for the date, no extra hours
--     without a timed room.
--   * check_room_booking_matches now also checks, for staff writes, that a held time inserted or changed (or a
--     booking whose extras changed) is exactly start + included + extra hours + gap.
--   * Policies: room rows only for the caller's outlet, the booking's own room, active exactly when confirmed;
--     extra-hour lines at the listed price (new) and within max_quantity, only for a timed room.
--
-- New error codes (S13): extra_hours_invalid, extra_hours_need_room, room_terms_mismatch. seating_change_not_open is
-- no longer used.

-- 1. Write rights ----------------------------------------------------------------------------------------------------
grant update (room_id, is_weekend_rate, min_spend_sen, deposit_sen) on app.preorders to authenticated;

-- Cancelled and completed bookings stay frozen for these columns too.
drop trigger check_edit_open on app.preorders;
create trigger check_edit_open
  before update of visit_date, arrival_time, starts_at, guest_count, contact_name, contact_phone, notes,
                   subtotal_sen, extras_sen, sst_sen, service_charge_sen, total_sen,
                   room_id, is_weekend_rate, min_spend_sen, deposit_sen
  on app.preorders
  for each row execute function private.check_edit_open();

-- Room rows: staff insert (moving into a room) and delete (moving out or switching rooms).
create policy room_bookings_insert_staff on app.room_bookings
  for insert to authenticated
  with check (exists (select 1 from app.preorders as p
                        join app.staff_members as s on s.user_id = (select auth.uid()) and s.is_active
                                                   and (s.outlet_id is null or s.outlet_id = p.outlet_id)
                       where p.id = room_bookings.preorder_id and p.room_id = room_bookings.room_id
                         and p.status in ('pending', 'confirmed')
                         and room_bookings.is_active = (p.status = 'confirmed')));
create policy room_bookings_delete_staff on app.room_bookings
  for delete to authenticated
  using (exists (select 1 from app.preorders as p
                   join app.staff_members as s on s.user_id = (select auth.uid()) and s.is_active
                                              and (s.outlet_id is null or s.outlet_id = p.outlet_id)
                  where p.id = room_bookings.preorder_id and p.status in ('pending', 'confirmed')));
grant insert (preorder_id, room_id, blocked_during, is_active) on app.room_bookings to authenticated;
grant delete on app.room_bookings to authenticated;
-- The held time is worked out by the same function the website uses (private is not exposed, S7).
grant execute on function private.room_block(timestamptz, integer, integer, integer) to authenticated;

-- Extras: equipment as before (one option, quantity 1, listed price); extra hours at the listed price, within the
-- maximum, only for a booking in a room with fixed hours.
drop policy preorder_extras_insert_staff on app.preorder_extras;
create policy preorder_extras_insert_staff on app.preorder_extras
  for insert to authenticated
  with check (exists (select 1 from app.staff_members as s
                       where s.user_id = (select auth.uid()) and s.is_active
                         and (s.outlet_id is null or s.outlet_id = preorder_extras.outlet_id))
              and exists (select 1 from app.preorders as p
                           where p.id = preorder_extras.preorder_id and p.status in ('pending', 'confirmed'))
              and exists (select 1 from app.extras as x
                           where x.id = preorder_extras.extra_id and x.outlet_id = preorder_extras.outlet_id
                             and x.is_active and preorder_extras.unit_price_sen = x.unit_price_sen
                             and ((x.kind = 'equipment' and preorder_extras.quantity = 1)
                                  or (x.kind = 'extra_hour'
                                      and preorder_extras.quantity <= coalesce(x.max_quantity, 0)
                                      and exists (select 1 from app.preorders as p
                                                    join app.rooms as r on r.id = p.room_id
                                                   where p.id = preorder_extras.preorder_id
                                                     and r.included_hours is not null)))));
-- Only the quantity of an extra-hour line changes; its stored unit price never does.
create policy preorder_extras_update_staff on app.preorder_extras
  for update to authenticated
  using (exists (select 1 from app.staff_members as s
                  where s.user_id = (select auth.uid()) and s.is_active
                    and (s.outlet_id is null or s.outlet_id = preorder_extras.outlet_id))
         and exists (select 1 from app.preorders as p
                      where p.id = preorder_extras.preorder_id and p.status in ('pending', 'confirmed')))
  with check (exists (select 1 from app.staff_members as s
                       where s.user_id = (select auth.uid()) and s.is_active
                         and (s.outlet_id is null or s.outlet_id = preorder_extras.outlet_id))
              and exists (select 1 from app.extras as x
                           join app.preorders as p on p.id = preorder_extras.preorder_id
                           join app.rooms as r on r.id = p.room_id
                          where x.id = preorder_extras.extra_id and x.kind = 'extra_hour' and x.is_active
                            and preorder_extras.quantity <= coalesce(x.max_quantity, 0)
                            and r.included_hours is not null));
grant update (quantity, line_total_sen) on app.preorder_extras to authenticated;

-- 2. Backstop on the booking's seating and terms (staff writes) -------------------------------------------------------
create function private.check_room_terms()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_room app.rooms%rowtype;
  v_is_weekend boolean := extract(isodow from new.visit_date) in (6, 7);
begin
  -- The website (app_submitter) only inserts, and postgres is the operator; only staff updates are checked.
  if current_user <> 'authenticated' then return new; end if;
  if new.room_id is null then
    if new.status = 'confirmed' and new.seating_section is null then
      raise exception using errcode = 'P0001', message = 'section_required';
    end if;
  else
    select r.* into v_room from app.rooms as r where r.id = new.room_id;
    if new.room_id is distinct from old.room_id and (not found or not v_room.is_active or v_room.turnaround_minutes is null) then
      raise exception using errcode = 'P0001', message = 'room_booking_not_open';
    end if;
    if new.seating_section is not null then
      raise exception using errcode = 'P0001', message = 'section_not_for_rooms';
    end if;
    if new.is_weekend_rate is distinct from v_is_weekend
       or ((new.room_id, new.is_weekend_rate, new.min_spend_sen, new.deposit_sen)
             is distinct from (old.room_id, old.is_weekend_rate, old.min_spend_sen, old.deposit_sen)
           and (new.min_spend_sen is distinct from
                  case when v_is_weekend then v_room.min_spend_weekend_sen else v_room.min_spend_weekday_sen end
                or new.deposit_sen is distinct from
                  case when v_is_weekend then v_room.deposit_weekend_sen else v_room.deposit_weekday_sen end)) then
      raise exception using errcode = 'P0001', message = 'room_terms_mismatch';
    end if;
  end if;
  -- Extra hours belong only to a room with fixed hours.
  if new.room_id is distinct from old.room_id and (new.room_id is null or v_room.included_hours is null)
     and exists (select 1 from app.preorder_extras as e join app.extras as x on x.id = e.extra_id
                  where e.preorder_id = new.id and x.kind = 'extra_hour') then
    raise exception using errcode = 'P0001', message = 'extra_hours_need_room';
  end if;
  return new;
end;
$$;
revoke all on function private.check_room_terms() from public, anon, authenticated;
create trigger check_room_terms
  before update of room_id, visit_date, is_weekend_rate, min_spend_sen, deposit_sen, seating_section on app.preorders
  for each row execute function private.check_room_terms();

-- 3. The room-row check also proves the held length for staff writes ---------------------------------------------------
create or replace function private.check_room_booking_matches()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_preorder_id bigint;
  v_status text;
  v_room_id bigint;
  v_starts_at timestamptz;
  v_row_room_id bigint;
  v_row_is_active boolean;
  v_row_blocked tstzrange;
  v_room app.rooms%rowtype;
  v_extra_hours integer;
  v_is_length_checked boolean := false;
begin
  -- Extras matter only for the held length, which is checked for staff writes only.
  if tg_table_name = 'preorder_extras' and current_user <> 'authenticated' then return null; end if;

  if tg_table_name = 'preorders' then
    v_preorder_id := new.id;
  elsif tg_op = 'DELETE' then
    v_preorder_id := old.preorder_id;
  else
    v_preorder_id := new.preorder_id;
  end if;

  select p.status, p.room_id, p.starts_at into v_status, v_room_id, v_starts_at
    from app.preorders as p where p.id = v_preorder_id;
  if not found then
    -- The booking itself was deleted (its rows go with it by cascade): nothing left to compare.
    if tg_table_name in ('room_bookings', 'preorder_extras') and tg_op = 'DELETE' then return null; end if;
    raise exception using errcode = 'P0001', message = 'room_booking_mismatch';
  end if;

  select b.room_id, b.is_active, b.blocked_during into v_row_room_id, v_row_is_active, v_row_blocked
    from app.room_bookings as b where b.preorder_id = v_preorder_id;
  if v_room_id is null then
    if found then raise exception using errcode = 'P0001', message = 'room_booking_mismatch'; end if;
    return null;
  end if;
  if not found
     or v_row_room_id <> v_room_id
     or v_row_is_active <> (v_status in ('confirmed', 'completed'))
     or lower(v_row_blocked) <> v_starts_at then
    raise exception using errcode = 'P0001', message = 'room_booking_mismatch';
  end if;

  -- BE-037: a staff write that sets the held time or the extras must leave exactly start + included hours + extra
  -- hours + cleanup gap (a room with no gap set is an old, closed room and is not checked).
  -- (Nested ifs: PL/pgSQL may read every part of one condition, and only room rows have blocked_during.)
  if current_user = 'authenticated' and tg_table_name = 'room_bookings' then
    if tg_op = 'INSERT' then
      v_is_length_checked := true;
    elsif tg_op = 'UPDATE' then
      v_is_length_checked := old.blocked_during is distinct from new.blocked_during;
    end if;
  end if;
  if current_user = 'authenticated' and (tg_table_name = 'preorder_extras' or v_is_length_checked) then
    select r.* into v_room from app.rooms as r where r.id = v_room_id;
    if v_room.turnaround_minutes is not null then
      select coalesce(sum(e.quantity), 0) into v_extra_hours
        from app.preorder_extras as e join app.extras as x on x.id = e.extra_id
       where e.preorder_id = v_preorder_id and x.kind = 'extra_hour';
      if v_row_blocked <> private.room_block(v_starts_at, v_room.included_hours, v_extra_hours, v_room.turnaround_minutes) then
        raise exception using errcode = 'P0001', message = 'room_booking_mismatch';
      end if;
    end if;
  end if;
  return null;
end;
$$;

create constraint trigger check_room_booking_matches
  after insert or update or delete on app.preorder_extras
  deferrable initially deferred
  for each row execute function private.check_room_booking_matches();

-- 4. The edit function ------------------------------------------------------------------------------------------------
-- Reissued whole (create or replace keeps grants and owner). p_changes as in 2c, with room_slug now changeable and a
-- new required key:
--   { ..., "room_slug": null | "theater-private-room", "extra_hours": 0, ... }
create or replace function api.staff_edit_preorder(p_reference text, p_changes text)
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
  v_starts_at timestamptz;
  v_guest_count integer;
  v_name text;
  v_phone text;
  v_notes text;
  v_section text;
  v_old_room app.rooms%rowtype;
  v_new_room app.rooms%rowtype;
  v_new_room_id bigint;
  v_is_seating_changed boolean := false;
  v_is_weekend boolean;
  v_is_weekend_rate boolean;
  v_min_spend integer;
  v_deposit integer;
  v_extra_hours integer;
  v_old_hours record;
  v_hour_extra app.extras%rowtype;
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
                               'seating_section', 'room_slug', 'lines', 'added', 'equipment_slug', 'extra_hours']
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
  v_starts_at := (v_visit_date + v_arrival_time) at time zone 'Asia/Kuala_Lumpur';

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

  -- Seating (BE-037): main dining area (null) or an event room of the same outlet ------------------------------------
  if jsonb_typeof(v_changes -> 'room_slug') not in ('string', 'null') then
    raise exception using errcode = 'P0001', message = 'validation_failed';
  end if;
  select r.* into v_old_room from app.rooms as r where r.id = v_preorder.room_id;
  if (v_changes ->> 'room_slug') is distinct from v_old_room.slug then
    v_is_seating_changed := true;
    if (v_changes ->> 'room_slug') is not null then
      select r.* into v_new_room from app.rooms as r
       where r.outlet_id = v_preorder.outlet_id and r.slug = v_changes ->> 'room_slug' and r.is_active;
      -- Unknown, inactive, another outlet's, or no cleanup gap set yet: closed, as on the website (S24).
      if not found or v_new_room.turnaround_minutes is null then
        raise exception using errcode = 'P0001', message = 'room_booking_not_open';
      end if;
    end if;
  else
    v_new_room := v_old_room;
  end if;
  v_new_room_id := v_new_room.id;

  -- Room terms: from the room for the visit date when the room changes or the date crosses weekday/weekend.
  v_is_weekend := extract(isodow from v_visit_date) in (6, 7);
  if v_new_room_id is null then
    v_is_weekend_rate := null; v_min_spend := null; v_deposit := null;
  elsif v_is_seating_changed or v_is_weekend is distinct from v_preorder.is_weekend_rate then
    v_is_weekend_rate := v_is_weekend;
    v_min_spend := case when v_is_weekend then v_new_room.min_spend_weekend_sen else v_new_room.min_spend_weekday_sen end;
    v_deposit := case when v_is_weekend then v_new_room.deposit_weekend_sen else v_new_room.deposit_weekday_sen end;
  else
    v_is_weekend_rate := v_preorder.is_weekend_rate; v_min_spend := v_preorder.min_spend_sen; v_deposit := v_preorder.deposit_sen;
  end if;

  -- Section ----------------------------------------------------------------------------------------------------------
  if jsonb_typeof(v_changes -> 'seating_section') not in ('string', 'null') then
    raise exception using errcode = 'P0001', message = 'validation_failed';
  end if;
  v_section := nullif(btrim(v_changes ->> 'seating_section'), '');
  if v_section is not null and v_new_room_id is not null then
    -- Moving into a room clears the old section; a booking staying in its room never takes one.
    if v_is_seating_changed then v_section := null;
    else raise exception using errcode = 'P0001', message = 'section_not_for_rooms';
    end if;
  end if;
  if char_length(v_section) > 60 then raise exception using errcode = 'P0001', message = 'section_too_long'; end if;
  -- As in 2b: a confirmed main dining booking always keeps a section.
  if v_section is null and v_new_room_id is null and v_preorder.status = 'confirmed' then
    raise exception using errcode = 'P0001', message = 'section_required';
  end if;

  -- Extra hours: 0 to the listed maximum, only in a room with fixed hours ---------------------------------------------
  if jsonb_typeof(v_changes -> 'extra_hours') <> 'number'
     or (v_changes ->> 'extra_hours')::numeric <> trunc((v_changes ->> 'extra_hours')::numeric)
     or (v_changes ->> 'extra_hours')::numeric not between 0 and 99 then
    raise exception using errcode = 'P0001', message = 'extra_hours_invalid';
  end if;
  v_extra_hours := (v_changes ->> 'extra_hours')::integer;
  select e.id, e.extra_id, e.quantity, e.unit_price_sen into v_old_hours
    from app.preorder_extras as e join app.extras as x on x.id = e.extra_id
   where e.preorder_id = v_preorder.id and x.kind = 'extra_hour';
  if v_extra_hours > 0 and (v_new_room_id is null or v_new_room.included_hours is null) then
    raise exception using errcode = 'P0001', message = 'extra_hours_need_room';
  end if;
  if v_extra_hours > 0 and v_extra_hours is distinct from v_old_hours.quantity then
    -- A changed line keeps its extra; a new line takes the outlet's active extra-hour option.
    select x.* into v_hour_extra from app.extras as x
     where x.outlet_id = v_preorder.outlet_id and x.kind = 'extra_hour' and x.is_active
       and (v_old_hours.extra_id is null or x.id = v_old_hours.extra_id)
     order by x.id limit 1;
    if not found or v_extra_hours > coalesce(v_hour_extra.max_quantity, 0) then
      raise exception using errcode = 'P0001', message = 'extra_hours_invalid';
    end if;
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

  -- Equipment: at most one option (user, 23 Nov 2026); allowed in the main dining area (25 Nov 2026) -------------------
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
    if not found then raise exception using errcode = 'P0001', message = 'extra_unavailable'; end if;
  end if;
  -- The (new) room must take equipment if the booking keeps or gets some.
  if v_equipment_slug is not null and v_new_room_id is not null and not v_new_room.accepts_equipment then
    raise exception using errcode = 'P0001', message = 'extra_unavailable';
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
  -- Seating by room name; null means the main dining area.
  if v_is_seating_changed then
    v_log := v_log || jsonb_build_array(jsonb_build_object('field', 'seating', 'from', v_old_room.name, 'to', v_new_room.name));
  end if;
  if v_section is distinct from v_preorder.seating_section then
    v_log := v_log || jsonb_build_array(jsonb_build_object('field', 'section', 'from', v_preorder.seating_section, 'to', v_section));
  end if;
  if (v_min_spend, v_deposit) is distinct from (v_preorder.min_spend_sen, v_preorder.deposit_sen) then
    v_log := v_log || jsonb_build_array(jsonb_build_object('field', 'room_terms',
      'from_min_spend_sen', v_preorder.min_spend_sen, 'to_min_spend_sen', v_min_spend,
      'from_deposit_sen', v_preorder.deposit_sen, 'to_deposit_sen', v_deposit));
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
  if v_extra_hours <> coalesce(v_old_hours.quantity, 0) then
    v_log := v_log || jsonb_build_array(jsonb_build_object('field', 'extra_hours',
      'from', coalesce(v_old_hours.quantity, 0), 'to', v_extra_hours,
      'unit_price_sen', case when v_extra_hours = 0 then null
                             else coalesce(v_old_hours.unit_price_sen, v_hour_extra.unit_price_sen) end));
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
  -- Extra hours removed: before the seating changes, so a booking leaving its room has none left.
  if v_extra_hours = 0 and v_old_hours.id is not null then
    delete from app.preorder_extras as e where e.id = v_old_hours.id;
  end if;
  -- The old room row goes before the booking's room changes (the foreign key, see the header).
  if v_is_seating_changed and v_old_room.id is not null then
    delete from app.room_bookings as b where b.preorder_id = v_preorder.id;
  end if;
  if v_is_seating_changed or (v_is_weekend_rate, v_min_spend, v_deposit, v_section)
                             is distinct from (v_preorder.is_weekend_rate, v_preorder.min_spend_sen, v_preorder.deposit_sen,
                                               v_preorder.seating_section) then
    update app.preorders as p
       set room_id = v_new_room_id, is_weekend_rate = v_is_weekend_rate, min_spend_sen = v_min_spend,
           deposit_sen = v_deposit, seating_section = v_section, visit_date = v_visit_date
     where p.id = v_preorder.id;
  end if;
  -- Extra hours added or changed: after the seating, so the booking is already in its timed room.
  if v_extra_hours > 0 and v_extra_hours is distinct from v_old_hours.quantity then
    if v_old_hours.id is not null then
      update app.preorder_extras as e
         set quantity = v_extra_hours, line_total_sen = e.unit_price_sen * v_extra_hours
       where e.id = v_old_hours.id;
    else
      insert into app.preorder_extras (preorder_id, outlet_id, extra_id, extra_name, quantity, unit_price_sen, line_total_sen)
      values (v_preorder.id, v_preorder.outlet_id, v_hour_extra.id, v_hour_extra.name, v_extra_hours,
              v_hour_extra.unit_price_sen, v_hour_extra.unit_price_sen * v_extra_hours);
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
     set visit_date = v_visit_date, arrival_time = v_arrival_time, starts_at = v_starts_at,
         guest_count = v_guest_count, contact_name = v_name, contact_phone = v_phone, notes = v_notes,
         subtotal_sen = v_subtotal, extras_sen = v_extras, sst_sen = v_sst, service_charge_sen = v_service,
         total_sen = v_total
   where p.id = v_preorder.id;

  -- The room row: a new one for a new room (held at once when confirmed), or the held time recalculated for the
  -- date, time and extra hours. Another held booking in that time refuses the edit.
  if v_new_room_id is not null and v_new_room.turnaround_minutes is not null then
    begin
      if v_is_seating_changed then
        insert into app.room_bookings (preorder_id, room_id, blocked_during, is_active)
        values (v_preorder.id, v_new_room_id,
                private.room_block(v_starts_at, v_new_room.included_hours, v_extra_hours, v_new_room.turnaround_minutes),
                v_preorder.status = 'confirmed');
      else
        update app.room_bookings as b
           set blocked_during = private.room_block(v_starts_at, v_new_room.included_hours, v_extra_hours,
                                                   v_new_room.turnaround_minutes)
         where b.preorder_id = v_preorder.id
           and b.blocked_during <> private.room_block(v_starts_at, v_new_room.included_hours, v_extra_hours,
                                                      v_new_room.turnaround_minutes);
      end if;
    exception
      when exclusion_violation then
        raise exception using errcode = 'P0001', message = 'room_unavailable';
    end;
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
  'Staff: edit a pending or confirmed booking, including seating and extra hours; totals recalculated from database prices; one log row. BE-034, BE-037.';
