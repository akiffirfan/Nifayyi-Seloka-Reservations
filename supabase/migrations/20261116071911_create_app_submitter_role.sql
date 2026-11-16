-- BACKEND.md step 0 (BE-007): the least-privilege role the submit Edge Function connects as.
-- See BACKEND.md section 2.2 (SEC-PLAN-27) and 5.3 (SEC-PLAN-30).
--
-- * Created WITHOUT a password. A password here would end up in git and in the
--   migration history table. The user sets it once per environment, out of band,
--   with psql `\password app_submitter` (S1).
-- * No privileges are granted here. Schemas, tables and the S6 grant matrix arrive in step 1a,
--   so for now this role can log in and do nothing useful.
-- * Timeouts are set on the role, so they limit every statement it runs (5.3).

create role app_submitter
  login
  nosuperuser
  nocreatedb
  nocreaterole
  noreplication
  nobypassrls
  noinherit
  connection limit 20;

alter role app_submitter set statement_timeout = '5s';
alter role app_submitter set lock_timeout = '2s';
alter role app_submitter set idle_in_transaction_session_timeout = '10s';
