-- Step 2b (BACKEND.md 7.1, BE-033): staff confirm, cancel and complete bookings and give main dining groups their
-- section, through four checked functions in schema api. Every change writes one row to app.preorder_changes.
--
-- How the rules are kept (no security definer, S8): the functions run as the caller (security invoker), so the
-- caller's own grants and RLS apply. authenticated may update only the status columns and the section, and only on
-- rows of its own outlet (the admin row covers every outlet). app is never exposed (S7), so these table rights are
-- reachable only through the functions below, which allow just the 4.2 transitions:
--   pending   -> confirmed  (staff_confirm_preorder; a main dining booking needs a section)
--   pending   -> cancelled  (staff_cancel_preorder; a typed reason is required, 1 to 200 characters)
--   confirmed -> cancelled  (staff_cancel_preorder)
--   confirmed -> completed  (staff_complete_preorder; only from the visit date, Malaysia time; user 25 Nov, Q24)
-- cancelled and completed are final. A trigger (check_status_change) also refuses any other change of status and
-- repeats the section, room and visit-date rules, so they hold even if a later function forgets them. (Only the log row
-- depends on the functions; app is not exposed, so staff have no other way in.)
--
-- Errors are raised with a short code as the message (S13: never row values), for the staff site to show in words:
--   not_staff, not_found (also for another outlet's booking: the caller cannot tell it exists), status_not_allowed,
--   section_required, section_too_long, section_not_for_rooms, reason_required, reason_too_long,
--   too_early_to_complete, room_confirm_not_open.

-- 1. Section column ------------------------------------------------------------------------------------------------
-- Free text typed by staff (user, 25 Nov 2026: any value, for example B or C3-C5). The staff site allows 60 characters.
alter table app.preorders
  add column seating_section text
    constraint preorders_seating_section_check
      check (seating_section is null or char_length(seating_section) between 1 and 60);
comment on column app.preorders.seating_section is
  'Main dining area section or tables, typed by staff before confirming (user, 25 Nov 2026). Null for rooms.';

-- 2. Activity log --------------------------------------------------------------------------------------------------
create table app.preorder_changes (
  id bigint generated always as identity primary key,
  preorder_id bigint not null,
  outlet_id bigint not null,
  -- Who made the change. Accounts are shared per outlet for now (user, 25 Nov 2026), so this names the outlet account.
  -- The username is copied so the log still reads correctly if the account is removed later.
  changed_by uuid
    constraint preorder_changes_changed_by_fkey references app.staff_members (user_id) on delete set null,
  changed_by_username text not null
    constraint preorder_changes_changed_by_username_check check (char_length(changed_by_username) between 1 and 30),
  action text not null
    constraint preorder_changes_action_check check (action in ('confirm', 'cancel', 'complete', 'set_section')),
  from_status text not null
    constraint preorder_changes_from_status_check check (from_status in ('pending', 'confirmed', 'cancelled', 'completed')),
  to_status text not null
    constraint preorder_changes_to_status_check check (to_status in ('pending', 'confirmed', 'cancelled', 'completed')),
  -- What changed: the section and/or the cancel reason. Small by construction; the cap is a technical backstop.
  details jsonb not null default '{}'
    constraint preorder_changes_details_check
      check (jsonb_typeof(details) = 'object' and pg_column_size(details) <= 2000),
  created_at timestamptz not null default now(),
  -- The change belongs to a booking of that same outlet.
  constraint preorder_changes_preorder_id_outlet_id_fkey
    foreign key (preorder_id, outlet_id) references app.preorders (id, outlet_id) on delete cascade
);
alter table app.preorder_changes enable row level security;
comment on table app.preorder_changes is
  'Activity log of staff changes to bookings (step 2b). details may hold a typed cancel reason. BACKEND.md 4.2, 7.1.';
create index preorder_changes_preorder_id_outlet_id_idx on app.preorder_changes (preorder_id, outlet_id);
create index preorder_changes_outlet_id_idx on app.preorder_changes (outlet_id);
create index preorder_changes_changed_by_idx on app.preorder_changes (changed_by);

create policy preorder_changes_select_staff on app.preorder_changes
  for select to authenticated
  using (exists (select 1 from app.staff_members as s
                  where s.user_id = (select auth.uid()) and s.is_active
                    and (s.outlet_id is null or s.outlet_id = preorder_changes.outlet_id)));

-- A row can only name the caller's own active account, for a booking of an outlet that account covers.
create policy preorder_changes_insert_staff on app.preorder_changes
  for insert to authenticated
  with check (changed_by = (select auth.uid())
              and created_at = now()
              and exists (select 1 from app.staff_members as s
                           where s.user_id = (select auth.uid()) and s.is_active
                             and s.username = preorder_changes.changed_by_username
                             and (s.outlet_id is null or s.outlet_id = preorder_changes.outlet_id)));

-- 3. Status rule on the table itself -------------------------------------------------------------------------------
create function private.check_status_change()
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
  -- The same confirm and complete rules as the functions, so a direct update cannot skip them.
  if old.status = 'pending' and new.status = 'confirmed' then
    if new.room_id is not null then raise exception using errcode = 'P0001', message = 'room_confirm_not_open'; end if;
    if new.seating_section is null then raise exception using errcode = 'P0001', message = 'section_required'; end if;
  end if;
  if old.status = 'confirmed' and new.status = 'completed'
     and (now() at time zone 'Asia/Kuala_Lumpur')::date < new.visit_date then
    raise exception using errcode = 'P0001', message = 'too_early_to_complete';
  end if;
  return new;
end;
$$;
revoke all on function private.check_status_change() from public, anon, authenticated;

create trigger check_status_change
  before update of status on app.preorders
  for each row execute function private.check_status_change();

-- 4. Staff may update only these columns, only on their outlet's bookings ------------------------------------------
create policy preorders_update_staff on app.preorders
  for update to authenticated
  using (exists (select 1 from app.staff_members as s
                  where s.user_id = (select auth.uid()) and s.is_active
                    and (s.outlet_id is null or s.outlet_id = preorders.outlet_id)))
  with check (exists (select 1 from app.staff_members as s
                       where s.user_id = (select auth.uid()) and s.is_active
                         and (s.outlet_id is null or s.outlet_id = preorders.outlet_id)));

grant update (status, confirmed_at, completed_at, cancelled_at, cancelled_by, cancel_reason, seating_section)
  on app.preorders to authenticated;
grant select on app.preorder_changes to authenticated;
grant insert (preorder_id, outlet_id, changed_by, changed_by_username, action, from_status, to_status, details)
  on app.preorder_changes to authenticated;

-- 5. The four staff functions --------------------------------------------------------------------------------------
-- Each one: find the caller's active staff row; lock the booking (RLS hides other outlets, so they read as not_found);
-- check the rule; update; write the log row; return the booking's new status and section for the screen.

create function api.staff_confirm_preorder(p_reference text, p_section text default null)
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
  -- Rooms stay closed until step 3 checks availability (S24), so a room booking cannot be confirmed yet.
  if v_preorder.room_id is not null then raise exception using errcode = 'P0001', message = 'room_confirm_not_open'; end if;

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

  return query select p.reference, p.status, p.seating_section from app.preorders as p where p.id = v_preorder.id;
end;
$$;
comment on function api.staff_confirm_preorder(text, text) is
  'Staff: pending -> confirmed. Main dining bookings need a section (given here or already saved). BE-033.';

create function api.staff_cancel_preorder(p_reference text, p_reason text)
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
comment on function api.staff_cancel_preorder(text, text) is
  'Staff: pending or confirmed -> cancelled, with a typed reason of 1 to 200 characters. BE-033.';

create function api.staff_complete_preorder(p_reference text)
returns table (reference text, status text, seating_section text)
language plpgsql
security invoker
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_staff app.staff_members%rowtype;
  v_preorder app.preorders%rowtype;
begin
  select s.* into v_staff from app.staff_members as s where s.user_id = (select auth.uid()) and s.is_active;
  if not found then raise exception using errcode = 'P0001', message = 'not_staff'; end if;

  select p.* into v_preorder from app.preorders as p where p.reference = p_reference for update;
  if not found or (v_staff.outlet_id is not null and v_staff.outlet_id <> v_preorder.outlet_id) then
    raise exception using errcode = 'P0001', message = 'not_found';
  end if;
  if v_preorder.status <> 'confirmed' then raise exception using errcode = 'P0001', message = 'status_not_allowed'; end if;
  -- From the visit date on, by the Malaysia calendar (user, 25 Nov 2026; Q24).
  if (now() at time zone 'Asia/Kuala_Lumpur')::date < v_preorder.visit_date then
    raise exception using errcode = 'P0001', message = 'too_early_to_complete';
  end if;

  update app.preorders as p set status = 'completed', completed_at = now() where p.id = v_preorder.id;
  insert into app.preorder_changes (preorder_id, outlet_id, changed_by, changed_by_username, action,
                                    from_status, to_status)
  values (v_preorder.id, v_preorder.outlet_id, v_staff.user_id, v_staff.username, 'complete', 'confirmed', 'completed');

  return query select p.reference, p.status, p.seating_section from app.preorders as p where p.id = v_preorder.id;
end;
$$;
comment on function api.staff_complete_preorder(text) is
  'Staff: confirmed -> completed, only from the visit date (Malaysia time). BE-033.';

create function api.staff_set_section(p_reference text, p_section text)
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
  if v_preorder.status not in ('pending', 'confirmed') then
    raise exception using errcode = 'P0001', message = 'status_not_allowed';
  end if;
  if v_preorder.room_id is not null then raise exception using errcode = 'P0001', message = 'section_not_for_rooms'; end if;
  -- A section can be changed but not removed: a confirmed main dining booking always keeps one.
  if v_section is null then raise exception using errcode = 'P0001', message = 'section_required'; end if;
  if char_length(v_section) > 60 then raise exception using errcode = 'P0001', message = 'section_too_long'; end if;

  if v_section is distinct from v_preorder.seating_section then
    update app.preorders as p set seating_section = v_section where p.id = v_preorder.id;
    insert into app.preorder_changes (preorder_id, outlet_id, changed_by, changed_by_username, action,
                                      from_status, to_status, details)
    values (v_preorder.id, v_preorder.outlet_id, v_staff.user_id, v_staff.username, 'set_section',
            v_preorder.status, v_preorder.status,
            jsonb_strip_nulls(jsonb_build_object('section', v_section, 'previous_section', v_preorder.seating_section)));
  end if;

  return query select p.reference, p.status, p.seating_section from app.preorders as p where p.id = v_preorder.id;
end;
$$;
comment on function api.staff_set_section(text, text) is
  'Staff: save or change the main dining section of a pending or confirmed booking. BE-033.';

-- S22: only signed-in users may call them (and the body then requires an active staff row).
revoke all on function api.staff_confirm_preorder(text, text), api.staff_cancel_preorder(text, text),
                       api.staff_complete_preorder(text), api.staff_set_section(text, text)
  from public, anon;
grant execute on function api.staff_confirm_preorder(text, text), api.staff_cancel_preorder(text, text),
                          api.staff_complete_preorder(text), api.staff_set_section(text, text)
  to authenticated;

-- 6. Views: the section on each booking, and the activity log ------------------------------------------------------
-- create or replace may only add columns at the end, so seating_section goes last.
create or replace view api.staff_preorders with (security_invoker = true) as
select p.reference, p.brand, o.slug as outlet_slug, r.slug as room_slug, r.name as room_name,
       p.visit_date, p.arrival_time, p.guest_count, p.contact_name, p.contact_phone, p.notes, p.status,
       p.confirmed_at, p.completed_at, p.cancelled_at, p.cancelled_by, p.cancel_reason,
       p.is_weekend_rate, p.min_spend_sen, p.deposit_sen,
       p.subtotal_sen, p.extras_sen, p.sst_sen, p.service_charge_sen, p.total_sen, p.created_at,
       p.seating_section
  from app.preorders as p
  join app.outlets as o on o.id = p.outlet_id
  left join app.rooms as r on r.id = p.room_id;

create view api.staff_preorder_changes with (security_invoker = true) as
select p.reference, c.id as change_id, c.action, c.from_status, c.to_status, c.details, c.changed_by_username,
       c.created_at
  from app.preorder_changes as c
  join app.preorders as p on p.id = c.preorder_id;
comment on view api.staff_preorder_changes is 'Activity log of the bookings this account may see, oldest first by change_id.';
grant select on api.staff_preorder_changes to authenticated;
