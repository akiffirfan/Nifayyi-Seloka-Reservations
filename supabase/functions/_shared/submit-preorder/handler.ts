// The submit handler shared by every brand's function (BACKEND.md 2.4, 5.1). Each brand's
// index.ts fixes the brand in code; the brand is never read from the request.
//
// Steps, in the order 5.1 requires:
//   1. CORS and transport: preflight, 405, 403, 415, 64 KB streamed body (413), Idempotency-Key (422)
//   2. Cheap in-memory throttle, database `lookup` bucket, then the idempotent replay
//   3. IP bucket (blocks) and brand bucket (alerts only)
//   4. JSON.parse and allow-list validation
//   5. Trusted data from private.pricing_snapshot
//   6. Reprice with the frontend's evaluateChoices and the section 3 rounding
//   7. Compare totals (409 price_changed)
//   8. Reference, phone bucket, then private.submit_preorder (one transaction)
//   9. 200 { reference } only after the commit (no booking link: user, 20 Nov 2026)
import type { ConfigResult, SubmitConfig } from './config.ts';
import { bucketName, newReference, sha256Hex } from './crypto.ts';
import { DbError } from './db.ts';
import type { SubmitDb } from './db.ts';
import { clientIp, corsHeaders, idempotencyKey, isJsonContentType, json, readCappedBody, UNKNOWN_CLIENT_IP } from './http.ts';
import type { LogEntry, Logger } from './log.ts';
import { priceExtras, reprice } from './reprice.ts';
import { Throttle } from './throttle.ts';
import { MIN_GUESTS, ROOM_GUEST_MARGIN, validateRequest } from './validate.ts';
import type { FieldError } from './validate.ts';

export interface HandlerDeps {
  brand: SubmitConfig['brand'];
  config: ConfigResult;
  /** Opens (once) and returns the database client; only called after the transport checks. */
  getDb: () => SubmitDb;
  log: Logger;
  now?: () => Date;
}

/** Reference clashes are rare (40 random bits); a few fresh attempts are plenty (4.2). */
const REFERENCE_ATTEMPTS = 3;
// Rate-limit windows start at 2000-01-01 UTC (date_bin in hit_rate_limits); Malaysia is UTC+8 all
// year (no daylight saving), which the phone's daily window uses.
const WINDOW_ORIGIN_SECONDS = Date.UTC(2000, 0, 1) / 1000;
const MALAYSIA_OFFSET_SECONDS = 8 * 3600;
// SQLSTATEs that mean "try again later" rather than a bug: query cancelled by statement_timeout,
// lock timeout, deadlock (security review I3), too many connections, connection failures, and the server shutting down.
const TRANSIENT = /^(57014|55P03|40P01|53300|08...|57P0.)$/;
// Driver errors without a SQLSTATE that also mean "try again later": postgres.js connection codes,
// the Node-style network codes listed one by one (QA-024-I2) and Deno's network error classes.
// Anything else without a SQLSTATE (a TypeError, a missing row) is a bug in this code and answers
// 500, so it is not hidden as an availability problem (security review I5).
const TRANSIENT_DRIVER = new Set([
  'CONNECT_TIMEOUT', 'CONNECTION_CLOSED', 'CONNECTION_ENDED', 'CONNECTION_DESTROYED',
  'ECONNREFUSED', 'ECONNRESET', 'ECONNABORTED', 'ETIMEDOUT', 'ENOTFOUND', 'EAI_AGAIN', 'EPIPE', 'EHOSTUNREACH', 'ENETUNREACH',
  'ConnectionRefused', 'ConnectionReset', 'ConnectionAborted', 'NotConnected', 'TimedOut', 'BrokenPipe',
]);
// The main dining area is not a room (user, 23 Nov 2026; BACKEND.md 4.1): the website sends one of
// these ids as `room.id` for every main dining booking, and the booking is stored with no room, so
// it arrives pending until staff give it a section and confirm it (BE-029, user 25 Nov 2026; was confirmed at once). Each id is accepted only at its own outlet of its own brand: the map
// is keyed by brand, then outlet, so another brand's function never inherits these ids (QA-026-I1).
// The values repeat the website's rooms.ts (which the function must not import, 5.1).
export const MAIN_DINING_ROOM_IDS: Readonly<Record<SubmitConfig['brand'], Readonly<Record<string, string>>>> = {
  nifayyi: {
    'warung-theater': 'theater-main-dining',
    'nifayyi-warung': 'kafe-main-dining',
  },
  // Seloka (user, 27 Nov 2026): main dining area only at both outlets, like Warung Kafe.
  seloka: {
    'seloka-meru': 'seloka-meru-main-dining',
    'seloka-station-18': 'seloka-station-18-main-dining',
  },
};
// Requests without a usable client IP: the first is logged at once, then at most one line per window
// with how many arrived since the last line, so a hosted misconfiguration stays visible without one
// log line per request (QA-024-I1, QA-026-I2).
const MISSING_IP_LOG_WINDOW_MS = 10 * 60 * 1000;

