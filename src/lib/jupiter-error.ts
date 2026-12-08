/**
 * BK-32: the error type lives on its own so the read-state machine can classify a refusal
 * without importing the HTTP wrapper that produces it (and without an import cycle).
 */
export class JupiterError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "JupiterError";
    this.status = status;
  }
}

/** 429 and 5xx mean the upstream is busy or broken, never that the market is closed. */
export function isBusyStatus(status: number): boolean {
  return status === 429 || status >= 500;
}

/**
 * BK-37: busy arrives in two shapes. A market read gets a clean 429, but the order and action
 * gateway answers `400 {"message":"[API Gateway] Too many requests"}` — a client error carrying a
 * rate-limit body. Read as a 4xx it looks like the caller's fault, and "Too many requests" in a
 * judge's face reads as our bug. Both shapes are the same thing: wait a few seconds and retry.
 */
export function isThrottled(status: number, message?: string | null): boolean {
  if (isBusyStatus(status)) return true;
  return typeof message === "string" && /too many requests/i.test(message);
}

/** One wording for "wait, nothing happened", so no caller invents its own. */
export const THROTTLED_MESSAGE = "Jupiter is busy right now. Nothing was signed — try again in a few seconds.";
