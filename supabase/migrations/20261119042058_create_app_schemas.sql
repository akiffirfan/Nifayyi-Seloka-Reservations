-- BACKEND.md step 1a (BE-009): the three schemas, closed by default.
--
--   app     = tables. Never exposed to the Data API (REST/GraphQL).
--   private = server-only database functions. Never exposed.
--   api     = the only schema that will ever be exposed, from step 2 (staff views and RPCs).
--             Created empty now so the revokes and default privileges below already cover it
--             before anything is put in it.
--
-- Nothing new goes in `public` (BACKEND.md section 3).

create schema app;
create schema private;
create schema api;

comment on schema app is 'Tables. Never exposed to the Data API (BACKEND.md S7).';
comment on schema private is 'Server-only functions. Never exposed to the Data API (BACKEND.md S7).';
comment on schema api is 'Staff views and RPCs from step 2; the only schema that may be exposed (BACKEND.md S7). Empty in step 1.';

-- S6: closed by default. One statement per object type, because each `all ... in schema` and each
-- `alter default privileges` statement takes one object type (SEC-PLAN-26).
revoke all on schema app, private, api from public, anon, authenticated;
revoke all on all tables in schema app, private, api from public, anon, authenticated;
revoke all on all sequences in schema app, private, api from public, anon, authenticated;
revoke all on all functions in schema app, private, api from public, anon, authenticated;

-- New functions normally get EXECUTE for PUBLIC. This is the global form (no `in schema`),
-- because a per-schema revoke cannot remove a global default (S6).
alter default privileges for role postgres revoke execute on functions from public;

-- Objects created later in these schemas start with no access for the Data API roles.
alter default privileges for role postgres in schema app, private, api revoke all on tables from anon, authenticated;
alter default privileges for role postgres in schema app, private, api revoke all on sequences from anon, authenticated;
alter default privileges for role postgres in schema app, private, api revoke all on functions from anon, authenticated;

-- S7: GraphQL stays off. New projects no longer enable pg_graphql automatically (Supabase changelog,
-- 26 Jan 2026), but the local stack may; dropping it keeps every environment the same.
drop extension if exists pg_graphql;
