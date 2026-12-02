// deno-lint-ignore-file no-explicit-any -- tests edit payloads freely to build bad requests
// Handler tests with a fake database: the 5.1 order, the 5.4 answers and S13 logging.
// The real database path is checked separately by the local end-to-end smoke test.
import assert from 'node:assert/strict';
import { loadConfig } from '../../_shared/submit-preorder/config.ts';
import { DbError } from '../../_shared/submit-preorder/db.ts';
import type { SubmitArgs, SubmitDb } from '../../_shared/submit-preorder/db.ts';
import { createHandler, MAIN_DINING_ROOM_IDS } from '../../_shared/submit-preorder/handler.ts';
import type { LogEntry } from '../../_shared/submit-preorder/log.ts';
import { CONTACT, NOW, realPayload, snapshotFor, theaterRoomPayload, theaterRoomSnapshot } from './fixtures.ts';
import { rooms as frontendRooms } from '@frontend/rooms.ts';

const ORIGIN = 'https://nifayyi.example';
const ENV: Record<string, string> = {
  NIFAYYI_ALLOWED_ORIGINS: ORIGIN,
  // A local-stack URL (the fake database never connects); QA-026-L1 ties CLIENT_IP_SOURCE=none to it.
  PREORDER_DB_URL: 'postgres://app_submitter:x@127.0.0.1:54322/postgres',
  RATE_LIMIT_HMAC_KEY: 'test-rate-limit-key-'.repeat(3),
  NIFAYYI_SST_RATE_BP: '600',
  NIFAYYI_SERVICE_CHARGE_RATE_BP: '600',
  CLIENT_IP_SOURCE: 'x-forwarded-for-rightmost',
  SUBMIT_THROTTLE_BURST: '20',
  SUBMIT_THROTTLE_REFILL_PER_MINUTE: '30',
  SUBMIT_LOOKUP_LIMIT_PER_IP: '60',
  SUBMIT_LOOKUP_WINDOW_SECONDS: '600',
  SUBMIT_LIMIT_PER_IP: '5',
  SUBMIT_IP_WINDOW_SECONDS: '600',
  SUBMIT_BRAND_ALERT_PER_HOUR: '200',
  SUBMIT_PHONE_LIMIT_PER_DAY: '3',
};

/** An in-memory stand-in for the four private.* functions. */
class FakeDb implements SubmitDb {
  counters = new Map<string, number>();
  saved = new Map<string, { hash: string; reference: string }>();
  submits: SubmitArgs[] = [];
  calls = 0;
  failWith: DbError | null = null;
  takenReferences = 0;
  snapshot = snapshotFor();

  hitRateLimits(buckets: string[], limits: number[]) {
    this.calls++;
    let limited = false;
    buckets.forEach((bucket, i) => {
      const count = (this.counters.get(bucket) ?? 0) + 1;
      this.counters.set(bucket, count);
      if (count > limits[i]) limited = true;
    });
    return Promise.resolve(limited);
  }
  findIdempotentReference(_brand: string, key: string, hash: string) {
    this.calls++;
    const row = this.saved.get(key);
    if (!row) return Promise.resolve(null);
    if (row.hash !== hash) return Promise.reject(new DbError('idempotency_key_reused', 'P0001', null));
    return Promise.resolve({ reference: row.reference });
  }
  roomSlugs: (string | null)[] = [];
  pricingSnapshot(_brand: string, outletSlug: string, _items: string[], roomSlug: string | null) {
    this.calls++;
    this.roomSlugs.push(roomSlug);
    if (outletSlug !== this.snapshot.outlet.slug) return Promise.resolve(null);
    // Like the database: the room comes back only when its slug was asked for.
    return Promise.resolve({ ...this.snapshot, room: this.snapshot.room?.slug === roomSlug ? this.snapshot.room : null });
  }
  submitPreorder(args: SubmitArgs) {
    this.calls++;
    this.submits.push(args);
    if (this.failWith) return Promise.reject(this.failWith);
    if (this.takenReferences > 0) {
      this.takenReferences--;
      return Promise.reject(new DbError('reference_taken', 'P0001', null));
    }
    this.saved.set(args.key, { hash: args.payloadSha256, reference: args.reference });
    return Promise.resolve({ reference: args.reference, isReplay: false });
  }
}

