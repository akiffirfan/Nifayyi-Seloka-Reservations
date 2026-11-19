-- BACKEND.md step 1a (BE-009), section 4.2: what customers submit, plus the two protection tables.
-- Rows are written only by private.submit_preorder() (step 1c) through the Edge Function (step 1d).
-- room_bookings (step 3), staff_members and preorder_changes (step 2) are not created yet.
--
-- Database checks are the last line of defence (2.3, S3): they repeat the limits the server
-- validates in TypeScript, so even buggy server code cannot store an impossible row.

-- ---------------------------------------------------------------------------------------------
-- preorders: one customer submission (always dine-in; at Warung Theater it also asks for a room
-- or section). Starting status: no room -> 'confirmed'; with a room -> 'pending' until staff
-- confirm (5.5). Status changes after that are made only by functions (step 2).
-- ---------------------------------------------------------------------------------------------
create table app.preorders (
  id bigint generated always as identity primary key,
  -- Customer booking code, e.g. NF-7K2M9QXA: 8 Crockford base32 characters from a cryptographic
  -- random source (4.2, S20). Never sent: the internal id.
  reference text not null
    constraint preorders_reference_key unique
    constraint preorders_reference_check check (reference ~ '^(NF|SL)-[0-9A-HJKMNP-TV-Z]{8}$'),
  brand text not null
    constraint preorders_brand_check check (brand in ('nifayyi', 'seloka')),
  outlet_id bigint not null,
  room_id bigint,
  -- Malaysia wall-clock values the customer chose; 12:00 to 23:00, any minute (5.2, BE-008).
  visit_date date not null,
  arrival_time time not null
    constraint preorders_arrival_time_check
      check (arrival_time between time '12:00' and time '23:00' and extract(second from arrival_time) = 0),
  -- visit_date + arrival_time in Asia/Kuala_Lumpur, computed by the server.
  starts_at timestamptz not null,
  -- Technical cap only (Q11). The 15-guest minimum and a room's min_guests are checked by the server.
  guest_count integer not null
    constraint preorders_guest_count_check check (guest_count between 1 and 9999),
  contact_name text not null
    constraint preorders_contact_name_check check (char_length(contact_name) between 1 and 120),
  -- E.164, e.g. +60123456789 (normalised by the server like phone.ts).
  contact_phone text not null
    constraint preorders_contact_phone_check check (contact_phone ~ '^\+[1-9][0-9]{6,14}$'),
  notes text not null default ''
    constraint preorders_notes_check check (char_length(notes) <= 2000),
  status text not null
    constraint preorders_status_check check (status in ('pending', 'confirmed', 'cancelled', 'completed')),
  -- Only the SHA-256 of the booking-link token is stored (S26); no role may select it.
  link_token_sha256 text not null
    constraint preorders_link_token_sha256_key unique
    constraint preorders_link_token_sha256_check check (link_token_sha256 ~ '^[0-9a-f]{64}$'),
  link_token_key_version smallint not null
    constraint preorders_link_token_key_version_check check (link_token_key_version >= 1),
  confirmed_at timestamptz,
  completed_at timestamptz,
  cancelled_at timestamptz,
  cancelled_by text,
  -- Required when staff cancel, null when the customer cancels. The fixed list of reasons is not
  -- agreed yet (Q7 follow-up), so only the length is checked for now.
  cancel_reason text,
  -- Room terms copied from the room at submission; null without a room. A section has a room but
  -- no minimum spend (BE-008).
  is_weekend_rate boolean,
  min_spend_sen integer,
  deposit_sen integer,
  -- Money in integer sen (RM1 = 100 sen). SST and service charge are both on subtotal + extras (Q4).
  subtotal_sen integer not null
    constraint preorders_subtotal_sen_check check (subtotal_sen >= 0),
  extras_sen integer not null
    constraint preorders_extras_sen_check check (extras_sen >= 0),
  sst_sen integer not null
    constraint preorders_sst_sen_check check (sst_sen >= 0),
  service_charge_sen integer not null
    constraint preorders_service_charge_sen_check check (service_charge_sen >= 0),
  total_sen integer not null
    constraint preorders_total_sen_check
      check (total_sen = subtotal_sen + extras_sen + sst_sen + service_charge_sen and total_sen <= 100000000),
  -- Rates used, in basis points (600 = 6%), kept for history.
  sst_rate_bp integer not null
    constraint preorders_sst_rate_bp_check check (sst_rate_bp between 0 and 10000),
  service_charge_rate_bp integer not null
    constraint preorders_service_charge_rate_bp_check check (service_charge_rate_bp between 0 and 10000),
  -- Which prices were used.
  price_version bigint not null
    constraint preorders_price_version_check check (price_version >= 1),
  menu_import_id bigint
    constraint preorders_menu_import_id_fkey references app.menu_imports (id),
  created_at timestamptz not null default now(),

  -- Brand separation, layer 3 (2.4): the preorder's brand must be its outlet's brand.
  constraint preorders_outlet_id_brand_fkey foreign key (outlet_id, brand) references app.outlets (id, brand),
  -- The room must belong to the preorder's outlet. With room_id null the key is not checked.
  constraint preorders_room_id_outlet_id_fkey foreign key (room_id, outlet_id) references app.rooms (id, outlet_id),
  -- Targets for child rows' composite foreign keys.
  constraint preorders_id_outlet_id_key unique (id, outlet_id),
  constraint preorders_id_room_id_key unique (id, room_id),
  -- Target of idempotency_keys (preorder_id, brand): a key can only point at its own brand's preorder.
  constraint preorders_id_brand_key unique (id, brand),

  constraint preorders_cancelled_at_check check ((status = 'cancelled') = (cancelled_at is not null)),
  constraint preorders_completed_at_check check ((status = 'completed') = (completed_at is not null)),
  constraint preorders_cancelled_by_check
    check ((cancelled_by is null or cancelled_by in ('customer', 'staff'))
           and (status = 'cancelled') = (cancelled_by is not null)),
  constraint preorders_cancel_reason_check
    check ((cancel_reason is not null) = (cancelled_by is not distinct from 'staff')
           and (cancel_reason is null or char_length(cancel_reason) between 1 and 200)),
  constraint preorders_is_weekend_rate_check check ((room_id is null) = (is_weekend_rate is null)),
  constraint preorders_deposit_sen_check
    check ((room_id is null) = (deposit_sen is null) and (deposit_sen is null or deposit_sen >= 0)),
  constraint preorders_min_spend_sen_check
    check ((room_id is not null or min_spend_sen is null) and (min_spend_sen is null or min_spend_sen >= 0))
);
alter table app.preorders enable row level security;
comment on table app.preorders is 'Customer submissions. Personal data: contact_name, contact_phone, notes. BACKEND.md 4.2.';

