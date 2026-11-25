import test from 'node:test';
import assert from 'node:assert/strict';

const store = new Map();
globalThis.localStorage = { getItem: key => store.get(key) ?? null, setItem: (key, value) => store.set(key, String(value)), removeItem: key => store.delete(key) };
const { rememberRequest, recentRequests } = await import('../src/recent-requests.ts');

test('FE-311: a sent request is remembered on the device, per outlet, and forgotten after its visit date', () => {
  store.clear();
  rememberRequest({ reference: 'NF-AAAA1111', outletId: 'warung-theater', date: '2026-11-28', time: '12:00' }, '2026-11-25');
  rememberRequest({ reference: 'NF-BBBB2222', outletId: 'nifayyi-warung', date: '2026-11-27', time: '19:00' }, '2026-11-25');
  assert.deepEqual(recentRequests('warung-theater', '2026-11-25').map(item => item.reference), ['NF-AAAA1111']);
  assert.deepEqual(recentRequests('nifayyi-warung', '2026-11-25').map(item => item.reference), ['NF-BBBB2222']);
  assert.deepEqual(recentRequests('warung-theater', '2026-11-29'), [], 'gone after the visit date');
  assert.ok(!store.get('nifayyi-recent-requests').includes('NF-AAAA1111'), 'removed from storage too');
});

test('FE-311: only the reference, outlet, date and time are stored, and damaged storage is ignored', () => {
  store.clear();
  rememberRequest({ reference: 'NF-CCCC3333', outletId: 'warung-theater', date: '2026-12-01', time: '13:00' }, '2026-11-25');
  assert.deepEqual(Object.keys(JSON.parse(store.get('nifayyi-recent-requests'))[0]).sort(), ['date', 'outletId', 'reference', 'time']);
  store.set('nifayyi-recent-requests', 'not json');
  assert.deepEqual(recentRequests('warung-theater', '2026-11-25'), []);
});
