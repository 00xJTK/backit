"use client";

import { useRef, useState, type KeyboardEvent } from "react";

import LivePanel from "@/components/LivePanel";
import { TapeBufferProvider } from "@/components/TapeBuffer";
import TradersPanel from "@/components/TradersPanel";
import TrendingPanel from "@/components/TrendingPanel";
import type { TraderRow } from "@/lib/leaderboard";
import type { TradeRow } from "@/lib/tape";
import type { TrendingEvent } from "@/lib/trending";

export interface TapeTabsProps {
  feed: { rows: TradeRow[]; fetchedAt: string | null; error: string | null };
  traders: { rows: TraderRow[]; error: string | null };
  trending: { events: TrendingEvent[]; error: string | null };
  origin: string;
}

const TABS = [
  { id: "live", label: "Live" },
  { id: "traders", label: "Top traders" },
  { id: "trending", label: "Trending" },
] as const;

type TabId = (typeof TABS)[number]["id"];

/**
 * The three tabs, as real tabs: `role="tablist"` with `aria-selected` on the active one, and
 * Left/Right/Home/End moving focus and selection together. All three panels stay mounted so
 * switching tabs never refetches and the live buffer keeps filling while you read Trending.
 */
export default function TapeTabs({ feed, traders, trending, origin }: TapeTabsProps) {
  const [active, setActive] = useState<TabId>("live");
  const buttons = useRef<Partial<Record<TabId, HTMLButtonElement | null>>>({});

  function onKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    let next = index;
    if (event.key === "ArrowRight") next = (index + 1) % TABS.length;
    else if (event.key === "ArrowLeft") next = (index - 1 + TABS.length) % TABS.length;
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = TABS.length - 1;
    else return;
    event.preventDefault();
    const id = TABS[next].id;
    setActive(id);
    buttons.current[id]?.focus();
  }

  return (
    <TapeBufferProvider seed={feed}>
      <div
        role="tablist"
        aria-label="Tape views"
        className="grid w-full min-w-0 grid-cols-3 gap-1 rounded-full border border-zinc-200 p-1 dark:border-zinc-800"
      >
        {TABS.map((tab, index) => {
          const selected = active === tab.id;
          return (
            <button
              key={tab.id}
              ref={(node) => {
                buttons.current[tab.id] = node;
              }}
              id={`tab-${tab.id}`}
              role="tab"
              type="button"
              aria-selected={selected}
              aria-controls={`panel-${tab.id}`}
              tabIndex={selected ? 0 : -1}
              onClick={() => setActive(tab.id)}
              onKeyDown={(event) => onKeyDown(event, index)}
              className={
                selected
                  ? "min-h-10 min-w-0 rounded-full bg-zinc-900 px-2 text-sm font-medium text-white focus-visible:outline-2 focus-visible:outline-offset-2 dark:bg-zinc-50 dark:text-zinc-900"
                  : "min-h-10 min-w-0 rounded-full px-2 text-sm font-medium text-zinc-600 hover:bg-zinc-100 focus-visible:outline-2 focus-visible:outline-offset-2 dark:text-zinc-400 dark:hover:bg-zinc-900"
              }
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      <div className="min-w-0 pt-4">
        <div
          role="tabpanel"
          id="panel-live"
          aria-labelledby="tab-live"
          hidden={active !== "live"}
          className="min-w-0"
        >
          <LivePanel origin={origin} />
        </div>
        <div
          role="tabpanel"
          id="panel-traders"
          aria-labelledby="tab-traders"
          hidden={active !== "traders"}
          className="min-w-0"
        >
          <TradersPanel rows={traders.rows} error={traders.error} origin={origin} />
        </div>
        <div
          role="tabpanel"
          id="panel-trending"
          aria-labelledby="tab-trending"
          hidden={active !== "trending"}
          className="min-w-0"
        >
          <TrendingPanel events={trending.events} error={trending.error} origin={origin} />
        </div>
      </div>
    </TapeBufferProvider>
  );
}
