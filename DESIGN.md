# Back or Fade (`backorfade`) — Design System & Surface Spec (`DESIGN.md`)

> **Brand:** **Back or Fade** (`backorfade`)
> **Tagline:** *"Watch live Solana prediction bets. Back them or fade them in one tap."*
> **Visual World:** Tactile Paper Zine — warm ruled/grid notebook paper, crisp black-ink borders, Electric Cobalt brand accents, bright Mint/Coral highlighter pops, and witty black-ink hand-drawn character reactions.
> **References:** Robin Notebook Portfolio (paper/margins/highlighter pills), Minimalistic Line-Art (highlighter washes + crisp ink illustrations), Café People (solid-silhouette + thin-stroke ink characters), Retro Web (tactile button press & badge energy).

---

## 1. Color Palette (Cobalt Brand + Mint/Coral Highlighter Pop on Warm Paper)

| Token | Hex | Usage |
|---|---|---|
| `--paper-bg` | `#FAF9F6` | Main page canvas (warm off-white notebook paper) |
| `--paper-margin` | `#EFECE6` | Subtle outer graph-paper margin on wide viewports |
| `--paper-card` | `#FFFFFF` | Feed rows, drawers, popovers, and elevated cards |
| `--paper-rule` | `#E6E2D8` | Horizontal notebook rules & subtle grid lines |
| `--ink` | `#18181B` | Primary text, 1.5px–2px borders, hard-offset shadows, ink characters |
| `--ink-muted` | `#52525B` | Secondary labels, timestamps, wallet short-ids |
| `--cobalt` | `#2563EB` | **Brand Accent:** Active tab fill, Primary CTA, Share / Blink action, links |
| `--sky-wash` | `#DBEAFE` | Soft blue highlighter wash for active badges & brand highlights |
| `--mint` | `#10B981` | **Back / YES / +PnL** primary fill & positive delta |
| `--mint-wash` | `#D1FAE5` | Highlighter wash for YES / Backed state |
| `--coral` | `#F43F5E` | **Fade / NO / -PnL** primary fill & negative delta |
| `--coral-wash` | `#FFE4E6` | Highlighter wash for NO / Faded state |
| `--lilac` | `#C4B5FD` | Secondary accent badge / sticker |

**Contrast & Accessibility:**
- Body text (`#18181B` on `#FAF9F6` / `#FFFFFF`) > 15:1.
- On `--mint` (`#10B981`), use `#18181B` ink text (high contrast).
- On `--cobalt` (`#2563EB`) and `--coral` (`#F43F5E`), use `#FFFFFF` text.
- Focus rings: `2px solid #2563EB` with `2px` offset.

---

## 2. Surfaces, Paper Texture & Tactile Depth

- **Paper Canvas:** Warm `#FAF9F6` with subtle horizontal ruled lines (`1px solid #E6E2D8` every `28px`); on desktop (`>= 1024px`), flanked by a subtle graph-paper margin (`#EFECE6`).
- **Feed Rows & Cards:** `#FFFFFF` background, `1.5px solid #18181B` border, `12px` radius, and a crisp `2.5px 2.5px 0 #18181B` hard-offset shadow.
- **Buttons (Tactile Stamp / Pill):** `1.5px solid #18181B`, `2px 2px 0 #18181B` shadow; on `:hover` shifts `(-1px, -1px)` with `3px 3px 0`; on `:active` presses down `(2px, 2px)` with `0px 0px 0` shadow. Minimum `44px` touch target on mobile.

---

## 3. Typography

- **Display / Headings:** `Space Grotesk` (700, tight tracking `-0.03em`).
- **Body / Feed Copy:** `Plus Jakarta Sans` (400, 500, 600).
- **Tabular Data / Money / Wallets:** `JetBrains Mono` (`font-variant-numeric: tabular-nums`) for cents (`86c`), USD (`$25.00`), PnL, timestamps, and truncated pubkeys (`CtHU…BPuU`).

---

## 4. Complete Surface & Responsive Map (Web + Mobile)

### Full Pages (2)
1. **`/` — Home (4-Tab Single Screen, `max-w-[720px]` centered feed)**
   - **Header:** `Back or Fade` wordmark + ink mascot, tagline (*"Watch live Solana prediction bets. Back them or fade them in one tap."*), **Stake Amount Selector** (`$5` default, `$25`, or custom `$5–$250`), and **Connect Wallet** button.
   - **4-Tab Strip** (horizontally scrollable on `< 640px`, `--cobalt` active tab):
     - **Tab 1 — Live Tape:** 10s-polled rolling feed (up to 60 trades), Sort (`Newest` / `Largest $`) + Size Filter (`All` / `$25+`), shared `TapeRow` with **`Back $X`**, **`Fade $X`**, and **`Share`**.
     - **Tab 2 — Trending:** Volume-sorted active markets using the same row layout, with **`YES $X`**, **`NO $X`**, and **`Share`**.
     - **Tab 3 — Top Traders:** Leaderboard rows (`winRatePct`, `volume`, `predictionsCount`) + latest trade from the live buffer (or *"no recent back on the tape"*).
     - **Tab 4 — My Bets:** Open positions (with *Manage / Claim on Jupiter* link), Recent Backs & Fades history (with Solscan links), and a Connect Wallet empty state.
2. **`/b/predict/[id]` — Standalone Share / Blink Fallback Page**
   - Matching Paper Zine style for anyone opening a shared link outside X.
   - Event Title, outcome, live YES/NO cents, custom `$5–$250` stake input, Back/Fade execution, and a clean **Dead/Expired Market** fallback state (never 500s) with a button back to `/`.

### Overlays & Popovers on `/` (3)
3. **Sign Drawer (Desktop Slide-over / Mobile Bottom Sheet):**
   - *Confirm State:* Original bet context, stance (`Backing` or `Fading`), USDC balance, `$5–$250` stake selector, estimated shares + max payout, `Confirm & Sign` CTA.
   - *Receipt State:* Confirmed shares, clickable Solscan link, `Share Receipt Card` button, `Manage / Claim on Jupiter` link.
4. **Share Sheet (Modal / Popover):**
   - Opens from any `Share` button to preview/copy the Blink URL or post directly to X.
5. **Wallet / Profile Popover (Header Dropdown):**
   - Live USDC + SOL balances, editable Display Name (`localStorage`), Copy Address button, quick link to `My Bets`, and `Disconnect`.

### Generated Visual Asset (1)
6. **`/api/og/[type]/[id]` — 1200×630 Social Card:**
   - Paper Zine layout with `Back or Fade` branding, tagline, Event Title + outcome, live YES/NO cents, volume, and clean fallback layout for expired markets.

---

## 5. Hand-Drawn Ink Characters & Animations

- **Ink Characters (modular SVGs, swappable with PNG/GIFs):** Header Mascot, Back Cheer Character (leaping with mint sparks), Fade Contrarian Character (ducking/counter-punching with coral lines), Empty/Waiting Mug Character, and Tx Confirmed Flag Character.
- **Motion:** Mint/Coral card flash + rotated `"BACKED $X!"` / `"FADED $X!"` stamp pop (`320ms` spring), drawer slide-over/bottom-sheet transitions, tactile button press. Respect `prefers-reduced-motion: reduce`.

---

## 6. Guardrails

- Never render raw micro-USD numbers without `src/lib/tape.ts` / `src/lib/units.ts` helpers.
- No fake/mock trades (`R-QUAL-3`): empty states and honest labels only.
- Never expose `JUPITER_API_KEY` or server RPC keys in client bundles (`R-SEC-1`).
