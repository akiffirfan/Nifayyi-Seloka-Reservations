import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { getMenu, changeQuantity, basketLines, money } from '../src/menu.ts';

test('imported outlet menus are distinct and every photo exists', () => {
  assert.equal(getMenu('nifayyi-warung').length, 142);
  assert.equal(getMenu('warung-theater').length, 183);
  assert.deepEqual(getMenu('unknown'), []);
  const items = [...getMenu('nifayyi-warung'), ...getMenu('warung-theater')];
  assert.equal(new Set(items.map(item => item.id)).size, items.length);
  for (const item of items) {
    assert.ok(item.name && item.category);
    assert.ok(item.priceSen === null || Number.isSafeInteger(item.priceSen));
    assert.ok(existsSync(new URL(`../assets/nifayyi${item.image}`, import.meta.url)));
  }
});
test('basket uses integer sen, removes zero quantities and excludes other outlet items', () => {
  const menu = getMenu('nifayyi-warung');
  const item = menu.find(item => item.available && item.verified && item.priceSen !== null && !item.groups.length);
  let basket = changeQuantity({}, item, 3);
  assert.equal(basketLines(menu, basket)[0].totalSen, item.priceSen * 3);
  assert.deepEqual(basketLines(getMenu('warung-theater'), basket), []);
  basket = changeQuantity(basket, item, -3);
  assert.deepEqual(basket, {});
  assert.deepEqual(changeQuantity(basket, item, -1), {});
  assert.equal(money(10670), 'RM 106.70');
});
test('unavailable or unpriced items cannot be added', () => {
  for (const item of [...getMenu('nifayyi-warung'), ...getMenu('warung-theater')].filter(item => !item.available || item.priceSen === null)) {
    assert.deepEqual(changeQuantity({}, item, 1), {});
    assert.deepEqual(basketLines([item], { [item.id]: 2 }), []);
  }
});

test('option-priced items show the lowest price, like Odaring "from RM" (FE-099)', async () => {
  const { getMenu, fromPriceSen } = await import('../src/menu.ts');
  const tehO = getMenu('nifayyi-warung-kafe').find(item => item.name === 'TEH O') ?? getMenu('nifayyi-warung').find(item => item.name === 'TEH O');
  assert.ok(tehO, 'TEH O exists');
  assert.equal(fromPriceSen(tehO), 490);
});

test('a note to restaurant keeps its own basket line (FE-100)', async () => {
  const { getMenu, changeQuantity, basketLines } = await import('../src/menu.ts');
  const menu = getMenu('nifayyi-warung');
  const item = menu.find(entry => entry.available && entry.verified && entry.priceSen && !entry.groups.length);
  let basket = changeQuantity({}, item, 2);
  basket = changeQuantity(basket, item, 1, {}, '  less spicy, sauce on the side  ');
  const lines = basketLines(menu, basket);
  assert.equal(lines.length, 2);
  assert.deepEqual(lines.map(line => [line.quantity, line.note]).sort(), [[1, 'less spicy, sauce on the side'], [2, '']]);
  basket = changeQuantity(basket, item, -1, {}, 'less spicy, sauce on the side');
  assert.equal(basketLines(menu, basket).length, 1);
});
