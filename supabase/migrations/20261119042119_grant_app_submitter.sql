-- BACKEND.md step 1a (BE-009, tightened in BE-010 after review QA-017): the app_submitter row of
-- the S6 grant matrix, and its S5 policies.
--
-- app_submitter is the login the submit Edge Function uses (2.2). It may read reference data, write
-- new submissions and update its protection counters. It may NOT read names, phones, notes or the
-- booking-link hash, delete anything, update a preorder, or change the schema.
--
-- "Only what this transaction created" (QA-017-M1, -M2). Postgres's now() is the start time of the
-- current transaction, and created_at defaults to now(). So `created_at = now()` is true only for
-- rows inserted in the transaction that is running. The policies below use that to stop someone with
-- a leaked connection string (2.2 (ii)) from adding lines to an existing customer's preorder or
-- pointing an idempotency key at somebody else's booking: they can only touch rows they have just
-- created themselves, in the same transaction.
--
-- Only what exists in step 1a is granted here. Later steps add, in their own migrations:
--   1c: EXECUTE on private.find_idempotent_reference, hit_rate_limits, pricing_snapshot,
--       submit_preorder; `select (id)` on preorder_items / preorder_extras if their inserts use
--       RETURNING id.
--       Follow-up from QA-017-M1: find_idempotent_reference must also require
--       `ik.created_at = p.created_at` (the key and its preorder were written in one transaction).
--   3:  room_bookings (insert; select (preorder_id, room_id, is_active)).
-- anon, authenticated and service_role get nothing (S6). Policies are named <table>_<command>_<role>.

-- Schema usage --------------------------------------------------------------------------------
grant usage on schema app, private to app_submitter;

-- Reference data: read only ---------------------------------------------------------------------
grant select on app.outlets, app.rooms, app.extras, app.menu_items to app_submitter;

create policy outlets_select_app_submitter on app.outlets
  for select to app_submitter using (true);
create policy rooms_select_app_submitter on app.rooms
  for select to app_submitter using (true);
create policy extras_select_app_submitter on app.extras
  for select to app_submitter using (true);
create policy menu_items_select_app_submitter on app.menu_items
  for select to app_submitter using (true);

-- preorders: insert, and read back only non-personal columns ------------------------------------
-- The column list is what the constraint checks, RETURNING and the policies below need; never
-- contact_name, contact_phone, notes or link_token_sha256. created_at is not personal; it lets the
-- line and key policies check that a preorder was created in the current transaction.
grant select (id, brand, reference, status, room_id, outlet_id, link_token_key_version, created_at)
  on app.preorders to app_submitter;
grant insert on app.preorders to app_submitter;
grant usage on sequence app.preorders_id_seq to app_submitter;

create policy preorders_select_app_submitter on app.preorders
  for select to app_submitter using (true);

-- Tightened against a leaked connection string (S5, SEC-PLAN-32): a new preorder can only start as
-- 'confirmed' without a room or 'pending' with a room (Q21), never already cancelled, completed or
-- staff-confirmed, and never with a made-up created_at.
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
  );

-- preorder_items and preorder_extras: insert only, and only into a preorder created in this
-- transaction (QA-017-M2) --------------------------------------------------------------------------
grant insert on app.preorder_items, app.preorder_extras to app_submitter;
grant usage on sequence app.preorder_items_id_seq, app.preorder_extras_id_seq to app_submitter;

create policy preorder_items_insert_app_submitter on app.preorder_items
  for insert to app_submitter
  with check (exists (select 1 from app.preorders as p
                       where p.id = preorder_items.preorder_id and p.created_at = now()));
create policy preorder_extras_insert_app_submitter on app.preorder_extras
  for insert to app_submitter
  with check (exists (select 1 from app.preorders as p
                       where p.id = preorder_extras.preorder_id and p.created_at = now()));

-- idempotency_keys: claim a key, look it up, and fill in its preorder_id once (QA-017-M1) -----------
-- Insert only brand, key and payload_sha256: preorder_id starts null and created_at takes its
-- default, so a key cannot be created already pointing at a booking or with an old date.
grant select on app.idempotency_keys to app_submitter;
grant insert (brand, key, payload_sha256) on app.idempotency_keys to app_submitter;
grant update (preorder_id) on app.idempotency_keys to app_submitter;

create policy idempotency_keys_select_app_submitter on app.idempotency_keys
  for select to app_submitter using (true);
create policy idempotency_keys_insert_app_submitter on app.idempotency_keys
  for insert to app_submitter
  with check (preorder_id is null and created_at = now());
-- USING: only an unfilled key claimed in this transaction can be updated.
-- WITH CHECK: it may only be filled with a preorder of the same brand created in this transaction.
create policy idempotency_keys_update_app_submitter on app.idempotency_keys
  for update to app_submitter
  using (preorder_id is null and created_at = now())
  with check (exists (select 1 from app.preorders as p
                       where p.id = idempotency_keys.preorder_id
                         and p.brand = idempotency_keys.brand
                         and p.created_at = now()));

-- rate_limit_counters: atomic upsert of hit counts (S10) ---------------------------------------
grant select, insert, update on app.rate_limit_counters to app_submitter;

create policy rate_limit_counters_select_app_submitter on app.rate_limit_counters
  for select to app_submitter using (true);
create policy rate_limit_counters_insert_app_submitter on app.rate_limit_counters
  for insert to app_submitter with check (true);
create policy rate_limit_counters_update_app_submitter on app.rate_limit_counters
  for update to app_submitter using (true) with check (true);
