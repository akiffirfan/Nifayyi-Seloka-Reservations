import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { changeQuantity, basketLines, money, replaceLine } from '../src/menu.ts';
import { getMenu } from '../src/nifayyi-menu.ts';
import { getSelokaMenu } from '../src/seloka-menu.ts';

test('imported outlet menus are distinct and every photo exists', () => {
  // FE-109: SET JIMAT WESTERN (2 pax) replaced by the two current free-drink sets; 27 Nov 2026: three Matcha drinks added, SODA ESPRESSO (Kafe) and KEPAK AYAM GORENG WITH SAMBAL (Theater, two listings) dropped
  assert.equal(getMenu('nifayyi-warung').length, 144);
  assert.equal(getMenu('warung-theater').length, 184);
  assert.equal(getSelokaMenu('seloka-meru').length, 104);
  // Station 18 uses the same preorder items as Meru (user decision, 16 Nov 2026)
  assert.deepEqual(getSelokaMenu('seloka-station-18'), getSelokaMenu('seloka-meru'));
  assert.deepEqual(getMenu('unknown'), []);
  const items = [...['nifayyi-warung', 'warung-theater'].flatMap(outlet => getMenu(outlet)), ...getSelokaMenu('seloka-meru')];
  assert.equal(new Set(items.map(item => item.id)).size, items.length);
  for (const item of items) {
    assert.ok(item.name && item.category);
    assert.ok(item.code, `${item.id} has a Zeoniq code`);
    assert.ok(item.priceSen === null || Number.isSafeInteger(item.priceSen));
    // Dishes without a photo (Seloka for now) have image null
    if (item.image) assert.ok(existsSync(new URL(`../assets/nifayyi${item.image}`, import.meta.url)));
  }
  // Both SET JIMAT free-drink sets have their Odaring photo
  for (const code of ['KJDS01', 'KJDS01A']) assert.ok(getMenu('nifayyi-warung').find(item => item.code === code)?.image);
});

test('brands never share menus (user decision 16 Nov 2026)', () => {
  assert.deepEqual(getMenu('seloka-meru'), []);
  assert.deepEqual(getMenu('seloka-station-18'), []);
  assert.deepEqual(getSelokaMenu('nifayyi-warung'), []);
  assert.deepEqual(getSelokaMenu('warung-theater'), []);
  // Only seloka-menu.ts may load Seloka data, and no Nifayyi code imports it
  const src = new URL('../src/', import.meta.url);
  for (const file of readdirSync(src).filter(name => /\.(ts|tsx)$/.test(name) && name !== 'seloka-menu.ts')) {
    const text = readFileSync(new URL(file, src), 'utf8');
    assert.ok(!/(from|import)\s*\(?\s*['"][^'"]*seloka/.test(text), `${file} must not import Seloka menus`);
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
  assert.equal(money(100000), 'RM 1,000.00'); // FE-169: thousands separator, same format on room cards and review
  assert.equal(money(300000), 'RM 3,000.00');
});
test('unavailable or unpriced items cannot be added', () => {
  for (const item of [...getMenu('nifayyi-warung'), ...getMenu('warung-theater')].filter(item => !item.available || item.priceSen === null)) {
    assert.deepEqual(changeQuantity({}, item, 1), {});
    assert.deepEqual(basketLines([item], { [item.id]: 2 }), []);
  }
});

test('option-priced items show the lowest price, like Odaring "from RM" (FE-099)', async () => {
  const { fromPriceSen } = await import('../src/menu.ts');
  const tehO = getMenu('nifayyi-warung-kafe').find(item => item.name === 'TEH O') ?? getMenu('nifayyi-warung').find(item => item.name === 'TEH O');
  assert.ok(tehO, 'TEH O exists');
  assert.equal(fromPriceSen(tehO), 490);
});

test('a note to restaurant keeps its own basket line (FE-100)', async () => {
  const { changeQuantity, basketLines } = await import('../src/menu.ts');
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

test('FE-243: lines of the same dish sit together, in first-added order', () => {
  const menu = getMenu('warung-theater').filter(item => item.available && item.verified && item.priceSen !== null && !item.groups.length);
  const [a, b] = menu;
  let basket = changeQuantity({}, a, 1, {}, '');
  basket = changeQuantity(basket, b, 1, {}, '');
  basket = changeQuantity(basket, a, 1, {}, 'less spicy');
  const order = basketLines(menu, basket).map(line => `${line.item.id}/${line.note}`);
  assert.deepEqual(order, [`${a.id}/`, `${a.id}/less spicy`, `${b.id}/`]);
});

test('FE-258: updating a basket line keeps its place in the basket', () => {
  const menu = getMenu('warung-theater').filter(item => item.available && item.verified && item.priceSen !== null && !item.groups.length);
  const [a, b, c] = menu;
  let basket = changeQuantity({}, a, 1);
  basket = changeQuantity(basket, b, 2);
  basket = changeQuantity(basket, c, 1);
  const names = next => basketLines(menu, next).map(line => `${line.item.id}/${line.quantity}/${line.note}`);
  // a changed note makes a new line key; it still sits where the old line was
  const noted = replaceLine(basket, b, { choices: {}, quantity: 2, note: '' }, { choices: {}, quantity: 3, note: 'no ice' });
  assert.deepEqual(names(noted), [`${a.id}/1/`, `${b.id}/3/no ice`, `${c.id}/1/`]);
  // only the quantity changed: same key, same place
  assert.deepEqual(names(replaceLine(basket, a, { choices: {}, quantity: 1, note: '' }, { choices: {}, quantity: 4, note: '' })), [`${a.id}/4/`, `${b.id}/2/`, `${c.id}/1/`]);
  // a rejected new line leaves the basket unchanged
  assert.equal(replaceLine(basket, a, { choices: {}, quantity: 1, note: '' }, { choices: {}, quantity: 1.5, note: '' }), basket);
});