function setup(env: Record<string, string> = ENV, now: () => Date = () => NOW) {
  const db = new FakeDb();
  const logs: LogEntry[] = [];
  const handle = createHandler({
    brand: 'nifayyi',
    config: loadConfig('nifayyi', name => env[name]),
    getDb: () => db,
    log: entry => logs.push(entry),
    now,
  });
  return { db, logs, handle };
}

let ipCounter = 0;
function post(body: unknown, options: { key?: string | null; origin?: string | null; ip?: string; type?: string; raw?: BodyInit } = {}) {
  const headers = new Headers({ 'content-type': options.type ?? 'application/json' });
  if (options.origin !== null) headers.set('origin', options.origin ?? ORIGIN);
  if (options.key !== null) headers.set('idempotency-key', options.key ?? crypto.randomUUID());
  // A fresh IP per request unless a test wants the same one (the throttle is per IP).
  headers.set('x-forwarded-for', options.ip ?? `198.51.100.${++ipCounter % 250}`);
  return new Request('http://localhost/submit', { method: 'POST', headers, body: options.raw ?? JSON.stringify(body) });
}

Deno.test('handler: success returns only the reference (no booking link); the database gets server prices', async () => {
  const { db, handle } = setup();
  const payload = realPayload();
  const key = crypto.randomUUID();
  const response = await handle(post(payload, { key }));
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('access-control-allow-origin'), ORIGIN);
  assert.equal(response.headers.get('cache-control'), 'no-store');
  const body = await response.json();
  assert.match(body.reference, /^NF-[0-9A-HJKMNP-TV-Z]{8}$/);
  assert.deepEqual(Object.keys(body), ['reference'], 'no booking token or other field (user, 20 Nov 2026)');
  const args = db.submits[0];
  assert.equal(args.brand, 'nifayyi');
  assert.equal(args.priceVersion, 7);
  assert.match(args.phoneBucket, /^phone_day:[0-9a-f]{64}$/);
  const preorder = args.preorder as any;
  assert.equal(preorder.contact_phone, '+60123456789');
  assert.equal(preorder.total_sen, payload.totalSen);
  assert.equal(preorder.room_slug, null);
  assert.deepEqual(preorder.extras, []);
  assert.deepEqual(Object.keys(preorder.items[0]).sort(), ['choices', 'menu_item_slug', 'note', 'quantity', 'selection_summary', 'unit_price_sen']);
});

Deno.test('handler: replay of the same key and body returns the same reference, even after the clock and prices move', async () => {
  const { db, handle } = setup();
  const payload = realPayload();
  const key = crypto.randomUUID();
  const first = await (await handle(post(payload, { key }))).json();
  // A later menu import: prices change, so a NEW submission would get price_changed.
  db.snapshot = { ...db.snapshot, outlet: { ...db.snapshot.outlet, price_version: 8 }, items: [] };
  const again = await handle(post(payload, { key }));
  assert.equal(again.status, 200);
  assert.deepEqual(await again.json(), first);
  assert.equal(db.submits.length, 1, 'nothing new written');
});

Deno.test('handler: replay after a lead-time rollover (date now too early) still returns the original booking', async () => {
  const db = new FakeDb();
  let now = NOW;
  const handle = createHandler({ brand: 'nifayyi', config: loadConfig('nifayyi', n => ENV[n]), getDb: () => db, log: () => {}, now: () => now });
  const payload = realPayload({ date: '2026-11-08' });
  const key = crypto.randomUUID();
  const first = await (await handle(post(payload, { key }))).json();
  now = new Date('2026-11-07T00:00:00Z'); // 8 Nov is now only 1 day ahead (the minimum is 2)
  const again = await handle(post(payload, { key }));
  assert.equal(again.status, 200);
  assert.equal((await again.json()).reference, first.reference);
});

Deno.test('handler: same key, different body → 409 idempotency_key_reused', async () => {
  const { handle } = setup();
  const key = crypto.randomUUID();
  await handle(post(realPayload(), { key }));
  const changed = { ...realPayload(), notes: 'different' };
  const response = await handle(post(changed, { key }));
  assert.equal(response.status, 409);
  assert.deepEqual(await response.json(), { error: 'idempotency_key_reused' });
});

