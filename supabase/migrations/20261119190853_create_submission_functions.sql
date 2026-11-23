-- BACKEND.md step 1c (BE-015): the four database functions the submit Edge Function (step 1d) calls
-- as app_submitter, in the order of section 5.1:
--
--   1. private.find_idempotent_reference  replay of an earlier submission (5.1 step 2, S9)
--   2. private.hit_rate_limits            IP and brand counters (5.1 step 3, S10)
--   3. private.pricing_snapshot           trusted outlet, room, extras and dishes (5.1 step 5)
--   4. private.submit_preorder            the one write, in one transaction (5.3)
--
-- Rules every function here follows (section 3 and 6):
-- * SECURITY INVOKER (the default): each function runs with app_submitter's own grants and RLS
--   policies, so it can never do more than the role itself (S8: no SECURITY DEFINER).
-- * `set search_path = ''` and fully qualified names, so a table or function planted in another
--   schema can never be picked up by mistake.
-- * No dynamic SQL (S3): no EXECUTE, no format() building statements. Values are only parameters.
-- * Errors carry a fixed code word and never a submitted value (S13): `raise exception using
--   errcode = 'P0001', message = '<error_code>'`. The Edge Function maps the code word to the HTTP
--   answer in 5.4. Database errors from constraints are caught and re-raised the same way, keeping
--   only their SQLSTATE and constraint name, because Postgres would otherwise add
--   "DETAIL: Failing row contains (...)" with the customer's name and phone.
--
-- Error code words raised here (all with SQLSTATE P0001 unless noted):
--   idempotency_key_reused  same key, different request body (409)
--   price_changed           price_version moved, a price is below the menu price, or totals differ (409)
--   item_unavailable        a dish is not orderable at this outlet (422)
--   outlet_unavailable      outlet unknown, of another brand, or not accepting preorders (422)
--   room_booking_not_open   any event room requested: rooms stay closed until step 3 and the
--                           S24 gates (409)
--   rate_limited            the phone's daily limit is used up (429)
--   reference_taken         the random reference already exists; the Edge Function makes a new
--                           one and calls again (4.2)
--   validation_failed       anything else wrong in the arguments; for a caught constraint error the
--                           original SQLSTATE (23xxx/22xxx) is kept and the constraint name is set
--
-- Room bookings and extras come in step 3. There is no customer booking link (user, 20 Nov 2026).

-- =============================================================================================
-- 1. find_idempotent_reference: has this exact submission already been saved?
-- =============================================================================================
-- Returns one row (reference) when the key was used before with the same
-- request body, no row when the key is new, and raises idempotency_key_reused when the key was used
-- with a different body.
--
-- `ik.created_at = p.created_at` (QA-017-M1 follow-up): a key and its preorder are written in the
-- same transaction, so their created_at values are equal. A key that somehow points at a preorder
-- from another moment is not trusted as a replay.
create function private.find_idempotent_reference(
  p_brand text,
  p_key uuid,
  p_payload_sha256 text
)
returns table (reference text)
language plpgsql
stable
set search_path = ''
as $$
declare
  v_payload_sha256 text;
begin
  select ik.payload_sha256
    into v_payload_sha256
    from app.idempotency_keys as ik
   where ik.brand = p_brand
     and ik.key = p_key;

  if not found then
    return; -- a new key: no row
  end if;

  if v_payload_sha256 is distinct from p_payload_sha256 then
    raise exception using errcode = 'P0001', message = 'idempotency_key_reused';
  end if;

  return query
    select p.reference
      from app.idempotency_keys as ik
      join app.preorders as p
        on p.id = ik.preorder_id
       and p.brand = ik.brand
       and p.created_at = ik.created_at
     where ik.brand = p_brand
       and ik.key = p_key;
end;
$$;

comment on function private.find_idempotent_reference(text, uuid, text) is
  'Replay lookup before rate limits and validation (BACKEND.md 5.1 step 2, S9).';

