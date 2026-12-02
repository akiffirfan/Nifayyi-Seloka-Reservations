// FE-113: pure-logic tests for the staff view prototype (sample data, no backend).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildSamplePreorders } from '../src/staff/sample-data.ts';
import { addDays, applyTransition, canTransition, countWaiting, filterPreorders, itemCount, needsCompleting, hidePhone, isDayDate, minSpendStatus, noFilters, rollFilters, sortByVisit, statusLabels } from '../src/staff/staff-logic.ts';
import { basketLines, changeQuantity } from '../src/menu.ts';
import { getMenu } from '../src/nifayyi-menu.ts';
import { loadStaffMenu } from '../src/staff/staff-menu.ts';
await loadStaffMenu(); // FE-338: the staff screens' menu loads separately; tests load it first
import { chargesOn } from '../src/visit.ts';
import { findRoom } from '../src/rooms.ts';
import { applyEdit, canAddEquipment, canAdjustTerms, canEdit, draftOf, editErrors, previewEdit } from '../src/staff/edit-request.ts';
import { loadOf, nextBookedDay, outletDay, weekAround } from '../src/staff/busy-days.ts';

const today = '2026-11-16';
const samples = buildSamplePreorders(today);

test('sample data covers the cases staff need to see, with fake contacts only', () => {
  assert.ok(samples.length >= 10);
  assert.deepEqual(new Set(samples.map(p => p.status)), new Set(['pending', 'confirmed', 'cancelled', 'completed']));
  assert.deepEqual(new Set(samples.map(p => p.outletId)), new Set(['nifayyi-warung', 'warung-theater']));
  assert.equal(samples.some(p => 'orderType' in p), false, 'no takeaway/order type (removed 16 Nov 2026)');
  assert.ok(samples.some(p => p.roomId && p.extras.length), 'a Theater room request with extras');
  assert.ok(samples.some(p => minSpendStatus(p)?.met === false), 'a request below minimum spend');
  assert.ok(samples.some(p => p.items.some(item => item.note)), 'item notes');
  for (const p of samples) {
    assert.match(p.reference, /^NF-[0-9A-HJKMNP-TV-Z]{8}$/); // BACKEND.md reference format
    assert.match(p.contactName, /^Sample Customer \d+$/);
    assert.match(p.contactPhone, /^\+6012000\d{4}$/);
    const room = findRoom(p.outletId, p.roomId);
    assert.ok(room, 'every request has seating at its own outlet (20 Nov 2026 rules)');
    assert.ok(p.guestCount >= (room.minGuests ?? 15), `${p.reference} is below the minimum group`);
    assert.ok(p.createdAt.slice(0, 10) <= addDays(p.visitDate, -3), `${p.reference} was received less than 3 days ahead`);
    if (room.kind === 'main') {
      assert.notEqual(p.status, 'pending', 'main dining area bookings are confirmed at once');
      assert.equal(p.extras.length, 0, 'customers cannot add extras in the main dining area');
      assert.equal(minSpendStatus(p), null, 'no minimum spend in the main dining area');
      assert.equal(p.depositSen, p.outletId === 'warung-theater' ? 30000 : 0);
    }
  }
});

test('sample totals match basketLines and the customer charge logic', () => {
  for (const p of samples) {
    const menu = getMenu(p.outletId);
    let basket = {};
    for (const line of p.items) basket = changeQuantity(basket, menu.find(item => item.id === line.itemId), line.quantity, line.choices, line.note ?? '');
    const lines = basketLines(menu, basket);
    assert.deepEqual(p.items.map(i => [i.itemId, i.quantity, i.unitPriceSen, i.lineTotalSen]), lines.map(l => [l.item.id, l.quantity, l.unitPriceSen, l.totalSen]));
    const subtotal = lines.reduce((sum, l) => sum + l.totalSen, 0);
    const { sstSen, serviceChargeSen } = chargesOn(subtotal + p.extrasSen, p.outletId); // extras are charged too
    assert.equal(p.subtotalSen, subtotal);
    assert.equal(p.sstSen, sstSen);
    assert.equal(p.serviceChargeSen, serviceChargeSen);
    assert.equal(p.extrasSen, p.extras.reduce((sum, e) => sum + e.lineTotalSen, 0));
    assert.equal(p.totalSen, p.subtotalSen + p.sstSen + p.serviceChargeSen + p.extrasSen);
  }
});

test('filters by status, outlet, date range and search by reference or name', () => {
  assert.equal(filterPreorders(samples, noFilters).length, samples.length);
  assert.ok(filterPreorders(samples, { ...noFilters, status: 'pending' }).every(p => p.status === 'pending'));
  const done = filterPreorders(samples, { ...noFilters, status: 'completed' });
  assert.ok(done.length > 0 && done.every(p => p.status === 'completed'));
  assert.ok(filterPreorders(samples, { ...noFilters, outletId: 'nifayyi-warung' }).every(p => p.outletId === 'nifayyi-warung'));
  const ranged = filterPreorders(samples, { ...noFilters, from: '2026-11-19', to: '2026-11-22' });
  assert.ok(ranged.length > 0 && ranged.every(p => p.visitDate >= '2026-11-19' && p.visitDate <= '2026-11-22'));
  assert.deepEqual(filterPreorders(samples, { ...noFilters, search: 'samp0003' }).map(p => p.reference), ['NF-SAMP0003']);
  assert.deepEqual(filterPreorders(samples, { ...noFilters, search: 'sample customer 12' }).map(p => p.reference), ['NF-SAMP0012']);
  assert.equal(filterPreorders(samples, { ...noFilters, search: 'nobody' }).length, 0);
  // Phone search: any common way of writing the same number finds it, even outside the other filters.
  const phoned = [{ ...samples[0], reference: 'NF-PHONE001', contactPhone: '012-348 1912', status: 'cancelled' }, ...samples.slice(1)];
  for (const search of ['012-348 1912', '0123481912', '+60 12-348 1912', '60123481912']) {
    assert.deepEqual(filterPreorders(phoned, { ...noFilters, status: 'pending', search }).map(p => p.reference), ['NF-PHONE001'], search);
  }
  assert.ok(filterPreorders(phoned, { ...noFilters, search: '3481' }).some(p => p.reference === 'NF-PHONE001'));
});