Deno.test('handler: tampered price → 409 price_changed, nothing saved, answer readable by the browser', async () => {
  const { db, handle } = setup();
  const payload = { ...realPayload(), totalSen: realPayload().totalSen - 1 };
  const response = await handle(post(payload));
  assert.equal(response.status, 409);
  assert.equal(response.headers.get('access-control-allow-origin'), ORIGIN);
  assert.deepEqual(await response.json(), { error: 'price_changed' });
  assert.equal(db.submits.length, 0);
});

Deno.test('handler: transport checks (405, 403, 415, 413, 422 key, 400 JSON) in the 5.1 order', async () => {
  const { db, handle } = setup();
  const status = async (request: Request) => (await handle(request)).status;
  assert.equal(await status(new Request('http://localhost', { method: 'GET', headers: { origin: ORIGIN } })), 405);
  assert.equal(await status(post(realPayload(), { origin: 'https://evil.example' })), 403);
  assert.equal(await status(post(realPayload(), { origin: null })), 403);
  assert.equal(await status(post(realPayload(), { type: 'text/plain' })), 415);
  assert.equal(await status(post(null, { raw: 'x'.repeat(64 * 1024 + 1) })), 413);
  const badKey = await handle(post(realPayload(), { key: 'not-a-uuid' }));
  assert.equal(badKey.status, 422);
  assert.deepEqual(await badKey.json(), { error: 'validation_failed', fields: [{ path: 'headers.idempotency-key', code: 'invalid' }] });
  assert.equal(await status(post(null, { key: null })), 422);
  assert.equal(db.calls, 0, 'no database call before the transport checks pass');
  const badJson = await handle(post(null, { raw: '{"outletId":' }));
  assert.equal(badJson.status, 400);
  assert.deepEqual(await badJson.json(), { error: 'invalid_json' });
});

Deno.test('handler: preflight answers only an allowed origin', async () => {
  const { handle } = setup();
  const good = await handle(new Request('http://localhost', { method: 'OPTIONS', headers: { origin: ORIGIN } }));
  assert.equal(good.status, 204);
  assert.equal(good.headers.get('access-control-allow-origin'), ORIGIN);
  assert.equal(good.headers.get('access-control-allow-headers'), 'content-type, idempotency-key');
  const bad = await handle(new Request('http://localhost', { method: 'OPTIONS', headers: { origin: 'https://evil.example' } }));
  assert.equal(bad.status, 403);
  assert.equal(bad.headers.get('access-control-allow-origin'), null);
});

Deno.test('handler: 6th rapid submission from one IP → 429 with Retry-After, readable by the browser', async () => {
  const { handle } = setup();
  const statuses: number[] = [];
  for (let i = 0; i < 6; i++) {
    const response = await handle(post({ ...realPayload(), totalSen: 1 }, { ip: '203.0.113.50' })); // 409s still count
    statuses.push(response.status);
    if (i === 5) {
      assert.ok(Number(response.headers.get('retry-after')) > 0);
      assert.equal(response.headers.get('access-control-allow-origin'), ORIGIN);
      assert.equal(response.headers.get('access-control-expose-headers'), 'Retry-After');
      assert.deepEqual(await response.json(), { error: 'rate_limited' });
    } else await response.body?.cancel();
  }
  assert.deepEqual(statuses, [409, 409, 409, 409, 409, 429]);
});

Deno.test('handler: a random-key flood from one IP is stopped by the in-memory throttle without database calls', async () => {
  const { db, handle } = setup();
  const statuses: number[] = [];
  for (let i = 0; i < 40; i++) statuses.push((await handle(post({}, { ip: '203.0.113.77' }))).status);
  const callsAfterBurst = db.calls;
  assert.ok(statuses.slice(20).every(s => s === 429), 'after the burst of 20 every request is throttled');
  for (let i = 0; i < 20; i++) await handle(post({}, { ip: '203.0.113.77' }));
  assert.equal(db.calls, callsAfterBurst, 'throttled requests never reach the database');
});

