import type { Metadata } from "next";
import Link from "next/link";
import { InkCharacter } from "@/components/InkCharacter";

export const metadata: Metadata = {
  title: "Privacy — Back or Fade",
  description: "How Back or Fade handles wallet data and browser storage.",
};

export default function PrivacyPage() {
  return (
    <div className="min-h-screen px-3 sm:px-4 py-8 sm:py-12">
      <div className="paper-sheet mx-auto max-w-xl rounded-2xl border-2 border-ink shadow-[4px_4px_0_#18181B] p-6 sm:p-8 space-y-5">
        <div className="flex items-center justify-between border-b border-ink/20 pb-3">
          <Link href="/" className="inline-flex items-center gap-2">
            <span className="w-8 h-8 rounded-lg bg-cobalt border-[1.5px] border-ink shadow-[2px_2px_0_#18181B] flex items-center justify-center">
              <InkCharacter variant="mascot" className="w-5 h-5" />
            </span>
            <span className="font-[family-name:var(--font-display)] font-bold text-lg text-ink">
              Back or Fade
            </span>
          </Link>
          <span className="px-2 py-0.5 text-xs font-mono font-bold bg-sky-wash text-cobalt border border-ink rounded">
            PRIVACY
          </span>
        </div>

        <h1 className="font-[family-name:var(--font-display)] text-2xl font-bold text-ink">
          Privacy Policy
        </h1>

        <div className="space-y-3 text-sm text-ink leading-relaxed">
          <p>
            <strong>No accounts, no database.</strong> Back or Fade does not collect emails,
            passwords, or user profiles on a backend server.
          </p>
          <p>
            <strong>Browser-only receipts.</strong> When you sign a bet, your transaction signature
            receipt and optional display name are stored locally in your browser&apos;s{" "}
            <code className="font-mono text-xs bg-white px-1.5 py-0.5 rounded border border-ink/25">
              localStorage
            </code>
            , scoped per wallet address. Clearing browser storage removes only local receipts.
          </p>
          <p>
            <strong>Public chain &amp; Jupiter reads.</strong> Open positions and live trades are
            fetched from public Solana RPCs and Jupiter prediction endpoints using your public
            wallet address when connected.
          </p>
          <p>
            <strong>No tracking analytics.</strong> We do not run third-party ad trackers or
            behavioral analytics scripts.
          </p>
        </div>

        <div className="pt-2 flex items-center justify-between text-xs font-mono">
          <Link
            href="/"
            className="zine-btn bg-cobalt text-white font-bold px-4 py-2 rounded-xl"
          >
            ← Back to Live Tape
          </Link>
          <Link href="/terms" className="text-cobalt font-bold hover:underline">
            Terms →
          </Link>
        </div>
      </div>
    </div>
  );
}
