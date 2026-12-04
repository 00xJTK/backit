"use client";

import TapeRow from "@/components/TapeRow";
import { useTapeBuffer } from "@/components/TapeBuffer";
import { formatUsd, shortWallet } from "@/lib/tape";
import type { TraderRow } from "@/lib/leaderboard";

export interface TradersPanelProps {
  rows: TraderRow[];
  error: string | null;
  origin: string;
}

function Reload() {
  return (
    <button
      type="button"
      onClick={() => window.location.reload()}
      className="inline-flex min-h-11 items-center rounded-full bg-zinc-900 px-5 text-sm font-medium text-white transition-colors hover:bg-zinc-700 dark:bg-zinc-50 dark:text-zinc-900 dark:hover:bg-zinc-300"
    >
      Reload
    </button>
  );
}

/**
 * Top traders: the leaderboard's record, and a wallet's last back only when that back is on
 * the tape we already hold. Positions cannot be read from the feed (0 rows for 8 of 8 top
 * wallets), so this tab never claims to show open bets. `realizedPnlUsd` is never rendered.
 */
export default function TradersPanel({ rows, error, origin }: TradersPanelProps) {
  const { rows: buffer } = useTapeBuffer();

  return (
    <div className="flex min-w-0 flex-col gap-3">
      <p className="break-words text-xs text-zinc-600 dark:text-zinc-400">
        Ranked by volume, then win rate. Open positions are not readable from the feed, so a trader&apos;s last back
        appears here only while it is still on the tape.
      </p>

      {rows.length === 0 && (
        <div className="flex flex-col items-start gap-3 rounded-2xl border border-zinc-200 p-5 dark:border-zinc-800">
          <p className="text-sm font-medium text-zinc-900 dark:text-zinc-50">
            {error ? "The leaderboard is not answering." : "No traders to show."}
          </p>
          <p className="break-words text-sm text-zinc-600 dark:text-zinc-400">
            {error ?? "The leaderboard came back empty. It usually holds the top wallets by all-time volume."}
          </p>
          <Reload />
        </div>
      )}

      {rows.length > 0 && (
        <ol className="flex min-w-0 flex-col divide-y divide-zinc-200 dark:divide-zinc-800">
          {rows.map((trader, index) => {
            const latest = buffer.find((row) => row.ownerPubkey === trader.ownerPubkey);
            return (
              <li key={trader.ownerPubkey} className="flex min-w-0 flex-col gap-2 py-4">
                <div className="flex min-w-0 flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                  <span className="min-w-0 font-mono text-sm text-zinc-900 dark:text-zinc-50">
                    <span className="mr-2 text-zinc-400 dark:text-zinc-500">{index + 1}</span>
                    {shortWallet(trader.ownerPubkey)}
                  </span>
                  <span className="text-sm font-medium tabular-nums text-emerald-800 dark:text-emerald-300">
                    {trader.winRatePct.toFixed(2)}% win
                  </span>
                </div>
                <p className="break-words text-xs text-zinc-600 dark:text-zinc-400">
                  {`${formatUsd(trader.volumeMicro)} volume · ${trader.correct} of ${trader.predictions} correct`}
                </p>
                {latest ? (
                  <TapeRow row={latest} kind="trade" origin={origin} />
                ) : (
                  <p className="text-xs text-zinc-500 dark:text-zinc-400">no recent back on the tape</p>
                )}
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}
