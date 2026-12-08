---
id: BK-45
title: "The tape's Back button sent the amount under a key Jupiter does not read"
requirements: [R-FR-1, R-QUAL-3]
state: DONE
owner: Muse
estimate: 0.05d
blocked_by: []
gate: G3
---

# BK-45 — "Please enter an amount", and no wallet prompt

## Seen by the principal at 21:50 on 2026-12-08

Connected wallet, tape, press Back, no wallet window. The message was "Please enter an amount".

## Reproduced here, and the difference that found it

The tape's drawer posts to `POST /api/actions/predict/<id>?side=yes&amount=5` with `{account}`. The
market page posts to `POST /api/mirror/order`. Same key, same endpoint upstream, two results:

```
tape drawer path   -> 400 {"message":"Please enter an amount"}
market page path   -> 200, transaction, 1,148 chars
```

The action route called `buildPredictionOrder` with `depositMicro: usdToMicro(amount)`. Jupiter reads
`depositAmount`. The amount was present in our object and absent from Jupiter's, so the order was
refused before any transaction existed, which is exactly why no wallet prompt appeared: there was
nothing to sign.

## Build

One field renamed in `OrderRequest`, one at the call site, and a test asserting the built payload
carries `depositAmount` and not `depositMicro`. The market page path already used the correct key,
which is why it worked.

## Delivered 2026-12-08 22:36

172 tests, `tsc` clean, `eslint` silent, build OK, service active, home 200. Verified against the
deployed route:

```
POST /api/actions/predict/POLY-3215008?side=yes&amount=5 -> 200, type "transaction", 1,148 chars
POST /api/actions/predict/POLY-1339768?side=yes&amount=5 -> 200, type "transaction", 1,148 chars
```

Also recorded: my first attempt at the render error used `export const dynamic = "force-dynamic"`,
which Next rejects under `cacheComponents`; the build failed after I had already stopped the service
and the site was down for about four minutes. Reverted, rebuilt, and after this deploy the build is
run with a `.next` backup and an automatic restore on failure.
