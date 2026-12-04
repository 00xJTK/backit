/**
 * BK-13 — who is winning, without inventing a number.
 *
 * `/prediction/v1/leaderboards` is the only trader read that returns rows: `/positions` comes
 * back empty for 8 of 8 top wallets. `realizedPnlUsd` is present but its scale is unverified,
 * so it is never parsed here and can never reach a component.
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
 * Ranked by volume, then by win rate — a wallet that made one correct $1 bet at 100% does not
 * outrank a wallet that has been right 282 times. Capped so the tab stays one screen.
 */
export async function getTopTraders(limit = 10): Promise<TraderRow[]> {
  const rows = await readLeaderboard();
  return [...rows]
    .sort((left, right) => right.volumeMicro - left.volumeMicro || right.winRatePct - left.winRatePct)
    .slice(0, limit);
}