-- Staff list by outlet and day (4.2); also covers the outlet foreign key.
create index preorders_outlet_id_visit_date_idx on app.preorders (outlet_id, visit_date);
-- Covers the brand-separation foreign key (outlet_id, brand) (skill rule schema-foreign-key-indexes).
create index preorders_outlet_id_brand_idx on app.preorders (outlet_id, brand);
create index preorders_room_id_outlet_id_idx on app.preorders (room_id, outlet_id);
create index preorders_menu_import_id_idx on app.preorders (menu_import_id);

-- ---------------------------------------------------------------------------------------------
-- preorder_items: the dishes in a preorder, with a name and price snapshot so later menu changes
-- never rewrite old orders. item_name, zeoniq_code, choices and selection_summary are generated by
-- the server from menu_items; the client's own name and summary are never stored (SEC-PLAN-09).
-- ---------------------------------------------------------------------------------------------
create table app.preorder_items (
  id bigint generated always as identity primary key,
  preorder_id bigint not null,
  outlet_id bigint not null,
  menu_item_id bigint not null,
  item_name text not null
    constraint preorder_items_item_name_check check (char_length(item_name) between 1 and 200),
  zeoniq_code text
    constraint preorder_items_zeoniq_code_check check (zeoniq_code is null or char_length(zeoniq_code) between 1 and 40),
  quantity integer not null
    constraint preorder_items_quantity_check check (quantity between 1 and 999),
  -- Canonical choices, e.g. {"g0/o1": 1}. 5.2 allows at most 50 keys; each key is a short path such
  -- as "g10/o12/g3/o4" and each value a small whole number, so 50 entries fit well inside 4,000
  -- bytes of JSON text. The cap stops a leaked connection storing very large rows (QA-017-L2).
  -- (jsonb -> text is an immutable cast, so it is safe in a check constraint.)
  choices jsonb not null default '{}'
    constraint preorder_items_choices_check
      check (jsonb_typeof(choices) = 'object' and octet_length(choices::text) <= 4000),
  -- Server-generated summary lines, e.g. {"Sambal: Spicy", "Add: Telur masin"}: at most 50 lines,
  -- each 1 to 300 characters, none null (BACKEND.md section 4; QA-017-L2).
  -- A check constraint cannot loop over an array or run a subquery, so each of the 50 allowed
  -- positions is named. Past the end of the array, selection_summary[n] is null, so
  -- char_length(...) is null and coalesce(..., true) treats "no element here" as fine.
  -- array_position(..., null) finds a null element anywhere. Every function used is built in and
  -- immutable, so no helper function (and no EXECUTE grant) is needed.
  -- The first line checks the array's shape (QA-018-L1): Postgres arrays may start at any index, e.g.
  -- '[51:51]={...}', which would skip the position checks below. So a non-empty array must be
  -- one-dimensional and start at 1, the shape the server always builds.
  selection_summary text[] not null default '{}'
    constraint preorder_items_selection_summary_check check (
      (cardinality(selection_summary) = 0
        or (array_ndims(selection_summary) = 1 and array_lower(selection_summary, 1) = 1))
      and cardinality(selection_summary) <= 50
      and array_position(selection_summary, null) is null
      and coalesce(char_length(selection_summary[1])  between 1 and 300, true)
      and coalesce(char_length(selection_summary[2])  between 1 and 300, true)
      and coalesce(char_length(selection_summary[3])  between 1 and 300, true)
      and coalesce(char_length(selection_summary[4])  between 1 and 300, true)
      and coalesce(char_length(selection_summary[5])  between 1 and 300, true)
      and coalesce(char_length(selection_summary[6])  between 1 and 300, true)
      and coalesce(char_length(selection_summary[7])  between 1 and 300, true)
      and coalesce(char_length(selection_summary[8])  between 1 and 300, true)
      and coalesce(char_length(selection_summary[9])  between 1 and 300, true)
      and coalesce(char_length(selection_summary[10]) between 1 and 300, true)
      and coalesce(char_length(selection_summary[11]) between 1 and 300, true)
      and coalesce(char_length(selection_summary[12]) between 1 and 300, true)
      and coalesce(char_length(selection_summary[13]) between 1 and 300, true)
      and coalesce(char_length(selection_summary[14]) between 1 and 300, true)
      and coalesce(char_length(selection_summary[15]) between 1 and 300, true)
      and coalesce(char_length(selection_summary[16]) between 1 and 300, true)
      and coalesce(char_length(selection_summary[17]) between 1 and 300, true)
      and coalesce(char_length(selection_summary[18]) between 1 and 300, true)
      and coalesce(char_length(selection_summary[19]) between 1 and 300, true)
      and coalesce(char_length(selection_summary[20]) between 1 and 300, true)
      and coalesce(char_length(selection_summary[21]) between 1 and 300, true)
      and coalesce(char_length(selection_summary[22]) between 1 and 300, true)
      and coalesce(char_length(selection_summary[23]) between 1 and 300, true)
      and coalesce(char_length(selection_summary[24]) between 1 and 300, true)
      and coalesce(char_length(selection_summary[25]) between 1 and 300, true)
      and coalesce(char_length(selection_summary[26]) between 1 and 300, true)
      and coalesce(char_length(selection_summary[27]) between 1 and 300, true)
      and coalesce(char_length(selection_summary[28]) between 1 and 300, true)
      and coalesce(char_length(selection_summary[29]) between 1 and 300, true)
      and coalesce(char_length(selection_summary[30]) between 1 and 300, true)
      and coalesce(char_length(selection_summary[31]) between 1 and 300, true)
      and coalesce(char_length(selection_summary[32]) between 1 and 300, true)
      and coalesce(char_length(selection_summary[33]) between 1 and 300, true)
      and coalesce(char_length(selection_summary[34]) between 1 and 300, true)
      and coalesce(char_length(selection_summary[35]) between 1 and 300, true)
      and coalesce(char_length(selection_summary[36]) between 1 and 300, true)
      and coalesce(char_length(selection_summary[37]) between 1 and 300, true)
      and coalesce(char_length(selection_summary[38]) between 1 and 300, true)
      and coalesce(char_length(selection_summary[39]) between 1 and 300, true)
      and coalesce(char_length(selection_summary[40]) between 1 and 300, true)
      and coalesce(char_length(selection_summary[41]) between 1 and 300, true)
      and coalesce(char_length(selection_summary[42]) between 1 and 300, true)
      and coalesce(char_length(selection_summary[43]) between 1 and 300, true)
      and coalesce(char_length(selection_summary[44]) between 1 and 300, true)
      and coalesce(char_length(selection_summary[45]) between 1 and 300, true)
      and coalesce(char_length(selection_summary[46]) between 1 and 300, true)
      and coalesce(char_length(selection_summary[47]) between 1 and 300, true)
      and coalesce(char_length(selection_summary[48]) between 1 and 300, true)
      and coalesce(char_length(selection_summary[49]) between 1 and 300, true)
      and coalesce(char_length(selection_summary[50]) between 1 and 300, true)
    ),
  note text
    constraint preorder_items_note_check check (note is null or char_length(note) between 1 and 200),
  unit_price_sen integer not null
    constraint preorder_items_unit_price_sen_check check (unit_price_sen >= 0),
  line_total_sen integer not null
    constraint preorder_items_line_total_sen_check check (line_total_sen = unit_price_sen * quantity),
  -- The line belongs to its preorder's outlet, and the dish to that same outlet (2.4).
  constraint preorder_items_preorder_id_outlet_id_fkey foreign key (preorder_id, outlet_id)
    references app.preorders (id, outlet_id) on delete cascade,
  constraint preorder_items_menu_item_id_outlet_id_fkey foreign key (menu_item_id, outlet_id)
    references app.menu_items (id, outlet_id)
);
alter table app.preorder_items enable row level security;
comment on table app.preorder_items is 'Dishes in a preorder, with a name and price snapshot. BACKEND.md 4.2.';

