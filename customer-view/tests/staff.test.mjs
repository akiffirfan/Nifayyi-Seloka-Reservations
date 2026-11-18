// FE-113: pure-logic tests for the staff view prototype (sample data, no backend).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildSamplePreorders } from '../src/staff/sample-data.ts';
import { applyTransition, canTransition, filterPreorders, minSpendStatus, noFilters, sortByVisit, statusLabels } from '../src/staff/staff-logic.ts';
import { basketLines, changeQuantity } from '../src/menu.ts';
import { getMenu } from '../src/nifayyi-menu.ts';
import { chargesOn } from '../src/visit.ts';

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
    assert.equal(p.outletId === 'warung-theater', p.roomId !== null, 'every Theater request books a room; Kafe has none');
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
    const { sstSen, serviceChargeSen } = chargesOn(subtotal + p.extrasSen); // extras are charged too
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

test('customer site entry never imports staff code', () => {
  const customerFiles = ['src/main.tsx', 'src/App.tsx', 'nifayyi/main.tsx'].map(file => readFileSync(new URL(`../${file}`, import.meta.url), 'utf8'));
  // Check import statements only: customer text may mention restaurant staff ("Our staff choose your tables", FE-159).
  for (const source of customerFiles) {
    const imports = source.split(/\r?\n/).filter(line => /^\s*import\b|\bfrom\s+['"]|\bimport\(/.test(line));
    assert.ok(imports.length > 0);
    for (const line of imports) assert.doesNotMatch(line, /staff/i);
  }
});
