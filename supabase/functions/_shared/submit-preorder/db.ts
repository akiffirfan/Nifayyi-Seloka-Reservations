// The four database calls (BACKEND.md 2.2, 5.1), made as the low-privilege login app_submitter.
//
// The handler talks to the `SubmitDb` interface, not to the driver, so unit tests can use a fake.
// Every database error is turned into a `DbError` holding ONLY the code word, SQLSTATE and
// constraint name. The driver's own error object can carry Postgres' message, DETAIL (which lists
// a failing row, with the customer's name and phone) and the query parameters, so it never leaves
// this file and is never logged (S13).
import postgres from 'postgres';
import type { Snapshot } from './reprice.ts';

export interface SubmitArgs {
  brand: string;
  key: string;
  payloadSha256: string;
  priceVersion: number;
  reference: string;
  phoneBucket: string;
  phoneDailyLimit: number;
  sstRateBp: number;
  serviceChargeRateBp: number;
  preorder: unknown;
}

export interface SubmitDb {
  hitRateLimits(buckets: string[], limits: number[], windowSeconds: number): Promise<boolean>;
  findIdempotentReference(brand: string, key: string, payloadSha256: string): Promise<{ reference: string } | null>;
  pricingSnapshot(brand: string, outletSlug: string, itemSlugs: string[], roomSlug: string | null): Promise<Snapshot | null>;
  submitPreorder(args: SubmitArgs): Promise<{ reference: string; isReplay: boolean }>;
}

/** A database failure reduced to safe fields (S13). `codeWord` is set for our own P0001 errors. */
export class DbError extends Error {
  constructor(
    readonly codeWord: string | null,
    readonly sqlstate: string | null,
    readonly constraint: string | null,
    /** Driver or JavaScript error kind when there is no SQLSTATE, e.g. CONNECT_TIMEOUT, ECONNREFUSED or
     *  TypeError: upper-case words or an error class name only, never a message. */
    readonly driverCode: string | null = null,
  ) {
    super(codeWord ?? sqlstate ?? 'database_error');
    this.name = 'DbError';
  }
}

// The code words private.* functions raise (migration create_submission_functions).
const CODE_WORDS = new Set([
  'idempotency_key_reused', 'price_changed', 'item_unavailable', 'outlet_unavailable',
  'room_booking_not_open', 'rate_limited', 'reference_taken', 'validation_failed',
  'below_min_spend', // BE-044 (user, 2 Dec 2026): trigger preorders_check_min_spend
]);

function toDbError(error: unknown): DbError {
  const e = (error ?? {}) as { code?: unknown; message?: unknown; constraint_name?: unknown; name?: unknown };
  const sqlstate = typeof e.code === 'string' && /^[0-9A-Z]{5}$/.test(e.code) ? e.code : null;
  // Our functions put only a code word in the message; anything else is dropped unread.
  const codeWord = typeof e.message === 'string' && CODE_WORDS.has(e.message) ? e.message : null;
  const constraint = typeof e.constraint_name === 'string' && /^[a-z0-9_]{1,63}$/.test(e.constraint_name) ? e.constraint_name : null;
  const driverCode = sqlstate ? null
    : typeof e.code === 'string' && /^[A-Z][A-Z_]{2,39}$/.test(e.code) ? e.code
    : typeof e.name === 'string' && /^[A-Za-z]{1,40}$/.test(e.name) ? e.name
    : null;
  return new DbError(codeWord, sqlstate, constraint, driverCode);
}

// Arrays are sent as JSON text and unpacked in SQL, keeping their order. postgres.js's sql.array
// proved unreliable here (local smoke test, BE-016): untyped it guessed a wrong element type (22P02);
// typed, it failed on a fresh connection before the driver had loaded array types (42846).
// The parameter is declared ::text first: postgres.js asks Postgres for parameter types and would
// JSON-encode a string AGAIN for a jsonb parameter (it arrived as one scalar string, 22023).

async function safely<T>(run: () => Promise<T>): Promise<T> {
  try {
    return await run();
  } catch (error) {
    throw toDbError(error);
  }
}

// Hosts of the local Supabase stack, which serves Postgres without TLS: `db` is the container
// alias the local edge runtime uses; the others are for tools run on the developer's machine.
const LOCAL_DB_HOSTS = new Set(['db', 'localhost', '127.0.0.1', '::1', '[::1]', 'host.docker.internal']);

