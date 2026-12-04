# Design brief for Gemini: Back or Fade

You are designing the interface for **Back or Fade**, a Solana prediction-market product entered in the Solana perps and
prediction-markets hackathon. Deadline Tuesday 8 December 2026, 16:00 ET. Judges are operators from Phoenix, Solflare and
World, and their only question is: could this be a real product that people actually use?

## Locked copy, use it verbatim

- Header / title: **Back or Fade**
- Tagline: **Watch live Solana prediction bets. Back them or fade them in one tap.**
- Row buttons: **Back $5** and **Fade $5**, with **Share** beside them.

## What the product is

One homepage, three tabs. It shows real money moving on real prediction markets, right now, and lets a visitor take the
same side or the opposite side in one tap plus one wallet signature.

- **Live** (default): the last backs across every market, newest first. Each row: event title, then the market or outcome,
  then the side, the price in cents, the size in dollars, a shortened wallet, and how long ago.
- **Top traders**: leaderboard wallets ranked by win rate and volume. Where that wallet has a recent back on the tape, show
  it; where it does not, say so plainly.
- **Trending**: events by volume, markets expanded underneath, each with price and the two buttons.

## The row is the product

Every row carries **Back $5**, **Fade $5**, **Share**. Backing takes the same side; fading takes the opposite side and must
show that side's own price before the wallet prompt. Share copies a per-market link and previews a 1200x630 card.

## Real data to design against, not invented numbers

- A market: event "What price will Bitcoin hit in 2026?", market "↓ 45,000", YES 42c, NO 59c.
- A trade row: wallet `2JQU…qBL7`, sold YES at 19c, size $47.16, "Bologna FC 1909 vs. AS Roma".
- The feed's typical row is small: median $7.95, largest $53.16 of the last twenty. A design that only looks good with
  four-figure rows is a design for a feed that does not exist.
- Event titles are bare fragments like "↓ 45,000". The event title must always appear above the market title.

## Constraints that are not negotiable

1. Mobile first, 390px wide, one thumb. Desktop is the second view.
2. No login, no account, no email, no database. A visitor with no wallet sees the tape immediately.
3. Four states for every data view: loading, empty, error, success. The empty state names why it is empty, and never
   pretends a filter is a product.
4. Ten-second refresh with a visible "updated at" time. No implication of real-time streaming.
5. Buttons are honest: "one tap plus one wallet signature", never "instant".
6. No dark patterns, no urgency timers, no invented social proof, no fake PnL.
7. Accessibility: real buttons, visible focus, 44px targets, 4.5:1 contrast.

## Existing visual direction

Dark surface `#0b0e14`, one accent `#4ec9a5`, generous spacing, numbers given room to be read. The card is 1200x630 with
the event title above the market title, the two prices, and the product name.

## What to give back

1. The homepage in three tabs, mobile and desktop, in the four states.
2. The row anatomy, spelled out, with the two buttons and Share.
3. The `Back $5` sheet: side, price, size, "one tap + wallet signature", confirm and cancel.
4. The `Share` panel: card preview, link, copied state.
5. The 1200x630 card.
6. The empty, error and quiet-tape states, which is where most of these products look broken.

Do not design features outside this list. The build has three days and one engineer.
