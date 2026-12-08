import type { Metadata } from "next";
import type { ReactNode } from "react";
import { JetBrains_Mono, Plus_Jakarta_Sans, Space_Grotesk } from "next/font/google";
import { SolanaProviders } from "@/components/SolanaProviders";
import { resolveSiteUrl } from "@/lib/site-url";
import "./globals.css";

const spaceGrotesk = Space_Grotesk({
  variable: "--font-space-grotesk",
  subsets: ["latin"],
  weight: ["600", "700"],
});

const plusJakartaSans = Plus_Jakarta_Sans({
  variable: "--font-plus-jakarta-sans",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
});

const jetBrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains-mono",
  subsets: ["latin"],
  weight: ["500", "700", "800"],
});

/**
 * BK-39: the app never declared `metadataBase`, so Next resolved every relative descriptor
 * (`/opengraph-image`, the market page's `/api/og/predict/…`) against the origin of whatever
 * process rendered the tag — `http://localhost:3000` from the build and `http://localhost:3210`
 * behind the tunnel. That is the whole defect: the images were fine, the address was this box.
 *
 * Setting `metadataBase` once here makes every share image absolute and https; the pages keep
 * using relative paths and need no edit.
 *
 * Why the host is `null` rather than `requestHostFromHeaders(await headers())`: next.config.ts
 * sets `cacheComponents: true`, and a root `generateMetadata()` that reads request headers is
 * uncached runtime data, which fails the prerender of `/_not-found` ("Next.js encountered
 * uncached or runtime data in generateMetadata()"). Verified with `npx next build`. So the
 * origin is resolved without the request: `NEXT_PUBLIC_APP_URL` when set, otherwise the known
 * public domain (never a loopback origin in production — see `resolveSiteUrl`). When the env
 * var is absent at build time the tags still point at the public domain, which is correct.
 */
export const metadata: Metadata = {
  metadataBase: new URL(resolveSiteUrl(process.env.NEXT_PUBLIC_APP_URL, null)),
  title: "Back or Fade — Live Solana Prediction Bets",
  description: "Watch live Solana prediction bets. Back them or fade them in one tap.",
  openGraph: {
    title: "Back or Fade",
    description: "Watch live Solana prediction bets. Back them or fade them in one tap.",
  },
  twitter: {
    card: "summary_large_image",
    title: "Back or Fade",
    description: "Watch live Solana prediction bets. Back them or fade them in one tap.",
  },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="en"
      className={`${spaceGrotesk.variable} ${plusJakartaSans.variable} ${jetBrainsMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <SolanaProviders>{children}</SolanaProviders>
      </body>
    </html>
  );
}