/**
 * TLS mode for the database connection (security review M2, S20). A hosted URL always gets TLS,
 * whatever its query string says: the explicit option wins over `sslmode` in postgres.js, so a
 * pooler string copied without `?sslmode=require` (or with `sslmode=disable`) cannot send the
 * customer's details in clear text. `verify-full` (or `verify-ca`) in the URL gives `verify-full`,
 * since it is stronger (it also checks the certificate). Only the local stack connects without TLS.
 */
export function sslFor(databaseUrl: string): false | 'require' | 'verify-full' {
  let url: URL;
  try {
    url = new URL(databaseUrl);
  } catch {
    return 'require'; // not parseable here: never fall back to clear text
  }
  if (LOCAL_DB_HOSTS.has(url.hostname.toLowerCase())) return false;
  const mode = url.searchParams.get('sslmode') ?? url.searchParams.get('ssl');
  // postgres.js has no verify-ca mode, so a URL asking for a certificate check gets the full check
  // rather than none (QA-024-I3).
  return mode === 'verify-full' || mode === 'verify-ca' || url.searchParams.get('sslrootcert') === 'system' ? 'verify-full' : 'require';
}

/**
 * Opens the pool once per isolate. `prepare: false` because Supabase's pooler in transaction mode
 * (port 6543, recommended for Edge Functions) does not support prepared statements (2.2). A small
 * pool: app_submitter has a connection limit of 20 shared by every isolate.
 */
export function createDb(databaseUrl: string): SubmitDb {
  const sql = postgres(databaseUrl, {
    prepare: false,
    ssl: sslFor(databaseUrl),
    max: 2,
    idle_timeout: 20,
    connect_timeout: 10,
    onnotice: () => {}, // notices are not needed and must not reach the logs
  });

  return {
    hitRateLimits: (buckets, limits, windowSeconds) => safely(async () => {
      const [row] = await sql`
        select private.hit_rate_limits(
                 array(select b from jsonb_array_elements_text(${JSON.stringify(buckets)}::text::jsonb) with ordinality as t (b, n) order by n),
                 array(select l::integer from jsonb_array_elements_text(${JSON.stringify(limits)}::text::jsonb) with ordinality as t (l, n) order by n),
                 ${windowSeconds}::integer) as is_limited`;
      return row.is_limited === true;
    }),

    findIdempotentReference: (brand, key, payloadSha256) => safely(async () => {
      const [row] = await sql`
        select reference
          from private.find_idempotent_reference(${brand}, ${key}::uuid, ${payloadSha256})`;
      return row ? { reference: row.reference as string } : null;
    }),

    pricingSnapshot: (brand, outletSlug, itemSlugs, roomSlug) => safely(async () => {
      const [row] = await sql`
        select private.pricing_snapshot(${brand}, ${outletSlug}, array(select jsonb_array_elements_text(${JSON.stringify(itemSlugs)}::text::jsonb)), ${roomSlug}::text) as snapshot`;
      const snapshot = row?.snapshot;
      // postgres.js parses jsonb; a text value would mean the driver setup changed.
      return snapshot && typeof snapshot === 'object' ? snapshot as Snapshot : null;
    }),

    // p_preorder_json is JSON TEXT, parsed inside the function, so a parse error can never echo the
    // data back in a driver error (QA-021-M1).
    // One statement = one transaction (QA-018-I2): the key claim, preorder, lines and key fill all
    // happen inside private.submit_preorder, whose RLS checks need created_at = now() of a single
    // transaction. No BEGIN/COMMIT round trips are needed around a single call.
    submitPreorder: (args) => safely(async () => {
      const [row] = await sql`
        select reference, is_replay
          from private.submit_preorder(
            ${args.brand}, ${args.key}::uuid, ${args.payloadSha256}, ${args.priceVersion}::bigint,
            ${args.reference}, ${args.phoneBucket}, ${args.phoneDailyLimit}::integer,
            ${args.sstRateBp}::integer, ${args.serviceChargeRateBp}::integer,
            ${JSON.stringify(args.preorder)}::text)`;
      if (!row) throw new DbError(null, null, null);
      return { reference: row.reference as string, isReplay: row.is_replay === true };
    }),
  };
}
