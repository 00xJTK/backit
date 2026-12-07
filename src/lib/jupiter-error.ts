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