-- =============================================================================================
-- 2. hit_rate_limits: count one hit in each bucket and say whether any limit is passed (S10)
-- =============================================================================================
-- p_buckets are HMAC-SHA-256 values made by the Edge Function (never a raw IP, phone or brand);
-- p_limits[i] is the most hits allowed for p_buckets[i] in one window of p_window_seconds.
-- The limit values themselves are configuration in the Edge Function (proposals awaiting the user,
-- Q16), so none are written here.
--
-- Each bucket is one atomic `insert ... on conflict do update` (skill rule data-upsert): two
-- requests at the same moment cannot both read the old count. Buckets are handled in sorted order,
-- so two calls that share buckets lock them in the same order and cannot deadlock.
-- Windows are fixed slots counted from 2000-01-01 UTC (date_bin), e.g. 10-minute slots at :00, :10.
-- The hit is counted even when the limit is passed, so a client that keeps trying stays limited.
create function private.hit_rate_limits(
  p_buckets text[],
  p_limits integer[],
  p_window_seconds integer
)
returns boolean
language plpgsql
volatile
set search_path = ''
as $$
declare
  v_window_started_at timestamptz;
  v_is_limited boolean;
begin
  if p_buckets is null or p_limits is null or p_window_seconds is null
     or cardinality(p_buckets) not between 1 and 10
     or cardinality(p_buckets) <> cardinality(p_limits)
     or array_ndims(p_buckets) <> 1 or array_ndims(p_limits) <> 1
     or array_position(p_buckets, null) is not null
     or array_position(p_limits, null) is not null
     or 0 >= any (p_limits)
     or p_window_seconds not between 1 and 86400 then
    raise exception using errcode = 'P0001', message = 'validation_failed';
  end if;

  v_window_started_at := date_bin(make_interval(secs => p_window_seconds), now(),
                                  timestamptz '2000-01-01 00:00:00+00');

  with hits as (
    insert into app.rate_limit_counters as c (bucket, window_started_at, hit_count)
    select b.bucket, v_window_started_at, 1
      from unnest(p_buckets) as b (bucket)
     order by b.bucket
    on conflict (bucket, window_started_at)
      do update set hit_count = c.hit_count + 1
    returning c.bucket, c.hit_count
  )
  select coalesce(bool_or(h.hit_count > l.max_hits), false)
    into v_is_limited
    from hits as h
    join unnest(p_buckets, p_limits) as l (bucket, max_hits) on l.bucket = h.bucket;

  return v_is_limited;
exception
  -- e.g. a bucket longer than 200 characters (rate_limit_counters_bucket_check) or a repeated
  -- bucket in one call. Only the code and constraint name leave the database (S13).
  when integrity_constraint_violation or data_exception or cardinality_violation then
    declare
      v_state text;
      v_constraint text;
    begin
      get stacked diagnostics v_state = returned_sqlstate, v_constraint = constraint_name;
      raise exception using errcode = v_state, message = 'validation_failed', constraint = v_constraint;
    end;
end;
$$;

comment on function private.hit_rate_limits(text[], integer[], integer) is
  'Atomic fixed-window rate-limit counters; true when any bucket is over its limit (BACKEND.md S10).';