test('sorts by visit date then arrival time, both directions', () => {
  const asc = sortByVisit(samples).map(p => `${p.visitDate} ${p.arrivalTime}`);
  assert.deepEqual(asc, [...asc].sort());
  assert.deepEqual(sortByVisit(samples, 'desc').map(p => p.reference), sortByVisit(samples).map(p => p.reference).reverse());
});

test('status changes: pending -> confirmed/cancelled, confirmed -> cancelled/completed, cancelled and completed are final', () => {
  assert.equal(canTransition('pending', 'confirmed'), true);
  assert.equal(canTransition('pending', 'cancelled'), true);
  assert.equal(canTransition('confirmed', 'cancelled'), true);
  assert.equal(canTransition('confirmed', 'pending'), false);
  assert.equal(canTransition('confirmed', 'confirmed'), false);
  assert.deepEqual(statusLabels, { pending: 'Pending', confirmed: 'Confirmed', cancelled: 'Cancelled', completed: 'Completed' });
  assert.equal(canTransition('confirmed', 'completed'), true);
  assert.equal(canTransition('pending', 'completed'), false, 'a request must be confirmed before it is completed');
  for (const to of ['pending', 'confirmed', 'cancelled', 'completed']) {
    assert.equal(canTransition('cancelled', to), false);
    assert.equal(canTransition('completed', to), false);
  }

  const pending = samples.find(p => p.status === 'pending');
  const at = new Date('2026-11-16T03:00:00Z');
  const confirmed = applyTransition(pending, 'confirmed', 'Tester', at);
  assert.equal(confirmed.status, 'confirmed');
  assert.equal(pending.status, 'pending', 'original is not mutated');
  assert.deepEqual(confirmed.changes.at(-1), { at: at.toISOString(), actor: 'Tester', action: 'confirmed' });
  assert.throws(() => applyTransition(confirmed, 'cancelled', 'Tester', at, '   '), /reason/);
  const cancelled = applyTransition(confirmed, 'cancelled', 'Tester', at, ' Customer changed plans ');
  assert.equal(cancelled.changes.at(-1).reason, 'Customer changed plans');
  assert.throws(() => applyTransition(cancelled, 'confirmed', 'Tester', at), /cannot/);
  const completed = applyTransition(confirmed, 'completed', 'Tester', at);
  assert.equal(completed.status, 'completed');
  assert.deepEqual(completed.changes.at(-1), { at: at.toISOString(), actor: 'Tester', action: 'completed' });
  assert.throws(() => applyTransition(completed, 'cancelled', 'Tester', at, 'Too late'), /cannot/);
});

test('busy days: per outlet, by arrival hour, cancelled left out, pending counted on its own (FE-227)', () => {
  const booking = (reference, arrivalTime, guestCount, quantities, status = 'confirmed', outletId = 'warung-theater', visitDate = '2026-11-21') =>
    ({ reference, arrivalTime, guestCount, status, outletId, visitDate, items: quantities.map(quantity => ({ quantity })) });
  const list = [
    booking('C', '19:59', 20, [5, 2], 'pending'), booking('A', '13:00', 15, [4]), booking('B', '19:00', 40, [10]),
    booking('D', '19:30', 99, [99], 'cancelled'), booking('E', '19:10', 30, [8], 'completed', 'nifayyi-warung'),
    booking('F', '12:00', 16, [1], 'confirmed', 'warung-theater', '2026-11-22'),
  ];
  const day = outletDay(list, '2026-11-21', 'warung-theater');
  assert.deepEqual(day.load, { bookings: 3, guests: 75, items: 21, pending: 1 });
  assert.equal(day.cancelled, 1);
  assert.deepEqual(day.hours.map(h => [h.hour, h.bookings.map(b => b.reference)]), [['13', ['A']], ['19', ['B', 'C']]]);
  assert.deepEqual(day.hours[1].load, { bookings: 2, guests: 60, items: 17, pending: 1 });
  assert.deepEqual(outletDay(list, '2026-11-21', 'nifayyi-warung').load, { bookings: 1, guests: 30, items: 8, pending: 0 });
  assert.deepEqual(loadOf([]), { bookings: 0, guests: 0, items: 0, pending: 0 });
  assert.equal(nextBookedDay(list, '2026-11-20', 'all'), '2026-11-21');
  assert.equal(nextBookedDay(list, '2026-11-21', 'all'), '2026-11-22');
  assert.equal(nextBookedDay(list, '2026-11-21', 'nifayyi-warung'), undefined);
});

test('busy days: seven-day blocks from today, real dates only (FE-227)', () => {
  assert.equal(weekAround(today, today)[0], today);
  assert.equal(weekAround('2026-11-22', today)[0], today);
  assert.equal(weekAround('2026-11-23', today)[0], '2026-11-23');
  assert.equal(weekAround('2026-11-15', today)[0], '2026-11-09');
  assert.deepEqual(weekAround('2026-12-31', '2026-12-28').slice(3, 5), ['2026-12-31', '2027-01-01']);
  assert.equal(isDayDate('2028-02-29'), true);
  for (const bad of ['2026-02-29', '2026-13-01', '0002-11-25', '9999-12-31', '----------', '']) assert.equal(isDayDate(bad), false, bad);
});

const sample = n => samples.find(p => p.reference === `NF-SAMP${String(n).padStart(4, '0')}`);
const editAt = new Date('2026-11-16T04:00:00Z');

