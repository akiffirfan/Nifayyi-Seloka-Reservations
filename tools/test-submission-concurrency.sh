#!/usr/bin/env bash
# BE-015, BACKEND.md section 7 row 1c: the step 1c checks one pgTAP transaction cannot make.
#   A. two concurrent submissions with one idempotency key -> one preorder; the second is a replay
#   B. if the first of the two rolls back, the second saves its own preorder
#   C. 20 concurrent hit_rate_limits calls on one bucket -> hit_count is exactly 20 (atomic upsert)
#   D. 6 concurrent submissions from one phone with a daily limit of 3 -> exactly 3 saved
#   E. app_submitter's role statement_timeout (5s) cancels a long statement (SEC-PLAN-30)
#
# LOCAL STACK ONLY (S21). It runs psql inside the local database container, where connections
# from 127.0.0.1 are trusted, so no password is used or stored. It logs in as the real
# app_submitter role, so role settings and grants apply as they will for the Edge Function.
# Test rows use the seeded nifayyi-warung outlet and are deleted at the start and the end.
#
# Run from the project root with the local stack started:  bash tools/test-submission-concurrency.sh
set -u

# Pinned to this project's container (config.toml project_id), never another local stack's.
CONTAINER=$(docker ps --format '{{.Names}}' | grep -x 'supabase_db_Nifayyi_Reservation_Customer_Project')
if [ -z "$CONTAINER" ]; then echo "Local Supabase database container not running."; exit 2; fi

as_postgres() { docker exec -i "$CONTAINER" psql -h 127.0.0.1 -U postgres -d postgres -X -q -At -v ON_ERROR_STOP=1 "$@"; }
as_submitter() { docker exec -i "$CONTAINER" psql -h 127.0.0.1 -U app_submitter -d postgres -X -q -At "$@"; }

FAILURES=0
check() { # check <description> <expected> <actual>
  if [ "$2" = "$3" ]; then echo "ok   - $1"; else echo "FAIL - $1 (expected '$2', got '$3')"; FAILURES=$((FAILURES + 1)); fi
}

cleanup() {
  as_postgres <<'SQL'
delete from app.preorders where contact_name = 'Concurrency Test';
delete from app.idempotency_keys where payload_sha256 in (repeat('c', 64), repeat('d', 64)) and preorder_id is null;
delete from app.rate_limit_counters where bucket like 'concurrency-test-%';
SQL
}
cleanup

