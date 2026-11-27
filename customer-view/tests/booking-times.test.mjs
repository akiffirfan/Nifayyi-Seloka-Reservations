import test from 'node:test';
import assert from 'node:assert/strict';
import { bookingTimes, validateVisit } from '../src/visit.ts';

test('booking choices contain every minute within restaurant hours (FE-177)', () => {
  const now = new Date('2026-11-05T02:53:00Z');
  const times = bookingTimes('2026-11-08', now);
  assert.equal(times.length, 661);
  assert.equal(times[0], '12:00');
  assert.equal(times.at(-1), '23:00');
  assert.equal(times[1], '12:01');
  for (const time of times) assert.deepEqual(validateVisit({ outlet: 'test', date: '2026-11-08', time, guests: '15' }, ['test'], now), {});
});
test('no times are offered less than 2 days ahead in Malaysia', () => {
  const now = new Date('2026-11-05T06:53:00Z'); // 5 November, 2:53 PM Malaysia
  for (const date of ['2026-11-04', '2026-11-05', '2026-11-06', '']) assert.deepEqual(bookingTimes(date, now), [], date);
  assert.equal(bookingTimes('2026-11-07', now).length, 661);
  assert.equal(bookingTimes('2026-11-07', now)[0], '12:00');
});
test('Seloka arrivals stop at 10:00 PM, Nifayyi keeps 11:00 PM (user, 27 Nov 2026)', () => {
  const now = new Date('2026-11-05T02:53:00Z');
  for (const outlet of ['seloka-meru', 'seloka-station-18']) {
    const times = bookingTimes('2026-11-08', now, outlet);
    assert.equal(times.at(-1), '22:00');
    assert.deepEqual(validateVisit({ outlet, room: `${outlet}-main-dining`, date: '2026-11-08', time: '22:00', guests: '15' }, [outlet], now), {});
    assert.equal(validateVisit({ outlet, date: '2026-11-08', time: '22:01', guests: '15' }, [outlet], now).time, 'Choose a time between 12:00 PM and 10:00 PM.');
  }
  assert.equal(bookingTimes('2026-11-08', now, 'nifayyi-warung').at(-1), '23:00');
  assert.equal(validateVisit({ outlet: 'nifayyi-warung', date: '2026-11-08', time: '23:01', guests: '15' }, ['nifayyi-warung'], now).time, 'Choose a time between 12:00 PM and 11:00 PM.');
});
