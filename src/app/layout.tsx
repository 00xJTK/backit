import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import MirrorWalletProvider from "@/components/MirrorWalletProvider";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Back or Fade",
  description: "Watch live Solana prediction bets. Back them or fade them in one tap.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <MirrorWalletProvider>{children}</MirrorWalletProvider>
      </body>
    </html>
  );
}