# An orderable dish without options at nifayyi-warung, and the matching total (SST and service
# charge 6% each, section 3 rounding).
DISH=$(as_postgres -c "select mi.slug from app.menu_items mi join app.outlets o on o.id = mi.outlet_id
  where o.slug = 'nifayyi-warung' and mi.is_available and mi.is_verified and mi.price_sen is not null
    and mi.option_groups = '[]'::jsonb order by mi.slug limit 1")
PRICE=$(as_postgres -c "select price_sen from app.menu_items where slug = '$DISH'")
CHARGE=$(( (PRICE * 600 + 5000) / 10000 ))
TOTAL=$(( PRICE + CHARGE + CHARGE ))

# submit_sql <key> <reference> <phone bucket> <phone limit> <payload char>
submit_sql() {
  cat <<SQL
select reference || '|' || is_replay from private.submit_preorder(
  'nifayyi', '$1', repeat('$5', 64),
  (select price_version from app.outlets where slug = 'nifayyi-warung'),
  '$2', '$3', $4, 600, 600,
  jsonb_build_object('outlet_slug', 'nifayyi-warung', 'room_slug', null, 'visit_date', '2026-12-24',
    'arrival_time', '19:30', 'guest_count', 20, 'contact_name', 'Concurrency Test',
    'contact_phone', '+60123456789', 'notes', '',
    'items', jsonb_build_array(jsonb_build_object('menu_item_slug', '$DISH', 'quantity', 1,
      'unit_price_sen', $PRICE, 'choices', '{}'::jsonb, 'selection_summary', '[]'::jsonb, 'note', null)),
    'extras', '[]'::jsonb, 'total_sen', $TOTAL)::text);
SQL
}

TMP=$(mktemp -d)

# A. Same key at the same time: the first holds its transaction open for 2 seconds; the second
#    waits on the key, then gets the first one's reference as a replay.
KEY_A=11111111-1111-4111-8111-111111111111
{ echo "begin;"; submit_sql $KEY_A NF-CC0000A1 concurrency-test-phone-a 10 c; echo "select pg_sleep(2); commit;"; } \
  | as_submitter > "$TMP/a1" 2>&1 &
sleep 0.7
{ START=$(date +%s%N); submit_sql $KEY_A NF-CC0000A2 concurrency-test-phone-a 10 c | as_submitter > "$TMP/a2" 2>&1;
  echo $(( ($(date +%s%N) - START) / 1000000 )) > "$TMP/a2ms"; } &
wait
# The second call starts while the first still holds its transaction, so it must have waited.
check "A: the second call waited for the first (over 800 ms)" "yes"   "$( [ "$(cat "$TMP/a2ms")" -gt 800 ] && echo yes || echo "no ($(cat "$TMP/a2ms") ms)")"
check "A: first call saves NF-CC0000A1" "NF-CC0000A1|false" "$(grep NF- "$TMP/a1")"
check "A: concurrent call with the same key is a replay of it" "NF-CC0000A1|true" "$(grep NF- "$TMP/a2")"
check "A: exactly one preorder for the key" "1" \
  "$(as_postgres -c "select count(*) from app.idempotency_keys where key = '$KEY_A' and preorder_id is not null")"

# B. The first call rolls back after claiming the key: the waiting call claims it and saves.
KEY_B=22222222-2222-4222-8222-222222222222
{ echo "begin;"; submit_sql $KEY_B NF-CC0000B1 concurrency-test-phone-b 10 d; echo "select pg_sleep(2); rollback;"; } \
  | as_submitter > "$TMP/b1" 2>&1 &
sleep 0.7
submit_sql $KEY_B NF-CC0000B2 concurrency-test-phone-b 10 d | as_submitter > "$TMP/b2" 2>&1 &
wait
check "B: after the first rolls back, the second saves its own preorder" "NF-CC0000B2|false" "$(grep NF- "$TMP/b2")"
check "B: the rolled-back reference does not exist" "0" \
  "$(as_postgres -c "select count(*) from app.preorders where reference = 'NF-CC0000B1'")"

# C. 20 hits on one bucket at once.
for i in $(seq 1 20); do
  as_submitter -c "select private.hit_rate_limits(array['concurrency-test-bucket'], array[1000], 3600)" > /dev/null 2>&1 &
done
wait
check "C: 20 concurrent hits counted exactly" "20" \
  "$(as_postgres -c "select sum(hit_count) from app.rate_limit_counters where bucket = 'concurrency-test-bucket'")"

# D. 6 submissions from one phone at once, daily limit 3.
for i in 1 2 3 4 5 6; do
  submit_sql "33333333-3333-4333-8333-33333333333$i" "NF-CC0000D$i" concurrency-test-phone-d 3 c \
    | as_submitter > "$TMP/d$i" 2>&1 &
done
wait
check "D: exactly 3 of 6 concurrent bookings from one phone saved" "3" "$(cat "$TMP"/d? | grep -c '|false')"
check "D: the other 3 refused as rate_limited" "3" "$(cat "$TMP"/d? | grep -c 'rate_limited')"

# E. Role timeouts apply to a real app_submitter login.
check "E: statement_timeout set on the role" "5s" "$(as_submitter -c 'show statement_timeout')"
check "E: lock_timeout set on the role" "2s" "$(as_submitter -c 'show lock_timeout')"
check "E: a 6-second statement is cancelled" "1" \
  "$(as_submitter -c 'select pg_sleep(6)' 2>&1 | grep -c 'canceling statement due to statement timeout')"

cleanup
rm -rf "$TMP"
echo
if [ "$FAILURES" -eq 0 ]; then echo "PASS: all concurrency checks"; else echo "FAIL: $FAILURES check(s)"; exit 1; fi