test('staff equipment: Theater main dining and the event rooms, one option as on the package poster, charged and logged (FE-228, FE-236)', () => {
  for (const p of samples) assert.equal(canAddEquipment(p), p.outletId === 'warung-theater', p.reference);
  const before = sample(15);
  assert.match(editErrors(before, { ...draftOf(before), equipment: ['projector', 'microphones'] }).equipment, /one/, 'no stacking');
  const draft = { ...draftOf(before), equipment: ['projector-microphone'] };
  const after = applyEdit(before, draft, 'Tester', editAt);
  assert.deepEqual(after.extras.map(e => [e.extraId, e.quantity, e.lineTotalSen]), [['projector-microphone', 1, 15000]]);
  assert.equal(after.extrasSen, 15000);
  const charges = chargesOn(before.subtotalSen + 15000, before.outletId);
  assert.equal(after.totalSen, before.subtotalSen + 15000 + charges.sstSen + charges.serviceChargeSen);
  assert.equal(after.changes.at(-1).action, 'edited');
  assert.equal(after.changes.at(-1).details.filter(d => d.startsWith('Added')).length, 1);
  const swapped = applyEdit(after, { ...draftOf(after), equipment: ['microphones'] }, 'Tester', editAt);
  assert.deepEqual(swapped.extras.map(e => e.extraId), ['microphones']);
  assert.equal(swapped.extrasSen, 5000);
  assert.equal(before.extras.length, 0, 'original is not mutated');
  const removed = applyEdit(after, { ...draftOf(after), equipment: [] }, 'Tester', editAt);
  assert.equal(removed.totalSen, before.totalSen);
  const repriced = { ...after, extras: after.extras.map(e => ({ ...e, unitPriceSen: 4000, lineTotalSen: 4000 })) };
  assert.deepEqual(previewEdit(repriced, draftOf(repriced)).next.extras.map(e => e.lineTotalSen), [4000], 'stored equipment prices stay');
  for (const equipment of [['none'], ['extra-hour'], ['projector', 'projector']]) assert.ok(editErrors(before, { ...draft, equipment }).equipment, equipment.join());
  const room = sample(1);
  assert.deepEqual(previewEdit(room, draftOf(room)).next.extras, room.extras, 'room extras kept when untouched');
  assert.deepEqual(previewEdit(room, { ...draftOf(room), equipment: [] }).next.extras.map(e => e.extraId), ['extra-hour'], 'room equipment can be removed');
});

test('staff edits keep the stored unit price, drop zero lines and recalculate (FE-230)', () => {
  const real = sample(5);
  const before = { ...real, items: real.items.map(line => ({ ...line, unitPriceSen: 1234, lineTotalSen: 1234 * line.quantity })) };
  const quantities = before.items.map((_, index) => index === 0 ? '10' : '0');
  const after = applyEdit(before, { ...draftOf(before), guests: '22', quantities }, 'Tester', editAt);
  assert.equal(after.guestCount, 22);
  assert.equal(after.items.length, 1);
  assert.equal(after.items[0].unitPriceSen, 1234, 'never repriced from the menu');
  assert.equal(after.subtotalSen, 12340);
  assert.deepEqual([after.sstSen, after.serviceChargeSen, after.totalSen], [740, 740, 13820]);
  assert.deepEqual(after.items[0].choices, before.items[0].choices);
});

test('staff edits reject bad values and final requests, and never log note text (FE-230)', () => {
  const p = sample(5);
  const errorsFor = change => editErrors(p, { ...draftOf(p), ...change });
  for (const guests of ['', '0', '15.5', '-3', '1e3', '10000']) assert.ok(errorsFor({ guests }).guests, guests);
  for (const guests of ['1', '13', '9999']) assert.equal(errorsFor({ guests }).guests, undefined, `staff may enter ${guests} (FE-239)`);
  for (const value of ['', '-1', '2.5', '10000']) assert.ok(errorsFor({ quantities: [value, '1', '1'] })['quantity-0'], value);
  assert.match(errorsFor({ quantities: ['0', '00', '0'] })['quantity-0'], /at least one/);
  assert.ok(errorsFor({ notes: 'x'.repeat(2001) }).notes);
  assert.equal(editErrors(sample(6), { ...draftOf(sample(6)), guests: '20' }).guests, undefined, 'Dining Hall 40 is a recommendation (FE-235)');
  assert.equal(editErrors(sample(1), { ...draftOf(sample(1)), guests: '35' }).guests, undefined, 'capacity is a soft limit');

  const secret = 'Call 012-000 0000 about the surprise';
  const noted = applyEdit(p, { ...draftOf(p), notes: secret }, 'Tester', editAt);
  assert.equal(noted.notes, secret);
  assert.deepEqual(noted.changes.at(-1).details, ['Notes changed']);

  assert.throws(() => applyEdit(p, draftOf(p), 'Tester', editAt), /Nothing/);
  for (const status of ['cancelled', 'completed']) {
    const final = samples.find(x => x.status === status);
    assert.equal(canEdit(final), false);
    assert.throws(() => applyEdit(final, { ...draftOf(final), notes: 'new' }, 'Tester', editAt), /cannot be edited/);
  }
});

test('staff adjust minimum spend and deposit for event rooms only (FE-232)', () => {
  for (const p of samples) assert.equal(canAdjustTerms(p), ['theater-private-room', 'theater-dining-hall'].includes(p.roomId), p.reference);
  const room = sample(3);
  const after = applyEdit(room, { ...draftOf(room), minSpend: '350.50', deposit: '0' }, 'Tester', editAt);
  assert.deepEqual([after.minSpendSen, after.depositSen], [35050, 0]);
  assert.equal(after.totalSen, room.totalSen, 'terms do not change the bill');
  for (const value of ['', '-1', '1,000', '5.999', 'NaN']) assert.ok(editErrors(room, { ...draftOf(room), deposit: value }).deposit, value);
  const main = sample(15);
  assert.equal(previewEdit(main, { ...draftOf(main), deposit: '1' }).next.depositSen, 30000);
});

test('an untouched draft changes nothing on any sample', () => {
  for (const p of samples) {
    assert.deepEqual(editErrors(p, draftOf(p)), {}, p.reference);
    assert.deepEqual(previewEdit(p, draftOf(p)).details, [], p.reference);
  }
});

test('a full reference is found whatever the filters say; "not cancelled" leaves out cancelled (RC-03, RC-04)', () => {
  const narrow = { ...noFilters, status: 'pending', outletId: 'warung-theater', from: '2030-01-01', search: ' nf-samp0004 ' };
  assert.deepEqual(filterPreorders(samples, narrow).map(p => p.reference), ['NF-SAMP0004']);
  assert.equal(filterPreorders(samples, { ...narrow, search: 'samp0004' }).length, 0, 'part of a reference still obeys the filters');
  const active = filterPreorders(samples, { ...noFilters, status: 'not-cancelled' });
  assert.equal(active.length, samples.filter(p => p.status !== 'cancelled').length);
  assert.ok(active.every(p => p.status !== 'cancelled'));
});

