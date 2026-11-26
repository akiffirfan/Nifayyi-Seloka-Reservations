-- Step 3 (BACKEND.md 4.2, 5.5, 7; BE-036): event rooms (Private Room, Dining Hall) open for booking.
--
-- Rules (user, 26 Nov 2026, session 19; PRODUCT.md): customers may send room requests freely. A request is saved
-- 'pending' and holds nothing. When staff confirm it, the room is held from the start time for the room's included
-- hours plus any extra hours plus the room's cleanup gap (turnaround_minutes, 180 for both rooms). A confirm that
-- overlaps another held booking of the same room is refused with room_unavailable, and staff decide what to do.
-- Cancelling frees the time at once. A completed booking keeps its row (it is in the past, so it blocks nobody new).
--
-- Pieces:
--   1. app.room_bookings: one row per room booking; an exclusion constraint makes two held rows of one room overlap
--      impossible, even when two staff confirm at the same moment.
--   2. A deferred check that a booking's status and its room row always agree (SEC-PLAN-17).
--   3. private.submit_preorder: accepts a room and its extras (one equipment option, extra hours up to the listed
--      maximum), prices them from app.extras, copies the room's terms, and writes an inactive room row.
--   4. Staff: confirm holds the room, cancel frees it; a date or time edit moves the held time.
-- Seating changes (moving a booking between rooms or to the main dining area) and editing extra hours stay closed
-- in the staff edit for now (seating_change_not_open); a later step adds them.
--
-- New error codes (S13: short codes, never row values): room_unavailable, room_booking_mismatch.

create extension if not exists btree_gist with schema extensions;

-- 1. Room bookings --------------------------------------------------------------------------------------------------
create table app.room_bookings (
  id bigint generated always as identity primary key,
  preorder_id bigint not null
    constraint room_bookings_preorder_id_key unique,
  room_id bigint not null,
  -- [start, start + included hours + extra hours + cleanup gap). Finite, start included, end excluded, so an event
  -- may start exactly when the previous gap ends. 24 hours is a technical backstop (SEC-PLAN-02).
  blocked_during tstzrange not null
    constraint room_bookings_blocked_during_check
      check (not isempty(blocked_during) and not lower_inf(blocked_during) and not upper_inf(blocked_during)
             and lower_inc(blocked_during) and not upper_inc(blocked_during)
             and upper(blocked_during) - lower(blocked_during) <= interval '24 hours'),
  -- True only while the booking is confirmed or completed (checked at commit, section 2 below).
  is_active boolean not null default false,
  -- The booked room is always the booking's own room.
  constraint room_bookings_preorder_id_room_id_fkey
    foreign key (preorder_id, room_id) references app.preorders (id, room_id) on delete cascade,
  -- One held booking per room per time (Q12: no shared use of a room).
  constraint room_bookings_room_id_blocked_during_excl
    exclude using gist (room_id with =, blocked_during with &&) where (is_active)
);
alter table app.room_bookings enable row level security;
comment on table app.room_bookings is
  'Time each event room booking holds the room, active only once staff confirm. BACKEND.md 4.2, 5.5. No personal data.';
create index room_bookings_preorder_id_room_id_idx on app.room_bookings (preorder_id, room_id);

-- The held time, worked out in one place: start + (included + extra) hours + cleanup gap.
create function private.room_block(p_starts_at timestamptz, p_included_hours integer, p_extra_hours integer,
                                   p_turnaround_minutes integer)
returns tstzrange
language sql
stable
set search_path = ''
as $$
  select tstzrange(p_starts_at,
                   p_starts_at + make_interval(hours => coalesce(p_included_hours, 0) + coalesce(p_extra_hours, 0),
                                               mins => p_turnaround_minutes),
                   '[)');
$$;
revoke all on function private.room_block(timestamptz, integer, integer, integer) from public, anon, authenticated;
grant execute on function private.room_block(timestamptz, integer, integer, integer) to app_submitter;