Deno.test('handler: without a usable client IP the IP limits still apply, through one shared bucket (security review M1)', async () => {
  const { db, logs, handle } = setup();
  const statuses: number[] = [];
  for (let i = 0; i < 6; i++) {
    // A left-hand entry a client could forge, then a rightmost entry that is not an IP.
    const response = await handle(post({ ...realPayload(), totalSen: 1 }, { ip: '203.0.113.5, not-an-ip' }));
    statuses.push(response.status);
    await response.body?.cancel();
  }
  assert.deepEqual(statuses, [409, 409, 409, 409, 409, 429], 'the 6th request without an IP is limited like any one IP');
  // Logged once per window, not once per request (QA-024-I1, QA-026-I2).
  assert.equal(logs.filter(entry => entry.code === 'client_ip_missing').length, 1);
  assert.ok(!JSON.stringify(logs).includes('203.0.113.5'));
  assert.ok(db.calls > 0);
  // The same when the IP source is switched off (allowed only with the local-only flag, QA-024-L1):
  // the shared throttle stops a random-key flood before the database.
  const off = setup({ ...ENV, CLIENT_IP_SOURCE: 'none', ALLOW_NO_CLIENT_IP: 'local' });
  for (let i = 0; i < 40; i++) await (await off.handle(post({}))).body?.cancel();
  const callsAfterBurst = off.db.calls;
  for (let i = 0; i < 10; i++) assert.equal((await off.handle(post({}))).status, 429);
  assert.equal(off.db.calls, callsAfterBurst);
});

Deno.test('handler: a body stream error answers 500 through the contract, with CORS (security review L3)', async () => {
  const { db, logs, handle } = setup();
  const body = new ReadableStream<Uint8Array>({ pull(controller) { controller.error(new Error('client went away')); } });
  const headers = new Headers({ 'content-type': 'application/json', origin: ORIGIN, 'idempotency-key': crypto.randomUUID() });
  const response = await handle(new Request('http://localhost/submit', { method: 'POST', headers, body }));
  assert.equal(response.status, 500);
  assert.equal(response.headers.get('access-control-allow-origin'), ORIGIN);
  assert.deepEqual(await response.json(), { error: 'server_error' });
  assert.equal(db.calls, 0);
  assert.equal(logs.at(-1)?.code, 'unexpected_error');
});

Deno.test('handler: CLIENT_IP_SOURCE=none is refused unless the local-only flag is set (QA-024-L1)', async () => {
  for (const flag of [undefined, '', 'true', 'yes']) {
    const env: Record<string, string> = { ...ENV, CLIENT_IP_SOURCE: 'none' };
    if (flag !== undefined) env.ALLOW_NO_CLIENT_IP = flag;
    const config = loadConfig('nifayyi', name => env[name]);
    assert.deepEqual(config.ok ? [] : config.problems, ['CLIENT_IP_SOURCE'], `flag ${flag}`);
  }
  const local: Record<string, string> = { ...ENV, CLIENT_IP_SOURCE: 'none', ALLOW_NO_CLIENT_IP: 'local' };
  assert.ok(loadConfig('nifayyi', name => local[name]).ok);
  // A real source never needs the flag.
  assert.ok(loadConfig('nifayyi', name => ENV[name]).ok);
  const { db, logs, handle } = setup({ ...ENV, CLIENT_IP_SOURCE: 'none' });
  const response = await handle(post(realPayload()));
  assert.equal(response.status, 500);
  assert.equal(db.calls, 0);
  assert.deepEqual(logs[0].config, ['CLIENT_IP_SOURCE']);
});

Deno.test('handler: missing client IPs keep a signal, one summary line per 10-minute window (QA-026-I2)', async () => {
  let clock = NOW.getTime();
  const { logs, handle } = setup(ENV, () => new Date(clock));
  const noIp = async () => (await handle(post({ ...realPayload(), totalSen: 1 }, { ip: 'not-an-ip' }))).body?.cancel();
  const missing = () => logs.filter(entry => entry.code === 'client_ip_missing');
  await noIp();
  assert.deepEqual(missing().map(entry => entry.count), [1], 'the first request is logged at once');
  for (let i = 0; i < 3; i++) await noIp();
  clock += 9 * 60 * 1000;
  await noIp();
  assert.equal(missing().length, 1, 'no new line inside the window');
  clock += 60 * 1000;
  await noIp();
  assert.deepEqual(missing().map(entry => entry.count), [1, 5], 'after the window: one line counting every request since the last');
  assert.ok(!JSON.stringify(logs).includes('not-an-ip'));
});

