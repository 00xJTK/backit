/**
 * The feed is read once per 10 seconds, not once per visitor.
 *
 * Every upstream read on the tape goes through this: a browser polls `/api/trades` every 10s,
 * and the server still makes at most one Jupiter call per 10s no matter how many browsers are
 * open. Concurrent misses share one in-flight request instead of racing.
 */

export const FEED_TTL_MS = 10_000;

export type CachedRead<T> = () => Promise<T>;

export function createCachedRead<T>(load: () => Promise<T>, ttlMs: number = FEED_TTL_MS): CachedRead<T> {
  let value: T | null = null;
  let readAt = 0;
  let inFlight: Promise<T> | null = null;

  return function read(): Promise<T> {
    // No clock read when nothing is cached: a prerender that reaches this before its first
    // value must not be told it read an unstable `Date.now()`.
    if (value !== null && Date.now() - readAt < ttlMs) return Promise.resolve(value);
    if (inFlight) return inFlight;
    inFlight = load()
      .then((fresh) => {
        value = fresh;
        readAt = Date.now();
        return fresh;
      })
      .finally(() => {
        // A failed read leaves the previous value in place and clears the slot, so the next
        // caller retries instead of inheriting a rejected promise.
        inFlight = null;
      });
    return inFlight;
  };
}