const secondsLeftInWindow = (now: Date, windowSeconds: number) =>
  windowSeconds - (Math.floor(now.getTime() / 1000 - WINDOW_ORIGIN_SECONDS) % windowSeconds);
const secondsToMalaysiaMidnight = (now: Date) =>
  86400 - ((Math.floor(now.getTime() / 1000) + MALAYSIA_OFFSET_SECONDS) % 86400);

export function createHandler(deps: HandlerDeps): (request: Request) => Promise<Response> {
  const { brand, log } = deps;
  const now = deps.now ?? (() => new Date());
  // `client_ip_missing` is counted per isolate and logged at most once per window, not per request,
  // so a flood without an IP cannot fill the logs but the signal does not stop after the first line.
  let missingIpCount = 0;
  let missingIpLoggedAt: number | null = null;
  const throttle = deps.config.ok
    ? new Throttle({ burst: deps.config.config.limits.throttleBurst, refillPerMinute: deps.config.config.limits.throttleRefillPerMinute })
    : null;

  return async function handle(request: Request): Promise<Response> {
    const startedAt = performance.now();
    const elapsed = () => Math.round(performance.now() - startedAt);

    // Fail closed when configuration is missing: no CORS headers (no origin list to trust).
    if (!deps.config.ok) {
      log({ code: 'config_invalid', brand, ms: elapsed(), config: deps.config.problems });
      return json(500, { error: 'server_error' }, new Headers({ Vary: 'Origin' }));
    }
    const config = deps.config.config;
    const origin = request.headers.get('origin');
    const isAllowedOrigin = origin !== null && config.allowedOrigins.has(origin);
    // Every answer, errors included, carries the CORS headers for an allowed origin, so the
    // browser can read a 409 or 429 instead of seeing a network error (5.4, SEC-PLAN-15).
    const cors = corsHeaders(origin, config.allowedOrigins);

    const answer = (status: number, body: unknown, entry: Omit<LogEntry, 'brand' | 'ms'>, headers: Record<string, string> = {}) => {
      log({ brand, ms: elapsed(), ...entry });
      return json(status, body, cors, headers);
    };
    const invalid = (fields: FieldError[], outlet?: string) =>
      answer(422, { error: 'validation_failed', fields }, { code: 'validation_failed', outlet });
    const limited = (retryAfterSeconds: number, outlet?: string) =>
      answer(429, { error: 'rate_limited' }, { code: 'rate_limited', outlet }, { 'Retry-After': String(retryAfterSeconds) });

    // ---- 1. CORS and transport -------------------------------------------------------------
    if (request.method === 'OPTIONS') {
      if (!isAllowedOrigin) return answer(403, { error: 'origin_not_allowed' }, { code: 'origin_not_allowed' });
      return new Response(null, { status: 204, headers: cors });
    }
    if (request.method !== 'POST') {
      return answer(405, { error: 'method_not_allowed' }, { code: 'method_not_allowed' }, { Allow: 'POST, OPTIONS' });
    }
    if (!isAllowedOrigin) return answer(403, { error: 'origin_not_allowed' }, { code: 'origin_not_allowed' });
    if (!isJsonContentType(request.headers.get('content-type'))) {
      return answer(415, { error: 'unsupported_media_type' }, { code: 'unsupported_media_type' });
    }

    let outlet: string | undefined;
    // Everything from the body read onwards is inside this try: a client abort or stream error
    // while reading answers 500 through the same contract (CORS, fixed code word) instead of
    // escaping to Deno.serve's default error page and console.error (security review L3).
    try {
      const raw = await readCappedBody(request);
      if (!raw) return answer(413, { error: 'payload_too_large' }, { code: 'payload_too_large' });
      const key = idempotencyKey(request.headers.get('idempotency-key'));
      if (!key) return invalid([{ path: 'headers.idempotency-key', code: 'invalid' }]);
      // The hash is over the exact bytes received, so any change to the body is a different payload.
      const payloadSha256 = await sha256Hex(raw);

      // ---- 2. Throttle, lookup bucket, replay ------------------------------------------------
      const { limits } = config;
      // No usable client IP: every such request shares ONE fallback key for the throttle and both
      // IP buckets, so the IP limits still apply instead of being skipped (security review M1).
      let ip = clientIp(request.headers, config.clientIpSource);
      if (!ip) {
        missingIpCount++;
        const nowMs = now().getTime();
        if (missingIpLoggedAt === null || nowMs - missingIpLoggedAt >= MISSING_IP_LOG_WINDOW_MS) {
          log({ code: 'client_ip_missing', brand, ms: elapsed(), count: missingIpCount });
          missingIpCount = 0;
          missingIpLoggedAt = nowMs;
        }
        ip = UNKNOWN_CLIENT_IP;
      }
      if (!throttle!.take(ip)) return limited(Math.ceil(60 / limits.throttleRefillPerMinute));

      const db = deps.getDb();
      const bucket = (kind: string, value: string) => bucketName(config.rateLimitHmacKey, kind, `${brand}:${value}`);

      if (await db.hitRateLimits([await bucket('lookup_ip', ip)], [limits.lookupPerIp], limits.lookupWindowSeconds)) {
        return limited(secondsLeftInWindow(now(), limits.lookupWindowSeconds));
      }
      // Replay BEFORE rate limits, validation and prices (SEC-PLAN-04): a retry after midnight or
      // after a menu import still gets its original booking.
      const earlier = await db.findIdempotentReference(brand, key, payloadSha256);
      if (earlier) return success(earlier.reference, 'replay');

      // ---- 3. Rate limits ------------------------------------------------------------------
      if (await db.hitRateLimits([await bucket('submit_ip', ip)], [limits.submitPerIp], limits.submitWindowSeconds)) {
        return limited(secondsLeftInWindow(now(), limits.submitWindowSeconds));
      }
      if (await db.hitRateLimits([await bucket('submit_brand', 'all')], [limits.brandAlertPerHour], 3600)) {
        // S10: the brand bucket alerts the developer and never blocks.
        log({ code: 'brand_rate_alert', brand, ms: elapsed() });
      }

      // ---- 4. Parse and validate (only after the size check) -------------------------------
      let body: unknown;
      try {
        body = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(raw));
      } catch {
        return answer(400, { error: 'invalid_json' }, { code: 'invalid_json' });
      }
      const checked = validateRequest(body, now());
      if (!checked.ok) return invalid(checked.fields);
      const order = checked.value;
      outlet = order.outletSlug;

      // The main dining area id of this outlet means "no room" (BE-021). Any other id is an event
      // room (Private Room, Dining Hall), checked against the database below (step 3, BE-036).
      const isMainDining = order.roomSlug !== null && MAIN_DINING_ROOM_IDS[brand][order.outletSlug] === order.roomSlug;
      const eventRoomSlug = order.roomSlug !== null && !isMainDining ? order.roomSlug : null;
      // Customers cannot add equipment or extra hours in the main dining area (4.1, 5.2 `extras[]`).
      if (isMainDining && order.extras.length > 0) return invalid([{ path: 'extras', code: 'not_allowed' }], outlet);

      // ---- 5. Trusted data ------------------------------------------------------------------
      const itemSlugs = [...new Set(order.items.map(line => line.itemSlug))];
      const snapshot = await db.pricingSnapshot(brand, order.outletSlug, itemSlugs, eventRoomSlug);
      if (!snapshot) return invalid([{ path: 'outletId', code: 'outlet_unavailable' }], outlet);
      if (eventRoomSlug !== null) {
        // Not an active room of this outlet (this also covers another outlet's main dining id).
        if (!snapshot.room) return invalid([{ path: 'room.id', code: 'room_unavailable' }], outlet);
        // No cleanup gap set: the room stays closed rather than guessing (S24, Q1).
        if (snapshot.room.turnaround_minutes === null) {
          return answer(409, { error: 'room_booking_not_open' }, { code: 'room_booking_not_open', outlet });
        }
        // FE-347 / BE-045 (user, 2 Dec 2026): 5 fewer than the room's usual minimum up to 5 more than its capacity.
        const fewest = (snapshot.room.min_guests ?? MIN_GUESTS) - ROOM_GUEST_MARGIN;
        const most = snapshot.room.capacity === null ? null : snapshot.room.capacity + ROOM_GUEST_MARGIN;
        if (order.guestCount < fewest) return invalid([{ path: 'visit.guests', code: 'too_few' }], outlet);
        if (most !== null && order.guestCount > most) return invalid([{ path: 'visit.guests', code: 'out_of_range' }], outlet);
      } else if (order.guestCount < MIN_GUESTS) {
        // Not an event room: the usual 15-guest group minimum.
        return invalid([{ path: 'visit.guests', code: 'too_few' }], outlet);
      } else if (snapshot.outlet.is_room_required && !isMainDining) {
        // At an outlet with rooms (Warung Theater) the request must name a room or the main dining area (5.2).
        return invalid([{ path: 'room', code: 'required' }], outlet);
      }

      // ---- 6-7. Reprice and compare -----------------------------------------------------------
      const extras = priceExtras(eventRoomSlug !== null ? order.extras : [], snapshot);
      if (!extras.ok) return invalid(extras.fields, outlet);
      const priced = reprice(order.items, snapshot, config, extras.value);
      if (!priced.ok) return invalid(priced.fields, outlet);
      if (priced.value.totalSen !== order.clientTotalSen) {
        return answer(409, { error: 'price_changed' }, { code: 'price_changed', outlet });
      }

      // ---- 8. Write -----------------------------------------------------------------------------
      const preorder = {
        outlet_slug: order.outletSlug,
        room_slug: eventRoomSlug, // null for the main dining area (BE-021)
        visit_date: order.visitDate,
        arrival_time: order.arrivalTime,
        guest_count: order.guestCount,
        contact_name: order.contactName,
        contact_phone: order.contactPhone,
        notes: order.notes,
        items: priced.value.lines,
        extras: priced.value.extras,
        total_sen: priced.value.totalSen,
      };
      const phoneBucket = await bucket('phone_day', order.contactPhone);

      for (let attempt = 1; ; attempt++) {
        // A fresh reference each attempt: a clash with an existing one regenerates it (4.2).
        const reference = newReference(config.referencePrefix);
        try {
          const saved = await db.submitPreorder({
            brand, key, payloadSha256,
            priceVersion: snapshot.outlet.price_version,
            reference,
            phoneBucket,
            phoneDailyLimit: limits.phonePerDay,
            sstRateBp: config.sstRateBp,
            serviceChargeRateBp: config.serviceChargeRateBp,
            preorder,
          });
          // is_replay: a concurrent double tap with the same key saved first; answer with its booking.
          return success(saved.reference, saved.isReplay ? 'replay' : 'ok');
        } catch (error) {
          if (error instanceof DbError && error.codeWord === 'reference_taken' && attempt < REFERENCE_ATTEMPTS) continue;
          throw error;
        }
      }
    } catch (error) {
      return databaseError(error);
    }

    /** 200 after commit or replay: only the reference, which the customer quotes to staff on WhatsApp. */
    function success(reference: string, code: 'ok' | 'replay') {
      return answer(200, { reference }, { code, outlet, reference });
    }

    /** Maps a database code word to the 5.4 contract; logs only the code, SQLSTATE and constraint. */
    function databaseError(error: unknown): Response {
      if (!(error instanceof DbError)) {
        // A bug in this code or a broken request stream, not a database answer. Log a fixed code
        // only, never the error.
        return answer(500, { error: 'server_error' }, { code: 'unexpected_error', outlet });
      }
      const safe = { outlet, sqlstate: error.sqlstate, constraint: error.constraint, driver: error.driverCode ?? undefined };
      switch (error.codeWord) {
        case 'idempotency_key_reused':
        case 'price_changed':
        case 'room_booking_not_open':
          return answer(409, { error: error.codeWord }, { code: error.codeWord, ...safe });
        case 'item_unavailable':
        case 'outlet_unavailable':
          return answer(422, {
            error: 'validation_failed',
            fields: [{ path: error.codeWord === 'item_unavailable' ? 'items' : 'outletId', code: error.codeWord }],
          }, { code: error.codeWord, ...safe });
        case 'below_min_spend': // BE-044 (user, 2 Dec 2026): room dishes below the room's minimum spend
          return answer(422, { error: 'validation_failed', fields: [{ path: 'items', code: 'below_min_spend' }] },
            { code: 'below_min_spend', ...safe });
        case 'rate_limited': // only the phone's daily limit is checked inside the database
          return answer(429, { error: 'rate_limited' }, { code: 'rate_limited', ...safe },
            { 'Retry-After': String(secondsToMalaysiaMidnight(now())) });
        case 'validation_failed':
          // The Edge Function validated everything first, so this points at a gap to fix; the
          // constraint name in the log says which.
          return answer(422, { error: 'validation_failed', fields: [{ path: 'body', code: 'invalid' }] },
            { code: 'db_validation_failed', ...safe });
      }
      const transient = error.sqlstate !== null ? TRANSIENT.test(error.sqlstate)
        : error.driverCode !== null && TRANSIENT_DRIVER.has(error.driverCode);
      return answer(transient ? 503 : 500, { error: 'server_error' },
        { code: error.codeWord ?? (transient ? 'database_unavailable' : 'database_error'), ...safe });
    }
  };
}