create index preorder_items_preorder_id_outlet_id_idx on app.preorder_items (preorder_id, outlet_id);
create index preorder_items_menu_item_id_outlet_id_idx on app.preorder_items (menu_item_id, outlet_id);

-- ---------------------------------------------------------------------------------------------
-- preorder_extras: equipment and extra hours on a room booking (only when the preorder has a room;
-- checked by submit_preorder in step 1c). Several different equipment options, each at most once.
-- ---------------------------------------------------------------------------------------------
create table app.preorder_extras (
  id bigint generated always as identity primary key,
  preorder_id bigint not null,
  outlet_id bigint not null,
  extra_id bigint not null,
  extra_name text not null
    constraint preorder_extras_extra_name_check check (char_length(extra_name) between 1 and 120),
  -- Technical backstop; the real limit is extras.max_quantity (5.2).
  quantity integer not null
    constraint preorder_extras_quantity_check check (quantity between 1 and 99),
  unit_price_sen integer not null
    constraint preorder_extras_unit_price_sen_check check (unit_price_sen >= 0),
  line_total_sen integer not null
    constraint preorder_extras_line_total_sen_check check (line_total_sen = unit_price_sen * quantity),
  constraint preorder_extras_preorder_id_extra_id_key unique (preorder_id, extra_id),
  constraint preorder_extras_preorder_id_outlet_id_fkey foreign key (preorder_id, outlet_id)
    references app.preorders (id, outlet_id) on delete cascade,
  constraint preorder_extras_extra_id_outlet_id_fkey foreign key (extra_id, outlet_id)
    references app.extras (id, outlet_id)
);
alter table app.preorder_extras enable row level security;
comment on table app.preorder_extras is 'Equipment and extra hours on a room booking. BACKEND.md 4.2.';

