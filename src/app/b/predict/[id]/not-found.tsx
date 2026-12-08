import Link from "next/link";
import { InkCharacter } from "@/components/InkCharacter";
import { MARKET_UNAVAILABLE_BADGE, unavailableMessage, unavailableTitle } from "@/lib/market-view";

/**
 * BK-40: this boundary is reached only through `notFound()` from the market page, which happens
 * only when Jupiter answered 404 (a market that does not exist). The response carries a real 404
 * status, and the reader still gets the market's own copy and a way back to the tape instead of
 * the generic root 404. A throttled or broken upstream does not come here: it renders the page
 * with a 200 and the "Jupiter is busy, retrying" line, because busy is not missing.
 */
export default function MarketNotFoundPage() {
  return (
    <div className="min-h-screen px-3 sm:px-4 py-10">
      <div className="paper-sheet mx-auto max-w-xl rounded-2xl border-2 border-ink shadow-[4px_4px_0_#18181B] p-6 sm:p-8 space-y-4 text-center">
        <InkCharacter variant="expired" className="w-20 h-16 mx-auto" />
        <span className="inline-block px-2.5 py-0.5 text-xs font-mono font-bold bg-coral-wash text-ink border border-ink rounded">
          {MARKET_UNAVAILABLE_BADGE}
        </span>
        <h1 className="font-[family-name:var(--font-display)] text-2xl font-bold text-ink">
          {unavailableTitle("missing")}
        </h1>
        <p className="text-sm text-ink-muted max-w-md mx-auto">{unavailableMessage("missing", null)}</p>
        <div className="pt-2">
          <Link
            href="/"
            className="zine-btn inline-flex items-center justify-center bg-cobalt text-white text-xs font-extrabold px-4 py-2.5 rounded-xl"
          >
            ← Back to Live Tape
          </Link>
        </div>
      </div>
    </div>
  );
}
