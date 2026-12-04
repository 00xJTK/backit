"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";

import { mergeTrades, parseTradeRows } from "@/lib/buffer";
import type { TradeRow } from "@/lib/tape";

export interface TapeSeed {
  rows: TradeRow[];
  /** ISO time of the server read that produced `rows`. */
  fetchedAt: string | null;
  error: string | null;
}

export interface TapeBuffer {
  rows: TradeRow[];
  updatedAt: string | null;
  /** Set when the last poll failed; the rows on screen are then stale, not gone. */
  error: string | null;
  refreshing: boolean;
  refresh: () => void;
}

const POLL_MS = 10_000;

const TapeBufferContext = createContext<TapeBuffer | null>(null);

export function useTapeBuffer(): TapeBuffer {
  const value = useContext(TapeBufferContext);
  if (!value) throw new Error("useTapeBuffer must be used inside TapeBufferProvider");
  return value;
}

interface FeedBody {
  rows?: unknown;
  fetchedAt?: unknown;
  message?: unknown;
}

/**
 * One buffer for the whole page.
 *
 * The server renders the first 20 rows; from then on this polls `/api/trades` every 10s,
 * merges by trade id (newest first, cap 60) and keeps the previous rows when a poll fails, so
 * a hiccup shows a stale notice instead of blanking the tape. Polling pauses while the tab is
 * hidden and catches up the moment it becomes visible again.
 */
export function TapeBufferProvider({ seed, children }: { seed: TapeSeed; children: ReactNode }) {
  const [rows, setRows] = useState<TradeRow[]>(seed.rows);
  const [updatedAt, setUpdatedAt] = useState<string | null>(seed.fetchedAt);
  const [error, setError] = useState<string | null>(seed.error);
  const [refreshing, setRefreshing] = useState(false);
  const inFlight = useRef(false);
  const alive = useRef(true);

  const refresh = useCallback(async () => {
    if (inFlight.current) return;
    if (typeof document !== "undefined" && document.visibilityState === "hidden") return;
    inFlight.current = true;
    setRefreshing(true);
    try {
      const response = await fetch("/api/trades", { headers: { accept: "application/json" }, cache: "no-store" });
      const body = (await response.json().catch(() => null)) as FeedBody | null;
      if (!response.ok || !Array.isArray(body?.rows)) {
        const message =
          typeof body?.message === "string" && body.message.trim()
            ? body.message
            : `The tape feed returned ${response.status}. Retrying every 10s.`;
        if (alive.current) setError(message);
        return;
      }
      const incoming = parseTradeRows(body.rows);
      if (!alive.current) return;
      setRows((held) => mergeTrades(held, incoming));
      setUpdatedAt(typeof body?.fetchedAt === "string" ? body.fetchedAt : new Date().toISOString());
      setError(null);
    } catch {
      if (alive.current) setError("Could not reach the tape. Retrying every 10s.");
    } finally {
      inFlight.current = false;
      if (alive.current) setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    alive.current = true;
    const timer = setInterval(() => {
      void refresh();
    }, POLL_MS);
    const onVisibility = () => {
      if (document.visibilityState === "visible") void refresh();
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      alive.current = false;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [refresh]);

  const value = useMemo<TapeBuffer>(
    () => ({
      rows,
      updatedAt,
      error,
      refreshing,
      refresh: () => {
        void refresh();
      },
    }),
    [rows, updatedAt, error, refreshing, refresh],
  );

  return <TapeBufferContext.Provider value={value}>{children}</TapeBufferContext.Provider>;
}
