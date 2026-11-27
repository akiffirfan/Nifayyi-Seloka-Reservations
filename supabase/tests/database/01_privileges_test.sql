-- BE-009 / BE-010, BACKEND.md S6 / S22: one check per grant-matrix cell that exists in step 1a.
-- These read the catalog (has_*_privilege), so running as postgres is correct here: the functions
-- answer for the role named, not for the caller. Behaviour as the real role is in 02_*.
--
-- Column privileges matter: has_table_privilege() is false when a role holds only column-level
-- grants, so every column of every app table is checked too (QA-017-L1).
begin;
select * from no_plan();

-- ---------------------------------------------------------------------------------------------
-- 1. anon, authenticated and service_role: nothing on any schema, table, column, sequence or function.
-- ---------------------------------------------------------------------------------------------
select ok(not has_schema_privilege(r, s, p), format('%s has no %s on schema %s', r, p, s))
from unnest(array['anon', 'authenticated', 'service_role']) as r,
     unnest(array['app', 'private', 'api']) as s,
     unnest(array['usage', 'create']) as p
-- Step 2a (BE-031): authenticated (staff) may use schemas app and api, nothing more; checked in section 1b.
where not (r = 'authenticated' and p = 'usage' and s in ('app', 'api'))
  -- Step 2c (BE-034): usage on private, only to run private.evaluate_choices inside the edit function.
  and not (r = 'authenticated' and p = 'usage' and s = 'private');

select ok(not has_table_privilege(r, c.oid, p), format('%s has no %s on app.%s', r, p, c.relname))
from pg_class as c
join pg_namespace as n on n.oid = c.relnamespace and n.nspname = 'app' and c.relkind = 'r',
     unnest(array['anon', 'authenticated', 'service_role']) as r,
     unnest(array['select', 'insert', 'update', 'delete', 'truncate', 'references', 'trigger']) as p
-- Step 2a: authenticated may select the tables the staff views read (section 1b); every other privilege stays off.
-- Step 2b (BE-033) adds select on preorder_changes; its column grants (update, insert) are checked in 1b.
where not (r = 'authenticated' and p = 'select' and c.relname in
           ('staff_members', 'outlets', 'rooms', 'extras', 'menu_items', 'preorders', 'preorder_items', 'preorder_extras',
            'preorder_changes'))
  -- Step 2c (BE-034): the edit adds, changes and removes dish lines and equipment (column grants checked in 1b).
  and not (r = 'authenticated' and p = 'delete' and c.relname in ('preorder_items', 'preorder_extras'))
  -- Step 3 seating (BE-037): staff move a booking between rooms, so they may remove a room row.
  and not (r = 'authenticated' and p = 'delete' and c.relname = 'room_bookings');

-- A stray column grant (e.g. select (contact_phone) to authenticated) fails here.
select ok(not has_any_column_privilege(r, c.oid, p), format('%s has no column %s on app.%s', r, p, c.relname))
from pg_class as c
join pg_namespace as n on n.oid = c.relnamespace and n.nspname = 'app' and c.relkind = 'r',
     unnest(array['anon', 'authenticated', 'service_role']) as r,
     unnest(array['select', 'insert', 'update', 'references']) as p
where not (r = 'authenticated' and p = 'select' and c.relname in
           ('staff_members', 'outlets', 'rooms', 'extras', 'menu_items', 'preorders', 'preorder_items', 'preorder_extras',
            'preorder_changes'))
  -- Step 2b (BE-033): column update on preorders and column insert on preorder_changes, listed exactly in 1b.
  and not (r = 'authenticated' and p = 'update' and c.relname = 'preorders')
  and not (r = 'authenticated' and p = 'insert' and c.relname = 'preorder_changes')
  -- Step 2c (BE-034): column insert on preorder_items and preorder_extras, column update on preorder_items (1b).
  and not (r = 'authenticated' and p = 'insert' and c.relname in ('preorder_items', 'preorder_extras'))
  and not (r = 'authenticated' and p = 'update' and c.relname = 'preorder_items')
  -- Step 3 (BE-036): column select and update on room_bookings, listed exactly in 1b.
  and not (r = 'authenticated' and p in ('select', 'update') and c.relname = 'room_bookings')
  -- Step 3 seating (BE-037): column insert on room_bookings, column update on preorder_extras (1b).
  and not (r = 'authenticated' and p = 'insert' and c.relname = 'room_bookings')
  and not (r = 'authenticated' and p = 'update' and c.relname = 'preorder_extras');