Deno.test('handler: CLIENT_IP_SOURCE=none is refused with a hosted database URL even with the flag (QA-026-L1)', () => {
  for (const url of [
    'postgres://app_submitter.abcdefghijklmnop:x@aws-0-ap-southeast-1.pooler.supabase.com:6543/postgres',
    'postgres://app_submitter:x@db.abcdefghijklmnop.supabase.co:5432/postgres?sslmode=disable',
    'not a url',
  ]) {
    const env: Record<string, string> = { ...ENV, PREORDER_DB_URL: url, CLIENT_IP_SOURCE: 'none', ALLOW_NO_CLIENT_IP: 'local' };
    const config = loadConfig('nifayyi', name => env[name]);
    assert.deepEqual(config.ok ? [] : config.problems, ['CLIENT_IP_SOURCE'], url);
  }
  // A hosted URL with a real IP source is fine.
  const hosted: Record<string, string> = { ...ENV, PREORDER_DB_URL: 'postgres://app_submitter:x@aws-0-ap-southeast-1.pooler.supabase.com:6543/postgres' };
  assert.ok(loadConfig('nifayyi', name => hosted[name]).ok);
});

const mainDining = (id: string) => ({ id, name: 'Main dining area', weekend: false, minSpendSen: 0, depositSen: 30000 });
/** The fake database answering as Warung Theater (an outlet with rooms), with the same dishes. */
const theaterSnapshot = () => {
  const snapshot = snapshotFor(undefined, true);
  return { ...snapshot, outlet: { ...snapshot.outlet, slug: 'warung-theater', name: 'Warung Theater @ Cathay' } };
};

Deno.test('handler: a main dining area booking is stored with no room at its own outlet (BE-021)', async () => {
  // Warung Theater: the main dining id satisfies "room required" and is saved with no room.
  const theater = setup();
  theater.db.snapshot = theaterSnapshot();
  const atTheater = await theater.handle(post({ ...realPayload(), outletId: 'warung-theater', room: mainDining('theater-main-dining') }));
  assert.equal(atTheater.status, 200);
  const saved = theater.db.submits[0].preorder as any;
  assert.equal(saved.outlet_slug, 'warung-theater');
  assert.equal(saved.room_slug, null, 'main dining is stored with no room, so the database confirms it at once (4.2)');
  assert.deepEqual(saved.extras, []);
  // Warung Kafe: its own main dining id is accepted the same way.
  const kafe = setup();
  const atKafe = await kafe.handle(post({ ...realPayload(), room: mainDining('kafe-main-dining') }));
  assert.equal(atKafe.status, 200);
  assert.equal((kafe.db.submits[0].preorder as any).room_slug, null);
  // Warung Kafe with no room at all still works (no room is required there).
  assert.equal((await kafe.handle(post({ ...realPayload(), room: null }))).status, 200);
});

Deno.test('handler: main dining ids only at their own outlet, never with extras (BE-021)', async () => {
  const { db, handle } = setup();
  // Another outlet's main dining id is not this outlet's main dining area: refused like an unknown room.
  const wrongOutlet = await handle(post({ ...realPayload(), room: mainDining('theater-main-dining') }));
  assert.equal(wrongOutlet.status, 422);
  assert.deepEqual(await wrongOutlet.json(), { error: 'validation_failed', fields: [{ path: 'room.id', code: 'room_unavailable' }] });
  db.snapshot = theaterSnapshot();
  const kafeIdAtTheater = await handle(post({ ...realPayload(), outletId: 'warung-theater', room: mainDining('kafe-main-dining') }));
  assert.equal(kafeIdAtTheater.status, 422);
  await kafeIdAtTheater.body?.cancel();
  // Extras (equipment or extra hours) are refused with the main dining area.
  for (const extra of [{ id: 'extra-hour', quantity: 1 }, { id: 'microphones', quantity: 1 }]) {
    const withExtras = await handle(post({ ...realPayload(), outletId: 'warung-theater', room: mainDining('theater-main-dining'), extras: [extra] }));
    assert.equal(withExtras.status, 422);
    assert.deepEqual(await withExtras.json(), { error: 'validation_failed', fields: [{ path: 'extras', code: 'not_allowed' }] });
  }
  assert.equal(db.submits.length, 0, 'nothing refused here reaches submit_preorder');
});

