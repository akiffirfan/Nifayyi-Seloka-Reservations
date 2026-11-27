// deno-lint-ignore-file no-explicit-any -- tests edit payloads freely to build bad requests
// Unit tests for the pure modules: config, crypto, http helpers, throttle, validation, repricing.
// Run: deno test --config supabase/functions/submit-preorder-nifayyi/deno.json supabase/functions/tests/
import assert from 'node:assert/strict';
import { arrivalHours, lastArrivalByOutlet, chargesOn, earliestBookingDate, minDaysAhead, minGroupSize } from '@frontend/visit.ts';
import { loadConfig, parseOrigins } from '../../_shared/submit-preorder/config.ts';
import { bucketName, newReference, sha256Hex } from '../../_shared/submit-preorder/crypto.ts';
import { clientIp, corsHeaders, idempotencyKey, isJsonContentType, readCappedBody } from '../../_shared/submit-preorder/http.ts';
import { sslFor } from '../../_shared/submit-preorder/db.ts';
import { getMenu } from '@frontend/nifayyi-menu.ts';
import type { OptionGroup } from '@frontend/options.ts';
import { Throttle } from '../../_shared/submit-preorder/throttle.ts';
import {
  ARRIVAL_CLOSES, ARRIVAL_OPENS, LAST_ARRIVAL_BY_OUTLET, earliestVisitDate, MAX_CHOICE_COUNT, MIN_DAYS_AHEAD, MIN_GUESTS, validateRequest,
} from '../../_shared/submit-preorder/validate.ts';
import { chargeSen, reprice } from '../../_shared/submit-preorder/reprice.ts';
import { CONTACT, dishWithOptions, NOW, plainDish, realPayload, snapshotFor } from './fixtures.ts';

const rates = { sstRateBp: 600, serviceChargeRateBp: 600 };
const clone = <T>(value: T): T => structuredClone(value);
const codes = (result: ReturnType<typeof validateRequest>) => result.ok ? [] : result.fields.map(f => `${f.path}:${f.code}`);

// ---- config -------------------------------------------------------------------------------------
Deno.test('config: origins must be exact https origins (localhost may be http), never wildcards', () => {
  assert.deepEqual([...parseOrigins('https://a.example, http://localhost:5173')!], ['https://a.example', 'http://localhost:5173']);
  for (const bad of ['*', 'https://*.vercel.app', 'https://a.example/', 'http://a.example', 'https://a.example/path', '', 'nonsense']) {
    assert.equal(parseOrigins(bad), null, bad);
  }
});

Deno.test('config: missing or malformed values fail closed and name only the variables', () => {
  const result = loadConfig('nifayyi', () => undefined);
  assert.equal(result.ok, false);
  if (!result.ok) {
    assert.ok(result.problems.includes('PREORDER_DB_URL'));
    assert.ok(result.problems.includes('NIFAYYI_SST_RATE_BP'));
    assert.ok(result.problems.includes('SUBMIT_PHONE_LIMIT_PER_DAY'));
  }
});

// ---- crypto ------------------------------------------------------------------------------------
Deno.test('crypto: references are NF- plus 8 Crockford base32 characters', () => {
  const seen = new Set<string>();
  for (let i = 0; i < 500; i++) {
    const reference = newReference('NF');
    assert.match(reference, /^NF-[0-9A-HJKMNP-TV-Z]{8}$/); // the preorders_reference_check pattern
    seen.add(reference);
  }
  assert.ok(seen.size > 490, 'references are random');
});

