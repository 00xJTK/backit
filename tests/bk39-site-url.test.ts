/**
 * BK-39. Measured 2026-12-08: the live domain served `og:image = http://localhost:3000/…` on the
 * home page and `http://localhost:3210/api/og/predict/…` on the market page, so every share card
 * pointed at the box that rendered it. The images were fine; the address was not.
 *
 * These tests pin the resolver's contract without a server: a configured origin wins and is
 * normalised to https, an unset one falls back to the request host, and production never answers
 * with a loopback origin.
 */

import assert from "node:assert/strict";
import { test } from "node:test";

import {
  isLoopbackOrigin,
  PUBLIC_SITE_ORIGIN,
  requestHostFromHeaders,
  resolveSiteUrl,
} from "../src/lib/site-url.ts";

const PROD = true;
const DEV = false;

test("BK-39: NEXT_PUBLIC_APP_URL wins and is normalised to an https origin", () => {
  assert.equal(resolveSiteUrl("https://backorfade.agoro.com.ng", "ignored.example", PROD), "https://backorfade.agoro.com.ng");
  assert.equal(resolveSiteUrl("https://backorfade.agoro.com.ng/", null, PROD), "https://backorfade.agoro.com.ng");
  assert.equal(resolveSiteUrl("  https://backorfade.agoro.com.ng/preview/  ", null, PROD), "https://backorfade.agoro.com.ng");
  assert.equal(resolveSiteUrl("backorfade.agoro.com.ng", null, PROD), "https://backorfade.agoro.com.ng");
  assert.equal(resolveSiteUrl("http://backorfade.agoro.com.ng", null, PROD), "https://backorfade.agoro.com.ng", "an http origin is upgraded, never left to downgrade the card");
});

test("BK-39: with NEXT_PUBLIC_APP_URL unset the request host is used, as https", () => {
  assert.equal(resolveSiteUrl(undefined, "backorfade.agoro.com.ng", PROD), "https://backorfade.agoro.com.ng");
  assert.equal(resolveSiteUrl("", "backorfade.agoro.com.ng", PROD), "https://backorfade.agoro.com.ng");
  assert.equal(resolveSiteUrl("   ", "backorfade.agoro.com.ng", PROD), "https://backorfade.agoro.com.ng");
  assert.equal(resolveSiteUrl("not a url", "backorfade.agoro.com.ng", PROD), "https://backorfade.agoro.com.ng");
  assert.equal(resolveSiteUrl("ftp://backorfade.agoro.com.ng", "backorfade.agoro.com.ng", PROD), "https://backorfade.agoro.com.ng");
});

test("BK-39: the answer is an origin — no path, no trailing slash", () => {
  const origin = resolveSiteUrl("https://backorfade.agoro.com.ng/some/page?x=1#y", null, PROD);
  assert.equal(origin, "https://backorfade.agoro.com.ng");
  assert.equal(origin.endsWith("/"), false);
  assert.equal(new URL(origin).origin, origin);
});

test("BK-39: production rejects a loopback request host and falls back to the public domain", () => {
  for (const host of ["localhost:3210", "localhost", "127.0.0.1:3000", "127.0.0.1", "0.0.0.0:3000", "[::1]:3210", "app.localhost:3000"]) {
    assert.equal(resolveSiteUrl(undefined, host, PROD), PUBLIC_SITE_ORIGIN, `host ${host} must not reach a card`);
  }
});

test("BK-39: production rejects a loopback NEXT_PUBLIC_APP_URL too, and still prefers a public request host", () => {
  assert.equal(resolveSiteUrl("http://localhost:3000", "backorfade.agoro.com.ng", PROD), "https://backorfade.agoro.com.ng");
  assert.equal(resolveSiteUrl("http://127.0.0.1:3210", "localhost:3210", PROD), PUBLIC_SITE_ORIGIN);
  assert.equal(resolveSiteUrl("http://localhost:3000", null, PROD), PUBLIC_SITE_ORIGIN);
});

test("BK-39: in production the resolver never returns a localhost or 127.0.0.1 origin", () => {
  const envValues = [undefined, "", "   ", "localhost:3000", "http://localhost:3000", "http://127.0.0.1:9999", "https://backorfade.agoro.com.ng", "garbage value", "ftp://localhost"];
  const hosts = [undefined, null, "", "localhost:3000", "localhost:3210", "127.0.0.1:3000", "[::1]:3000", "0.0.0.0", "backorfade.agoro.com.ng", "backorfade.agoro.com.ng:8443", "sub.backorfade.agoro.com.ng"];

  for (const envValue of envValues) {
    for (const host of hosts) {
      const origin = resolveSiteUrl(envValue, host, PROD);
      const url = new URL(origin);
      assert.equal(url.protocol, "https:", `${origin} must be https`);
      assert.equal(url.hostname === "localhost", false, `${origin} must not be localhost (env=${String(envValue)}, host=${String(host)})`);
      assert.equal(url.hostname.startsWith("127."), false, `${origin} must not be 127.0.0.1 (env=${String(envValue)}, host=${String(host)})`);
      assert.notEqual(url.hostname, "[::1]");
      assert.equal(url.pathname, "/");
      assert.equal(origin.endsWith("/"), false);
    }
  }
});

test("BK-39: development keeps localhost so a preview on the dev box still works", () => {
  assert.equal(resolveSiteUrl(undefined, "localhost:3000", DEV), "http://localhost:3000");
  assert.equal(resolveSiteUrl(undefined, null, DEV), "http://localhost:3000");
  assert.equal(resolveSiteUrl("http://localhost:3210", null, DEV), "http://localhost:3210");
});

test("BK-39: requestHostFromHeaders reads the forwarded host first, one value only", () => {
  assert.equal(requestHostFromHeaders(new Headers({ "x-forwarded-host": "backorfade.agoro.com.ng", host: "localhost:3210" })), "backorfade.agoro.com.ng");
  assert.equal(requestHostFromHeaders(new Headers({ "x-forwarded-host": " backorfade.agoro.com.ng , proxy.internal ", host: "localhost:3210" })), "backorfade.agoro.com.ng");
  assert.equal(requestHostFromHeaders(new Headers({ host: "localhost:3210" })), "localhost:3210");
  assert.equal(requestHostFromHeaders(new Headers()), null);
});

test("BK-39: a header host that is not a plain host is refused by the resolver", () => {
  assert.equal(requestHostFromHeaders(new Headers({ "x-forwarded-host": "evil.example/steal" })), "evil.example/steal");
  // The resolver, not the header reader, is the gate: a non-host value is not accepted.
  assert.equal(resolveSiteUrl(undefined, "evil.example/steal", PROD), PUBLIC_SITE_ORIGIN);
  assert.equal(resolveSiteUrl(undefined, "user@evil.example", PROD), PUBLIC_SITE_ORIGIN);
});

test("BK-39: isLoopbackOrigin names the hosts that caused the defect", () => {
  assert.equal(isLoopbackOrigin("http://localhost:3000"), true);
  assert.equal(isLoopbackOrigin("http://localhost:3210"), true);
  assert.equal(isLoopbackOrigin("http://127.0.0.1:3210"), true);
  assert.equal(isLoopbackOrigin("http://[::1]:3000"), true);
  assert.equal(isLoopbackOrigin(PUBLIC_SITE_ORIGIN), false);
  assert.equal(isLoopbackOrigin("https://backorfade.agoro.com.ng"), false);
});
