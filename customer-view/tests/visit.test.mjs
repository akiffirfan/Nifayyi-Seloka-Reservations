import test from 'node:test';
import assert from 'node:assert/strict';
import { earliestBookingDate, formatVisitTime, kualaLumpurNow, validateVisit } from '../src/visit.ts';

const ids = ['outlet'];
const now = new Date('2026-11-04T16:30:00Z'); // 5 November, 00:30 Malaysia
const valid = { outlet: 'outlet', date: '2026-11-08', time: '12:00', guests: '20' };
test('Malaysia date crosses UTC midnight independently of host timezone', () => {
  assert.deepEqual(kualaLumpurNow(now), { date: '2026-11-05', time: '00:30' });
  assert.deepEqual(validateVisit(valid, ids, now), {});
});
test('bookings must be at least 2 days ahead in Malaysia time', () => {
  assert.equal(earliestBookingDate(now), '2026-11-07');
  for (const date of ['2026-11-04', '2026-11-05', '2026-11-06'])
    assert.match(validateVisit({ ...valid, date }, ids, now).date, /at least 2 days ahead/, date);
  assert.deepEqual(validateVisit({ ...valid, date: '2026-11-09' }, ids, now), {});
});
test('malformed and impossible calendar dates and times rejected', () => {
  for (const date of ['', '2026-02-30', '2026-13-01', '0000-01-01', '05/11/2026'])
    assert.ok(validateVisit({ ...valid, date }, ids, now).date, date);
  for (const time of ['', '24:00', '12:60', '9:00'])
    assert.ok(validateVisit({ ...valid, time }, ids, now).time, time);
});
test('required valid outlet and positive safe whole guests without business maximum', () => {
  assert.ok(validateVisit({ ...valid, outlet: '' }, ids, now).outlet);
  assert.ok(validateVisit({ ...valid, outlet: 'other' }, ids, now).outlet);
  for (const guests of ['', '0', '-1', '2.5', '1e2', 'Infinity', '9007199254740992'])
    assert.ok(validateVisit({ ...valid, guests }, ids, now).guests, guests);
  assert.deepEqual(validateVisit({ ...valid, guests: '1000' }, ids, now), {});
  // FE-163: bookings start at 15 guests; smaller groups are told to walk in
  assert.equal(validateVisit({ ...valid, guests: '14' }, ids, now).guests, 'Minimum 15 guests. Smaller groups can walk in.');
  assert.deepEqual(validateVisit({ ...valid, guests: '15' }, ids, now), {});
});
test('validation rechecks a visit when the clock crosses midnight', () => {
  const visit = { ...valid, date: '2026-11-07', time: '23:00' };
  assert.deepEqual(validateVisit(visit, ids, new Date('2026-11-05T15:59:00Z')), {});
  assert.ok(validateVisit(visit, ids, new Date('2026-11-05T16:00:00Z')).date);
});

test('12-hour display handles midnight, noon and evening consistently', () => {
  for (const [time, expected] of Object.entries({ '00:00': '12:00 AM', '09:05': '9:05 AM', '12:00': '12:00 PM', '18:38': '6:38 PM', '23:59': '11:59 PM' }))
    assert.equal(formatVisitTime(time), expected);
  assert.equal(formatVisitTime(''), 'Not entered');
  assert.equal(formatVisitTime('24:00'), 'Not entered');
});

test('every minute displays with an unambiguous 12-hour period', () => {
  for (let index = 0; index < 1440; index++) {
    const hours = Math.floor(index / 60);
    const minutes = String(index % 60).padStart(2, '0');
    const canonical = `${String(hours).padStart(2, '0')}:${minutes}`;
    assert.equal(formatVisitTime(canonical), `${hours % 12 || 12}:${minutes} ${hours >= 12 ? 'PM' : 'AM'}`);
  }
});

test('arrival validation accepts any minute within opening hours (FE-177)', () => {
  for (let index = 0; index < 1440; index++) {
    const time = `${String(Math.floor(index / 60)).padStart(2, '0')}:${String(index % 60).padStart(2, '0')}`;
    const errors = validateVisit({ ...valid, date: '2026-11-09', time }, ids, now);
    assert.equal(Boolean(errors.time), index < 720 || index > 1380, time);
  }
});

test('user-provided opening and closing boundaries are enforced', () => {
  for (const time of ['12:00', '12:15', '22:45', '23:00'])
    assert.deepEqual(validateVisit({ ...valid, time }, ids, now), {});
  for (const time of ['00:00', '11:45', '23:15', '23:45'])
    assert.match(validateVisit({ ...valid, time }, ids, now).time, /12:00 PM and 11:00 PM/);
});

test('every request is dine-in: SST and service charge both apply', async () => {
  const { chargesOn } = await import('../src/visit.ts');
  assert.deepEqual(chargesOn(10000, 'warung-theater'), { sstSen: 600, serviceChargeSen: 600 });
  assert.deepEqual(chargesOn(20710, 'nifayyi-warung'), { sstSen: 1243, serviceChargeSen: 1243 });
  assert.deepEqual(chargesOn(0, 'warung-theater'), { sstSen: 0, serviceChargeSen: 0 });
});

test('Seloka adds no SST (prices include tax) and a 6% service charge (user, 30 Nov 2026)', async () => {
  const { chargesOn, chargesNote } = await import('../src/visit.ts');
  // RM11.90 set on Seloka's own Odaring cart: service charge RM0.71, no SST line.
  assert.deepEqual(chargesOn(1190, 'seloka-meru'), { sstSen: 0, serviceChargeSen: 71 });
  assert.deepEqual(chargesOn(890, 'seloka-station-18'), { sstSen: 0, serviceChargeSen: 53 });
  assert.match(chargesNote('seloka-meru', false), /^6% service charge on menu items\. Prices include tax\.$/);
  assert.match(chargesNote('warung-theater', true), /6% SST and 6% service charge/);
});

test('takeaway is not offered anywhere on the site or staff view (user decision, 16 Nov 2026)', async () => {
  const { readdirSync, readFileSync } = await import('node:fs');
  for (const folder of ['../src/', '../src/staff/']) {
    const dir = new URL(folder, import.meta.url);
    for (const file of readdirSync(dir).filter(name => /\.(ts|tsx)$/.test(name)))
      assert.doesNotMatch(readFileSync(new URL(file, dir), 'utf8'), /take ?away|collection time|orderType/i, `${folder}${file} mentions takeaway`);
  }
});

test('F3: the website stops at 9,999 guests, like the booking server', async () => {
  const { validateVisit, maxGuests } = await import('../src/visit.ts');
  const base = { outlet: 'nifayyi-warung', room: 'kafe-main-dining', date: '2026-12-09', time: '19:30' };
  const now = new Date('2026-12-01T02:00:00Z');
  assert.equal(maxGuests, 9999);
  assert.equal(validateVisit({ ...base, guests: '9999' }, ['nifayyi-warung'], now).guests, undefined);
  assert.equal(validateVisit({ ...base, guests: '10000' }, ['nifayyi-warung'], now).guests, 'Enter 9,999 guests or fewer.');
  assert.equal(validateVisit({ ...base, guests: '100000' }, ['nifayyi-warung'], now).guests, 'Enter 9,999 guests or fewer.');
});