Deno.test('crypto: sha256Hex gives 64 lowercase hex characters (the payload_sha256 check)', async () => {
  assert.equal(await sha256Hex('abc'), 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
});

Deno.test('crypto: rate-limit buckets never contain the raw value', async () => {
  const bucket = await bucketName('k'.repeat(40), 'phone_day', 'nifayyi:+60123456789');
  assert.match(bucket, /^phone_day:[0-9a-f]{64}$/);
  assert.ok(!bucket.includes('60123456789'));
});

// ---- http ---------------------------------------------------------------------------------------
Deno.test('http: CORS echoes only an allowed origin, never *, never credentials', () => {
  const allowed = new Set(['https://a.example']);
  const ok = corsHeaders('https://a.example', allowed);
  assert.equal(ok.get('access-control-allow-origin'), 'https://a.example');
  assert.equal(ok.get('vary'), 'Origin');
  assert.equal(ok.get('access-control-allow-credentials'), null);
  assert.equal(corsHeaders('https://evil.example', allowed).get('access-control-allow-origin'), null);
  assert.equal(corsHeaders(null, allowed).get('access-control-allow-origin'), null);
  // Security review L1: the browser may read Retry-After on a 429.
  assert.equal(ok.get('access-control-expose-headers'), 'Retry-After');
  assert.equal(corsHeaders('https://evil.example', allowed).get('access-control-expose-headers'), null);
});

Deno.test('db: TLS is required for every non-local database URL, whatever sslmode says (security review M2)', () => {
  // Local stack: no TLS (the local Postgres serves none).
  assert.equal(sslFor('postgres://app_submitter:x@db:5432/postgres'), false);
  assert.equal(sslFor('postgres://app_submitter:x@127.0.0.1:54322/postgres'), false);
  assert.equal(sslFor('postgres://app_submitter:x@localhost:54322/postgres'), false);
  // Hosted pooler: TLS even when the copied string has no sslmode or turns it off.
  const pooler = 'postgres://app_submitter.ref:x@aws-0-ap-southeast-1.pooler.supabase.com:6543/postgres';
  assert.equal(sslFor(pooler), 'require');
  assert.equal(sslFor(`${pooler}?sslmode=disable`), 'require');
  assert.equal(sslFor(`${pooler}?sslmode=prefer`), 'require');
  // A stronger mode in the URL is kept.
  assert.equal(sslFor(`${pooler}?sslmode=verify-full`), 'verify-full');
  // postgres.js has no verify-ca: a URL asking for a certificate check gets the full check (QA-024-I3).
  assert.equal(sslFor(`${pooler}?sslmode=verify-ca`), 'verify-full');
  assert.equal(sslFor('not a url'), 'require');
});

Deno.test('validate: the choice count cap never refuses a count the real menu allows (security review L2)', () => {
  let largest = 0;
  const walk = (groups: OptionGroup[]) => groups.forEach(group => {
    largest = Math.max(largest, group.maximum, group.minimum);
    group.options.forEach(option => { largest = Math.max(largest, option.maximum); walk(option.groups); });
  });
  for (const outlet of ['nifayyi-warung', 'warung-theater']) getMenu(outlet).forEach(item => walk(item.groups));
  assert.ok(largest > 0 && largest <= MAX_CHOICE_COUNT, `largest menu maximum ${largest} fits under ${MAX_CHOICE_COUNT}`);
});

Deno.test('http: content type, idempotency key and client IP rules', () => {
  assert.ok(isJsonContentType('application/json'));
  assert.ok(isJsonContentType('Application/JSON; charset=UTF-8'));
  assert.ok(!isJsonContentType('text/plain'));
  assert.ok(!isJsonContentType('application/json; charset=latin1'));
  assert.equal(idempotencyKey('0D6C1F8E-3B1A-4C2E-9F00-112233445566'), '0d6c1f8e-3b1a-4c2e-9f00-112233445566');
  assert.equal(idempotencyKey('not-a-uuid'), null);
  assert.equal(idempotencyKey(null), null);
  const headers = new Headers({ 'x-forwarded-for': '6.6.6.6, 203.0.113.9', 'cf-connecting-ip': '198.51.100.2' });
  assert.equal(clientIp(headers, 'x-forwarded-for-rightmost'), '203.0.113.9');
  assert.equal(clientIp(headers, 'cf-connecting-ip'), '198.51.100.2');
  assert.equal(clientIp(headers, 'none'), null);
  assert.equal(clientIp(new Headers({ 'x-forwarded-for': 'junk<script>' }), 'x-forwarded-for-rightmost'), null);
});

Deno.test('http: the body is capped while streaming, whatever Content-Length says', async () => {
  const big = new Request('http://x', { method: 'POST', body: new Uint8Array(64 * 1024 + 1), headers: { 'content-length': '10' } });
  assert.equal(await readCappedBody(big), null);
  const exact = new Request('http://x', { method: 'POST', body: new Uint8Array(64 * 1024) });
  assert.equal((await readCappedBody(exact))!.byteLength, 64 * 1024);
});

// ---- throttle ------------------------------------------------------------------------------------
Deno.test('throttle: burst then refill, per key, bounded memory', () => {
  const throttle = new Throttle({ burst: 3, refillPerMinute: 60, maxEntries: 2 });
  const t = 1_000_000;
  assert.deepEqual([1, 2, 3, 4].map(() => throttle.take('a', t)), [true, true, true, false]);
  assert.equal(throttle.take('b', t), true, 'other keys are independent');
  assert.equal(throttle.take('a', t + 1000), true, 'one token back after a second at 60/minute');
  throttle.take('c', t); // evicts the least recently used key
  assert.equal(throttle.take('b', t), true, 'an evicted key starts again with a full bucket');
});

// ---- validation ----------------------------------------------------------------------------------
Deno.test('validate: server rules equal the frontend constants (visit.ts)', () => {
  assert.equal(MIN_DAYS_AHEAD, minDaysAhead);
  assert.equal(MIN_GUESTS, minGroupSize);
  assert.equal(ARRIVAL_OPENS, arrivalHours.opens);
  assert.equal(ARRIVAL_CLOSES, arrivalHours.closes);
  assert.deepEqual(LAST_ARRIVAL_BY_OUTLET, lastArrivalByOutlet);
  for (const iso of ['2026-11-05T00:00:00Z', '2026-11-05T15:59:59Z', '2026-11-05T16:00:00Z', '2026-12-31T20:00:00Z']) {
    assert.equal(earliestVisitDate(new Date(iso)), earliestBookingDate(new Date(iso)), iso);
  }
});

Deno.test('validate: a real prepareRequest() payload is accepted and normalised', () => {
  const result = validateRequest(realPayload(), NOW);
  assert.ok(result.ok, JSON.stringify(codes(result)));
  if (!result.ok) return;
  assert.equal(result.value.contactName, CONTACT.name.trim());
  assert.equal(result.value.contactPhone, '+60123456789');
  assert.equal(result.value.items.length, 2);
  assert.equal(result.value.roomSlug, 'kafe-main-dining', 'the website always sends the main dining id; the handler maps it to no room');
});

Deno.test('validate: a real room payload with extras passes the allow-list (rooms are refused later)', () => {
  // The frontend's own extras live in rooms.ts; build a theater payload with a room and an extra hour.
  const payload = { ...realPayload(), outletId: 'warung-theater', room: { id: 'theater-private-room', name: 'Private Room', weekend: false, minSpendSen: 1, depositSen: 1 }, extras: [{ id: 'extra-hour', name: 'Extra hour', quantity: 1, totalSen: 10000 }] };
  const result = validateRequest(payload, NOW);
  assert.ok(result.ok, JSON.stringify(codes(result)));
  assert.equal(result.ok && result.value.roomSlug, 'theater-private-room');
});

Deno.test('validate: refusals named in BACKEND.md section 7 row 1d', () => {
  const base = realPayload();
  const cases: [string, (p: any) => void, string][] = [
    ['orderType (removed, FE-116)', p => { p.orderType = 'dine-in'; }, 'body:unknown_field'],
    ['unknown nested field', p => { p.visit.extra = 1; }, 'visit:unknown_field'],
    ['email in contact (S14)', p => { p.contact.email = 'a@b.c'; }, 'contact:unknown_field'],
    ['fewer than 2 days ahead', p => { p.visit.date = '2026-11-06'; }, 'visit.date:too_early'],
    ['not a real date', p => { p.visit.date = '2026-02-30'; }, 'visit.date:invalid'],
    ['11:10 PM', p => { p.visit.time = '23:10'; }, 'visit.time:out_of_range'],
    ['11:59 AM', p => { p.visit.time = '11:59'; }, 'visit.time:out_of_range'],
    ['14 guests', p => { p.visit.guests = 14; }, 'visit.guests:too_few'],
    ['guests as text', p => { p.visit.guests = '20'; }, 'visit.guests:invalid_type'],
    ['wrong time zone', p => { p.visit.timeZone = 'UTC'; }, 'visit.timeZone:invalid'],
    ['201-character item note', p => { p.items[0].note = 'x'.repeat(201); }, 'items[0].note:too_long'],
    ['blank item note', p => { p.items[0].note = '   '; }, 'items[0].note:required'],
    ['2,001-character notes', p => { p.notes = 'x'.repeat(2001); }, 'notes:too_long'],
    ['121-character name', p => { p.contact.name = 'x'.repeat(121); }, 'contact.name:too_long'],
    ['NUL in the name', p => { p.contact.name = 'Te\u0000st'; }, 'contact.name:invalid_character'],
    ['NUL in an ignored field', p => { p.items[0].name = 'Dish\u0000'; }, 'body:invalid_character'],
    ['control character in notes', p => { p.notes = 'a\u0007b'; }, 'notes:invalid_character'],
    ['lone surrogate in the name', p => { p.contact.name = 'Test \uD800'; }, 'contact.name:invalid_character'],
    ['lone surrogate in an ignored field', p => { p.items[0].selectionSummary = ['\uDC00']; }, 'body:invalid_character'],
    ['invalid phone', p => { p.contact.phone = '123'; }, 'contact.phone:invalid'],
    ['phone with letters', p => { p.contact.phone = '012345678x'; }, 'contact.phone:invalid'],
    ['no items', p => { p.items = []; }, 'items:required'],
    ['101 items', p => { p.items = Array(101).fill(p.items[0]); }, 'items:too_many'],
    ['quantity 0', p => { p.items[0].quantity = 0; }, 'items[0].quantity:out_of_range'],
    ['quantity 1000', p => { p.items[0].quantity = 1000; }, 'items[0].quantity:out_of_range'],
    ['quantity 1.5', p => { p.items[0].quantity = 1.5; }, 'items[0].quantity:out_of_range'],
    ['bad choice key', p => { p.items[0].choices = { 'x/y': 1 }; }, 'items[0].choices:choice_invalid'],
    ['negative choice', p => { p.items[0].choices = { 'g0/o0': -1 }; }, 'items[0].choices:choice_invalid'],
    ['choice count 100 (security review L2)', p => { p.items[0].choices = { 'g0/o0': 100 }; }, 'items[0].choices:out_of_range'],
    ['huge choice count', p => { p.items[0].choices = { 'g0/o0': Number.MAX_SAFE_INTEGER }; }, 'items[0].choices:out_of_range'],
    ['selectionSummary not strings', p => { p.items[0].selectionSummary = [{ a: 1 }]; }, 'items[0].selectionSummary:invalid_type'],
    ['extras without a room', p => { p.room = null; p.extras = [{ id: 'extra-hour', quantity: 1 }]; }, 'extras:needs_room'],
    ['currency', p => { p.currency = 'USD'; }, 'currency:invalid'],
    ['total as text', p => { p.totalSen = '100'; }, 'totalSen:invalid_type'],
    ['missing contact', p => { delete p.contact; }, 'body.contact:required'],
  ];
  for (const [name, change, expected] of cases) {
    const payload = clone(base);
    change(payload);
    assert.ok(codes(validateRequest(payload, NOW)).includes(expected), `${name}: got ${codes(validateRequest(payload, NOW))}`);
  }
  assert.deepEqual(codes(validateRequest([], NOW)), ['body:invalid_type']);
});

Deno.test('validate: error answers never echo submitted values', () => {
  const payload: any = clone(realPayload());
  payload['secret-looking-key'] = 1;
  payload.contact.name = 'x'.repeat(121) + 'NAME';
  const text = JSON.stringify(validateRequest(payload, NOW));
  assert.ok(!text.includes('secret-looking-key') && !text.includes('NAME'));
});

// ---- repricing ------------------------------------------------------------------------------------
Deno.test('reprice: section 3 rounding equals the frontend chargesOn for 0..2,000,000 sen', () => {
  for (let sen = 0; sen <= 2_000_000; sen += 7) {
    const front = chargesOn(sen);
    assert.equal(chargeSen(sen, 600), front.sstSen, String(sen));
  }
  for (const sen of [0, 8, 9, 25, 75, 125, 1_999_999, 2_000_000]) assert.equal(chargeSen(sen, 600), chargesOn(sen).sstSen);
});

Deno.test('reprice: the server total equals the real frontend total (charges on subtotal + extras)', () => {
  const payload = realPayload();
  const checked = validateRequest(payload, NOW);
  assert.ok(checked.ok);
  if (!checked.ok) return;
  const priced = reprice(checked.value.items, snapshotFor(), rates);
  assert.ok(priced.ok);
  if (!priced.ok) return;
  assert.equal(priced.value.subtotalSen, payload.subtotalSen);
  assert.equal(priced.value.sstSen, payload.sstSen);
  assert.equal(priced.value.serviceChargeSen, payload.serviceChargeSen);
  assert.equal(priced.value.totalSen, payload.totalSen);
});

Deno.test('reprice: stored names and summaries are server-made; tampered selectionSummary/name are ignored', () => {
  const payload: any = clone(realPayload());
  payload.items[0].selectionSummary = ['FREE LOBSTER'];
  payload.items[0].name = 'Something else';
  payload.items[0].unitPriceSen = 1;
  const checked = validateRequest(payload, NOW);
  assert.ok(checked.ok);
  if (!checked.ok) return;
  const priced = reprice(checked.value.items, snapshotFor(), rates);
  assert.ok(priced.ok);
  if (!priced.ok) return;
  assert.ok(!JSON.stringify(priced.value).includes('FREE LOBSTER'));
  assert.ok(!JSON.stringify(priced.value).includes('Something else'));
  assert.equal(priced.value.totalSen, realPayload().totalSen, 'client unit price is not used');
});

Deno.test('reprice: option ids, nesting and min/max are checked by evaluateChoices', () => {
  const group = dishWithOptions.groups[0];
  const snapshot = snapshotFor();
  const line = (choices: Record<string, number>) => [{ itemSlug: dishWithOptions.id, quantity: 1, choices, note: null }];
  const result = (choices: Record<string, number>) => {
    const r = reprice(line(choices), snapshot, rates);
    return r.ok ? 'ok' : r.fields.map(f => f.code).join();
  };
  assert.equal(result({ 'g0/o999': 1 }), 'choice_invalid', 'option that does not exist');
  assert.equal(result({ 'g9/o0': 1 }), 'choice_invalid', 'group that does not exist');
  assert.equal(result({}), group.minimum > 0 ? 'choice_invalid' : 'ok', 'minimum');
  assert.equal(result({ 'g0/o0': (group.maximum || 50) + 1 }), 'choice_invalid', 'maximum');
  assert.equal(result({ 'g0/o0/g7/o7': 1 }), 'choice_invalid', 'nested key under an unchosen or unknown option');
  // A dish with no options cannot carry any choice at all.
  const plain = reprice([{ itemSlug: plainDish.id, quantity: 1, choices: { 'g0/o0': 1 }, note: null }], snapshot, rates);
  assert.equal(plain.ok, false);
});

Deno.test('reprice: a cheap option id cannot be bought at the price of a different option', () => {
  // Make a two-option group where o0 is cheap and o1 expensive; choosing o1 must cost o1's price,
  // whatever unitPriceSen the browser claims.
  const options = [0, 1].map(i => ({ code: `X${i}`, name: `Option ${i}`, description: '', priceSen: i ? 5000 : 0, available: true, maximum: 1, image: null, groups: [] }));
  const snapshot = { ...snapshotFor([]), items: [{ slug: 'test-dish', name: 'Test', zeoniq_code: null, price_sen: 1000, option_groups: [{ title: 'Pick', minimum: 1, maximum: 1, options }] }] };
  const priced = reprice([{ itemSlug: 'test-dish', quantity: 2, choices: { 'g0/o1': 1 }, note: null }], snapshot, rates);
  assert.ok(priced.ok);
  if (priced.ok) assert.equal(priced.value.lines[0].unit_price_sen, 6000);
});

Deno.test('reprice: unknown or unorderable dish → item_unavailable; quantity × price overflow → 422, not a crash', () => {
  const snapshot = snapshotFor();
  const unknown = reprice([{ itemSlug: 'no-such-dish', quantity: 1, choices: {}, note: null }], snapshot, rates);
  assert.deepEqual(unknown.ok ? [] : unknown.fields, [{ path: 'items[0].itemId', code: 'item_unavailable' }]);
  const huge = { ...snapshot, items: [{ slug: 'big', name: 'Big', zeoniq_code: null, price_sen: 2_000_000_000, option_groups: [] }] };
  const overflow = reprice([{ itemSlug: 'big', quantity: 999, choices: {}, note: null }], huge, rates);
  assert.deepEqual(overflow.ok ? [] : overflow.fields, [{ path: 'items[0].quantity', code: 'out_of_range' }]);
  const many = { ...snapshot, items: [{ slug: 'big', name: 'Big', zeoniq_code: null, price_sen: 90_000_000, option_groups: [] }] };
  const total = reprice([{ itemSlug: 'big', quantity: 1, choices: {}, note: null }], many, rates);
  assert.deepEqual(total.ok ? [] : total.fields, [{ path: 'totalSen', code: 'out_of_range' }], 'charges push the total over RM 1,000,000');
});

Deno.test('validate: Seloka arrivals stop at 10:00 PM, other outlets keep 11:00 PM (user, 27 Nov 2026)', () => {
  const at = (outletId: string, time: string) => {
    const payload = { ...realPayload(), outletId };
    payload.visit.time = time;
    const result = validateRequest(payload, NOW);
    return result.ok ? 'ok' : codes(result).join(',');
  };
  for (const outlet of ['seloka-meru', 'seloka-station-18']) {
    assert.equal(at(outlet, '22:00'), 'ok');
    assert.equal(at(outlet, '22:01'), 'visit.time:out_of_range');
  }
  assert.equal(at('nifayyi-warung', '23:00'), 'ok');
  // A slug that is an Object.prototype name gets the normal hours, not a prototype value.
  assert.equal(at('constructor', '23:00'), 'ok');
  assert.equal(at('constructor', '23:01'), 'visit.time:out_of_range');
});
