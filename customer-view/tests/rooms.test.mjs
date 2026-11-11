import test from 'node:test';
import assert from 'node:assert/strict';
import { roomTerms, roomsFor, extraLines } from '../src/rooms.ts';
import { validateVisit } from '../src/visit.ts';

const now = new Date('2026-11-05T00:00:00Z');
const ids = ['warung-theater', 'nifayyi-warung'];
const base = { outlet: 'warung-theater', orderType: 'dine-in', room: 'theater-private-room', date: '2026-11-09', time: '18:00', guests: '20' };

test('Warung Theater rooms use the package weekday and weekend rates', () => {
  const [privateRoom, hall] = roomsFor('warung-theater');
  assert.deepEqual(roomTerms(privateRoom, '2026-11-09'), { weekend: false, minSpendSen: 50000, depositSen: 30000 }); // Monday
  assert.deepEqual(roomTerms(privateRoom, '2026-11-14'), { weekend: true, minSpendSen: 100000, depositSen: 50000 }); // Saturday
  assert.deepEqual(roomTerms(hall, '2026-11-11'), { weekend: false, minSpendSen: 120000, depositSen: 60000 });
  assert.deepEqual(roomTerms(hall, '2026-11-15'), { weekend: true, minSpendSen: 300000, depositSen: 150000 });
  assert.deepEqual(roomsFor('nifayyi-warung'), []);
});

test('dine-in at Warung Theater needs a room and respects its capacity', () => {
  assert.deepEqual(validateVisit(base, ids, now), {});
  assert.ok(validateVisit({ ...base, room: '' }, ids, now).room);
  assert.ok(validateVisit({ ...base, room: 'unknown' }, ids, now).room);
  assert.match(validateVisit({ ...base, guests: '26' }, ids, now).guests, /up to 25 guests/);
  assert.deepEqual(validateVisit({ ...base, room: 'theater-dining-hall', guests: '60' }, ids, now), {});
  assert.deepEqual(validateVisit({ ...base, orderType: 'takeaway', room: '', guests: '80' }, ids, now), {});
  assert.deepEqual(validateVisit({ ...base, outlet: 'nifayyi-warung', room: '' }, ids, now), {}); // no rooms confirmed yet
});

test('extras price microphones, projector and extra hours', () => {
  assert.deepEqual(extraLines({ av: 'none', extraHours: 0 }), []);
  assert.deepEqual(extraLines({ av: 'microphones', extraHours: 0 }).map(line => line.totalSen), [5000]);
  assert.deepEqual(extraLines({ av: 'projector', extraHours: 1 }).map(line => line.totalSen), [10000, 10000]);
  assert.equal(extraLines({ av: 'none', extraHours: 99 })[0].quantity, 6);
});