-- 1b. Step 2a (BE-031): exactly what authenticated (signed-in staff) holds. RLS then limits rows (06_*).
select ok(has_schema_privilege('authenticated', s, 'usage'), format('authenticated has usage on schema %s', s))
from unnest(array['app', 'api']) as s;
select ok(has_table_privilege('authenticated', format('app.%s', t), 'select'), format('authenticated may select app.%s', t))
from unnest(array['staff_members', 'outlets', 'rooms', 'extras', 'menu_items', 'preorders', 'preorder_items', 'preorder_extras']) as t;
select ok(has_table_privilege('authenticated', format('api.%s', v), 'select'), format('authenticated may select api.%s', v))
from unnest(array['staff_me', 'staff_outlets', 'staff_preorders', 'staff_preorder_items', 'staff_preorder_extras',
                  'staff_preorder_changes']) as v;
-- Step 2b (BE-033): exactly these update columns on preorders and insert columns on preorder_changes.
select set_eq($$select a.attname::text from pg_attribute as a
                 where a.attrelid = 'app.preorders'::regclass and a.attnum > 0 and not a.attisdropped
                   and has_column_privilege('authenticated', a.attrelid, a.attnum, 'update')$$,
              array['status', 'confirmed_at', 'completed_at', 'cancelled_at', 'cancelled_by', 'cancel_reason',
                    'seating_section',
                    -- Step 2c (BE-034): the edit's columns.
                    'visit_date', 'arrival_time', 'starts_at', 'guest_count', 'contact_name', 'contact_phone', 'notes',
                    'subtotal_sen', 'extras_sen', 'sst_sen', 'service_charge_sen', 'total_sen',
                    -- Step 3 seating (BE-037): the seating and its room terms.
                    'room_id', 'is_weekend_rate', 'min_spend_sen', 'deposit_sen'],
              'authenticated may update only the status, section and edit columns of app.preorders');
-- Step 2c (BE-034): exactly these columns for the edit's dish lines and equipment.
select set_eq($$select a.attname::text from pg_attribute as a
                 where a.attrelid = 'app.preorder_items'::regclass and a.attnum > 0 and not a.attisdropped
                   and has_column_privilege('authenticated', a.attrelid, a.attnum, 'update')$$,
              array['quantity', 'line_total_sen'],
              'authenticated may update only the quantity and line total of a dish line (never its price)');
select set_eq($$select a.attname::text from pg_attribute as a
                 where a.attrelid = 'app.preorder_items'::regclass and a.attnum > 0 and not a.attisdropped
                   and has_column_privilege('authenticated', a.attrelid, a.attnum, 'insert')$$,
              array['preorder_id', 'outlet_id', 'menu_item_id', 'item_name', 'zeoniq_code', 'quantity', 'choices',
                    'selection_summary', 'note', 'unit_price_sen', 'line_total_sen'],
              'authenticated may insert only these columns of app.preorder_items (not id)');
select set_eq($$select a.attname::text from pg_attribute as a
                 where a.attrelid = 'app.preorder_extras'::regclass and a.attnum > 0 and not a.attisdropped
                   and has_column_privilege('authenticated', a.attrelid, a.attnum, 'insert')$$,
              array['preorder_id', 'outlet_id', 'extra_id', 'extra_name', 'quantity', 'unit_price_sen', 'line_total_sen'],
              'authenticated may insert only these columns of app.preorder_extras (not id)');
-- Step 3 seating (BE-037): only an extra-hour line's quantity changes (policy: extra hours only), never its price.
select set_eq($$select a.attname::text from pg_attribute as a
                 where a.attrelid = 'app.preorder_extras'::regclass and a.attnum > 0 and not a.attisdropped
                   and has_column_privilege('authenticated', a.attrelid, a.attnum, 'update')$$,
              array['quantity', 'line_total_sen'],
              'authenticated may update only the quantity and line total of an extra (never its price)');
select set_eq($$select a.attname::text from pg_attribute as a
                 where a.attrelid = 'app.preorder_changes'::regclass and a.attnum > 0 and not a.attisdropped
                   and has_column_privilege('authenticated', a.attrelid, a.attnum, 'insert')$$,
              array['preorder_id', 'outlet_id', 'changed_by', 'changed_by_username', 'action', 'from_status',
                    'to_status', 'details'],
              'authenticated may insert only these columns of app.preorder_changes (not id or created_at)');