-- =============================================================================================
-- 3. pricing_snapshot: the trusted data the Edge Function reprices with (5.1 step 5)
-- =============================================================================================
-- Returns null when the outlet does not exist, belongs to another brand, or does not accept
-- preorders, so the Edge Function answers 422 for outletId without learning which.
-- Otherwise one JSON object:
--   outlet:  slug, name, price_version, is_room_required (the outlet has event rooms, so the request must name a room or the main dining area, 5.2)
--   room:    the requested room of this outlet, or null (unknown slug, other outlet, inactive)
--   extras:  this outlet's active extras (only meaningful with a room)
--   items:   only the requested dishes that are orderable here: available AND verified AND priced
--            (4.1, S17). A requested slug missing from the list is item_unavailable.
-- Nothing personal is read. Read-only, so it is declared STABLE.
create function private.pricing_snapshot(
  p_brand text,
  p_outlet_slug text,
  p_item_slugs text[],
  p_room_slug text
)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select jsonb_build_object(
    'outlet', jsonb_build_object(
      'slug', o.slug,
      'name', o.name,
      'price_version', o.price_version,
      'is_room_required', exists (select 1 from app.rooms as r where r.outlet_id = o.id and r.is_active)
    ),
    'room', (
      select jsonb_build_object(
        'slug', r.slug,
        'name', r.name,
        'kind', r.kind,
        'capacity', r.capacity,
        'max_guests_on_request', r.max_guests_on_request,
        'min_guests', r.min_guests,
        'included_hours', r.included_hours,
        'accepts_equipment', r.accepts_equipment,
        'min_spend_weekday_sen', r.min_spend_weekday_sen,
        'min_spend_weekend_sen', r.min_spend_weekend_sen,
        'deposit_weekday_sen', r.deposit_weekday_sen,
        'deposit_weekend_sen', r.deposit_weekend_sen,
        'turnaround_minutes', r.turnaround_minutes
      )
        from app.rooms as r
       where r.outlet_id = o.id
         and r.slug = p_room_slug
         and r.is_active
    ),
    'extras', coalesce((
      select jsonb_agg(jsonb_build_object(
               'slug', e.slug,
               'name', e.name,
               'kind', e.kind,
               'unit_price_sen', e.unit_price_sen,
               'max_quantity', e.max_quantity
             ) order by e.slug)
        from app.extras as e
       where e.outlet_id = o.id
         and e.is_active
    ), '[]'::jsonb),
    'items', coalesce((
      select jsonb_agg(jsonb_build_object(
               'slug', mi.slug,
               'name', mi.name,
               'zeoniq_code', mi.zeoniq_code,
               'price_sen', mi.price_sen,
               'option_groups', mi.option_groups
             ) order by mi.slug)
        from app.menu_items as mi
       where mi.outlet_id = o.id
         and mi.slug = any (p_item_slugs)
         and mi.is_available
         and mi.is_verified
         and mi.price_sen is not null
    ), '[]'::jsonb)
  )
    from app.outlets as o
   where o.slug = p_outlet_slug
     and o.brand = p_brand
     and o.accepts_preorders
     -- 100 lines is the technical cap (5.2); a longer list is not a real basket.
     and coalesce(cardinality(p_item_slugs), 0) <= 100;
$$;

comment on function private.pricing_snapshot(text, text, text[], text) is
  'Trusted outlet, room, extras and orderable dishes for repricing (BACKEND.md 5.1 step 5).';

