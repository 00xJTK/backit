/**
 * BK-15 — the one place a shareable link is built and the one place the copy
 * decision is made. Both are pure so they can be tested without a browser:
 * the component below only supplies the ports.
 */

/**
 * `<origin>/b/<marketId>`, absolute, exactly one slash, id percent-encoded so a
 * marketId can never add a path segment of its own. An empty origin stays
 * root-relative (`/b/<id>`) rather than producing `undefined/b/<id>`.
 */
export function shareUrl(origin: string, marketId: string): string {
  return `${origin.trim().replace(/\/+$/, "")}/b/${encodeURIComponent(marketId.trim())}`;
}

/** The 1200x630 card BK-05 already serves for this market. Same joining rules as shareUrl. */
export function cardUrl(origin: string, marketId: string): string {
  return `${origin.trim().replace(/\/+$/, "")}/api/og/predict/${encodeURIComponent(marketId.trim())}`;
}

/** What the reader is left holding: a copy on the clipboard, or a link they must select themselves. */
export type CopyResult = "copied" | "manual";

export interface ClipboardPort {
  /** `navigator.clipboard.writeText`, when the browser is allowed to offer it. */
  writeText?: (text: string) => Promise<unknown>;
  /** Hidden textarea + `document.execCommand("copy")`. Returns whether the browser reported success. */
  execCopy?: (text: string) => boolean;
}

/**
 * Clipboard API first, execCommand second, manual selection last. Never throws
 * and never reports a copy that did not happen: a refused clipboard has to end
 * in a link the reader can select, not a silent no-op.
 */
export async function copyText(text: string, port: ClipboardPort): Promise<CopyResult> {
  if (port.writeText) {
    try {
      await port.writeText(text);
      return "copied";
    } catch {
      // Permission denied, insecure context, or document not focused: try the older path.
    }
  }
  if (port.execCopy) {
    try {
      if (port.execCopy(text)) return "copied";
    } catch {
      // execCommand is deprecated and throws in some sandboxed frames.
    }
  }
  return "manual";
}