select ok(not has_table_privilege('authenticated', 'app.preorder_changes', 'update, delete'),
          'authenticated cannot update or delete log rows');
-- Step 3 (BE-036): staff read room rows and may only hold, free or move them (never insert, delete or change the room).
select set_eq($$select a.attname::text from pg_attribute as a
                 where a.attrelid = 'app.room_bookings'::regclass and a.attnum > 0 and not a.attisdropped
                   and has_column_privilege('authenticated', a.attrelid, a.attnum, 'select')$$,
              array['preorder_id', 'room_id', 'is_active', 'blocked_during'],
              'authenticated may select only these columns of app.room_bookings');
select set_eq($$select a.attname::text from pg_attribute as a
                 where a.attrelid = 'app.room_bookings'::regclass and a.attnum > 0 and not a.attisdropped
                   and has_column_privilege('authenticated', a.attrelid, a.attnum, 'update')$$,
              array['is_active', 'blocked_during'],
              'authenticated may update only is_active and blocked_during of app.room_bookings');
-- Step 3 seating (BE-037): a new room row when the booking moves into a room (never the id).
select set_eq($$select a.attname::text from pg_attribute as a
                 where a.attrelid = 'app.room_bookings'::regclass and a.attnum > 0 and not a.attisdropped
                   and has_column_privilege('authenticated', a.attrelid, a.attnum, 'insert')$$,
              array['preorder_id', 'room_id', 'blocked_during', 'is_active'],
              'authenticated may insert only these columns of app.room_bookings (not id)');
select ok(not has_table_privilege(r, c.oid, p), format('%s has no %s on api.%s', r, p, c.relname))
from pg_class as c
join pg_namespace as n on n.oid = c.relnamespace and n.nspname = 'api' and c.relkind = 'v',
     unnest(array['anon', 'authenticated', 'service_role']) as r,
     unnest(array['select', 'insert', 'update', 'delete', 'truncate', 'references', 'trigger']) as p
where not (r = 'authenticated' and p = 'select');
select ok(not has_table_privilege('anon', format('app.%s', t), 'select'), format('anon still cannot select app.%s', t))
from unnest(array['staff_members', 'preorders', 'preorder_items']) as t;

select ok(not has_sequence_privilege(r, c.oid, p), format('%s has no %s on sequence app.%s', r, p, c.relname))
from pg_class as c
join pg_namespace as n on n.oid = c.relnamespace and n.nspname = 'app' and c.relkind = 'S',
     unnest(array['anon', 'authenticated', 'service_role']) as r,
     unnest(array['usage', 'select', 'update']) as p;

select ok(not has_function_privilege(r, p.oid, 'execute'), format('%s cannot execute %s', r, p.oid::regprocedure))
from pg_proc as p
join pg_namespace as n on n.oid = p.pronamespace and n.nspname in ('private', 'api'),
     unnest(array['anon', 'authenticated', 'service_role', 'app_submitter']) as r
-- Step 2b (BE-033): authenticated may execute the four staff functions, tested in 07_*.
where not (r = 'authenticated'
           and p.oid::regprocedure::text in (
             'api.staff_confirm_preorder(text,text)', 'api.staff_cancel_preorder(text,text)',
             'api.staff_complete_preorder(text)', 'api.staff_set_section(text,text)',
             -- Step 2c (BE-034), tested in 08_*.
             'api.staff_edit_preorder(text,text)', 'private.evaluate_choices(jsonb,jsonb,text)',
             -- Step 3 seating (BE-037): the held-time helper, inside the edit (tested in 10_*).
             'private.room_block(timestamp with time zone,integer,integer,integer)'))
-- Step 1c (BE-015): app_submitter may execute exactly its four S6 functions, tested in 05_*.
  and not (r = 'app_submitter'
           and p.oid::regprocedure::text in (
             'private.find_idempotent_reference(text,uuid,text)',
             'private.hit_rate_limits(text[],integer[],integer)',
             'private.pricing_snapshot(text,text,text[],text)',
             'private.submit_preorder(text,uuid,text,bigint,text,text,integer,integer,integer,text)',
             -- Step 3 (BE-036): the held-time helper used by submit_preorder.
             'private.room_block(timestamp with time zone,integer,integer,integer)'));