-- =============================================================================================
-- 4. submit_preorder: save one repriced preorder, all or nothing (5.3)
-- =============================================================================================
-- Called once, after the Edge Function has validated every field (5.2), repriced the basket from
-- pricing_snapshot and compared its total with the browser's (5.1 steps 4-7). This function is the
-- last check and the only writer. It must run as ONE transaction (QA-018-I2): the RLS policies
-- accept only rows created in the current transaction (created_at = now()), so the key claim, the
-- preorder, its lines and the key fill all happen here, and created_at is never set by hand.
--
-- Arguments made by the Edge Function, never by the browser:
--   p_reference                 'NF-' + 8 random Crockford base32 characters (4.2)
--   p_phone_bucket, p_phone_daily_limit
--                               HMAC of the phone and its committed-bookings limit per Malaysia day
--                               (S10; the value is configuration, a proposal awaiting the user, Q16)
--   p_sst_rate_bp, p_service_charge_rate_bp
--                               charge rates in basis points (600 = 6%, PRODUCT.md), kept on the row
-- p_preorder_json carries the validated, normalised fields in snake_case:
--   { outlet_slug, room_slug (null), visit_date 'YYYY-MM-DD', arrival_time 'HH:MM', guest_count,
--     contact_name, contact_phone (E.164), notes,
--     items: [{ menu_item_slug, quantity, unit_price_sen, choices {}, selection_summary [], note }],
--     extras: [], total_sen }
-- choices and selection_summary are the server's evaluateChoices() output (SEC-PLAN-09); the
-- dish name and Zeoniq code are copied here from menu_items, never from the request.
--
-- Returns (reference, is_replay). is_replay is true when a concurrent or
-- earlier call with the same key and body already saved the preorder (5.3 step 1); nothing new is
-- written then.
create function private.submit_preorder(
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
  v_visit_date date;
  v_arrival_time time;
  v_line_count integer;
  v_orderable_count integer;
  v_is_price_ok boolean;
  v_subtotal_sen bigint;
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

  -- Event rooms and extras stay closed in step 1c: room_bookings arrives in step 3, and the S24
  -- gates (staff confirm screens, room rate limits) are not met yet. A main dining area booking
  -- arrives with room_slug null and is saved 'confirmed' (user, 23 Nov 2026; BE-021).
  if (v_preorder ->> 'room_slug') is not null then
    raise exception using errcode = 'P0001', message = 'room_booking_not_open';
  end if;
  if jsonb_typeof(v_preorder -> 'extras') = 'array' and jsonb_array_length(v_preorder -> 'extras') > 0
     or (v_preorder -> 'extras') is not null and jsonb_typeof(v_preorder -> 'extras') not in ('array', 'null') then
    raise exception using errcode = 'P0001', message = 'validation_failed';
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

  -- Charges: SST and service charge, each on menu subtotal + extras (Q4), each rounded once with
  -- the basis-point formula of section 3. Extras are always 0 until rooms open (step 3).
  v_charge_base_sen := v_subtotal_sen + 0;
  v_sst_sen := (v_charge_base_sen * p_sst_rate_bp + 5000) / 10000;
  v_service_charge_sen := (v_charge_base_sen * p_service_charge_rate_bp + 5000) / 10000;
  v_total_sen := v_subtotal_sen + 0 + v_sst_sen + v_service_charge_sen;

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
  v_visit_date := (v_preorder ->> 'visit_date')::date;
  v_arrival_time := (v_preorder ->> 'arrival_time')::time;

  insert into app.preorders (
    reference, brand, outlet_id, room_id, visit_date, arrival_time, starts_at, guest_count,
    contact_name, contact_phone, notes, status,
    is_weekend_rate, min_spend_sen, deposit_sen,
    subtotal_sen, extras_sen, sst_sen, service_charge_sen, total_sen,
    sst_rate_bp, service_charge_rate_bp, price_version
  )
  values (
    p_reference, p_brand, v_outlet_id, null, v_visit_date, v_arrival_time,
    (v_visit_date + v_arrival_time) at time zone 'Asia/Kuala_Lumpur',
    (v_preorder ->> 'guest_count')::integer,
    v_preorder ->> 'contact_name', v_preorder ->> 'contact_phone', coalesce(v_preorder ->> 'notes', ''),
    'confirmed', -- no room: confirmed on submission (Q21)
    null, null, null,
    v_subtotal_sen, 0, v_sst_sen, v_service_charge_sen, v_total_sen,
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

comment on function private.submit_preorder(text, uuid, text, bigint, text, text, integer,
                                            integer, integer, text) is
  'Saves one server-repriced preorder (no rooms yet) in one transaction (BACKEND.md 5.3).';

-- =============================================================================================
-- Grants (S6 matrix, app_submitter row): EXECUTE for app_submitter only.
-- =============================================================================================
-- Step 1a already removed the default EXECUTE for PUBLIC on new functions. These revokes repeat it
-- per function, so the closed state does not depend on that default (S22 tests check both).
revoke all on function private.find_idempotent_reference(text, uuid, text) from public, anon, authenticated, service_role;
revoke all on function private.hit_rate_limits(text[], integer[], integer) from public, anon, authenticated, service_role;
revoke all on function private.pricing_snapshot(text, text, text[], text) from public, anon, authenticated, service_role;
revoke all on function private.submit_preorder(text, uuid, text, bigint, text, text, integer,
                                               integer, integer, text) from public, anon, authenticated, service_role;

grant execute on function private.find_idempotent_reference(text, uuid, text) to app_submitter;
grant execute on function private.hit_rate_limits(text[], integer[], integer) to app_submitter;
grant execute on function private.pricing_snapshot(text, text, text[], text) to app_submitter;
grant execute on function private.submit_preorder(text, uuid, text, bigint, text, text, integer,
                                                  integer, integer, text) to app_submitter;
