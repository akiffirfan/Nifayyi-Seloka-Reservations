-- FE-337 / BE-042 (user, 1 Dec 2026): the staff list loads summaries only; a booking's dish lines, extras and change
-- history are read when it is opened. The list and calendar still show "N dishes", so the summary carries the
-- booking's dish count (sum of line quantities), worked out here instead of sending every line to the browser.
--
-- create or replace view may only add columns at the end, so item_count goes last; the view keeps
-- security_invoker = true, so app.preorder_items' RLS (staff see their own outlet only) still applies to the count.
-- Grants are kept by create or replace. No new table, function or grant.
create or replace view api.staff_preorders with (security_invoker = true) as
select p.reference, p.brand, o.slug as outlet_slug, r.slug as room_slug, r.name as room_name,
       p.visit_date, p.arrival_time, p.guest_count, p.contact_name, p.contact_phone, p.notes, p.status,
       p.confirmed_at, p.completed_at, p.cancelled_at, p.cancelled_by, p.cancel_reason,
       p.is_weekend_rate, p.min_spend_sen, p.deposit_sen,
       p.subtotal_sen, p.extras_sen, p.sst_sen, p.service_charge_sen, p.total_sen, p.created_at,
       p.seating_section, p.version,
       coalesce((select sum(i.quantity) from app.preorder_items as i where i.preorder_id = p.id), 0)::integer as item_count
  from app.preorders as p
  join app.outlets as o on o.id = p.outlet_id
  left join app.rooms as r on r.id = p.room_id;
comment on view api.staff_preorders is 'Bookings of the outlet(s) this account may see. Personal data: contact_*, notes. item_count = dishes ordered (sum of line quantities).';