test('the kitchen sheet hides the phone number typed into free text (RC-01)', () => {
  const phone = '+60120000005';
  for (const typed of ['+60120000005', '60120000005', '0120000005', '012-000 0005', '+60 12-000 0005', '(012) 000.0005', '+60 (0)12 000 0005', '120000005', '012\n0000005'])
    assert.doesNotMatch(hidePhone(`Call ${typed} please`, phone).replace('[phone number removed]', ''), /\d/, typed);
  assert.equal(hidePhone('Call 012-000 0005 please', phone), 'Call [phone number removed] please');
  assert.equal(hidePhone('Use +65 6000 0000 or table 12', phone), 'Use +65 6000 0000 or table 12');
  assert.equal(hidePhone('Cake at 9 PM, 18 guests, RM 1,200.00', phone), 'Cake at 9 PM, 18 guests, RM 1,200.00');
});

test('audit lines are exact and the same dish on two lines can be told apart (CR-05, CR-07)', () => {
  const real = sample(5);
  const line = (choice, note) => ({ ...real.items[0], itemName: 'SAME DISH', quantity: 2, unitPriceSen: 1000, lineTotalSen: 2000, selectionSummary: [choice], note });
  const p = { ...real, items: [line('Spicy', 'private one'), line('Mild', 'private two')], subtotalSen: 4000, sstSen: 240, serviceChargeSen: 240, totalSen: 4480, notes: 'private three' };
  const after = applyEdit(p, { ...draftOf(p), guests: '20', quantities: ['2', '0'] }, 'Tester', editAt);
  assert.deepEqual(after.changes.at(-1), { at: editAt.toISOString(), actor: 'Tester', action: 'edited',
    details: ['Guests: 18 to 20', 'Removed Line 2, SAME DISH (Mild): was 2', 'Estimated total: RM 44.80 to RM 22.40'] });
  assert.deepEqual(after.items, [p.items[0]], 'the untouched line is exactly as stored');
  assert.throws(() => applyEdit(after, { ...draftOf(after), quantities: ['1', '1'] }, 'Tester', editAt), /order has changed/);

  const room = sample(1);
  const fewer = applyEdit(room, { ...draftOf(room), guests: '17', deposit: '300.29' }, 'Tester', editAt);
  assert.deepEqual(fewer.extras, room.extras, 'equipment and extra hours are kept');
  assert.equal(fewer.depositSen, 30029, 'sen are not lost');
  assert.equal(fewer.changes.at(-1).details.length, 2);
  assert.match(fewer.changes.at(-1).details[1], /^Deposit: RM [\d,.]+ to RM 300\.29$/);
});

test('edits leave everything they do not touch exactly as stored (CR-07 recheck)', () => {
  const room = sample(3);
  assert.equal(previewEdit(room, { ...draftOf(room), deposit: '1.15' }).next.depositSen, 115, '1.15 is not cut to 114 sen');

  const small = { ...sample(5), guestCount: 12 };
  assert.equal(editErrors(small, { ...draftOf(small), notes: 'new' }).guests, undefined, 'the minimum applies only to a changed guest number');

  const main = { ...sample(15), extras: [{ extraId: 'other-extra', extraName: 'Other', quantity: 1, unitPriceSen: 700, lineTotalSen: 700 }] };
  // (equipment edits on this booking keep extras that are not equipment)
  assert.deepEqual(previewEdit(main, { ...draftOf(main), equipment: ['projector'] }).next.extras.map(e => e.extraId), ['projector', 'other-extra']);

  const odd = { ...sample(5), notes: '  spaced  ' };
  odd.items = odd.items.map((item, index) => index ? item : { ...item, lineTotalSen: item.lineTotalSen + 1 });
  const guests = previewEdit(odd, { ...draftOf(odd), guests: '20' }).next;
  assert.equal(guests.items[0].lineTotalSen, odd.items[0].lineTotalSen, 'an untouched line keeps its stored total');
  assert.equal(guests.notes, '  spaced  ', 'untouched notes are not trimmed');
});

test('next booked day is the earliest, whatever the list order (CR-07)', () => {
  const at = visitDate => ({ visitDate, status: 'confirmed', outletId: 'warung-theater' });
  assert.equal(nextBookedDay([at('2026-12-09'), at('2026-12-02'), at('2026-12-05')], '2026-12-01', 'all'), '2026-12-02');
});

test('no sample request is received, or changed, in the future (RC-10)', () => {
  const now = new Date('2026-11-15T18:00:00Z'); // 2 AM on 16 Nov in Malaysia
  for (const p of buildSamplePreorders(today, now)) assert.ok(Date.parse(p.createdAt) < now.getTime(), p.reference);
});

test('phone hiding covers prefixes, separators, other scripts and foreign local forms (RC-01 recheck)', () => {
  const cases = [
    ['+60123456789', ['0060123456789', '0060 12 345 6789', '012\u2013345 6789', '012\u2011345\u20116789', '012/345/6789', '012_345_6789', '012, 345, 6789',
      '012\u200B3456789', '012 - 345 - 6789', '\uFF10\uFF11\uFF12\uFF13\uFF14\uFF15\uFF16\uFF17\uFF18\uFF19', '\u0660\u0661\u0662\u0663\u0664\u0665\u0666\u0667\u0668\u0669', '\u{1D7CE}123456789']],
    ['+601112345678', ['00601112345678', '011-1234 5678', '+60 11 1234 5678']],
    ['+6591234567', ['9123 4567', '+65 9123 4567', '0065 91234567']],
    ['+447911123456', ['07911 123456', '+44 (0)7911 123456', '00447911123456']],
  ];
  for (const [phone, forms] of cases) for (const form of forms)
    assert.equal(hidePhone(`Call ${form} please`, phone), 'Call [phone number removed] please', `${phone} typed as ${form}`);
  const phone = '+60123456789';
  assert.equal(hidePhone('Table 4, 012-345 6789, 18 guests; again 0123456789.', phone), 'Table 4, [phone number removed], 18 guests; again [phone number removed].');
  assert.equal(hidePhone('\u{1F382} 0123456789', phone), '\u{1F382} [phone number removed]');
  for (const safe of ['18 guests at 7:30 PM, RM 1,200.00', 'Other number 019-876 5432', '2026-11-28, table 12, 34 chairs', '']) assert.equal(hidePhone(safe, phone), safe);
});

