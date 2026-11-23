import test from 'node:test';
import assert from 'node:assert/strict';
import { changeQuantity, basketLines } from '../src/menu.ts';
import { getMenu } from '../src/nifayyi-menu.ts';
import { getSelokaMenu } from '../src/seloka-menu.ts';
import { initialChoices, evaluateChoices, setOption, isQuantityOnly } from '../src/options.ts';

test('Theater Dulang source includes fixed dishes and required glass quantity', () => {
  const item = getMenu('warung-theater').find(item => item.name === 'DULANG RIUH AYAM (3-4 pax)');
  assert.equal(item.priceSen, 10355);
  assert.equal(item.groups.length, 3);
  const defaults = initialChoices(item.groups, '', true);
  const result = evaluateChoices(item.groups, defaults);
  assert.deepEqual(result.errors, []);
  assert.ok(result.summary.some(text => text.includes('DULANG BRIYANI AYAM')));
  assert.ok(result.summary.some(text => text.includes('GLASS')));
  assert.equal(result.priceSen, 0);
  const withoutGlass = { ...defaults }; delete withoutGlass['g2/o0/g0/o0'];
  assert.ok(evaluateChoices(item.groups, withoutGlass).errors.length);
  assert.deepEqual(changeQuantity({}, item, 1, withoutGlass), {});
  const lines = basketLines(getMenu('warung-theater'), changeQuantity({}, item, 2, defaults));
  assert.equal(lines[0].totalSen, 20710);
});

test('different nested customisations remain separate and equivalent selections merge', () => {
  const menu = getMenu('warung-theater');
  const item = menu.find(item => item.name === 'DULANG RIUH AYAM (3-4 pax)');
  const one = initialChoices(item.groups, '', true);
  const two = { ...one, 'g2/o0/g0/o0': 2 };
  let basket = changeQuantity({}, item, 1, one);
  basket = changeQuantity(basket, item, 1, two);
  basket = changeQuantity(basket, item, 2, { ...one });
  const lines = basketLines(menu, basket);
  assert.equal(lines.length, 2);
  assert.equal(lines[0].quantity, 3);
  assert.equal(lines[1].quantity, 1);
  basket = changeQuantity(basket, item, -3, one);
  assert.equal(basketLines(menu, basket).length, 1);
  assert.deepEqual(basketLines(getMenu('nifayyi-warung'), basket), []);
});

test('required, maximum, inactive nested choices and add-on arithmetic are enforced', () => {
  const option = (name, priceSen, groups = []) => ({ code: name, name, description: '', priceSen, groups, maximum: 1, available: true, image: null });
  const groups = [{ title: 'Meal', minimum: 1, maximum: 1, options: [option('A', 150, [{ title: 'Extra', minimum: 0, maximum: 1, options: [option('Sauce', 25)] }]), option('B', 200)] }];
  assert.ok(evaluateChoices(groups, {}).errors.length);
  let choices = setOption(groups, {}, '', 0, 0, 1);
  choices['g0/o0/g0/o0'] = 1;
  assert.equal(evaluateChoices(groups, choices).priceSen, 175);
  choices = setOption(groups, choices, '', 0, 1, 1);
  assert.deepEqual(choices, { 'g0/o1': 1 });
  assert.equal(evaluateChoices(groups, { ...choices, 'g0/o0/g0/o0': 1 }).priceSen, 200);
  assert.ok(evaluateChoices(groups, { 'g0/o0': 1, 'g0/o1': 1 }).errors.length);
  assert.ok(evaluateChoices(groups, { 'g0/o1': 1.5 }).errors.length);
});

test('unmatched source item cannot bypass configuration verification', () => {
  // No real menu has an unverified item now (Station 18 uses Meru's menu), so mark a copy unverified
  const item = { ...getSelokaMenu('seloka-meru').find(item => item.verified && item.available && item.priceSen !== null), verified: false };
  assert.deepEqual(changeQuantity({}, item, 1), {});
});

