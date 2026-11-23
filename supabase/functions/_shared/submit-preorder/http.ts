// Transport helpers: hand-written CORS (S11), JSON responses (5.4), the streamed body cap (5.1
// step 1) and the client IP (S10).
import type { ClientIpSource } from './config.ts';

/** Largest accepted request body, counted while streaming (5.1 step 1). */
export const MAX_BODY_BYTES = 64 * 1024;

/**
 * CORS headers for one request. Only an Origin that is exactly in this brand's list is echoed;
 * anything else gets no CORS headers at all, so the browser cannot read the answer (S11).
 * Never `*`, never credentials. `Vary: Origin` is always sent so caches keep answers apart.
 */
export function corsHeaders(origin: string | null, allowed: ReadonlySet<string>): Headers {
  const headers = new Headers({ Vary: 'Origin' });
  if (origin !== null && allowed.has(origin)) {
    headers.set('Access-Control-Allow-Origin', origin);
    headers.set('Access-Control-Allow-Methods', 'POST, OPTIONS');
    headers.set('Access-Control-Allow-Headers', 'content-type, idempotency-key');
    headers.set('Access-Control-Max-Age', '600');
    // Retry-After is not a CORS-safelisted response header; without this the browser's code reads
    // null on a 429 (security review L1).
    headers.set('Access-Control-Expose-Headers', 'Retry-After');
  }
  return headers;
}

/** A JSON answer. `cors` already holds the right CORS headers for this request (or none). */
export function json(status: number, body: unknown, cors: Headers, extra: Record<string, string> = {}): Response {
  const headers = new Headers(cors);
  headers.set('Content-Type', 'application/json; charset=utf-8');
  headers.set('Cache-Control', 'no-store'); // a booking's answer must never sit in a shared cache
  headers.set('X-Content-Type-Options', 'nosniff');
  for (const [name, value] of Object.entries(extra)) headers.set(name, value);
  return new Response(JSON.stringify(body), { status, headers });
}

/** `application/json`, optionally with `charset=utf-8` (any case). Anything else → 415. */
export function isJsonContentType(value: string | null): boolean {
  if (!value) return false;
  const [type, ...params] = value.split(';').map(part => part.trim().toLowerCase());
  if (type !== 'application/json') return false;
  return params.every(param => param === '' || param === 'charset=utf-8');
}

/**
 * Reads the body as a stream and stops as soon as it passes `limit` bytes. Content-Length is not
 * trusted (a client can lie or omit it). Returns null when the body is too large.
 */
export async function readCappedBody(request: Request, limit = MAX_BODY_BYTES): Promise<Uint8Array<ArrayBuffer> | null> {
  if (!request.body) return new Uint8Array(0);
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > limit) {
      await reader.cancel().catch(() => {}); // stop receiving; the rest is never buffered
      return null;
    }
    chunks.push(value);
  }
  const body = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    body.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return body;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/** The Idempotency-Key header as a lowercase UUID, or null if missing or malformed (S9). */
export function idempotencyKey(value: string | null): string | null {
  const key = value?.trim() ?? '';
  return UUID.test(key) ? key.toLowerCase() : null;
}

/** The shared throttle and bucket key for every request without a usable client IP (security
 *  review M1). It can never equal a real address: IP_TEXT allows only hex digits, dots and colons. */
export const UNKNOWN_CLIENT_IP = 'unknown';

// An IPv4 or IPv6 address in text form: digits, hex letters, dots and colons only.
const IP_TEXT = /^[0-9a-f.:]{2,45}$/i;

/**
 * The client IP used for rate-limit buckets (S10). Which header a client cannot forge on Supabase
 * is not documented, so this is ADVISORY until the staging spoofing test is done; the source is
 * configuration so the test result can be applied without a code change. Returns null when no
 * usable value exists; the caller then uses one shared fallback bucket (UNKNOWN_CLIENT_IP) instead
 * of skipping the IP limits (security review M1), and logs `client_ip_missing`. The value is
 * only ever used inside an HMAC, never logged or stored raw (S13).
 */
export function clientIp(headers: Headers, source: ClientIpSource): string | null {
  let value: string | undefined;
  if (source === 'x-forwarded-for-rightmost') {
    // Each proxy appends the address it received the request from, so the rightmost entry is the
    // one written by the nearest proxy; entries to its left may have been sent by the client.
    value = headers.get('x-forwarded-for')?.split(',').map(part => part.trim()).filter(Boolean).at(-1);
  } else if (source === 'cf-connecting-ip') {
    value = headers.get('cf-connecting-ip')?.trim();
  }
  return value && IP_TEXT.test(value) ? value.toLowerCase() : null;
}