test('phone hiding keeps the numbers around it and ignores how wide the gaps are (RC-01, RC-13)', () => {
  const phone = '+60123456789', gone = '[phone number removed]';
  for (const before of ['Vegetarian pax: 20, ', '19:00, ', 'Table 6: ', 'Pax 60 ', 'RM 1,200.00 / ', 'Table 6 ', 'Cake at 10:00\n'])
    assert.equal(hidePhone(`${before}012-345 6789, 18 guests`, phone), `${before}${gone}, 18 guests`, before);
  for (const form of ['012 --- 345 6789', '012     345 6789', '012\n      345 6789', '012 .......... 3456789'])
    assert.equal(hidePhone(`Call ${form} please`, phone), `Call ${gone} please`, form);
  assert.equal(hidePhone('Other person 019-123 4567', '+6591234567'), 'Other person 019-123 4567');
  assert.equal(hidePhone('Pax 60 12-345 6789', phone), `Pax 60 ${gone}`, 'a 60 before the number is not a country code');
  for (const slip of ['012-345 6789012-345 6789', '2012-345 6789', '012-345 67892'])
    assert.equal(hidePhone(`Call ${slip} please`, phone), `Call ${gone} please`, slip);
  assert.doesNotMatch(hidePhone('Call +6 591 234 567', '+6591234567'), /234/, 'country code broken by a gap');
  assert.equal(hidePhone('01234567890123456789', phone), gone, 'typed twice with no gap');
});

test('filters that follow today move on at midnight (RC-11)', () => {
  const next = '2026-11-17', roll = (from, to) => { const f = rollFilters({ ...noFilters, from, to }, today, next); return [f.from, f.to]; };
  assert.deepEqual(roll(today, ''), [next, '']);
  assert.deepEqual(roll(today, today), [next, next]);
  assert.deepEqual(roll(today, '2026-11-22'), [next, '2026-11-23']);
  assert.deepEqual(roll(today, '2026-12-10'), [next, '2026-12-10']);
  assert.deepEqual(roll('2026-11-01', '2026-11-30'), ['2026-11-01', '2026-11-30']);
});

