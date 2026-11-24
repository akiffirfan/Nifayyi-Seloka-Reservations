// Small cryptographic helpers built only on the Web Crypto API (no extra dependency, S18).

const encoder = new TextEncoder();

function toHex(bytes: ArrayBuffer | Uint8Array): string {
  return Array.from(new Uint8Array(bytes), byte => byte.toString(16).padStart(2, '0')).join('');
}

/** SHA-256 as 64 lowercase hex characters (matches the `_sha256` columns' check). */
export async function sha256Hex(data: Uint8Array<ArrayBuffer> | string): Promise<string> {
  const bytes = typeof data === 'string' ? encoder.encode(data) : data;
  return toHex(await crypto.subtle.digest('SHA-256', bytes));
}

async function hmac(key: string, message: string): Promise<ArrayBuffer> {
  const cryptoKey = await crypto.subtle.importKey(
    'raw', encoder.encode(key), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'],
  );
  return crypto.subtle.sign('HMAC', cryptoKey, encoder.encode(message));
}

/**
 * A rate-limit bucket name (S10): a readable kind plus an HMAC of the value, so the counters
 * table never holds a raw IP or phone number and a database reader cannot reverse it without
 * RATE_LIMIT_HMAC_KEY. Result is at most 20 + 1 + 64 characters (column limit 200).
 */
export async function bucketName(rateLimitKey: string, kind: string, value: string): Promise<string> {
  return `${kind}:${toHex(await hmac(rateLimitKey, `${kind}:${value}`))}`;
}

// Crockford base32: no I, L, O or U, so a reference read aloud or typed is not misread.
const CROCKFORD = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';

/**
 * A new customer reference (4.2): prefix + 8 Crockford base32 characters = 40 random bits from
 * crypto.getRandomValues (never Math.random or the time). 32 divides 256 evenly, so taking each
 * byte modulo 32 has no bias.
 */
export function newReference(prefix: 'NF' | 'SL'): string {
  const bytes = crypto.getRandomValues(new Uint8Array(8));
  return `${prefix}-${Array.from(bytes, byte => CROCKFORD[byte % 32]).join('')}`;
}