-- PUBLIC (every role) has no ACL entry on any object in app, private or api (grantee 0 = PUBLIC).
select is(
  (select count(*)::int
     from pg_class as c
     join pg_namespace as n on n.oid = c.relnamespace and n.nspname in ('app', 'private', 'api'),
          aclexplode(c.relacl) as a
    where a.grantee = 0),
  0, 'PUBLIC has no privilege on any table or sequence in app, private, api');
select is(
  (select count(*)::int
     from pg_attribute as att
     join pg_class as c on c.oid = att.attrelid
     join pg_namespace as n on n.oid = c.relnamespace and n.nspname in ('app', 'private', 'api'),
          aclexplode(att.attacl) as a
    where a.grantee = 0),
  0, 'PUBLIC has no column privilege on any table in app, private, api');
select is(
  (select count(*)::int
     from pg_proc as p
     join pg_namespace as n on n.oid = p.pronamespace and n.nspname in ('private', 'api'),
          aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) as a
    where a.grantee = 0),
  0, 'PUBLIC cannot execute any function in private or api');
select is(
  (select count(*)::int
     from pg_namespace as n, aclexplode(coalesce(n.nspacl, acldefault('n', n.nspowner))) as a
    where n.nspname in ('app', 'private', 'api') and a.grantee = 0),
  0, 'PUBLIC has no privilege on schemas app, private, api');

-- ---------------------------------------------------------------------------------------------
-- 2. app_submitter: exactly its S6 row (step 1a part), table by table and column by column.
-- ---------------------------------------------------------------------------------------------
select ok(has_schema_privilege('app_submitter', 'app', 'usage'), 'app_submitter has usage on app');
select ok(has_schema_privilege('app_submitter', 'private', 'usage'), 'app_submitter has usage on private');
select ok(not has_schema_privilege('app_submitter', 'api', 'usage'), 'app_submitter has no usage on api');
select ok(not has_schema_privilege('app_submitter', s, 'create'), format('app_submitter cannot create in %s', s))
from unnest(array['app', 'private', 'api', 'public']) as s;

-- Whole-table privileges in the matrix.
create temp table expected_table_privileges (table_name text, privilege text) on commit drop;
insert into expected_table_privileges values
  ('outlets', 'select'), ('rooms', 'select'), ('extras', 'select'), ('menu_items', 'select'),
  ('preorders', 'insert'), ('preorder_items', 'insert'), ('preorder_extras', 'insert'),
  ('idempotency_keys', 'select'),
  ('rate_limit_counters', 'select'), ('rate_limit_counters', 'insert');

-- Column-only privileges in the matrix.
create temp table expected_column_privileges (table_name text, column_name text, privilege text) on commit drop;
insert into expected_column_privileges
select 'preorders', col, 'select'
  from unnest(array['id', 'brand', 'reference', 'status', 'room_id', 'outlet_id',
                    'created_at']) as col
union all
select 'idempotency_keys', col, 'insert' from unnest(array['brand', 'key', 'payload_sha256']) as col
union all
select 'idempotency_keys', 'preorder_id', 'update'
union all
-- BE-015 (security review L2): counters change only through hit_count, by +1 (trigger).
select 'rate_limit_counters', 'hit_count', 'update'
union all
-- Step 3 (BE-036): starts_at for the room-row check; room rows inserted inactive (is_active has its default).
select 'preorders', 'starts_at', 'select'
union all
select 'room_bookings', col, 'select' from unnest(array['preorder_id', 'room_id', 'is_active', 'blocked_during']) as col
union all
select 'room_bookings', col, 'insert' from unnest(array['preorder_id', 'room_id', 'blocked_during']) as col;

select is(
  has_table_privilege('app_submitter', c.oid, p),
  exists (select 1 from expected_table_privileges as e where e.table_name = c.relname and e.privilege = p),
  format('app_submitter %s on app.%s matches the matrix', p, c.relname))
from pg_class as c
join pg_namespace as n on n.oid = c.relnamespace and n.nspname = 'app' and c.relkind = 'r',
     unnest(array['select', 'insert', 'update', 'delete', 'truncate', 'references', 'trigger']) as p;

