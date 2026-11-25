-- BE-029 (user, 25 Nov 2026): a main dining area booking from the website now arrives 'pending', like a room
-- request, because staff give the group its section before confirming it. This replaces the 23 Nov rule that a
-- booking with no room was 'confirmed' on submission (BE-021). Two places held that rule and change together:
--   1. private.submit_preorder saved a no-room booking as 'confirmed'; it now saves 'pending'. The function is
--      reissued unchanged apart from that value and its comment (create or replace keeps its grants and owner).
--   2. The insert policy for app_submitter allowed only 'confirmed' without a room; every new booking must now be
--      'pending'. Without this, the function above would be refused by its own policy.
-- Rows already stored keep their status. confirmed_at and the other staff fields stay null on insert.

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
  -- arrives with room_slug null and is saved 'pending' until staff give it a section and confirm it
  -- (user, 25 Nov 2026; BE-029, replacing 'confirmed' on submission of 23 Nov).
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
    'pending', -- every website booking waits for staff (user, 25 Nov 2026; BE-029)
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

drop policy preorders_insert_app_submitter on app.preorders;
create policy preorders_insert_app_submitter on app.preorders
  for insert to app_submitter
  with check (
    status = 'pending'
    and confirmed_at is null
    and completed_at is null
    and cancelled_at is null
    and cancelled_by is null
    and cancel_reason is null
    and created_at = now()
    and exists (select 1 from app.outlets as o
                 where o.id = preorders.outlet_id
                   and o.brand = preorders.brand
                   and o.accepts_preorders
                   and o.price_version = preorders.price_version)
  );