Deno.test('handler: an event room request with equipment and extra hours is priced and sent with its room (BE-036)', async () => {
  for (const room of ['theater-private-room', 'theater-dining-hall']) {
    const { db, handle } = setup();
    db.snapshot = theaterRoomSnapshot(room);
    // The website's own payload: microphones RM50 and 2 extra hours RM200, charges on food + extras.
    const payload = theaterRoomPayload(room, { av: 'microphones', extraHours: 2 });
    assert.equal(payload.extrasSen, 25000);
    const response = await handle(post(payload));
    assert.equal(response.status, 200, room);
    await response.body?.cancel();
    assert.deepEqual(db.roomSlugs, [room], 'the snapshot was asked for that room');
    const saved = db.submits[0].preorder as any;
    assert.equal(saved.room_slug, room);
    assert.deepEqual(saved.extras, [{ extra_slug: 'microphones', quantity: 1 }, { extra_slug: 'extra-hour', quantity: 2 }]);
    assert.equal(saved.total_sen, payload.totalSen, 'the server total matches the website total');
  }
});

Deno.test('handler: event room extras follow the room rules (BE-036)', async () => {
  const { db, handle } = setup();
  db.snapshot = theaterRoomSnapshot('theater-private-room');
  const base = theaterRoomPayload('theater-private-room');
  const cases: [unknown[], { path: string; code: string }][] = [
    [[{ id: 'microphones', quantity: 1 }, { id: 'projector', quantity: 1 }], { path: 'extras', code: 'one_equipment_only' }],
    [[{ id: 'extra-hour', quantity: 1 }, { id: 'extra-hour', quantity: 1 }], { path: 'extras[1].id', code: 'duplicate' }],
    [[{ id: 'extra-hour', quantity: 7 }], { path: 'extras[0].quantity', code: 'out_of_range' }],
    [[{ id: 'smoke-machine', quantity: 1 }], { path: 'extras[0].id', code: 'extra_unavailable' }],
  ];
  for (const [extras, field] of cases) {
    const response = await handle(post({ ...base, extras }));
    assert.equal(response.status, 422, JSON.stringify(extras));
    assert.deepEqual(await response.json(), { error: 'validation_failed', fields: [field] });
  }
  // Extras left out of the total: the server prices them, so the totals no longer match.
  const unpaid = await handle(post({ ...base, extras: [{ id: 'microphones', quantity: 1 }] }));
  assert.equal(unpaid.status, 409);
  assert.deepEqual(await unpaid.json(), { error: 'price_changed' });
  assert.equal(db.submits.length, 0);
});

Deno.test('handler: a room with no cleanup gap stays closed (409), an unknown room is refused (422) (BE-036)', async () => {
  const { db, handle } = setup();
  db.snapshot = theaterRoomSnapshot('theater-private-room', null);
  const closed = await handle(post(theaterRoomPayload('theater-private-room')));
  assert.equal(closed.status, 409);
  assert.deepEqual(await closed.json(), { error: 'room_booking_not_open' });
  db.snapshot = theaterRoomSnapshot('theater-private-room');
  const unknown = await handle(post({ ...theaterRoomPayload('theater-private-room'), room: { id: 'theater-rooftop' } }));
  assert.equal(unknown.status, 422);
  assert.deepEqual(await unknown.json(), { error: 'validation_failed', fields: [{ path: 'room.id', code: 'room_unavailable' }] });
  assert.equal(db.submits.length, 0);
});

Deno.test('handler: main dining ids are keyed by brand, so another brand inherits none (QA-026-I1)', () => {
  assert.deepEqual(MAIN_DINING_ROOM_IDS.nifayyi, { 'warung-theater': 'theater-main-dining', 'nifayyi-warung': 'kafe-main-dining' });
  // Session 21: Seloka has its own ids at its own outlets only; no outlet or id is shared between brands.
  assert.deepEqual(MAIN_DINING_ROOM_IDS.seloka, { 'seloka-meru': 'seloka-meru-main-dining', 'seloka-station-18': 'seloka-station-18-main-dining' });
  const nifayyi = Object.entries(MAIN_DINING_ROOM_IDS.nifayyi).flat();
  for (const value of Object.entries(MAIN_DINING_ROOM_IDS.seloka).flat()) assert.ok(!nifayyi.includes(value), value);
});