test('customer site entry never imports staff code', () => {
  const customerFiles = ['src/main.tsx', 'src/App.tsx', 'nifayyi/main.tsx', 'seloka/main.tsx'].map(file => readFileSync(new URL(`../${file}`, import.meta.url), 'utf8'));
  // Check import statements only: customer text may mention restaurant staff ("Our staff choose your tables", FE-159).
  for (const source of customerFiles) {
    const imports = source.split(/\r?\n/).filter(line => /^\s*import\b|\bfrom\s+['"]|\bimport\(/.test(line));
    assert.ok(imports.length > 0);
    for (const line of imports) assert.doesNotMatch(line, /staff/i);
  }
});

test('staff change date, time, name and phone; the log names the change, never the contact details (FE-273)', () => {
  const before = sample(5);
  const draft = { ...draftOf(before), date: '2026-12-01', time: '19:30', name: 'Another Name', phone: '019-876 5432' };
  assert.deepEqual(editErrors(before, draft), {});
  const after = applyEdit(before, draft, 'Tester', editAt);
  assert.equal(after.visitDate, '2026-12-01');
  assert.equal(after.arrivalTime, '19:30');
  assert.equal(after.contactName, 'Another Name');
  assert.equal(after.contactPhone, '+60198765432');
  assert.equal(after.outletId, before.outletId, 'the outlet never changes');
  const log = after.changes.at(-1).details.join('\n');
  assert.match(log, /^Date: .+ to .+$/m);
  assert.match(log, /^Arrival: .+ to 7:30 PM$/m);
  assert.match(log, /^Customer name changed$/m);
  assert.match(log, /^Phone number changed$/m);
  assert.doesNotMatch(log, /Another Name|876|5432/, 'no contact details in the log');
  const bad = editErrors(before, { ...draftOf(before), date: '2026-02-30', time: '25:00', name: ' ', phone: '123' });
  assert.deepEqual(Object.keys(bad).sort(), ['date', 'name', 'phone', 'time']);
});

test('the PRE ORDER file uses the restaurant\'s own wording; Sheet2 lists each name once with a price (FE-276, FE-278)', async () => {
  const { fileDate, linesByCategory, priceList, roundingSen, safeFileName, sheetDate, sheetTime } = await import('../src/staff/documents.ts');
  assert.equal(sheetDate('2026-11-17'), '17 NOVEMBER 2026 (TUESDAY)');
  assert.equal(sheetTime('17:30'), '5.30PM');
  assert.equal(sheetTime('00:05'), '12.05AM');
  assert.equal(sheetTime('12:00'), '12.00PM');
  assert.equal(fileDate('2026-11-17'), '17.11.2026');
  for (const outlet of ['warung-theater', 'nifayyi-warung']) {
    const list = priceList(outlet);
    assert.ok(list.length > 50, outlet);
    assert.equal(new Set(list.map(item => item.name)).size, list.length, 'each name once, so the lookup is exact');
    assert.ok(list.every(item => Number.isInteger(item.priceSen) && item.priceSen > 0));
  }
  assert.deepEqual([75281, 75283, 75285, 75287, 75280].map(roundingSen), [-1, 2, 0, -2, 0]);
  assert.equal(safeFileName('PREORDER 1 A/B: C? 17.11.2026.xlsx'), 'PREORDER 1 AB C 17.11.2026.xlsx');
  // every order line lands in exactly one station, and none is lost
  for (const p of samples) {
    const groups = linesByCategory(p);
    assert.equal(groups.reduce((sum, group) => sum + group.lines.length, 0), p.items.length, p.reference);
    assert.ok(groups.every(group => group.category === group.category.toUpperCase() && group.lines.length > 0));
  }
});

test('staff add dishes at today\'s menu price, change seating and section; the outlet never changes (FE-280)', async () => {
  const { addableMenu, priceAdded } = await import('../src/staff/edit-request.ts');
  const { evaluateChoices, initialChoices } = await import('../src/options.ts');
  const before = samples.find(p => p.outletId === 'warung-theater' && p.roomId === 'theater-main-dining' && canEdit(p));
  assert.ok(before, 'a Theater main dining sample that can be edited');
  // a plain dish, and a dish with choices filled the way the customer site fills them
  const menu = addableMenu('warung-theater');
  const plain = menu.find(item => item.groups.length === 0);
  const withChoices = menu.find(item => item.groups.some(group => group.minimum > 0) && !evaluateChoices(item.groups, initialChoices(item.groups, '', true)).errors.length);
  const choices = initialChoices(withChoices.groups, '', true);
  const draft = { ...draftOf(before), section: 'Section S',
    added: [{ itemId: plain.id, choices: {}, note: 'No ice', quantity: '2' }, { itemId: withChoices.id, choices, note: '', quantity: '1' }] };
  assert.deepEqual(editErrors(before, draft), {});
  const after = applyEdit(before, draft, 'Tester', editAt);
  const addedPlain = after.items.at(-2), addedSet = after.items.at(-1);
  assert.equal(addedPlain.unitPriceSen, plain.priceSen);
  assert.equal(addedPlain.lineTotalSen, plain.priceSen * 2);
  assert.equal(addedSet.unitPriceSen, priceAdded('warung-theater', draft.added[1]).unitPriceSen);
  assert.equal(after.section, 'Section S');
  assert.equal(after.outletId, before.outletId);
  assert.equal(after.subtotalSen, after.items.reduce((sum, line) => sum + line.lineTotalSen, 0));
  const log = after.changes.at(-1).details.join('\n');
  assert.ok(log.includes(`Added 2 × ${plain.name} at RM`), log);
  assert.match(log, /^Section: Not set to Section S$/m);
  assert.doesNotMatch(log, /No ice/, 'notes never go into the log');
  // a missing required choice is refused, as on the website
  assert.ok(editErrors(before, { ...draftOf(before), added: [{ itemId: withChoices.id, choices: {}, note: '', quantity: '1' }] })['added-0']);
  // moving to the Private Room brings its terms; equipment from the main dining area stays only if the room offers it
  const moved = applyEdit(before, { ...draftOf(before), roomId: 'theater-private-room' }, 'Tester', editAt);
  assert.equal(moved.roomId, 'theater-private-room');
  assert.equal(moved.roomName, 'Private Room');
  assert.ok(moved.minSpendSen > 0 && moved.depositSen > 0);
  assert.match(moved.changes.at(-1).details.join('\n'), /^Seating: Main dining area to Private Room$/m);
  assert.ok(editErrors(before, { ...draftOf(before), roomId: 'kafe-main-dining' }).roomId, 'another outlet\'s area is refused');
});

test('FE-286: confirmed bookings whose time has passed wait to be marked completed; FE-284 counts waiting requests', () => {
  const row = (reference, status, visitDate, arrivalTime) => ({ reference, status, visitDate, arrivalTime });
  const list = [
    row('A', 'confirmed', '2026-11-24', '19:00:00'), // yesterday
    row('B', 'confirmed', '2026-11-25', '12:00:00'), // today, started
    row('C', 'confirmed', '2026-11-25', '20:00:00'), // today, not yet
    row('D', 'completed', '2026-11-20', '19:00:00'),
    row('E', 'pending', '2026-11-20', '19:00:00'),
    row('F', 'cancelled', '2026-11-24', '19:00:00'),
  ];
  assert.deepEqual(needsCompleting(list, { date: '2026-11-25', time: '13:30' }).map(item => item.reference), ['A', 'B']);
  assert.deepEqual(needsCompleting(list, { date: '2026-11-25', time: '20:00' }).map(item => item.reference), ['A', 'B', 'C']);
  const sample = buildSamplePreorders('2026-11-25', new Date('2026-11-25T03:00:00Z'));
  assert.equal(countWaiting(sample, '2026-11-25'), filterPreorders(sample, { ...noFilters, status: 'pending', from: '2026-11-25' }).length);
});

test('step 2a: database rows become the staff screens\' bookings (main dining has no room in the database)', async () => {
  const { toStaffPreorders, staffEmail } = await import('../src/staff/staff-api.ts');
  assert.equal(staffEmail('  Cathay '), 'cathay@staff.nifayyi.internal');
  const row = { reference: 'NF-CATHAY01', brand: 'nifayyi', outlet_slug: 'warung-theater', room_slug: null, room_name: null,
    visit_date: '2026-11-28', arrival_time: '19:00:00', guest_count: 15, contact_name: 'Test', contact_phone: '+60123456789',
    notes: '', status: 'cancelled', confirmed_at: null, completed_at: null, cancelled_at: '2026-11-26T01:00:00Z',
    cancelled_by: 'staff', cancel_reason: 'Moved', is_weekend_rate: null, min_spend_sen: null, deposit_sen: null,
    subtotal_sen: 1000, extras_sen: 0, sst_sen: 60, service_charge_sen: 60, total_sen: 1120, created_at: '2026-11-25T01:00:00Z',
    seating_section: 'C3-C5' };
  const items = [
    { reference: 'NF-CATHAY01', line_id: 9, menu_item_slug: 'b', item_name: 'Second', zeoniq_code: null, quantity: 1, choices: {}, selection_summary: [], note: null, unit_price_sen: 500, line_total_sen: 500 },
    { reference: 'NF-CATHAY01', line_id: 3, menu_item_slug: 'a', item_name: 'First', zeoniq_code: 'X1', quantity: 1, choices: {}, selection_summary: [], note: null, unit_price_sen: 500, line_total_sen: 500 },
    { reference: 'NF-OTHER001', line_id: 1, menu_item_slug: 'z', item_name: 'Other booking', zeoniq_code: null, quantity: 1, choices: {}, selection_summary: [], note: null, unit_price_sen: 1, line_total_sen: 1 },
  ];
  // Step 2b: the activity log comes from the saved change rows, oldest first, own booking only.
  const log = [
    { reference: 'NF-CATHAY01', change_id: 8, action: 'cancel', from_status: 'confirmed', to_status: 'cancelled',
      details: { reason: 'Moved' }, changed_by_username: 'cathay', created_at: '2026-11-26T01:00:00Z' },
    { reference: 'NF-CATHAY01', change_id: 2, action: 'confirm', from_status: 'pending', to_status: 'confirmed',
      details: { section: 'C3-C5' }, changed_by_username: 'cathay', created_at: '2026-11-25T02:00:00Z' },
    { reference: 'NF-OTHER001', change_id: 5, action: 'complete', from_status: 'confirmed', to_status: 'completed',
      details: {}, changed_by_username: 'admin', created_at: '2026-11-25T03:00:00Z' },
  ];
  const [booking] = toStaffPreorders([row], items, [], log);
  assert.equal(booking.section, 'C3-C5');
  assert.equal(booking.roomId, 'theater-main-dining');
  assert.equal(booking.roomName, 'Main dining area');
  assert.equal(booking.arrivalTime, '19:00');
  assert.deepEqual(booking.items.map(item => item.itemName), ['First', 'Second'], 'basket order, own lines only');
  assert.deepEqual(booking.changes.map(change => change.action), ['submitted', 'confirmed', 'cancelled']);
  assert.deepEqual(booking.changes[1].details, ['Section: C3-C5']);
  assert.equal(booking.changes[2].reason, 'Moved');
  assert.equal(booking.changes[2].actor, 'cathay');
});

test('step 2c: an edit is sent without prices, and its log reads in words', async () => {
  const { toStaffPreorders } = await import('../src/staff/staff-api.ts');
  const { editChanges } = await import('../src/staff/edit-request.ts');
  const row = { reference: 'NF-CATHAY02', brand: 'nifayyi', outlet_slug: 'warung-theater', room_slug: null, room_name: null,
    visit_date: '2026-11-28', arrival_time: '19:00:00', guest_count: 15, contact_name: 'Test', contact_phone: '+60123456789',
    notes: '', status: 'pending', confirmed_at: null, completed_at: null, cancelled_at: null, cancelled_by: null,
    cancel_reason: null, is_weekend_rate: null, min_spend_sen: null, deposit_sen: null, subtotal_sen: 1000, extras_sen: 0,
    sst_sen: 60, service_charge_sen: 60, total_sen: 1120, created_at: '2026-11-25T01:00:00Z', seating_section: null, version: 4 };
  const items = [{ reference: 'NF-CATHAY02', line_id: 7, menu_item_slug: 'a', item_name: 'First', zeoniq_code: null, quantity: 2,
    choices: {}, selection_summary: [], note: null, unit_price_sen: 500, line_total_sen: 1000 }];
  const log = [{ reference: 'NF-CATHAY02', change_id: 4, action: 'edit', from_status: 'pending', to_status: 'pending',
    changed_by_username: 'cathay', created_at: '2026-11-26T01:00:00Z', details: { changes: [
      { field: 'guest_count', from: 15, to: 3 }, { field: 'contact_phone' },
      { field: 'line_quantity', line: 1, item_name: 'First', choices: '', from: 2, to: 3 },
      { field: 'line_added', item_name: 'Set', choices: 'Nasi lemak', quantity: 2, unit_price_sen: 1550 },
      { field: 'equipment', from: null, to: '2 microphones', unit_price_sen: 5000 },
      { field: 'total_sen', from: 1120, to: 12096 }] } }];
  const [booking] = toStaffPreorders([row], items, [], log);
  assert.equal(booking.items[0].lineId, 7);
  assert.deepEqual(booking.changes[1].details, ['Guests: 15 to 3', 'Phone number changed', 'Line 1, First: 2 to 3',
    'Added 2 × Set (Nasi lemak) at RM 15.50 each', 'Added 2 microphones (RM 50.00)', 'Estimated total: RM 11.20 to RM 120.96']);

  const draft = { ...draftOf(booking), guests: '3', phone: '019-876 5432', quantities: ['3'], section: ' B ' };
  const built = editChanges(booking, draft);
  assert.deepEqual(built.changes, { version: 4, visit_date: '2026-11-28', arrival_time: '19:00', guest_count: 3, contact_name: 'Test',
    contact_phone: '+60198765432', notes: '', seating_section: 'B', room_slug: null, lines: [{ line_id: 7, quantity: 3 }],
    added: [], equipment_slug: null, extra_hours: 0 });
  assert.ok(!JSON.stringify(built).includes('price'), 'no price is sent: the server works them out');
});

test('BE-037: staff move a booking between seating and set extra hours; the server gets room_slug and extra_hours', async () => {
  const { toStaffPreorders } = await import('../src/staff/staff-api.ts');
  const { editChanges } = await import('../src/staff/edit-request.ts');
  const row = { reference: 'NF-CATHAY03', brand: 'nifayyi', outlet_slug: 'warung-theater', room_slug: 'theater-private-room',
    room_name: 'Private Room', visit_date: '2026-12-24', arrival_time: '19:00:00', guest_count: 20, contact_name: 'Test',
    contact_phone: '+60123456789', notes: '', status: 'pending', confirmed_at: null, completed_at: null, cancelled_at: null,
    cancelled_by: null, cancel_reason: null, is_weekend_rate: false, min_spend_sen: 0, deposit_sen: 0, subtotal_sen: 1000,
    extras_sen: 20000, sst_sen: 1260, service_charge_sen: 1260, total_sen: 23520, created_at: '2026-11-25T01:00:00Z',
    seating_section: null, version: 2 };
  const items = [{ reference: 'NF-CATHAY03', line_id: 9, menu_item_slug: 'a', item_name: 'First', zeoniq_code: null, quantity: 2,
    choices: {}, selection_summary: [], note: null, unit_price_sen: 500, line_total_sen: 1000 }];
  const extras = [{ reference: 'NF-CATHAY03', extra_slug: 'extra-hour', extra_name: 'Extra hour', quantity: 2, unit_price_sen: 10000, line_total_sen: 20000 }];
  const log = [{ reference: 'NF-CATHAY03', change_id: 5, action: 'edit', from_status: 'pending', to_status: 'pending',
    changed_by_username: 'cathay', created_at: '2026-11-26T01:00:00Z', details: { changes: [
      { field: 'seating', from: null, to: 'Private Room' }, { field: 'extra_hours', from: 0, to: 2, unit_price_sen: 10000 }] } }];
  const [booking] = toStaffPreorders([row], items, extras, log);
  assert.deepEqual(booking.changes[1].details, ['Seating: Main dining area to Private Room', 'Extra hours: 0 to 2']);
  const draft = draftOf(booking);
  assert.equal(draft.extraHours, '2');

  // More hours: the stored hourly price stays; the preview and the sent change agree.
  const more = { ...draft, extraHours: '4' };
  assert.deepEqual(editErrors(booking, more), {});
  const { next, details } = previewEdit(booking, more);
  assert.equal(next.extrasSen, 40000);
  assert.ok(details.includes('Extra hours: 2 to 4'));
  assert.equal(editChanges(booking, more).changes.extra_hours, 4);
  assert.equal(editChanges(booking, more).changes.room_slug, 'theater-private-room');
  for (const extraHours of ['7', '-1', '1.5', '']) assert.ok(editErrors(booking, { ...draft, extraHours }).extraHours, extraHours);

  // Room to room, and to the main dining area: hours go with the room, the server gets null and 0.
  assert.equal(editChanges(booking, { ...draft, roomId: 'theater-dining-hall' }).changes.room_slug, 'theater-dining-hall');
  const toMain = { ...draft, roomId: 'theater-main-dining', section: 'B' };
  assert.deepEqual(editErrors(booking, toMain), {});
  const built = editChanges(booking, toMain).changes;
  assert.equal(built.room_slug, null);
  assert.equal(built.extra_hours, 0);
  assert.equal(previewEdit(booking, toMain).next.extrasSen, 0);
  // Typed room terms are still not saved (the server sets them from the room).
  assert.match(editChanges(booking, { ...draft, minSpend: '9' }).refusal, /cannot be changed yet/);
});

test('FE-337: a live summary (no dish lines loaded) counts dishes from the database, a full booking from its lines', () => {
  const [full] = buildSamplePreorders('2026-12-01', new Date('2026-12-01T00:00:00Z'));
  const fromLines = full.items.reduce((sum, line) => sum + line.quantity, 0);
  assert.ok(fromLines > 0);
  assert.equal(itemCount(full), fromLines, 'sample data: no flag, lines are counted');
  assert.equal(itemCount({ ...full, items: [], detailsLoaded: false, itemCount: 42 }), 42, 'summary: the database count');
  assert.equal(itemCount({ ...full, items: [], detailsLoaded: false }), 0, 'summary without a count shows 0, never crashes');
  assert.equal(itemCount({ ...full, detailsLoaded: true, itemCount: 999 }), fromLines, 'opened booking: its real lines win');
  // The busy-day load (calendar) adds the same numbers.
  assert.equal(loadOf([{ ...full, items: [], detailsLoaded: false, itemCount: fromLines }]).items, loadOf([full]).items);
});

test('FE-337: the staff list is read in pages of 1,000 in a fixed order, and a booking in full only when opened', () => {
  const api = readFileSync(new URL('../src/staff/staff-api.ts', import.meta.url), 'utf8');
  assert.match(api, /PAGE_ROWS = 1000/);
  assert.match(api, /\.order\('visit_date'\)\.order\('arrival_time'\)\.order\('reference'\)\s*\.range\(/);
  const list = api.slice(api.indexOf('export async function loadPreorders'), api.indexOf('export async function loadDayLines'));
  // FE-341: the calendar reads only the chosen day's lines, filtered by those bookings' references.
  const day = api.slice(api.indexOf('export async function loadDayLines'), api.indexOf('export async function loadPreorder('));
  assert.ok(day.includes(".in('reference', references)"), "the day sheet reads only that day's bookings");
  assert.ok(!/staff_preorder_items|staff_preorder_changes|staff_preorder_extras/.test(list), 'the list never reads lines, extras or history');
  const one = api.slice(api.indexOf('export async function loadPreorder('));
  for (const view of ['staff_preorder_items', 'staff_preorder_extras', 'staff_preorder_changes']) {
    assert.ok(one.includes(`from('${view}').select('*').eq('reference', reference)`), `${view} is filtered to the opened booking`);
  }
});

test('FE-338: the staff site loads the menu file separately (only staff-menu.ts and the demo data import it)', async () => {
  const { readdirSync } = await import('node:fs');
  const dir = new URL('../src/staff/', import.meta.url);
  for (const file of readdirSync(dir).filter(name => /\.(ts|tsx)$/.test(name))) {
    const text = readFileSync(new URL(file, dir), 'utf8');
    if (/from '\.\.\/nifayyi-menu\.ts'/.test(text)) assert.equal(file, 'sample-data.ts', `${file} must use ./staff-menu.ts, not the menu file`);
    if (/from '\.\/sample-data\.ts'/.test(text)) assert.fail(`${file} imports the demo data (and so the menu) up front`);
  }
  const loader = readFileSync(new URL('staff-menu.ts', dir), 'utf8');
  assert.match(loader, /import\('\.\.\/nifayyi-menu\.ts'\)/, 'staff-menu.ts downloads the menu with import()');
});

test('FE-340: Supabase enforces strong staff passwords and no sign-ups; demo logins only in development', async () => {
  const { demoAllowed } = await import('../src/staff/format.ts');
  const config = readFileSync(new URL('../../supabase/config.toml', import.meta.url), 'utf8');
  assert.match(config, /^minimum_password_length = 12$/m);
  assert.match(config, /^password_requirements = "lower_upper_letters_digits_symbols"$/m);
  // [auth] enable_signup must be false (no sign-ups); [auth.email] enable_signup stays true (it switches email login on).
  const authSection = config.slice(config.search(/^\[auth\]$/m), config.search(/^\[auth\.rate_limit\]$/m));
  assert.match(authSection, /^enable_signup = false$/m, 'nobody can sign themselves up');
  assert.equal(demoAllowed, true, 'tests run as development, so the demo logins still work here');
});
