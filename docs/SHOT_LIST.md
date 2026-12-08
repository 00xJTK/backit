# Shot list — the ninety-second demo (BK-19)

Everything here happens on camera. No slides, no mock numbers. The only thing that needs a human is
the wallet: the trade has to be signed by a wallet with its own USDC, which is the whole point of the
clip.

## Before you press record

- [ ] Wallet with **at least $12 USDC on Solana mainnet** (one $5 back, one $5 fade, plus fees).
  Fees are cents; the second trade is what makes the clip honest about Fade.
- [ ] Two browsers, or one browser and a phone: the recording machine on
  `https://backorfade.agoro.com.ng`, and the phone on the same URL for the phone shot.
- [ ] Wallet extension on the recording machine, unlocked, on the same wallet as the phone.
- [ ] Recorder set to **1280x720 or larger, 30fps, microphone on**. One continuous take.
- [ ] Browser zoom at 100%, and every other tab closed.
- [ ] Say the first line out loud before clicking record, so the audio is not flat for two seconds.

If the key is throttled you will now see *"Jupiter is busy right now. Nothing was signed"* rather
than a silent failure. If that appears, stop, wait ten seconds, start again. Do not cut it out.

## The take, beat by beat

| Time | On screen | Say, roughly |
| --- | --- | --- |
| 0:00 | The tape, rows arriving | "This is what people are actually doing on Jupiter prediction markets right now. Every row is a real trade." |
| 0:08 | Hover one row, its market, price in cents, close time | "Each row carries the market, the price, and when it closes. This one closes in about six hours." |
| 0:18 | Press **Back $5**, drawer opens | "Back repeats the trade in front of me." |
| 0:24 | Point at the price and the stake | "Five dollars, at this price, one signature." |
| 0:30 | Wallet prompt appears | "The wallet asks me to sign. The app never holds a key." |
| 0:34 | Sign. Signature appears with the Solscan link | "Signed. There is the transaction." |
| 0:40 | Cut to the phone, same market open on `/b/predict/<id>` | "Same market, on a phone, from the share link." |
| 0:52 | Back on the desktop, a **different** row, press **Fade $5** | "Now the other side. Fade takes the opposite side of this trade." |
| 1:00 | Say the price out loud as the drawer shows it | "It is buying NO at this price, not YES." |
| 1:06 | Sign | — |
| 1:10 | Open the `/b/predict/<id>` page, scroll the rules | "Every market page carries the resolution rules exactly as Jupiter publishes them." |
| 1:22 | Hold on the first Solscan link | "Both of those are on chain. That is the whole product." |

Target 80 to 100 seconds. Faster is fine; long is not.

## What to hand back

1. The video file, anywhere I can read it on this box.
2. **The two signatures.** I need them for the write-up's proof slot and for the README.
3. Three stills, if the recorder can export frames: the tape, one row close-up, the `/b/` page.

## What I do with it

- Fill the signature slot in `docs/SUBMISSION.md` and the README.
- Check both signatures resolve on Solscan before the pack goes out.
- Add the stills to the submission, and close BK-03, BK-19 and BK-21 in one commit.

## If something goes wrong on camera

- **Jupiter busy**: the new message says nothing was signed. Wait ten seconds, retake.
- **Wallet rejects**: the drawer leaves the screen unchanged and says why. That is a good moment to
  keep if it happens early, and a reason to retake if it happens at the signature.
- **Insufficient USDC**: stop and top up, do not narrate around it.
