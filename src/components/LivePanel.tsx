"use client";

import { useState } from "react";

import TapeRow from "@/components/TapeRow";
import { useTapeBuffer } from "@/components/TapeBuffer";
import { BUFFER_CAP, clockTime, filterByMinAmount } from "@/lib/buffer";

type Filter = "all" | "big";

const FILTERS: { id: Filter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "big", label: "$25+" },
];

function Retry({ onClick, busy }: { onClick: () => void; busy: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={busy}
      className="inline-flex min-h-11 items-center rounded-full bg-zinc-900 px-5 text-sm font-medium text-white transition-colors hover:bg-zinc-700 disabled:opacity-50 dark:bg-zinc-50 dark:text-zinc-900 dark:hover:bg-zinc-300"
    >
      {busy ? "Refreshing…" : "Refresh now"}
    </button>
  );
}

/** The Live tab: the rolling buffer, the honest label, the size filter and its empty states. */
export default function LivePanel({ origin }: { origin: string }) {
  const { rows, updatedAt, error, refreshing, refresh } = useTapeBuffer();
  const [filter, setFilter] = useState<Filter>("all");
  const visible = filter === "big" ? filterByMinAmount(rows) : rows;
  const empty = rows.length === 0;

  return (
    <div className="flex min-w-0 flex-col">
      <div className="flex min-w-0 flex-col gap-3 pb-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="min-w-0 break-words text-xs text-zinc-600 dark:text-zinc-400">
          {`${rows.length} of the last ${BUFFER_CAP} backs · updated ${clockTime(updatedAt)} · refreshes every 10s`}
        </p>

        <div
          role="group"
          aria-label="Filter backs by size"
          className="flex w-fit shrink-0 gap-1 rounded-full border border-zinc-200 p-1 dark:border-zinc-800"
        >
          {FILTERS.map((option) => (
            <button
              key={option.id}
              type="button"
              aria-pressed={filter === option.id}
              onClick={() => setFilter(option.id)}
              className={
                filter === option.id
                  ? "min-h-9 rounded-full bg-zinc-900 px-4 text-sm font-medium text-white dark:bg-zinc-50 dark:text-zinc-900"
                  : "min-h-9 rounded-full px-4 text-sm font-medium text-zinc-600 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-900"
              }
            >
              {option.label}
            </button>
          ))}
        </div>
      </div>

      {rows.length > 0 && error && (
        <p
          role="status"
          className="mb-3 break-words rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-900 dark:bg-amber-950 dark:text-amber-200"
        >
          {`Feed stalled — showing the last ${rows.length} backs from ${clockTime(updatedAt)}. ${error}`}
        </p>
      )}

      {empty && error && (
        <div className="flex flex-col items-start gap-3 rounded-2xl border border-zinc-200 p-5 dark:border-zinc-800">
          <p className="text-sm font-medium text-zinc-900 dark:text-zinc-50">The tape is not answering.</p>
          <p className="break-words text-sm text-zinc-600 dark:text-zinc-400">{error}</p>
          <Retry onClick={refresh} busy={refreshing} />
        </div>
      )}

      {empty && !error && (
        <div className="flex flex-col items-start gap-3 rounded-2xl border border-zinc-200 p-5 dark:border-zinc-800">
          <p className="text-sm font-medium text-zinc-900 dark:text-zinc-50">The tape is quiet.</p>
          <p className="break-words text-sm text-zinc-600 dark:text-zinc-400">
            The feed returns the newest 20 backs and it is empty right now. This tab retries every 10s.
          </p>
          <Retry onClick={refresh} busy={refreshing} />
        </div>
      )}

      {!empty && visible.length === 0 && (
        <div className="flex flex-col items-start gap-3 rounded-2xl border border-zinc-200 p-5 dark:border-zinc-800">
          <p className="text-sm font-medium text-zinc-900 dark:text-zinc-50">No $25+ backs in this buffer.</p>
          <p className="break-words text-sm text-zinc-600 dark:text-zinc-400">
            {`The buffer holds ${rows.length} backs and none of them is $25 or more. Most backs on the tape are small — switch to All to see all ${rows.length}.`}
          </p>
        </div>
      )}

      {visible.length > 0 && (
        <ul className="min-w-0 divide-y divide-zinc-200 dark:divide-zinc-800">
          {visible.map((row) => (
            <li key={row.id} className="min-w-0">
              <TapeRow row={row} kind="trade" origin={origin} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
