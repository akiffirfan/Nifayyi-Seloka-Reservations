// In-memory throttle per isolate (5.1 step 2, SEC-PLAN-31).
//
// A token bucket per client IP: each request takes one token; tokens refill at a steady rate up
// to `burst`. It needs no database call, so a flood of random idempotency keys is refused before
// it can use up the connection pool. It is only a first, cheap filter: each Edge Function isolate
// has its own memory, and isolates come and go, so the database buckets remain the real limit.

export interface ThrottleOptions {
  burst: number;
  refillPerMinute: number;
  /** Most IPs remembered at once; the oldest entry is dropped first, so memory stays bounded. */
  maxEntries?: number;
}

export class Throttle {
  #buckets = new Map<string, { tokens: number; updatedAt: number }>();
  #options: Required<ThrottleOptions>;

  constructor(options: ThrottleOptions) {
    this.#options = { maxEntries: 10_000, ...options };
  }

  /** True when the request may go on; false when this IP has no tokens left. */
  take(key: string, now = Date.now()): boolean {
    const { burst, refillPerMinute, maxEntries } = this.#options;
    const saved = this.#buckets.get(key);
    const elapsedMinutes = saved ? Math.max(0, now - saved.updatedAt) / 60_000 : 0;
    const tokens = saved ? Math.min(burst, saved.tokens + elapsedMinutes * refillPerMinute) : burst;

    // Re-insert so Map order is "least recently used first", then trim the oldest entries.
    this.#buckets.delete(key);
    const allowed = tokens >= 1;
    this.#buckets.set(key, { tokens: allowed ? tokens - 1 : tokens, updatedAt: now });
    while (this.#buckets.size > maxEntries) this.#buckets.delete(this.#buckets.keys().next().value!);
    return allowed;
  }
}
