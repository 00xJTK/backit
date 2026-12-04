# back.it requirements

Every ticket cites at least one id below. `tools/ledger.py` fails a ticket that names an id which is not in this
table, and fails a ticket with no requirement at all.

| id | requirement | source |
|---|---|---|
| R-FR-1 | A Solana Action under `/api/actions/**` returns a schema-valid `ActionGetResponse` on GET and a signable base64 `transaction` on POST, for prediction markets; every number shown comes from Jupiter, never from a constant. | PRD Flow A/B |
| R-FR-2 | Every Action route and `actions.json` answers OPTIONS and carries `X-Action-Version: 2.1.3` and `X-Blockchain-Ids: solana:5eykt4UsFv8P8NJdTREpY1vzqKqZKvdp`; CORS is `*` on reads. | API contract |
| R-FR-3 | A Blink survives outside X: the same market is reachable and executable on the `/b/{type}/{id}` web page, because native X unfurling needs Dialect approval we do not control. | Decision 2026-12-04 |
| R-FR-4 | The Studio turns a chosen market into a shareable link (dial.to and `/b/`), with the live OG card previewed before sharing. | PRD Module B |
| R-FR-5 | A market is backed in public: a post shows who backed which side and at what price, and the same market shows a running split between YES and NO backers. A link without visible other backers is not this product. | Decision 2026-12-04 (Temi) |
| R-SEC-1 | `JUPITER_API_KEY` and the RPC key never appear in a client bundle or a `NEXT_PUBLIC_*` variable that is read on the server. | Engineering rule 1 |
| R-SEC-2 | A wallet address is validated, and an amount is bounded $5–$250 and scaled to 6 decimals, before any upstream call. | Engineering rule 4 |
| R-QUAL-1 | No route under `/api/actions/**` returns HTML or a 500; every failure is HTTP 400 with `{ "message": "<reason>" }` and the Action headers. | Engineering rule 5 |
| R-QUAL-2 | The repo typechecks and builds (`npx tsc --noEmit`, `npm run build`) with no `any` and no `@ts-ignore`. | AGENTS.md |
| R-QUAL-3 | No transaction is ever shown, faked, or described as executed unless a signature exists on Solana and is linked. | Decision 2026-12-04 |
| R-DIST-1 | Submissions close Tuesday 8 December 2026, 16:00 ET. Anything not submitted by then does not exist. | Hackathon page |

## The two things this project may never do

1. Show a trade that did not happen. A mock transaction is a lie a judge can check in one click.
2. Promise native X unfurling. We build for `dial.to` and `/b/`, and treat an X unfurl as upside.

### R-FR-6 — Every row has three actions, and Fade is one of them
A row carries **Mirror** (buy the same side), **Fade** (buy the opposite side of the same market) and **Share** (copy the
`/b/<marketId>` link and its card). Fade shows the opposite side's own live price before signing, and its copy never
implies a bet against a named person.

### R-DIST-2 — A ninety-second demo that survives a sceptical viewer
A single unedited capture, on mainnet, showing: the live tape moving, one Mirror, one Fade, one Share, and the resulting
signature visible on a block explorer. No slide in place of a screen, no invented number.
### R-FR-7 — A buyer can see what they bought, without an account
After a signature, the position and its receipt are visible on the site itself: live positions from Jupiter for the
connected wallet, and the signed receipts kept locally in the browser. No account, no server-side storage, no email.
A wallet that has never bought anything gets an honest empty state with one call to action.
