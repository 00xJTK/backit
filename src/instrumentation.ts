/**
 * BK-35. Runs once when the server process starts, before the first request is served.
 *
 * The warm pass is fired and not awaited: a slow or throttled upstream must never delay the site
 * opening. A failure inside it is logged and ignored.
 */
export async function register(): Promise<void> {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { warmTapeCache } = await import("./lib/warm.ts");
  void warmTapeCache();
}