test('Warung Kafe has its own fixed set definitions and nested count limits', () => {
  const menu = getMenu('nifayyi-warung');
  const item = menu.find(item => item.name === 'SET EMPAT SEKAWAN');
  assert.equal(item.groups.length, 5);
  const choices = initialChoices(item.groups, '', true);
  assert.deepEqual(evaluateChoices(item.groups, choices).errors, []);
  const basket = changeQuantity({}, item, 1, choices);
  assert.equal(basketLines(menu, basket).length, 1);
  assert.deepEqual(basketLines(getMenu('warung-theater'), basket), []);
  const theater = getMenu('warung-theater').find(item => item.name === 'DULANG RIUH AYAM (3-4 pax)');
  const invalid = { ...initialChoices(theater.groups, '', true), 'g2/o0/g0/o0': 7 };
  assert.ok(evaluateChoices(theater.groups, invalid).errors.length);
  assert.deepEqual(changeQuantity({}, theater, 1, invalid), {});
});

test('family feast preserves two included jugs as one required choice', () => {
  const item = getMenu('warung-theater').find(item => item.name === 'THEATER FAMILY FEAST (8-10 pax)');
  const choices = initialChoices(item.groups, '', true);
  const evaluated = evaluateChoices(item.groups, choices);
  assert.ok(evaluated.errors.every(error => error.startsWith('BRIYANI OPTION:')));
  assert.ok(evaluated.summary.some(line => line.startsWith('2 × NIFAYYI MILK TEA')));
});

test('only glass-quantity groups get the − 1 + counter; add-on lists stay tick boxes (FE-193)', () => {
  const counted = new Set();
  const walk = groups => { for (const group of groups) { if (isQuantityOnly(group)) counted.add(`${group.title} / ${group.options[0].name}`); for (const option of group.options) walk(option.groups); } };
  for (const item of [...getMenu('nifayyi-warung'), ...getMenu('warung-theater'), ...getSelokaMenu('seloka-meru')]) walk(item.groups);
  assert.deepEqual([...counted].sort(), [
    'EVIAN (330ML) Glass / SHARING GLASS', 'EVIAN (750ML) Glass / SHARING GLASS',
    'Evian  Glass (330ML) / GLASS', 'QUANTITY OF SHARING GLASS / GLASS',
    'SATAY OPTION / NASI HIMPIT', // Seloka satay: RM1 each, up to 10
  ]);
});

test('basket rows: direct choices at depth 0, set-item choices nested, per-piece price kept (FE-197)', () => {
  const opt = (name, priceSen, groups = []) => ({ code: name, name, description: '', priceSen, available: true, maximum: 0, image: null, groups });
  const groups = [{ title: 'SET', minimum: 1, maximum: 1, options: [opt('NASI BRIYANI', 2690, [
    { title: 'Add On', minimum: 0, maximum: 0, options: [opt('+ KUAH', 200)] },
  ])] }];
  const result = evaluateChoices(groups, { 'g0/o0': 1, 'g0/o0/g0/o0': 4 });
  assert.deepEqual(result.parts, [
    { depth: 0, count: 1, name: 'NASI BRIYANI', priceSen: 2690 },
    { depth: 1, count: 4, name: '+ KUAH', priceSen: 200 },
  ]);
  assert.deepEqual(result.summary, ['NASI BRIYANI', '  4 × + KUAH']); // text sent to staff is unchanged
});

test('FE-254: sharing glasses start at 0 for the customer and block Add until chosen', () => {
  const item = getMenu('warung-theater').find(entry => /DULANG RIUH AYAM/.test(entry.name));
  const choices = initialChoices(item.groups);
  const errors = evaluateChoices(item.groups, choices).errors;
  assert.ok(errors.some(error => /SHARING GLASS/.test(error)), 'the glass count is required and starts empty');
  assert.deepEqual(evaluateChoices(item.groups, initialChoices(item.groups, '', true)).errors, []);
});
