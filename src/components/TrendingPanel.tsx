"use client";

import TapeRow from "@/components/TapeRow";
import { toMarketTradeRow, type TrendingEvent } from "@/lib/trending";
import { formatUsd } from "@/lib/tape";

export interface TrendingPanelProps {
  events: TrendingEvent[];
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
 * Trending: events by volume, markets expanded inline through the same `TapeRow` the live
 * tape uses. Capped server-side at 10 events and 40 markets so the tab stays a screen, not a
 * scroll. A market row shows its YES price in cents and carries the same three controls.
 */
export default function TrendingPanel({ events, error, origin }: TrendingPanelProps) {
  return (
    <div className="flex min-w-0 flex-col gap-6">
      {events.length === 0 && (
        <div className="flex flex-col items-start gap-3 rounded-2xl border border-zinc-200 p-5 dark:border-zinc-800">
          <p className="text-sm font-medium text-zinc-900 dark:text-zinc-50">
            {error ? "Trending is not answering." : "No trending events right now."}
          </p>
          <p className="break-words text-sm text-zinc-600 dark:text-zinc-400">
            {error ?? "The feed returned no open events with markets. That is usually a short upstream gap."}
          </p>
          <Reload />
        </div>
      )}

      {events.map((event) => (
        <section key={event.eventId} className="flex min-w-0 flex-col gap-2">
          <div className="flex min-w-0 flex-wrap items-baseline justify-between gap-x-3 gap-y-1 border-b border-zinc-200 pb-2 dark:border-zinc-800">
            <h2 className="min-w-0 break-words text-sm font-semibold text-zinc-900 dark:text-zinc-50">{event.title}</h2>
            <span className="shrink-0 text-xs tabular-nums text-zinc-500 dark:text-zinc-400">
              {`${formatUsd(event.volumeMicro)} volume`}
            </span>
          </div>
          <ul className="min-w-0 divide-y divide-zinc-100 dark:divide-zinc-900">
            {event.markets.map((market) => (
              <li key={`${event.eventId}-${market.marketId}`} className="min-w-0">
                <TapeRow row={toMarketTradeRow(event, market)} kind="market" origin={origin} />
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
