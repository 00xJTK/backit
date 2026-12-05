/**
 * BK-29: one sentence a stranger can read.
 *
 * A row used to print two fragments ("Chelsea FC vs. Liverpool FC - More Markets" / "Over")
 * and leave the reader to guess the line. The question is assembled here, once, from fields
 * upstream already publishes:
 *
 *  - `eventTitle` and `marketTitle`, window labels rewritten into the viewer's clock;
 *  - `sportsLine` and `sportsMarketType`, printed verbatim and only when a line is present,
 *    so a market without one keeps its plain title instead of inventing "2.5";
 *  - a bare strike in `marketTitle` becomes a target through the BK-25 formatter.
 *
 * Nothing here reads a clock or a time zone: both arrive as arguments, as in `labels.ts`.
 */

import { strikeHeadline, windowLabel } from "./labels.ts";
import { formatUsd } from "./tape.ts";

/** The fields of a row the question is built from. Detail stays optional: absent, never guessed. */
export interface QuestionFields {
  eventTitle: string;
  marketTitle: string;
  sportsLine?: string | null;
  sportsMarketType?: string | null;
}

/** Said when upstream gave us neither an event nor a market title. Never a fake title. */
export const UNRESOLVED_QUESTION = "Market details unavailable";

function contains(haystack: string, needle: string): boolean {
  return haystack.toLowerCase().includes(needle.toLowerCase());
}

/**
 * The full question: event, outcome, and the sports line when upstream carries one, with
 * every window in the viewer's clock. A strike becomes "target $X"; other outcomes are kept
 * word for word ("Down", "25 bps increase").
 */
export function betQuestion(row: QuestionFields, now: number, timeZone: string): string {
  const event = windowLabel(row.eventTitle.trim(), now, timeZone).trim();
  const market = windowLabel(row.marketTitle.trim(), now, timeZone).trim();
  const base = event || market;
  if (!base) return UNRESOLVED_QUESTION;

  const line = row.sportsLine?.trim() ?? "";
  const type = row.sportsMarketType?.trim() ?? "";

  // A line is the one fact that makes "Over" or a team name mean something. Without it the
  // plain title is the honest answer: the sports type alone would still be an unstated line.
  if (line !== "") {
    const qualifier = type !== "" ? `${type} ${line}` : line;
    const outcome = market !== "" && market !== base ? market : null;
    const tail = outcome === null ? `(${qualifier})` : `${outcome} (${qualifier})`;
    return `${base} · ${tail}`;
  }

  const strike = strikeHeadline(row.marketTitle.trim());
  if (strike !== null) {
    return contains(base, strike) ? base : `${base} · ${strike}`;
  }

  if (market !== "" && market !== base) {
    return `${base} · ${market}`;
  }
  return base;
}

/**
 * Money already on the market. `pricing.volume` arrives in dollars (the event-level
 * `volumeUsd` is its sum times 1e6), while `formatUsd` speaks micro-USD, so the value is
 * raised to micro before it is formatted: one formatter, one convention.
 */
export function marketVolumeLabel(volumeUsd: number | null | undefined): string | null {
  if (typeof volumeUsd !== "number" || !Number.isFinite(volumeUsd) || volumeUsd <= 0) return null;
  return formatUsd(Math.round(volumeUsd * 1_000_000));
}