Deno.test('handler: main dining ids match the website room list (BE-025)', () => {
  // Every 'main' card on the website must map to no room at its own outlet, and nothing else may.
  const fromWebsite = Object.fromEntries(frontendRooms.filter((r) => r.kind === 'main').map((r) => [r.outletId, r.id]));
  assert.deepEqual({ ...MAIN_DINING_ROOM_IDS.nifayyi, ...MAIN_DINING_ROOM_IDS.seloka }, fromWebsite);
  for (const outlet of Object.keys(MAIN_DINING_ROOM_IDS.seloka)) assert.ok(outlet.startsWith('seloka-'), outlet);
  for (const outlet of Object.keys(MAIN_DINING_ROOM_IDS.nifayyi)) assert.ok(!outlet.startsWith('seloka-'), outlet);
});

Deno.test('handler: an empty basket is refused before the database write (BE-022, QA-023-M1)', async () => {
  const { db, handle } = setup();
  const response = await handle(post({ ...realPayload(), items: [], subtotalSen: 0, sstSen: 0, serviceChargeSen: 0, totalSen: 0 }));
  assert.equal(response.status, 422);
  assert.deepEqual(await response.json(), { error: 'validation_failed', fields: [{ path: 'items', code: 'required' }] });
  assert.equal(db.submits.length, 0);
});

Deno.test('handler: room required at an outlet with rooms (422), unknown outlet (422)', async () => {
  const { db, handle } = setup();
  db.snapshot = snapshotFor(undefined, true);
  const noRoom = await handle(post({ ...realPayload(), room: null }));
  assert.deepEqual(await noRoom.json(), { error: 'validation_failed', fields: [{ path: 'room', code: 'required' }] });
  const unknown = await handle(post({ ...realPayload(), room: null, outletId: 'no-such-outlet' }));
  assert.deepEqual(await unknown.json(), { error: 'validation_failed', fields: [{ path: 'outletId', code: 'outlet_unavailable' }] });
});

Deno.test('handler: reference_taken is retried with a fresh reference', async () => {
  const { db, handle } = setup();
  db.takenReferences = 2;
  const response = await handle(post(realPayload()));
  assert.equal(response.status, 200);
  assert.equal(db.submits.length, 3);
  assert.equal(new Set(db.submits.map(s => s.reference)).size, 3);
});

Deno.test('handler: database code words map to the 5.4 contract', async () => {
  const cases: [DbError, number, unknown][] = [
    [new DbError('price_changed', 'P0001', null), 409, { error: 'price_changed' }],
    [new DbError('rate_limited', 'P0001', null), 429, { error: 'rate_limited' }],
    [new DbError('item_unavailable', 'P0001', null), 422, { error: 'validation_failed', fields: [{ path: 'items', code: 'item_unavailable' }] }],
    [new DbError('below_min_spend', 'P0001', null), 422, { error: 'validation_failed', fields: [{ path: 'items', code: 'below_min_spend' }] }],
    [new DbError('outlet_unavailable', 'P0001', null), 422, { error: 'validation_failed', fields: [{ path: 'outletId', code: 'outlet_unavailable' }] }],
    [new DbError('room_booking_not_open', 'P0001', null), 409, { error: 'room_booking_not_open' }],
    [new DbError('validation_failed', '23514', 'preorders_notes_check'), 422, { error: 'validation_failed', fields: [{ path: 'body', code: 'invalid' }] }],
    [new DbError(null, '57014', null), 503, { error: 'server_error' }],
    [new DbError(null, '55P03', null), 503, { error: 'server_error' }],
    [new DbError(null, '40P01', null), 503, { error: 'server_error' }],
    // Security review I5: only connection problems without a SQLSTATE are transient (503); a driver
    // TypeError or a missing row is a bug (500).
    [new DbError(null, null, null, 'CONNECT_TIMEOUT'), 503, { error: 'server_error' }],
    [new DbError(null, null, null, 'ECONNREFUSED'), 503, { error: 'server_error' }],
    [new DbError(null, null, null, 'ECONNRESET'), 503, { error: 'server_error' }],
    [new DbError(null, null, null, 'EAI_AGAIN'), 503, { error: 'server_error' }],
    // Only the listed network codes (QA-024-I2): any other E... code is not an availability problem.
    [new DbError(null, null, null, 'ERR_INVALID_ARG_TYPE'), 500, { error: 'server_error' }],
    [new DbError(null, null, null, 'EINVAL'), 500, { error: 'server_error' }],
    [new DbError(null, null, null, 'CONNECTION_CLOSED'), 503, { error: 'server_error' }],
    [new DbError(null, null, null, 'TypeError'), 500, { error: 'server_error' }],
    [new DbError(null, null, null), 500, { error: 'server_error' }],
    [new DbError(null, '42501', null), 500, { error: 'server_error' }],
  ];
  for (const [error, status, body] of cases) {
    const { db, handle } = setup();
    db.failWith = error;
    const response = await handle(post(realPayload()));
    assert.equal(response.status, status, String(error.codeWord ?? error.sqlstate));
    assert.equal(response.headers.get('access-control-allow-origin'), ORIGIN);
    assert.deepEqual(await response.json(), body);
  }
});

