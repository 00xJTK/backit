/**
 * BK-39 — where this site says it lives.
 *
 * Measured 2026-12-08 over https://backorfade.agoro.com.ng: the home page served
 * `og:image = http://localhost:3000/opengraph-image?…` and /b/predict/POLY-3215008 served
 * `og:image = http://localhost:3210/api/og/predict/POLY-3215008`. Both images were healthy
 * (200 image/png, 57,855 and 60,402 bytes) — only the address was the dev box, so every
 * share preview in X, Telegram and Discord expected the reader's own machine to serve it.
 *
 * Cause: the app never set `metadataBase`, so Next fell back to the origin of the process
 * that rendered the tag — the build's `http://localhost:3000`, and behind the tunnel the
 * upstream port `:3210`. Every descriptor built from a relative path (`/opengraph-image`,
 * `/api/og/predict/…`) inherited that origin.
 *
 * The fix is one resolver, used once in the root layout. Order:
 *   1. `NEXT_PUBLIC_APP_URL`, when it is set and parseable, as an https origin;
 *   2. otherwise the host the request actually arrived on;
 *   3. never a loopback origin in production — a local candidate falls through, and if
 *      nothing public is left the answer is the known public domain.
 *
 * Pure on purpose: the answer shape is testable without starting a server.
 */

/** The origin the site is published on. The last resort, never the first choice. */
export const PUBLIC_SITE_ORIGIN = "https://backorfade.agoro.com.ng";

/** Hosts that only mean anything on the machine producing the page. */
const LOOPBACK_HOSTNAMES = new Set(["localhost", "127.0.0.1", "0.0.0.0", "::1", "[::1]"]);

/** A bare `host` / `host:port` value: letters, digits, dots, dashes, or a bracketed IPv6 literal. */
const HOST_SHAPE = /^(?:[a-z0-9._-]+|\[[0-9a-f:.]+\])(?::\d{1,5})?$/i;

/** True for an origin no reader outside this box can reach. */
export function isLoopbackOrigin(origin: string): boolean {
  try {
    return isLoopbackHostname(new URL(origin).hostname);
  } catch {
    return true;
  }
}

function isLoopbackHostname(hostname: string): boolean {
  const host = hostname.toLowerCase();
  return (
    LOOPBACK_HOSTNAMES.has(host) ||
    host.endsWith(".localhost") ||
    host.startsWith("127.") ||
    host === "::1" ||
    host === "[::1]"
  );
}

/** `host:port` as it appears on a header, first value only, no trailing dot. */
function headerHost(value: string | null | undefined): string {
  if (!value) return "";
  return (value.split(",")[0] ?? "").trim().replace(/\.+$/, "");
}

/** Parse a full URL (an env value); null when it is not a usable http(s) URL. */
function parseUrl(value: string | null | undefined): URL | null {
  const raw = (value ?? "").trim();
  if (!raw) return null;
  const withScheme = /^[a-z][a-z0-9+.-]*:\/\//i.test(raw) ? raw : `https://${raw}`;
  try {
    const url = new URL(withScheme);
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    if (!url.hostname) return null;
    return url;
  } catch {
    return null;
  }
}

/** Parse a bare `host` or `host:port` from a request header; null when it is not one. */
function parseHost(value: string | null | undefined): URL | null {
  const raw = headerHost(value);
  if (!raw || !HOST_SHAPE.test(raw)) return null;
  return parseUrl(raw);
}

/** The origin only: scheme, host, port if it is non-default. No path, no trailing slash. */
function originOf(url: URL, forceHttps: boolean): string {
  const scheme = forceHttps ? "https:" : url.protocol;
  return `${scheme}//${url.host}`;
}

/**
 * The site origin to put in `metadataBase`.
 *
 * @param envValue `NEXT_PUBLIC_APP_URL`, which may be unset, empty, or malformed.
 * @param requestHost the host the request arrived on (`x-forwarded-host` or `host`).
 * @param isProduction defaults to the current `NODE_ENV`; tests pass it explicitly.
 */
export function resolveSiteUrl(
  envValue: string | null | undefined,
  requestHost: string | null | undefined,
  isProduction: boolean = process.env.NODE_ENV === "production",
): string {
  const fromEnv = parseUrl(envValue);
  if (fromEnv && !(isProduction && isLoopbackHostname(fromEnv.hostname))) {
    // Production and public hosts are always https; only a dev loopback keeps the scheme it was given.
    return originOf(fromEnv, isProduction || !isLoopbackHostname(fromEnv.hostname));
  }

  const fromRequest = parseHost(requestHost);
  if (fromRequest) {
    const loopback = isLoopbackHostname(fromRequest.hostname);
    if (isProduction) {
      return loopback ? PUBLIC_SITE_ORIGIN : `https://${fromRequest.host}`;
    }
    // Local development is the one place http and a loopback host are the right answer.
    return `${loopback ? "http:" : "https:"}//${fromRequest.host}`;
  }

  return isProduction ? PUBLIC_SITE_ORIGIN : "http://localhost:3000";
}

/**
 * The request host as `resolveSiteUrl` expects it, from the headers of the current request.
 * `x-forwarded-host` wins because a proxy in front of the app rewrites `host` to the
 * upstream port (`:3210`), which is exactly the value that leaked into production.
 */
export function requestHostFromHeaders(requestHeaders: Headers): string | null {
  const forwarded = headerHost(requestHeaders.get("x-forwarded-host"));
  if (forwarded) return forwarded;
  const host = headerHost(requestHeaders.get("host"));
  return host || null;
}
