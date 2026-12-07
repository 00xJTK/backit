"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";

/**
 * BK-32: a retry that actually re-runs the server read. `router.refresh()` re-renders this route
 * on the server, so a reader who lands during a 429 gets the market on the next try without the
 * link changing.
 */
export function RetryMarketButton() {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  return (
    <button
      type="button"
      disabled={pending}
      onClick={() => startTransition(() => router.refresh())}
      className="zine-btn inline-flex items-center justify-center bg-cobalt text-white text-xs font-extrabold px-4 py-2.5 rounded-xl disabled:opacity-60 disabled:cursor-wait"
    >
      {pending ? "Retrying…" : "Try again"}
    </button>
  );
}
