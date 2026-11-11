import test from 'node:test';
import assert from 'node:assert/strict';
import { bookingTimes, validateVisit } from '../src/visit.ts';

test('booking choices contain only quarter-hours within restaurant hours', () => {
  const now = new Date('2026-11-05T02:53:00Z');
  const times = bookingTimes('2026-11-08', now);
  assert.equal(times.length, 45);
  assert.equal(times[0], '12:00');
  assert.equal(times.at(-1), '23:00');
  assert.ok(times.every(time => ['00', '15', '30', '45'].includes(time.slice(3))));
  for (const time of times) assert.deepEqual(validateVisit({ outlet: 'test', orderType: 'dine-in', date: '2026-11-08', time, guests: '2' }, ['test'], now), {});
});
test('no times are offered less than 3 days ahead in Malaysia', () => {
  const now = new Date('2026-11-05T06:53:00Z'); // 5 November, 2:53 PM Malaysia
  for (const date of ['2026-11-04', '2026-11-05', '2026-11-06', '2026-11-07', '']) assert.deepEqual(bookingTimes(date, now), [], date);
  assert.equal(bookingTimes('2026-11-08', now).length, 45);
  assert.equal(bookingTimes('2026-11-08', now)[0], '12:00');
});
