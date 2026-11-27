#!/usr/bin/env bash
# BE-037, BACKEND.md 5.5: two staff confirming overlapping bookings of one room at the same moment. One pgTAP
# transaction cannot show this, so two real database sessions do it here.
#   A. staff 1 confirms and holds the transaction open; staff 2 confirms an overlapping booking meanwhile:
#      staff 2 waits for staff 1, then is refused with room_unavailable; exactly one booking holds the room
#   B. both confirm at the same instant (no hold), 5 rounds: every round exactly one wins, the other is refused
#
# LOCAL STACK ONLY (S21). psql runs inside the local database container (127.0.0.1 is trusted, no password). Each
# session logs in as postgres, then switches to the real staff role (`set role authenticated` with JWT claims), so
# grants, RLS and the staff functions apply exactly as for the staff site. Test rows (invented, no real customer)
# use the seeded Warung Theater Private Room on a fixed test date and are deleted at the start and the end.
#
# Run from the project root with the local stack started:  bash tools/test-room-confirm-concurrency.sh
set -u

CONTAINER=$(docker ps --format '{{.Names}}' | grep -x 'supabase_db_Nifayyi_Reservation_Customer_Project')
if [ -z "$CONTAINER" ]; then echo "Local Supabase database container not running."; exit 2; fi

as_postgres() { docker exec -i "$CONTAINER" psql -h 127.0.0.1 -U postgres -d postgres -X -q -At -v ON_ERROR_STOP=1 "$@"; }
# A staff session: everything after the first lines runs as authenticated with the test staff member's claims.
as_staff() { { echo "set role authenticated;";
               echo "set request.jwt.claims = '{\"sub\":\"$STAFF\",\"role\":\"authenticated\"}';"; cat; } \
             | docker exec -i "$CONTAINER" psql -h 127.0.0.1 -U postgres -d postgres -X -q -At; }

STAFF=00000000-0000-4000-8000-0000000c0c01
FAILURES=0
check() { # check <description> <expected> <actual>
  if [ "$2" = "$3" ]; then echo "ok   - $1"; else echo "FAIL - $1 (expected '$2', got '$3')"; FAILURES=$((FAILURES + 1)); fi
}

cleanup() {
  as_postgres <<SQL
delete from app.preorders where contact_name = 'Room Concurrency Test';
delete from auth.users where id = '$STAFF';
SQL
}
cleanup
as_postgres <<SQL
insert into auth.users (id, email, aud, role)
values ('$STAFF', 'room-concurrency@staff.test.invalid', 'authenticated', 'authenticated');
insert into app.staff_members (user_id, username, display_name, role, outlet_id, is_active)
select '$STAFF', 'room-concurrency', 'Room Concurrency', 'staff', id, true from app.outlets where slug = 'warung-theater';
SQL

# make_pair <reference 1> <reference 2>: two pending Private Room requests 30 minutes apart (they overlap), with
# their inactive room rows, as the website function stores them.
make_pair() {
  as_postgres <<SQL
begin;
insert into app.preorders (reference, brand, outlet_id, room_id, is_weekend_rate, min_spend_sen, deposit_sen,
                           visit_date, arrival_time, starts_at, guest_count, contact_name, contact_phone, notes, status,
                           subtotal_sen, extras_sen, sst_sen, service_charge_sen, total_sen, sst_rate_bp,
                           service_charge_rate_bp, price_version)
select v.ref, 'nifayyi', o.id, r.id, false, r.min_spend_weekday_sen, r.deposit_weekday_sen,
       date '2026-12-24', v.at, (date '2026-12-24' + v.at) at time zone 'Asia/Kuala_Lumpur', 20,
       'Room Concurrency Test', '+60123456789', '', 'pending', 0, 0, 0, 0, 0, 600, 600, o.price_version
  from (values ('$1', time '19:00'), ('$2', time '19:30')) as v (ref, at)
  join app.outlets as o on o.slug = 'warung-theater'
  join app.rooms as r on r.outlet_id = o.id and r.slug = 'theater-private-room';
insert into app.room_bookings (preorder_id, room_id, blocked_during)
select p.id, p.room_id, private.room_block(p.starts_at, r.included_hours, 0, r.turnaround_minutes)
  from app.preorders as p join app.rooms as r on r.id = p.room_id where p.reference in ('$1', '$2');
commit;
SQL
}
held_count() { as_postgres -c "select count(*) from app.room_bookings b join app.preorders p on p.id = b.preorder_id
                               where b.is_active and p.reference in ('$1', '$2')"; }
confirmed_count() { as_postgres -c "select count(*) from app.preorders where status = 'confirmed' and reference in ('$1', '$2')"; }

TMP=$(mktemp -d)

# A. Staff 1 holds its confirm open for 2 seconds; staff 2 starts 0.7 s later.
make_pair NF-RC0000A1 NF-RC0000A2
{ echo "begin;"; echo "select status from api.staff_confirm_preorder('NF-RC0000A1');"; echo "select pg_sleep(2); commit;"; } \
  | as_staff > "$TMP/a1" 2>&1 &
sleep 0.7
{ START=$(date +%s%N); echo "select status from api.staff_confirm_preorder('NF-RC0000A2');" | as_staff > "$TMP/a2" 2>&1;
  echo $(( ($(date +%s%N) - START) / 1000000 )) > "$TMP/a2ms"; } &
wait
check "A: staff 2 waited for staff 1 (over 800 ms)" "yes" "$( [ "$(cat "$TMP/a2ms")" -gt 800 ] && echo yes || echo "no ($(cat "$TMP/a2ms") ms)")"
check "A: staff 1 confirmed" "confirmed" "$(grep -x confirmed "$TMP/a1")"
check "A: staff 2 refused with room_unavailable" "1" "$(grep -c 'room_unavailable' "$TMP/a2")"
check "A: exactly one booking holds the room" "1" "$(held_count NF-RC0000A1 NF-RC0000A2)"
check "A: exactly one booking is confirmed" "1" "$(confirmed_count NF-RC0000A1 NF-RC0000A2)"
as_postgres -c "delete from app.preorders where reference in ('NF-RC0000A1', 'NF-RC0000A2')"

# B. Both at the same instant, 5 rounds.
for round in 1 2 3 4 5; do
  make_pair "NF-RC00B${round}01" "NF-RC00B${round}02"
  echo "select status from api.staff_confirm_preorder('NF-RC00B${round}01');" | as_staff > "$TMP/b${round}1" 2>&1 &
  echo "select status from api.staff_confirm_preorder('NF-RC00B${round}02');" | as_staff > "$TMP/b${round}2" 2>&1 &
  wait
  check "B$round: one confirm wins" "1" "$(cat "$TMP/b${round}1" "$TMP/b${round}2" | grep -cx confirmed)"
  check "B$round: the other is refused with room_unavailable" "1" "$(cat "$TMP/b${round}1" "$TMP/b${round}2" | grep -c room_unavailable)"
  check "B$round: exactly one booking holds the room" "1" "$(held_count "NF-RC00B${round}01" "NF-RC00B${round}02")"
  # Free the room for the next round (the rows are removed at the end anyway).
  as_postgres -c "delete from app.preorders where reference in ('NF-RC00B${round}01', 'NF-RC00B${round}02')"
done

cleanup
rm -rf "$TMP"
echo
if [ "$FAILURES" -eq 0 ]; then echo "PASS: all room confirm concurrency checks"; else echo "FAIL: $FAILURES check(s)"; exit 1; fi
