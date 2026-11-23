import test from 'node:test';
import assert from 'node:assert/strict';
import { prepareRequest, validateContact, sendRequest } from '../src/request.ts';
import { changeQuantity } from '../src/menu.ts';
import { getMenu } from '../src/nifayyi-menu.ts';
import { initialChoices } from '../src/options.ts';

const visit = { outlet: 'warung-theater', room: 'theater-private-room', date: '2026-11-08', time: '12:00', guests: '20' }; // 8 Nov 2026 is a Sunday
const contact = { name: ' Test Guest ', phone: '+60 12-345 6789', notes: 'Window table if possible' };
const now = new Date('2026-11-05T00:00:00Z');
const menu = getMenu('warung-theater');

test('contact requires name and phone and rejects malformed fields', () => {
  assert.deepEqual(validateContact(contact), {});
  assert.ok(validateContact({ ...contact, name: '' }).name);
  assert.ok(validateContact({ ...contact, phone: 'not a number' }).phone);
  assert.ok(validateContact({ ...contact, phone: '123' }).phone);
  assert.ok(validateContact({ ...contact, notes: 'x'.repeat(2001) }).notes);
});
test('review payload preserves configured dishes and computes subtotal from menu', () => {
  const item = menu.find(item => item.name === 'DULANG RIUH AYAM (3-4 pax)');
  const choices = initialChoices(item.groups, '', true);
  choices['g2/o0/g0/o0'] = 2;
  const basket = changeQuantity({}, item, 2, choices);
  const payload = prepareRequest(visit, ['warung-theater'], menu, basket, contact, now);
  assert.equal(payload.subtotalSen, 20710);
  assert.equal(payload.contact.name, 'Test Guest');
  assert.equal('email' in payload.contact, false);
  assert.equal(payload.visit.guests, 20);
  assert.equal(payload.items[0].choices['g2/o0/g0/o0'], 2);
  assert.ok(payload.items[0].selectionSummary.some(line => line.includes('2 × GLASS')));
});
test('preparing a request rechecks elapsed visits and invalid basket entries', () => {
  assert.throws(() => prepareRequest(visit, ['warung-theater'], menu, {}, contact, new Date('2026-11-07T00:00:00Z')), /visit details/);
  assert.throws(() => prepareRequest(visit, ['warung-theater'], menu, { unknown: 1 }, contact, now), /preorder items/);
  const payload = prepareRequest(visit, ['warung-theater'], menu, {}, contact, now);
  assert.equal(payload.subtotalSen, 0);
});
test('submission never invents a reference when no endpoint exists', async () => {
  const payload = prepareRequest(visit, ['warung-theater'], menu, {}, contact, now);
  await assert.rejects(sendRequest('', payload, 'test-key'), /Nothing has been sent/);
});

test('extras are optional, only priced for a room booking, and charged like the menu (16 Nov 2026)', () => {
  const without = prepareRequest(visit, ['warung-theater'], menu, {}, contact, now);
  assert.deepEqual(without.extras, []);
  assert.equal(without.totalSen, 0);
  const extras = { av: 'projector-microphone', extraHours: 2 };
  // FE-218/221: Warung Kafe has only its main dining area, which allows no extras and states no deposit
  const kafe = prepareRequest({ ...visit, outlet: 'nifayyi-warung', room: 'kafe-main-dining' }, ['nifayyi-warung'], menu, {}, contact, now, extras);
  assert.equal(kafe.room?.id, 'kafe-main-dining');
  assert.equal(kafe.room?.depositSen, 0);
  assert.deepEqual(kafe.extras, []);
  const item = menu.find(item => item.name === 'DULANG RIUH AYAM (3-4 pax)');
  const basket = changeQuantity({}, item, 2, initialChoices(item.groups, '', true));
  const payload = prepareRequest(visit, ['warung-theater'], menu, basket, contact, now, extras);
  assert.equal(payload.subtotalSen, 20710);
  // SST and service charge are each 6% of menu subtotal + extras: (20710 + 35000) x 6% = 3342.6 -> 3343
  assert.equal(payload.sstSen, 3343);
  assert.equal(payload.serviceChargeSen, 3343);
  assert.deepEqual(payload.extras.map(line => [line.id, line.quantity, line.totalSen]), [['projector-microphone', 1, 15000], ['extra-hour', 2, 20000]]);
  assert.equal(payload.extrasSen, 35000);
  assert.equal(payload.totalSen, 20710 + 35000 + 3343 + 3343);
  assert.deepEqual(payload.room, { id: 'theater-private-room', name: 'Private Room', weekend: true, minSpendSen: 100000, depositSen: 50000 });
});

test('API adapter sends a retry key and only accepts a real receipt reference', async t => {
  const payload = prepareRequest(visit, ['warung-theater'], menu, {}, contact, now);
  let status = 200;
  let body = { reference: 'TEST-RECEIPT' };
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.equal(url, '/api/reservations');
    assert.equal(options.headers['Idempotency-Key'], 'stable-test-key');
    assert.deepEqual(JSON.parse(options.body), payload);
    return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
  });
  assert.equal(await sendRequest('/api/reservations', payload, 'stable-test-key'), 'TEST-RECEIPT');
  body = {};
  await assert.rejects(sendRequest('/api/reservations', payload, 'stable-test-key'), /couldn’t verify receipt/);
  status = 500;
  await assert.rejects(sendRequest('/api/reservations', payload, 'stable-test-key'), /couldn’t submit/);
});