Deno.test('handler: logs hold no name, phone, notes, IP or body (S13), even after a database error', async () => {
  const { db, logs, handle } = setup();
  const payload = realPayload();
  const ok = await (await handle(post(payload, { ip: '203.0.113.99' }))).json();
  db.failWith = new DbError('validation_failed', '23514', 'preorders_notes_check');
  await handle(post(payload, { ip: '203.0.113.99' }));
  const text = JSON.stringify(logs);
  for (const secret of [CONTACT.name.trim(), '+60123456789', '0123456789', CONTACT.notes, '203.0.113.99']) {
    assert.ok(!text.includes(secret), 'log contains personal data');
  }
  assert.ok(logs.some(entry => entry.code === 'db_validation_failed' && entry.constraint === 'preorders_notes_check'));
  assert.ok(logs.some(entry => entry.code === 'ok' && entry.reference === ok.reference && entry.outlet === 'nifayyi-warung'));
});

Deno.test('handler: missing configuration fails closed with 500 and no CORS headers', async () => {
  const { handle, logs } = setup({ ...ENV, NIFAYYI_SST_RATE_BP: '' });
  const response = await handle(post(realPayload()));
  assert.equal(response.status, 500);
  assert.equal(response.headers.get('access-control-allow-origin'), null);
  assert.deepEqual(logs[0].config, ['NIFAYYI_SST_RATE_BP']);
});


Deno.test('handler: room guest ranges are 5 either side of the usual range; elsewhere 15 at least (FE-347, BE-045)', async () => {
  const cases: [string | undefined, number, number, string | null][] = [
    ['theater-private-room', 10, 200, null], ['theater-private-room', 30, 200, null],
    ['theater-private-room', 9, 422, 'too_few'], ['theater-private-room', 31, 422, 'out_of_range'],
    ['theater-dining-hall', 35, 200, null], ['theater-dining-hall', 65, 200, null],
    ['theater-dining-hall', 34, 422, 'too_few'], ['theater-dining-hall', 66, 422, 'out_of_range'],
  ];
  for (const [room, guests, status, code] of cases) {
    const { db, handle } = setup();
    db.snapshot = theaterRoomSnapshot(room!);
    const payload = theaterRoomPayload(room!);
    payload.visit.guests = guests;
    const response = await handle(post(payload));
    assert.equal(response.status, status, `${room} ${guests}`);
    if (code) assert.deepEqual((await response.json()).fields, [{ path: 'visit.guests', code }]);
  }
  const { handle } = setup();
  const payload = realPayload();
  payload.visit.guests = 14;
  const response = await handle(post(payload));
  assert.equal(response.status, 422, 'main dining area with 14 guests');
  assert.deepEqual((await response.json()).fields, [{ path: 'visit.guests', code: 'too_few' }]);
});
