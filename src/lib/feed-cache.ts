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

/**
 * BK-32: a read that also says how old it is, and can hand back the last good answer when the
 * upstream refuses the refresh.
 *
 * Same single-flight and TTL as `createCachedRead`, but a failed load returns the previous value
 * marked `stale` instead of throwing, as long as it is no older than `maxStaleMs`. Past that
 * bound the refusal is rethrown: an hour-old price must not be presented as the market.
 */
export interface ReadValue<T> {
  value: T;
  /** Epoch ms at which `value` was read from upstream. */
  readAt: number;
  ageMs: number;
  /** True when this answer is the last good body and the refresh was refused. */
  stale: boolean;
}

export interface StaleReadOptions {
  ttlMs?: number;
  /** Oldest value that may still be served when a refresh is refused. */
  maxStaleMs?: number;
  /** Injected clock, so tests never depend on the wall clock. */
  now?: () => number;
}

export type StaleRead<T> = () => Promise<ReadValue<T>>;

export const DEFAULT_MAX_STALE_MS = 10 * 60_000;

export function createStaleRead<T>(load: () => Promise<T>, options: StaleReadOptions = {}): StaleRead<T> {
  const ttlMs = options.ttlMs ?? FEED_TTL_MS;
  const maxStaleMs = options.maxStaleMs ?? DEFAULT_MAX_STALE_MS;
  const now = options.now ?? Date.now;
  let value: T | null = null;
  let readAt = 0;
  let inFlight: Promise<ReadValue<T>> | null = null;

  return function read(): Promise<ReadValue<T>> {
    const at = now();
    if (value !== null && at - readAt < ttlMs) {
      return Promise.resolve({ value, readAt, ageMs: at - readAt, stale: false });
    }
    if (inFlight) return inFlight;
    inFlight = load()
      .then((fresh) => {
        value = fresh;
        readAt = now();
        return { value: fresh, readAt, ageMs: 0, stale: false };
      })
      .catch((error: unknown) => {
        const failedAt = now();
        if (value !== null && failedAt - readAt <= maxStaleMs) {
          return { value, readAt, ageMs: failedAt - readAt, stale: true };
        }
        throw error;
      })
      .finally(() => {
        inFlight = null;
      });
    return inFlight;
  };
}

export interface KeyedReadOptions extends StaleReadOptions {
  /** Bounded so a crawler cannot grow the map without limit. Oldest key is evicted first. */
  maxKeys?: number;
}

export const DEFAULT_MAX_KEYS = 200;

/**
 * One reader per key (a URL, in practice), each with the TTL, single-flight and last-good-body
 * behaviour of `createStaleRead`. Ten viewers of one market therefore cost one upstream call.
 */
export function createKeyedRead<K, T>(
  load: (key: K) => Promise<T>,
  options: KeyedReadOptions = {},
): (key: K) => Promise<ReadValue<T>> {
  const maxKeys = options.maxKeys ?? DEFAULT_MAX_KEYS;
  const readers = new Map<K, StaleRead<T>>();

  return function read(key: K): Promise<ReadValue<T>> {
    let reader = readers.get(key);
    if (!reader) {
      if (readers.size >= maxKeys) {
        const oldest = readers.keys().next();
        if (!oldest.done) readers.delete(oldest.value);
      }
      reader = createStaleRead(() => load(key), options);
      readers.set(key, reader);
    }
    return reader();
  };
}