-- The website function inserts an inactive row for a booking it is creating in the same transaction.
grant select (preorder_id, room_id, is_active, blocked_during) on app.room_bookings to app_submitter;
grant insert (preorder_id, room_id, blocked_during) on app.room_bookings to app_submitter;
grant usage on sequence app.room_bookings_id_seq to app_submitter;
-- No personal data in this table; the deferred check below reads it for any booking the caller writes.
create policy room_bookings_select_app_submitter on app.room_bookings
  for select to app_submitter using (true);
create policy room_bookings_insert_app_submitter on app.room_bookings
  for insert to app_submitter
  with check (not is_active
              and exists (select 1 from app.preorders as p
                           where p.id = room_bookings.preorder_id and p.room_id = room_bookings.room_id
                             and p.status = 'pending' and p.created_at = now()));
-- starts_at lets the deferred check compare the held time with the booking (not personal data).
grant select (starts_at) on app.preorders to app_submitter;

-- Staff read their outlet's room rows and may hold, free or move them, only through the functions below (app is
-- never exposed, S7).
create policy room_bookings_select_staff on app.room_bookings
  for select to authenticated
  using (exists (select 1 from app.preorders as p
                   join app.staff_members as s on s.user_id = (select auth.uid()) and s.is_active
                                              and (s.outlet_id is null or s.outlet_id = p.outlet_id)
                  where p.id = room_bookings.preorder_id));
create policy room_bookings_update_staff on app.room_bookings
  for update to authenticated
  using (exists (select 1 from app.preorders as p
                   join app.staff_members as s on s.user_id = (select auth.uid()) and s.is_active
                                              and (s.outlet_id is null or s.outlet_id = p.outlet_id)
                  where p.id = room_bookings.preorder_id))
  with check (exists (select 1 from app.preorders as p
                        join app.staff_members as s on s.user_id = (select auth.uid()) and s.is_active
                                                   and (s.outlet_id is null or s.outlet_id = p.outlet_id)
                       where p.id = room_bookings.preorder_id));
grant select (preorder_id, room_id, is_active, blocked_during) on app.room_bookings to authenticated;
grant update (is_active, blocked_during) on app.room_bookings to authenticated;

-- 2. Status and room row always agree (checked at commit) ------------------------------------------------------------
-- A room booking has exactly one room row, active exactly when the booking is confirmed or completed, starting at the
-- booking's start. A booking without a room has none. Runs as the caller (S8), so it raises when the booking is not
-- visible to the caller rather than passing silently (QA-015-M1).
create function private.check_room_booking_matches()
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
begin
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
    -- The booking itself was deleted (its room row goes with it by cascade): nothing left to compare.
    if tg_table_name = 'room_bookings' and tg_op = 'DELETE' then return null; end if;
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
  return null;
end;
$$;
revoke all on function private.check_room_booking_matches() from public, anon, authenticated;

create constraint trigger check_room_booking_matches
  after insert or update of status, room_id, starts_at on app.preorders
  deferrable initially deferred
  for each row execute function private.check_room_booking_matches();
create constraint trigger check_room_booking_matches
  after insert or update or delete on app.room_bookings
  deferrable initially deferred
  for each row execute function private.check_room_booking_matches();

-- A date or time edit moves the held time with it (same length). A clash with another held booking is refused.
create function private.move_room_booking()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  update app.room_bookings as b
     set blocked_during = tstzrange(new.starts_at, new.starts_at + (upper(b.blocked_during) - lower(b.blocked_during)), '[)')
   where b.preorder_id = new.id;
  return null;
exception
  when exclusion_violation then
    raise exception using errcode = 'P0001', message = 'room_unavailable';
end;
$$;
revoke all on function private.move_room_booking() from public, anon, authenticated;
create trigger move_room_booking
  after update of starts_at on app.preorders
  for each row
  when (new.room_id is not null and new.starts_at is distinct from old.starts_at)
  execute function private.move_room_booking();

-- 3. Status rule: a room booking may now be confirmed; it never takes a section --------------------------------------
create or replace function private.check_status_change()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if new.status is distinct from old.status
     and not ((old.status = 'pending' and new.status in ('confirmed', 'cancelled'))
              or (old.status = 'confirmed' and new.status in ('cancelled', 'completed'))) then
    raise exception using errcode = 'P0001', message = 'status_not_allowed';
  end if;
  if old.status = 'pending' and new.status = 'confirmed'
     and new.room_id is null and new.seating_section is null then
    raise exception using errcode = 'P0001', message = 'section_required';
  end if;
  if old.status = 'confirmed' and new.status = 'completed'
     and (now() at time zone 'Asia/Kuala_Lumpur')::date < new.visit_date then
    raise exception using errcode = 'P0001', message = 'too_early_to_complete';
  end if;
  return new;