create index preorder_extras_preorder_id_outlet_id_idx on app.preorder_extras (preorder_id, outlet_id);
create index preorder_extras_extra_id_outlet_id_idx on app.preorder_extras (extra_id, outlet_id);

-- ---------------------------------------------------------------------------------------------
-- idempotency_keys: a resent submission (same key, same body) returns the original reference
-- instead of creating a second booking (S9). Purged after 7 days (scheduled later).
-- ---------------------------------------------------------------------------------------------
create table app.idempotency_keys (
  brand text not null
    constraint idempotency_keys_brand_check check (brand in ('nifayyi', 'seloka')),
  key uuid not null,
  -- SHA-256 of the raw request body bytes; same key with a different body -> 409.
  payload_sha256 text not null
    constraint idempotency_keys_payload_sha256_check check (payload_sha256 ~ '^[0-9a-f]{64}$'),
  -- Claimed first, then filled in the same transaction as the preorder.
  preorder_id bigint,
  created_at timestamptz not null default now(),
  constraint idempotency_keys_pkey primary key (brand, key),
  -- A key can only point at a preorder of its own brand (2.4 layer 3; QA-017-L3).
  -- While preorder_id is null (claimed, not yet filled) the key is not checked.
  constraint idempotency_keys_preorder_id_brand_fkey foreign key (preorder_id, brand)
    references app.preorders (id, brand) on delete cascade
);
alter table app.idempotency_keys enable row level security;
comment on table app.idempotency_keys is 'Replay protection for submissions (S9). BACKEND.md 4.2.';

create index idempotency_keys_preorder_id_brand_idx on app.idempotency_keys (preorder_id, brand);
create index idempotency_keys_created_at_idx on app.idempotency_keys (created_at);

-- ---------------------------------------------------------------------------------------------
-- rate_limit_counters: per-window hit counts. Buckets are HMAC-SHA-256 values of the IP, phone or
-- brand (never raw values). Updated only by private.hit_rate_limits() (S10, step 1c).
-- ---------------------------------------------------------------------------------------------
create table app.rate_limit_counters (
  bucket text not null
    constraint rate_limit_counters_bucket_check check (char_length(bucket) between 1 and 200),
  -- Start of the counting window (an instant, so `_at`, section 3; QA-017-I3).
  window_started_at timestamptz not null,
  hit_count integer not null
    constraint rate_limit_counters_hit_count_check check (hit_count >= 1),
  constraint rate_limit_counters_pkey primary key (bucket, window_started_at)
);
alter table app.rate_limit_counters enable row level security;
comment on table app.rate_limit_counters is 'Rate-limit windows (S10). BACKEND.md 4.2.';

-- Old windows are deleted by a scheduled job (older than 2 days).
create index rate_limit_counters_window_started_at_idx on app.rate_limit_counters (window_started_at);