-- Every column, every column-level privilege: true only if the whole table or that column is granted.
select is(
  has_column_privilege('app_submitter', c.oid, a.attname, p),
  exists (select 1 from expected_table_privileges as e where e.table_name = c.relname and e.privilege = p)
    or exists (select 1 from expected_column_privileges as e
                where e.table_name = c.relname and e.column_name = a.attname and e.privilege = p),
  format('app_submitter %s on app.%s.%s matches the matrix', p, c.relname, a.attname))
from pg_class as c
join pg_namespace as n on n.oid = c.relnamespace and n.nspname = 'app' and c.relkind = 'r'
join pg_attribute as a on a.attrelid = c.oid and a.attnum > 0 and not a.attisdropped,
     unnest(array['select', 'insert', 'update', 'references']) as p;

-- The personal columns, named once more so a reader sees them checked.
select ok(not has_column_privilege('app_submitter', 'app.preorders', col, 'select'),
          format('app_submitter cannot read app.preorders.%s', col))
from unnest(array['contact_name', 'contact_phone', 'notes']) as col;

-- Sequences: usage only on the identity sequences of the tables it inserts into.
select is(
  has_sequence_privilege('app_submitter', c.oid, 'usage'),
  c.relname in ('preorders_id_seq', 'preorder_items_id_seq', 'preorder_extras_id_seq', 'room_bookings_id_seq'),
  format('app_submitter usage on sequence app.%s matches the matrix', c.relname))
from pg_class as c
join pg_namespace as n on n.oid = c.relnamespace and n.nspname = 'app' and c.relkind = 'S';

select ok(not has_sequence_privilege('app_submitter', c.oid, 'update'),
          format('app_submitter cannot setval app.%s', c.relname))
from pg_class as c
join pg_namespace as n on n.oid = c.relnamespace and n.nspname = 'app' and c.relkind = 'S';

-- The login role itself: least privilege attributes (2.2).
select ok((select not rolsuper and not rolcreatedb and not rolcreaterole and not rolreplication
                  and not rolbypassrls and not rolinherit and rolcanlogin and rolconnlimit = 20
             from pg_roles where rolname = 'app_submitter'),
          'app_submitter: login, no superuser/createdb/createrole/replication/bypassrls, noinherit, limit 20');
select is((select count(*)::int from pg_auth_members where member = 'app_submitter'::regrole), 0,
          'app_submitter is a member of no other role');

-- ---------------------------------------------------------------------------------------------
-- 3. Objects created LATER in app, private or api start closed (S6 default privileges; QA-017-L4).
--    Created here as postgres, like a future migration would, and rolled back.
-- ---------------------------------------------------------------------------------------------
create table app.zz_later_table (id bigint generated always as identity primary key, note text);
create table api.zz_later_table (id bigint);
create sequence private.zz_later_sequence;
create function private.zz_later_function() returns integer language sql as 'select 1';
create function api.zz_later_function() returns integer language sql as 'select 1';

select ok(not has_table_privilege(r, t, p) and not has_any_column_privilege(r, t, p),
          format('%s has no %s on later table %s', r, p, t))
from unnest(array['app.zz_later_table', 'api.zz_later_table']) as t,
     unnest(array['anon', 'authenticated', 'service_role', 'app_submitter']) as r,
     unnest(array['select', 'insert', 'update', 'references']) as p;
select ok(not has_sequence_privilege(r, s, 'usage'), format('%s has no usage on later sequence %s', r, s))
from unnest(array['private.zz_later_sequence', 'app.zz_later_table_id_seq']) as s,
     unnest(array['anon', 'authenticated', 'service_role', 'app_submitter']) as r;
select ok(not has_function_privilege(r, f, 'execute'), format('%s cannot execute later function %s', r, f))
from unnest(array['private.zz_later_function()', 'api.zz_later_function()']) as f,
     unnest(array['anon', 'authenticated', 'service_role', 'app_submitter']) as r;
select is(
  (select count(*)::int
     from pg_class as c
     join pg_namespace as n on n.oid = c.relnamespace and n.nspname in ('app', 'private', 'api'),
          aclexplode(c.relacl) as a
    where c.relname like 'zz_later%' and a.grantee = 0),
  0, 'PUBLIC has nothing on later tables and sequences');
select is(
  (select count(*)::int
     from pg_proc as p, aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) as a
    where p.proname = 'zz_later_function' and a.grantee = 0),
  0, 'PUBLIC cannot execute later functions');

select * from finish();
rollback;
