// Configuration for one brand's submit function (BACKEND.md S1, S10, S11).
//
// Every value is read from the environment (local: git-ignored supabase/functions/.env; hosted:
// Edge Function secrets). Nothing here is a business value written in code:
// - charge rates come from PRODUCT.md (6% SST, 6% service charge) but are configuration, so a rate
//   change never needs a code change;
// - rate-limit numbers are proposals awaiting the user (Q16), so they must be configuration too.
// A missing or malformed value makes the function refuse every request (fail closed) instead of
// guessing a default.

import { sslFor } from './db.ts';

export type Brand = 'nifayyi' | 'seloka';

/** Where the client IP is read from (S10). Which header a client cannot forge on Supabase is not
 *  documented; the staging test decides. Until then the IP buckets are advisory. `none` puts every
 *  customer in one shared bucket, so it is accepted only with ALLOW_NO_CLIENT_IP=local and a local
 *  database URL (QA-024-L1, QA-026-L1). */
export type ClientIpSource = 'x-forwarded-for-rightmost' | 'cf-connecting-ip' | 'none';

export interface SubmitConfig {
  brand: Brand;
  /** Customer reference prefix (4.2; NF/SL is a proposal, Q19). */
  referencePrefix: 'NF' | 'SL';
  allowedOrigins: ReadonlySet<string>;
  databaseUrl: string;
  rateLimitHmacKey: string;
  sstRateBp: number;
  serviceChargeRateBp: number;
  clientIpSource: ClientIpSource;
  limits: {
    /** In-memory token bucket per IP, per isolate (5.1 step 2, SEC-PLAN-31). Technical values. */
    throttleBurst: number;
    throttleRefillPerMinute: number;
    /** Database `lookup` bucket per IP, checked before the replay lookup. */
    lookupPerIp: number;
    lookupWindowSeconds: number;
    /** Normal submission bucket per IP (S10). */
    submitPerIp: number;
    submitWindowSeconds: number;
    /** Brand bucket per hour: logs an alert, never blocks (S10). */
    brandAlertPerHour: number;
    /** Committed bookings per phone per Malaysia day, enforced inside submit_preorder (S10). */
    phonePerDay: number;
  };
}

export type ConfigResult =
  | { ok: true; config: SubmitConfig }
  /** `problems` lists variable NAMES only, never values, so it is safe to log (S13). */
  | { ok: false; problems: string[] };

type Env = (name: string) => string | undefined;

/** Reads and checks the configuration for `brand`. */
export function loadConfig(brand: Brand, env: Env): ConfigResult {
  const problems: string[] = [];
  const prefix = brand.toUpperCase(); // NIFAYYI_..., SELOKA_...

  const text = (name: string, minLength = 1): string => {
    const value = env(name)?.trim() ?? '';
    if (value.length < minLength) problems.push(name);
    return value;
  };
  const int = (name: string, min: number, max: number): number => {
    const raw = env(name)?.trim() ?? '';
    const value = /^\d+$/.test(raw) ? Number(raw) : NaN;
    if (!Number.isSafeInteger(value) || value < min || value > max) {
      problems.push(name);
      return 0;
    }
    return value;
  };

  const originsName = `${prefix}_ALLOWED_ORIGINS`;
  const allowedOrigins = parseOrigins(env(originsName));
  if (!allowedOrigins) problems.push(originsName);

  const ipSource = env('CLIENT_IP_SOURCE')?.trim();
  const clientIpSource: ClientIpSource =
    ipSource === 'x-forwarded-for-rightmost' || ipSource === 'cf-connecting-ip' || ipSource === 'none'
      ? ipSource
      : (problems.push('CLIENT_IP_SOURCE'), 'none');
  // `none` turns the per-IP limits into one brand-wide budget (one script would get every customer a
  // 429), so a hosted project must name a real source. It is allowed only with the explicit local-only
  // flag AND a database on the local stack (the same host list that turns TLS off, S20), so a local env
  // file copied to a hosted project still refuses to start (QA-026-L1).
  const databaseUrl = text('PREORDER_DB_URL');
  const isLocalDatabase = databaseUrl !== '' && sslFor(databaseUrl) === false;
  if (ipSource === 'none' && !(env('ALLOW_NO_CLIENT_IP')?.trim() === 'local' && isLocalDatabase)) {
    problems.push('CLIENT_IP_SOURCE');
  }

  const config: SubmitConfig = {
    brand,
    referencePrefix: brand === 'nifayyi' ? 'NF' : 'SL',
    allowedOrigins: allowedOrigins ?? new Set(),
    databaseUrl,
    // The HMAC key must be a long random string (e.g. `openssl rand -base64 48`); 32 characters is a
    // floor that catches an obviously wrong or placeholder value.
    rateLimitHmacKey: text('RATE_LIMIT_HMAC_KEY', 32),
    sstRateBp: int(`${prefix}_SST_RATE_BP`, 0, 10000),
    serviceChargeRateBp: int(`${prefix}_SERVICE_CHARGE_RATE_BP`, 0, 10000),
    clientIpSource,
    limits: {
      throttleBurst: int('SUBMIT_THROTTLE_BURST', 1, 10000),
      throttleRefillPerMinute: int('SUBMIT_THROTTLE_REFILL_PER_MINUTE', 1, 10000),
      lookupPerIp: int('SUBMIT_LOOKUP_LIMIT_PER_IP', 1, 100000),
      lookupWindowSeconds: int('SUBMIT_LOOKUP_WINDOW_SECONDS', 1, 86400),
      submitPerIp: int('SUBMIT_LIMIT_PER_IP', 1, 100000),
      submitWindowSeconds: int('SUBMIT_IP_WINDOW_SECONDS', 1, 86400),
      brandAlertPerHour: int('SUBMIT_BRAND_ALERT_PER_HOUR', 1, 1000000),
      phonePerDay: int('SUBMIT_PHONE_LIMIT_PER_DAY', 1, 1000),
    },
  };
  return problems.length ? { ok: false, problems } : { ok: true, config };
}

/**
 * Parses a comma-separated list of exact origins (S11). Each entry must already be an origin
 * (scheme + host + optional port, no path or trailing slash). A `*` or wildcard host is refused,
 * so a typo can never open the function to every site. Returns null if anything is wrong.
 */
export function parseOrigins(raw: string | undefined): Set<string> | null {
  const entries = (raw ?? '').split(',').map(entry => entry.trim()).filter(Boolean);
  if (!entries.length) return null;
  const origins = new Set<string>();
  for (const entry of entries) {
    if (entry.includes('*')) return null;
    let url: URL;
    try {
      url = new URL(entry);
    } catch {
      return null;
    }
    const isLocal = url.hostname === 'localhost' || url.hostname === '127.0.0.1';
    if (url.origin !== entry || (url.protocol !== 'https:' && !(isLocal && url.protocol === 'http:'))) return null;
    origins.add(entry);
  }
  return origins;
}
