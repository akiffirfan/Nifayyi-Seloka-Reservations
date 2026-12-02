-- BE-044 / FE-346 (user, 2 Dec 2026, after asking staff): the minimum spend of an event room is now a strict rule.
-- A website booking for a room whose dishes (menu subtotal, before SST and service charge; extras do not count)
-- are below the room's minimum spend is refused. Supersedes "minimum spend is guidance, never a rejection reason".
--
-- Checked on insert only: new bookings come only from private.submit_preorder (the website), which stores the
-- room's minimum spend for the visit's weekday/weekend rate in min_spend_sen. Staff edits update existing rows and
-- are not checked, so staff can still accept a shortfall by hand. A trigger also covers a leaked app_submitter
-- login inserting directly (S5).
create function private.check_min_spend()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if new.room_id is not null and new.min_spend_sen is not null and new.subtotal_sen < new.min_spend_sen then
    raise exception using errcode = 'P0001', message = 'below_min_spend';
  end if;
  return new;
end;
$$;
comment on function private.check_min_spend() is
  'Refuses a new room booking whose menu subtotal is below its minimum spend (user, 2 Dec 2026).';
revoke all on function private.check_min_spend() from public, anon, authenticated;

create trigger preorders_check_min_spend
  before insert on app.preorders
  for each row execute function private.check_min_spend();

comment on column app.rooms.min_spend_weekday_sen is
  'Minimum spend on dishes (before charges), weekday rate. Null = none. A website booking below it is refused (2 Dec 2026).';
