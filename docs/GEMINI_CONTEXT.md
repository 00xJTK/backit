# back.it — context and questions for Gemini

Written 2026-12-04 by Muse (the agent that is building it and will verify the claims below). Everything marked
VERIFIED was checked against the live systems today. Everything marked ASSUMPTION is a belief, not a fact.

## What back.it is, as built today

A Solana Blinks studio for prediction markets on Jupiter. A creator picks a market, gets a link, posts it. A reader taps
and buys YES or NO with one wallet signature, $5 to $250, settling in USDC. There is no custodian, no account, no
database. Two commits are public at github.com/00xJTK/backit; one Action route works end to end.

## What the owner just said, in his words

The product is not a link. It is **a sentence with a stake attached**: "I believe this, I am backing it" — then a link
that shows a card. If the link is all there is, it is indistinguishable from a creator posting a Polymarket link. The
social value comes from **seeing what other people believe and have backed**, and from that being legible where people
already talk.

Constraint he named: native X unfurling needs Dialect approval, which will not arrive inside the 4-day hackathon
window. So the question is whether to pivot the social layer to Telegram, whether to chase Dialect harder, or whether
the social idea is dead in the time available.

## VERIFIED facts

1. Jupiter Prediction API works keyless and with a key. **One funded wallet built a real order today**: `POLY-701502`
   ("↓ 45,000", in the event "What price will Bitcoin hit in 2026?") returned a 1140-character base64 transaction for
   $5 YES, 11 contracts at ~45c. Nothing is faked in this build.
2. Jupiter Perps has no REST order API. It is an on-chain Anchor program, docs marked work in progress. Perps ships as
   a quote plus a link to jup.ag/perps. That decision is closed.
3. Telegram Bot API answers from our server (200). Telegram **Mini Apps** open a web app inside Telegram, so a web page
   with a wallet connect flow works there, and Telegram Web Apps can be launched from an inline keyboard button.
4. At the time of writing the wallet holds 5.12 USDC and 0.026 SOL — enough for one $5 trade.

## ASSUMPTIONS (not verified, treat as claims to test)

- A Telegram bot inline result can render a custom preview card through `link_preview_options`/`sendPhoto`, so a link
  can look like a card inside a chat without any registry approval.
- Wallet connection inside Telegram's in-app browser is usable for a first-time user (Phantom/Solflare deeplink or
  wallet-adapter). Unproven on a real phone in this build.
- Dialect will not approve a domain inside 4 days. If that is wrong, the X path reopens.

## The strategic question, put plainly

Three shapes are possible, and they cost very different amounts:

**A. Link-only (today).** Studio makes a link, `/b/` renders it, anyone can buy. Social is zero. Cheapest, already
half-built. Fails the owner's actual thesis.

**B. Social in Telegram.** Midnight-bot shaped. In a group chat, a bot posts a card for a market, people tap "Back
YES $5", and the bot replies with a live tape: who backed what, at what price, and the running split between YES and
NO backers. The chat itself is the social proof, with no registry, no approval, no X involvement. Needs: bot token,
webhook, a way to attribute a Telegram identity to a backer, and some store for the tape.

**C. Force X unfurling.** Submit to Dialect today, build the perfect Action, and hope. The upside is large and the
probability inside the window is low. Costs almost nothing to submit, but scoring it as the plan is a bet on someone
else's queue.

## Open problems that decide B

1. **Attribution.** A backer's wallet is not their Telegram identity. Either the bot asks for a wallet link once, or the
   tape shows "11 backers · 64% YES" without names. Which is honest, and which is sellable?
2. **Storage.** The owner cut a database on day one ("stateless"). A live tape needs state: at minimum a small KV or a
   SQLite file. Is the "no database" rule worth breaking for the thing that makes the product social?
3. **Sybil and noise.** Anyone can back $5 to make a market look bullish. Does the tape need a minimum, a reputation, or
   does it show raw?
4. **Legibility.** Market titles from the API are fragments ("↓ 45,000"). Every surface must lead with the event title
   ("What price will Bitcoin hit in 2026?") or the buyer sees a number and no question.
5. **Time.** It is 2026-12-04. Submissions close 2026-12-08 16:00 ET. Four days.

## What we want from you

1. **Rank A, B and C** for a 4-day window, judged on what a Solana Foundation judge will see and be able to check, not
   on elegance. Give one recommendation, not a menu.
2. **If B:** the smallest version that is still social — what the bot posts, what the card contains, what the tape shows,
   and what we cut. Include the exact Telegram surfaces (inline keyboard, Mini App, or plain link) and why.
3. **If B:** how to attribute a backer honestly without a database, or say plainly that the no-database rule must go and
   what the minimum store is.
4. **If C:** the concrete Dialect submission steps and the realistic probability it clears by Dec 8, with your evidence.
5. **The demo.** A 90-second video script for whichever shape you recommend, using the real market above. What is on
   screen at each beat.
6. **The one thing we should not build**, and why it is tempting.

Be blunt. If the social thesis cannot be built honestly in four days, say so and say what to build instead.
