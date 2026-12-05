"use client";

import Link from "next/link";
import { InkCharacter } from "@/components/InkCharacter";

export default function GlobalErrorPage({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="min-h-screen px-3 sm:px-4 py-12">
      <div className="paper-sheet mx-auto max-w-lg rounded-2xl border-2 border-ink shadow-[4px_4px_0_#18181B] p-7 text-center space-y-4">
        <InkCharacter variant="expired" className="w-24 h-24 mx-auto" />
        <span className="inline-block px-2.5 py-0.5 text-xs font-mono font-bold bg-coral-wash text-coral border border-ink rounded">
          SOMETHING WENT WRONG
        </span>
        <h1 className="font-[family-name:var(--font-display)] text-2xl font-bold text-ink">
          Could not load this page
        </h1>
        <p className="text-sm text-ink-muted">
          An upstream feed or request timed out. Try again or return to the live tape.
        </p>
        <div className="pt-2 flex flex-wrap items-center justify-center gap-2.5">
          <button
            type="button"
            onClick={() => reset()}
            className="zine-btn bg-white text-ink text-xs font-extrabold px-4 py-2.5 rounded-xl"
          >
            Try Again
          </button>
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
