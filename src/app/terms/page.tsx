import type { Metadata } from "next";
import Link from "next/link";
import { InkCharacter } from "@/components/InkCharacter";

export const metadata: Metadata = {
  title: "Terms — Back or Fade",
  description: "Terms of use for Back or Fade.",
};

export default function TermsPage() {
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
            TERMS
          </span>
        </div>

        <h1 className="font-[family-name:var(--font-display)] text-2xl font-bold text-ink">
          Terms of Use
        </h1>

        <div className="space-y-3 text-sm text-ink leading-relaxed">
          <p>
            <strong>Non-custodial interface.</strong> Back or Fade builds Solana prediction
            transactions via Jupiter APIs and asks your connected wallet (Solflare or Phantom) to
            sign. We never hold custody of your funds or private keys.
          </p>
          <p>
            <strong>Settlement &amp; risk.</strong> Prediction markets carry financial risk and
            settle in USDC on Solana according to Jupiter&apos;s market rules. Only stake amounts
            you are prepared to lose.
          </p>
          <p>
            <strong>As-is availability.</strong> Market odds, positions, and live tape feeds come
            directly from upstream APIs and may be delayed or unavailable.
          </p>
        </div>

        <div className="pt-2 flex items-center justify-between text-xs font-mono">
          <Link
            href="/"
            className="zine-btn bg-cobalt text-white font-bold px-4 py-2 rounded-xl"
          >
            ← Back to Live Tape
          </Link>
          <Link href="/privacy" className="text-cobalt font-bold hover:underline">
            Privacy →
          </Link>
        </div>
      </div>
    </div>
  );
}