end;
$$;

-- 4. Staff confirm holds the room; cancel frees it --------------------------------------------------------------------
create or replace function api.staff_confirm_preorder(p_reference text, p_section text default null)
returns table (reference text, status text, seating_section text)
language plpgsql
security invoker
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_staff app.staff_members%rowtype;
  v_preorder app.preorders%rowtype;
  v_section text := nullif(btrim(p_section), '');
begin
  select s.* into v_staff from app.staff_members as s where s.user_id = (select auth.uid()) and s.is_active;
  if not found then raise exception using errcode = 'P0001', message = 'not_staff'; end if;

  select p.* into v_preorder from app.preorders as p where p.reference = p_reference for update;
  if not found or (v_staff.outlet_id is not null and v_staff.outlet_id <> v_preorder.outlet_id) then
    raise exception using errcode = 'P0001', message = 'not_found';
  end if;
  if v_preorder.status <> 'pending' then raise exception using errcode = 'P0001', message = 'status_not_allowed'; end if;

  if v_preorder.room_id is not null then
    -- An event room: no section; hold the room. Another held booking in the same time refuses the confirm.
    if v_section is not null then raise exception using errcode = 'P0001', message = 'section_not_for_rooms'; end if;
    begin
      update app.room_bookings as b set is_active = true where b.preorder_id = v_preorder.id;
    exception
      when exclusion_violation then
        raise exception using errcode = 'P0001', message = 'room_unavailable';
    end;
    update app.preorders as p set status = 'confirmed', confirmed_at = now() where p.id = v_preorder.id;
    insert into app.preorder_changes (preorder_id, outlet_id, changed_by, changed_by_username, action,
                                      from_status, to_status)
    values (v_preorder.id, v_preorder.outlet_id, v_staff.user_id, v_staff.username, 'confirm', 'pending', 'confirmed');
  else
    v_section := coalesce(v_section, v_preorder.seating_section);
    if v_section is null then raise exception using errcode = 'P0001', message = 'section_required'; end if;
    if char_length(v_section) > 60 then raise exception using errcode = 'P0001', message = 'section_too_long'; end if;

    update app.preorders as p
       set status = 'confirmed', confirmed_at = now(), seating_section = v_section
     where p.id = v_preorder.id;
    insert into app.preorder_changes (preorder_id, outlet_id, changed_by, changed_by_username, action,
                                      from_status, to_status, details)
    values (v_preorder.id, v_preorder.outlet_id, v_staff.user_id, v_staff.username, 'confirm',
            'pending', 'confirmed', jsonb_build_object('section', v_section));
  end if;

  return query select p.reference, p.status, p.seating_section from app.preorders as p where p.id = v_preorder.id;
end;
$$;
comment on function api.staff_confirm_preorder(text, text) is
  'Staff: pending -> confirmed. Main dining bookings need a section; a room booking holds its room or gets room_unavailable. BE-033, BE-036.';

create or replace function api.staff_cancel_preorder(p_reference text, p_reason text)
returns table (reference text, status text, seating_section text)
language plpgsql
security invoker
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_staff app.staff_members%rowtype;
  v_preorder app.preorders%rowtype;
  v_reason text := nullif(btrim(p_reason), '');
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
  if v_reason is null then raise exception using errcode = 'P0001', message = 'reason_required'; end if;
  if char_length(v_reason) > 200 then raise exception using errcode = 'P0001', message = 'reason_too_long'; end if;

  -- Free the room at once (no row for a main dining booking, so this changes nothing there).
  update app.room_bookings as b set is_active = false where b.preorder_id = v_preorder.id and b.is_active;
  update app.preorders as p
     set status = 'cancelled', cancelled_at = now(), cancelled_by = 'staff', cancel_reason = v_reason
   where p.id = v_preorder.id;
  insert into app.preorder_changes (preorder_id, outlet_id, changed_by, changed_by_username, action,
                                    from_status, to_status, details)
  values (v_preorder.id, v_preorder.outlet_id, v_staff.user_id, v_staff.username, 'cancel',
          v_preorder.status, 'cancelled', jsonb_build_object('reason', v_reason));

  return query select p.reference, p.status, p.seating_section from app.preorders as p where p.id = v_preorder.id;
