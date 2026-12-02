import test from 'node:test';
import assert from 'node:assert/strict';
import { roomTerms, roomsFor, extraLines } from '../src/rooms.ts';
import { validateVisit } from '../src/visit.ts';

const now = new Date('2026-11-05T00:00:00Z');
const ids = ['warung-theater', 'nifayyi-warung'];
const base = { outlet: 'warung-theater', room: 'theater-private-room', date: '2026-11-09', time: '18:00', guests: '20' };

test('Warung Theater rooms use the package weekday and weekend rates', () => {
  const [privateRoom, hall] = roomsFor('warung-theater');
  assert.deepEqual(roomTerms(privateRoom, '2026-11-09'), { weekend: false, minSpendSen: 50000, depositSen: 30000 }); // Monday
  assert.deepEqual(roomTerms(privateRoom, '2026-11-14'), { weekend: true, minSpendSen: 100000, depositSen: 50000 }); // Saturday
  assert.deepEqual(roomTerms(hall, '2026-11-11'), { weekend: false, minSpendSen: 120000, depositSen: 60000 });
  assert.deepEqual(roomTerms(hall, '2026-11-15'), { weekend: true, minSpendSen: 300000, depositSen: 150000 });
  assert.deepEqual(roomsFor('nifayyi-warung').map(room => room.id), ['kafe-main-dining']); // FE-218
});

test('Warung Theater needs a room; capacity is a soft limit (FE-163)', async () => {
  assert.deepEqual(validateVisit(base, ids, now), {});
  assert.ok(validateVisit({ ...base, room: '' }, ids, now).room);
  assert.ok(validateVisit({ ...base, room: 'unknown' }, ids, now).room);
  assert.deepEqual(validateVisit({ ...base, guests: '26' }, ids, now), {}); // staff can sometimes fit more
  assert.deepEqual(validateVisit({ ...base, room: 'theater-dining-hall', guests: '60' }, ids, now), {});
  assert.deepEqual(validateVisit({ ...base, outlet: 'nifayyi-warung', room: 'kafe-main-dining' }, ids, now), {}); // FE-218: chosen on load
  assert.ok(validateVisit({ ...base, outlet: 'nifayyi-warung', room: '' }, ids, now).room);
});

test('extras price microphones, projector and extra hours', () => {
  assert.deepEqual(extraLines({ av: 'none', extraHours: 0 }), []);
  assert.deepEqual(extraLines({ av: 'microphones', extraHours: 0 }).map(line => line.totalSen), [5000]);
  assert.deepEqual(extraLines({ av: 'projector', extraHours: 1 }).map(line => line.totalSen), [10000, 10000]);
  assert.equal(extraLines({ av: 'none', extraHours: 99 })[0].quantity, 6);
});

// FE-218/221 (user's supervisor, 20 Nov 2026): one main dining area card per outlet; staff choose the section
test('main dining area: one card per outlet, no minimum spend, no extras; RM300 deposit at Warung Theater only', async () => {
  const { allowedExtras } = await import('../src/rooms.ts');
  const theater = roomsFor('warung-theater').filter(room => room.kind === 'main');
  const kafe = roomsFor('nifayyi-warung');
  assert.deepEqual(theater.map(room => room.id), ['theater-main-dining']);
  assert.deepEqual(kafe.map(room => room.id), ['kafe-main-dining']);
  assert.deepEqual(roomTerms(theater[0], '2026-11-09'), { weekend: false, minSpendSen: 0, depositSen: 30000 }); // Monday
  assert.deepEqual(roomTerms(theater[0], '2026-11-14'), { weekend: true, minSpendSen: 0, depositSen: 30000 }); // Saturday
  assert.deepEqual(roomTerms(kafe[0], '2026-11-14'), { weekend: true, minSpendSen: 0, depositSen: 0 }); // no deposit
  const wanted = { av: 'projector', extraHours: 2 };
  for (const room of [...theater, ...kafe]) {
    assert.equal(room.hours, null);
    assert.equal(room.capacity, null);
    assert.equal(room.minGuests, 15);
    assert.equal(room.gallery.length, 0); // FE-220: no photo
    assert.deepEqual(allowedExtras(room, wanted), { av: 'none', extraHours: 0 }); // FE-221: staff add equipment
  }
  assert.deepEqual(allowedExtras(roomsFor('warung-theater')[0], wanted), wanted); // rooms keep both
});

test('the main dining area needs at least 15 guests and has no maximum', async () => {
  const { validateVisit } = await import('../src/visit.ts');
  const ids = ['nifayyi-warung', 'warung-theater'];
  const now = new Date('2026-11-01T04:00:00Z');
  const visit = guests => ({ outlet: 'warung-theater', room: 'theater-main-dining', date: '2026-11-09', time: '12:00', guests });
  assert.equal(validateVisit(visit('14'), ids, now).guests, 'Minimum 15 guests. Smaller groups can walk in.');
  assert.equal(validateVisit(visit('15'), ids, now).guests, undefined);
  assert.equal(validateVisit(visit('200'), ids, now).guests, undefined);
});

test('FE-166/FE-235: Dining Hall recommends 40 guests (not a block); Private Room is best at 25 and up to 30 on request', async () => {
  const { validateVisit } = await import('../src/visit.ts');
  const ids = ['nifayyi-warung', 'warung-theater'];
  const now = new Date('2026-11-01T04:00:00Z');
  const visit = (room, guests) => ({ outlet: 'warung-theater', room, date: '2026-11-09', time: '12:00', guests });
  // FE-347 (user, 2 Dec 2026): 5 either side of the usual range. Dining Hall 35-65, Private Room 10-30.
  const guests = (room, n) => validateVisit(visit(room, String(n)), ids, now).guests;
  assert.equal(guests('theater-dining-hall', 35), undefined, '35 is the fewest for the Dining Hall');
  assert.equal(guests('theater-dining-hall', 65), undefined, '65 is the most for the Dining Hall');
  assert.equal(guests('theater-dining-hall', 34), 'The Dining Hall is for 40–60 guests.');
  assert.equal(guests('theater-dining-hall', 66), 'The Dining Hall is for 40–60 guests.');
  assert.equal(guests('theater-private-room', 10), undefined, '10 is the fewest for the Private Room');
  assert.equal(guests('theater-private-room', 30), undefined, '30 is the most for the Private Room');
  assert.equal(guests('theater-private-room', 9), 'The Private Room is for 15–25 guests.');
  assert.equal(guests('theater-private-room', 31), 'The Private Room is for 15–25 guests.');
  assert.match(guests('theater-main-dining', 14), /Minimum 15 guests/, 'the main dining area keeps the 15 minimum');

  assert.equal(validateVisit(visit('theater-private-room', '15'), ids, now).guests, undefined);
});

test('FE-169: room cards, review and staff view share one guest range wording', async () => {
  const { guestRange } = await import('../src/visit.ts');
  const byName = Object.fromEntries(roomsFor('warung-theater').map(room => [room.name, room]));
  assert.equal(guestRange(byName['Private Room']), '15–25 guests');
  assert.equal(guestRange(byName['Dining Hall']), '40–60 guests');
  assert.equal(guestRange(byName['Main dining area']), 'From 15 guests');
});

test('FE-174: room amounts drop .00 when whole ringgit', async () => {
  const { wholeMoney } = await import('../src/menu.ts');
  assert.equal(wholeMoney(100000), 'RM 1,000');
  assert.equal(wholeMoney(30000), 'RM 300');
  assert.equal(wholeMoney(98010), 'RM 980.10');
});
