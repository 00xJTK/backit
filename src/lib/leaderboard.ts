/**
 * BK-13 — who is winning, without inventing a number.
 *
 * `/prediction/v1/leaderboards` is the only trader read that returns rows: `/positions` comes
 * back empty for 8 of 8 top wallets.
 *
 * BK-36, 2026-12-08: `realizedPnlUsd` is still not parsed, and now for a measured reason rather
 * than a suspicion. Its name says profit, its values say otherwise: of the hundred rows, none is
 * negative, and three wallets with a zero win rate carry a positive figure, including one that got
 * all nine of its bets wrong and still reads "+$12,705". It is some kind of gross amount, not a
 * signed result, so ranking "most profitable" with it would crown the biggest losers. What is left
 * is the win rate, which the feed also reports, ranked over a sample big enough to mean something.
 */

import { createCachedRead } from "./feed-cache.ts";
import { jupGet } from "./jupiter.ts";

export interface TraderRow {
  ownerPubkey: string;
  /** 0-100, as the feed reports it. */
  winRatePct: number;
  /** micro-USD */
  volumeMicro: number;
  predictions: number;
  correct: number;
}

interface RawLeaderboardRow {
  ownerPubkey?: unknown;
  winRatePct?: unknown;
  totalVolumeUsd?: unknown;
  predictionsCount?: unknown;
  correctPredictions?: unknown;
}

function count(value: unknown): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed >= 0 ? Math.trunc(parsed) : 0;
}

/** One API row to one trader, or null when the row cannot be shown truthfully. */
function toTraderRow(raw: RawLeaderboardRow): TraderRow | null {
  const ownerPubkey = typeof raw.ownerPubkey === "string" ? raw.ownerPubkey.trim() : "";
  const volumeMicro = Number(raw.totalVolumeUsd);
  const winRatePct = Number(raw.winRatePct);
  if (ownerPubkey.length < 32) return null;
  if (!Number.isFinite(volumeMicro) || volumeMicro < 0) return null;
  if (!Number.isFinite(winRatePct)) return null;
  return {
    ownerPubkey,
    winRatePct: Math.min(100, Math.max(0, winRatePct)),
    volumeMicro,
    predictions: count(raw.predictionsCount),
    correct: count(raw.correctPredictions),
  };
}

const readLeaderboard = createCachedRead(async () => {
  const body = await jupGet<{ data?: RawLeaderboardRow[] }>("/prediction/v1/leaderboards");
  const rows: TraderRow[] = [];
  for (const raw of body.data ?? []) {
    const row = toTraderRow(raw);
    if (row) rows.push(row);
  }
  return rows;
});

/**
 * BK-36: a wallet needs this many settled bets before its win rate ranks it. One correct bet at
 * 100% is not a record, and the payload is full of them: the top row by volume has a single bet.
 */
export const TRADER_MIN_PREDICTIONS = 20;

/**
 * Ranked by win rate over a real sample, then by how many bets that sample contains, then by
 * volume. A wallet with 68% over 414 bets beats a wallet with 100% over one, which is the whole
 * point: the tab is about consistency, not luck.
 *
 * Wallets below the sample floor are dropped rather than shown unranked. If nothing clears the
 * floor (a quiet week), the unfiltered list is ranked instead, so the tab is never blank.
 */
export async function getTopTraders(limit = 10): Promise<TraderRow[]> {
  const rows = await readLeaderboard();
  return rankTraders(rows, limit);
}

/** BK-36: the ordering, as a pure function, so the rule can be proved without the network. */
export function rankTraders(rows: readonly TraderRow[], limit = 10): TraderRow[] {
  const qualified = rows.filter((row) => row.predictions >= TRADER_MIN_PREDICTIONS);
  const pool = qualified.length > 0 ? qualified : rows;
  return [...pool]
    .sort(
      (left, right) =>
        right.winRatePct - left.winRatePct ||
        right.predictions - left.predictions ||
        right.volumeMicro - left.volumeMicro,
    )
    .slice(0, limit);
}
