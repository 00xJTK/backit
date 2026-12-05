"use client";

import { useSyncExternalStore } from "react";

const subscribe = () => () => {};
const readViewerZone = (): string => Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
const readServerZone = (): null => null;

/**
 * The viewer's IANA zone, and `null` until the browser has hydrated.
 *
 * A server render cannot know where the reader is, so it hands back `null` and the caller
 * falls back to an explicit "UTC" label. Using the server snapshot for hydration is what
 * keeps the two renders identical: the local wall clock appears one commit later, never as
 * a mismatch React would warn about.
 */
export function useViewerTimeZone(): string | null {
  return useSyncExternalStore(subscribe, readViewerZone, readServerZone);
}
