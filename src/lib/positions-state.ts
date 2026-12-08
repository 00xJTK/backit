/**
 * BK-20 — a positions read that failed must not look like a wallet with no bets.
 *
 * Before this, any non-OK response from `/api/positions` set the list to empty, and the tab printed
 * "indexing may lag a few seconds". So a throttled key — which returns 429, and does so often on
 * this key — told a person their bets had vanished. That is the same class of lie as BK-32's
 * "MARKET CLOSED", and it is worse here because the subject is someone's money.
 */

import { isBusyStatus } from "./jupiter-error.ts";

export type PositionsProblem = "busy" | "failed" | null;

/** Which failure a response represents, or null when the read succeeded. */
export function positionsProblemFor(status: number | null): PositionsProblem {
  if (status === null) return "failed";
  if (status >= 200 && status < 300) return null;
  return isBusyStatus(status) ? "busy" : "failed";
}

export const POSITIONS_BUSY_COPY =
  "Jupiter is busy right now, so your positions cannot be read. Nothing is lost — this clears in a few seconds.";

export const POSITIONS_FAILED_COPY =
  "Your positions could not be read just now. Nothing is lost — try again in a moment.";

/** The line to print under the Open Positions heading, given the state. */
export function positionsNote(problem: PositionsProblem): string | null {
  if (problem === "busy") return POSITIONS_BUSY_COPY;
  if (problem === "failed") return POSITIONS_FAILED_COPY;
  return null;
}
