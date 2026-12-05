# Market data, measured 2026-12-05 01:05Z

- **Upstream status is stale.** Event "76ers vs. Hawks": `closeTime` 04 Dec 05:00Z, still `status: "open"` on both markets,
  twenty hours later. Filtering by status alone lists finished games as bettable.
- **Windows are labelled in ET.** "Solana Up or Down — December 4, 8:00PM-8:05PM ET" is 02:00 on 5 December in UTC+1. The
  data is fresh; the label is foreign.
- **`search=` is ignored** by `/events`: `?search=solana` returned Fed Decision and Bitcoin events.
- **bisonfi five-minute markets** return `buyYesPriceUsd: 0` and `buyNoPriceUsd: 0`, so they are correctly excluded from
  Trending but would render as 0c if shown.
- **Bare thresholds** are the norm: "↑ 100", "↓ 40,000", "December 31, 2026" — meaningless without a target/close label.
- Feed freshness at the same moment: 20 rows, newest 0.7 min, median 4.4 min, oldest 13 min; buffer grew 20 to 21 in 18s.
