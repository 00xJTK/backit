import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Back or Fade",
    short_name: "Back or Fade",
    description: "Watch live Solana prediction bets. Back them or fade them in one tap.",
    start_url: "/",
    display: "standalone",
    background_color: "#FAF9F6",
    theme_color: "#2563EB",
    icons: [
      {
        src: "/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
      },
    ],
  };
}