end;
$$;

-- 5. The website function: rooms and extras --------------------------------------------------------------------------
-- Reissued whole (create or replace keeps grants and owner). Changes from BE-029: a room booking is accepted for an
-- active room of the outlet with a cleanup gap set; extras are read as [{ "extra_slug": "...", "quantity": n }], each
-- an active extra of the outlet, each at most once, at most one equipment option (user, 23 Nov 2026), equipment only
-- in a room that accepts it, extra hours only in a room with fixed hours and up to the extra's max_quantity; extras
-- only with a room. Charges are on subtotal + extras (Q4). Room terms (weekend rate, minimum spend, deposit) are
-- copied from the room; Saturday and Sunday are the weekend (user's supervisor, 20 Nov 2026). Room guest numbers are
-- not limited here (capacity is a soft limit, staff decide; the Dining Hall takes 15 to 39 too, user 23 Nov 2026).
create or replace function private.submit_preorder(
  p_brand text,
  p_key uuid,
  p_payload_sha256 text,
  p_price_version bigint,
  p_reference text,
  p_phone_bucket text,
  p_phone_daily_limit integer,
  p_sst_rate_bp integer,
  p_service_charge_rate_bp integer,
  p_preorder_json text
)
returns table (reference text, is_replay boolean)
language plpgsql
volatile
set search_path = ''
as $$
declare
  v_preorder jsonb;
  v_is_claimed boolean;
  v_outlet_id bigint;
  v_outlet_price_version bigint;
  v_room app.rooms%rowtype;
  v_has_room boolean := false;
  v_is_weekend boolean;
  v_visit_date date;
  v_arrival_time time;
  v_starts_at timestamptz;
  v_line_count integer;
  v_orderable_count integer;
  v_is_price_ok boolean;
  v_subtotal_sen bigint;
  v_extra_count integer;
  v_known_extra_count integer;
  v_distinct_extra_count integer;
  v_equipment_count integer;
  v_extra_hours integer;
  v_is_extras_ok boolean;
  v_extras_sen bigint;
  v_charge_base_sen bigint;
  v_sst_sen bigint;
  v_service_charge_sen bigint;
  v_total_sen bigint;
  v_day_started_at timestamptz;
  v_preorder_id bigint;
begin
  -- The preorder arrives as JSON text and is parsed here, inside this block, so a malformed value
  -- (e.g. a lone UTF-16 surrogate or an escaped NUL character) is caught below. Had the parameter been jsonb, Postgres
  -- would parse it before the function starts and its error CONTEXT would quote the JSON, with the
  -- customer's name and phone (QA-021-M1, S13).
  v_preorder := p_preorder_json::jsonb;

  -- Step 1: claim the idempotency key first (5.3). If another transaction holds the same key, this
  -- insert waits for it to finish. When it committed, the claim does nothing here and the existing
  -- preorder is returned (same body) or refused (different body); when it rolled back, this call
  -- claims the key itself. So a double tap never creates two preorders.
  with claimed as (
    insert into app.idempotency_keys (brand, key, payload_sha256)
    values (p_brand, p_key, p_payload_sha256)
    on conflict (brand, key) do nothing
    returning 1
  )
  select exists (select 1 from claimed) into v_is_claimed;

  if not v_is_claimed then
    -- find_idempotent_reference raises idempotency_key_reused for a different body.
    return query
      select f.reference, true
        from private.find_idempotent_reference(p_brand, p_key, p_payload_sha256) as f;
    if not found then
      -- The key exists with this body but has no matching preorder. Policies make this
      -- impossible; refuse rather than guess.
      raise exception using errcode = 'P0001', message = 'idempotency_key_reused';
    end if;
    return;
  end if;

  -- Step 2: re-check against the trusted data (defence in depth, SEC-PLAN-01c). ----------------
  if v_preorder is null or jsonb_typeof(v_preorder) <> 'object'
     or jsonb_typeof(v_preorder -> 'items') is distinct from 'array'
     -- 1 to 100 lines (5.2), checked before any line is read.
     or jsonb_array_length(v_preorder -> 'items') not between 1 and 100
     or coalesce(jsonb_typeof(v_preorder -> 'extras'), 'null') not in ('array', 'null')
     or p_phone_bucket is null or p_phone_daily_limit is null or p_phone_daily_limit < 1
     or p_sst_rate_bp is null or p_service_charge_rate_bp is null then
    raise exception using errcode = 'P0001', message = 'validation_failed';
  end if;

  select o.id, o.price_version
    into v_outlet_id, v_outlet_price_version
    from app.outlets as o
   where o.slug = v_preorder ->> 'outlet_slug'
     and o.brand = p_brand
     and o.accepts_preorders;
  if not found then
    raise exception using errcode = 'P0001', message = 'outlet_unavailable';
  end if;

  v_visit_date := (v_preorder ->> 'visit_date')::date;
  v_arrival_time := (v_preorder ->> 'arrival_time')::time;
  v_starts_at := (v_visit_date + v_arrival_time) at time zone 'Asia/Kuala_Lumpur';
  v_is_weekend := extract(isodow from v_visit_date) in (6, 7);

  -- An event room of this outlet. A main dining area booking arrives with room_slug null and has no room (BE-021).
  if (v_preorder ->> 'room_slug') is not null then
    select r.* into v_room
      from app.rooms as r
     where r.outlet_id = v_outlet_id
       and r.slug = v_preorder ->> 'room_slug'
       and r.is_active;
    if not found then
      raise exception using errcode = 'P0001', message = 'validation_failed';
    end if;
    -- No cleanup gap set yet: the room stays closed rather than guessing (S24, Q1).
    if v_room.turnaround_minutes is null then
      raise exception using errcode = 'P0001', message = 'room_booking_not_open';
    end if;
    v_has_room := true;
  end if;

  if v_outlet_price_version is distinct from p_price_version then
    raise exception using errcode = 'P0001', message = 'price_changed';
  end if;

  -- Every line must be an orderable dish of this outlet, at no less than its menu price.
  -- Totals are recalculated here in bigint, so nothing taken from the request is summed blindly.
  select count(*),
         count(mi.id),
         coalesce(bool_and(l.unit_price_sen >= mi.price_sen), true),
         coalesce(sum(l.unit_price_sen::bigint * l.quantity), 0)
    into v_line_count, v_orderable_count, v_is_price_ok, v_subtotal_sen
    from jsonb_to_recordset(v_preorder -> 'items')
           as l (menu_item_slug text, quantity integer, unit_price_sen integer)
    left join app.menu_items as mi
      on mi.outlet_id = v_outlet_id
     and mi.slug = l.menu_item_slug
     and mi.is_available
     and mi.is_verified
     and mi.price_sen is not null;

  if v_line_count not between 1 and 100 then
    raise exception using errcode = 'P0001', message = 'validation_failed';
  end if;
  if v_orderable_count <> v_line_count then
    raise exception using errcode = 'P0001', message = 'item_unavailable';
  end if;
  if not v_is_price_ok then
    raise exception using errcode = 'P0001', message = 'price_changed';
  end if;

  -- Extras: priced only from app.extras (S2); every rule from the header comment.
  select count(*),
         count(e.id),
         count(distinct l.extra_slug),
         count(*) filter (where e.kind = 'equipment'),
         coalesce(sum(l.quantity) filter (where e.kind = 'extra_hour'), 0),
         coalesce(bool_and(coalesce(l.quantity between 1 and coalesce(e.max_quantity, 0)
                                    and (e.kind <> 'equipment' or v_room.accepts_equipment)
                                    and (e.kind <> 'extra_hour' or v_room.included_hours is not null), false)), true),
         coalesce(sum(e.unit_price_sen::bigint * l.quantity), 0)
    into v_extra_count, v_known_extra_count, v_distinct_extra_count, v_equipment_count, v_extra_hours,
         v_is_extras_ok, v_extras_sen
    from jsonb_to_recordset(coalesce(v_preorder -> 'extras', '[]'::jsonb)) as l (extra_slug text, quantity integer)
    left join app.extras as e
      on e.outlet_id = v_outlet_id
     and e.slug = l.extra_slug
     and e.is_active;

  if v_extra_count > 0 and not v_has_room
     or v_extra_count <> v_known_extra_count
     or v_extra_count <> v_distinct_extra_count
     or v_equipment_count > 1
     or not v_is_extras_ok then
    raise exception using errcode = 'P0001', message = 'validation_failed';
  end if;

  -- Charges: SST and service charge, each on menu subtotal + extras (Q4), each rounded once with
  -- the basis-point formula of section 3.
  v_charge_base_sen := v_subtotal_sen + v_extras_sen;
  v_sst_sen := (v_charge_base_sen * p_sst_rate_bp + 5000) / 10000;
  v_service_charge_sen := (v_charge_base_sen * p_service_charge_rate_bp + 5000) / 10000;
  v_total_sen := v_subtotal_sen + v_extras_sen + v_sst_sen + v_service_charge_sen;

  if v_total_sen is distinct from (v_preorder ->> 'total_sen')::bigint then
    raise exception using errcode = 'P0001', message = 'price_changed';
  end if;

  -- Step 3: the phone's committed bookings for this Malaysia day (S10, SEC-PLAN-19). The counter
  -- changes inside this transaction, so a refused or failed submission does not use up the limit.
  -- The `where` makes the upsert refuse to go past the limit: no row back means the limit is used.
  v_day_started_at := date_trunc('day', now() at time zone 'Asia/Kuala_Lumpur')
                        at time zone 'Asia/Kuala_Lumpur';
  with counted as (
    insert into app.rate_limit_counters as c (bucket, window_started_at, hit_count)
    values (p_phone_bucket, v_day_started_at, 1)
    on conflict (bucket, window_started_at)
      do update set hit_count = c.hit_count + 1
      where c.hit_count < p_phone_daily_limit
    returning 1
  )
  select exists (select 1 from counted) into v_is_claimed;
  if not v_is_claimed then
    raise exception using errcode = 'P0001', message = 'rate_limited';
  end if;

  -- Step 4: write. starts_at is the Malaysia wall-clock visit time as an instant (4.2).
  insert into app.preorders (
    reference, brand, outlet_id, room_id, visit_date, arrival_time, starts_at, guest_count,
    contact_name, contact_phone, notes, status,
    is_weekend_rate, min_spend_sen, deposit_sen,
    subtotal_sen, extras_sen, sst_sen, service_charge_sen, total_sen,
    sst_rate_bp, service_charge_rate_bp, price_version
  )
  values (
    p_reference, p_brand, v_outlet_id, case when v_has_room then v_room.id end, v_visit_date, v_arrival_time,
    v_starts_at,
    (v_preorder ->> 'guest_count')::integer,
    v_preorder ->> 'contact_name', v_preorder ->> 'contact_phone', coalesce(v_preorder ->> 'notes', ''),
    'pending', -- every website booking waits for staff (user, 25 Nov 2026; BE-029)
    case when v_has_room then v_is_weekend end,
    case when v_has_room then
      case when v_is_weekend then v_room.min_spend_weekend_sen else v_room.min_spend_weekday_sen end end,
    case when v_has_room then
      case when v_is_weekend then v_room.deposit_weekend_sen else v_room.deposit_weekday_sen end end,
    v_subtotal_sen, v_extras_sen, v_sst_sen, v_service_charge_sen, v_total_sen,
    p_sst_rate_bp, p_service_charge_rate_bp, v_outlet_price_version
  )
  returning id into v_preorder_id;

  insert into app.preorder_items (
    preorder_id, outlet_id, menu_item_id, item_name, zeoniq_code, quantity, choices,
    selection_summary, note, unit_price_sen, line_total_sen
  )
  select v_preorder_id, v_outlet_id, mi.id, mi.name, mi.zeoniq_code, l.quantity,
         coalesce(l.choices, '{}'::jsonb), coalesce(l.selection_summary, '{}'::text[]), l.note,
         l.unit_price_sen, l.unit_price_sen * l.quantity
    -- rows from (...) with ordinality numbers the lines, so they are stored in the basket's order.
    from rows from (jsonb_to_recordset(v_preorder -> 'items')
                      as (menu_item_slug text, quantity integer, unit_price_sen integer, choices jsonb,
                          selection_summary text[], note text))
           with ordinality as l (menu_item_slug, quantity, unit_price_sen, choices,
                                 selection_summary, note, line_number)
    join app.menu_items as mi
      on mi.outlet_id = v_outlet_id
     and mi.slug = l.menu_item_slug
   order by l.line_number;

  if v_has_room then
    insert into app.preorder_extras (preorder_id, outlet_id, extra_id, extra_name, quantity, unit_price_sen,
                                     line_total_sen)
    select v_preorder_id, v_outlet_id, e.id, e.name, l.quantity, e.unit_price_sen, e.unit_price_sen * l.quantity
      from jsonb_to_recordset(coalesce(v_preorder -> 'extras', '[]'::jsonb)) as l (extra_slug text, quantity integer)
      join app.extras as e
        on e.outlet_id = v_outlet_id
       and e.slug = l.extra_slug
       and e.is_active
     order by e.slug;

    -- Saved inactive: a pending request holds nothing until staff confirm it (5.5).
    insert into app.room_bookings (preorder_id, room_id, blocked_during)
    values (v_preorder_id, v_room.id,
            private.room_block(v_starts_at, v_room.included_hours, v_extra_hours, v_room.turnaround_minutes));
  end if;

  update app.idempotency_keys as ik
     set preorder_id = v_preorder_id
   where ik.brand = p_brand
     and ik.key = p_key;

  return query select p_reference, false;

exception
  -- Our own code words pass through unchanged.
  when sqlstate 'P0001' then
    raise;
  -- An insert policy refused a row (migration tighten_app_submitter_policies): the only way the
  -- checks above can pass and the policy still refuse is a menu import or outlet change committing
  -- in between, so the customer is told prices changed and may retry (QA-022-L1).
  when insufficient_privilege then
    raise exception using errcode = 'P0001', message = 'price_changed';
  -- The random reference clashed with an existing row: the Edge Function makes a new one and
  -- calls again (4.2). Any other unique clash is a validation failure.
  when unique_violation then
    declare
      v_constraint text;
    begin
      get stacked diagnostics v_constraint = constraint_name;
      if v_constraint = 'preorders_reference_key' then
        raise exception using errcode = 'P0001', message = 'reference_taken';
      end if;
      raise exception using errcode = '23505', message = 'validation_failed', constraint = v_constraint;
    end;
  -- Check, not-null and foreign-key failures, and bad values in the arguments (wrong types, dates
  -- that do not exist, numbers too large). Postgres's own message for these can contain the row or
  -- the value, so only the code and constraint name leave the database (S13).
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

-- 6. One equipment option per booking, kept by the database too (user, 23 Nov 2026; asked for 26 Nov 2026) ----------
-- A copied flag, set by a trigger from app.extras (never by the caller), and a unique index on it: a second
-- equipment row for the same booking is refused whichever function or role writes it.
alter table app.preorder_extras add column is_equipment boolean not null default false;
comment on column app.preorder_extras.is_equipment is
  'Copied from app.extras.kind by a trigger; at most one equipment row per booking (unique index). BE-036.';
update app.preorder_extras as e set is_equipment = (x.kind = 'equipment') from app.extras as x where x.id = e.extra_id;

create function private.set_extra_is_equipment()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  select x.kind = 'equipment' into new.is_equipment from app.extras as x where x.id = new.extra_id;
  -- The extra is not visible to the caller: refuse rather than store an unchecked row.
  if not found then raise exception using errcode = 'P0001', message = 'validation_failed'; end if;
  return new;
end;
$$;
revoke all on function private.set_extra_is_equipment() from public, anon, authenticated;
create trigger set_extra_is_equipment
  before insert or update of extra_id on app.preorder_extras
  for each row execute function private.set_extra_is_equipment();

create unique index preorder_extras_one_equipment_key on app.preorder_extras (preorder_id) where is_equipment;
