/**
 * BK-25 / BK-26 — every time and every strike becomes words here, once.
 *
 * The rules these functions exist to enforce:
 *  - a time is either relative ("32s ago", "closes in 4m") or absolute **with a zone**
 *    ("closes 31 Dec 23:59 WAT"). A bare date is never produced;
 *  - an ET market window is rewritten into the reader's own clock, so a Lagos reader
 *    at 02:00 on 5 December is told "Dec 5, 2:00-2:05 AM WAT", not yesterday;
 *  - a bare strike ("↑ 100") is a target, never a price: it renders as
 *    "target $100 · 3c · closes 31 Dec 23:59 WAT".
 *
 * Everything is pure. `now` is milliseconds supplied by the caller — a Server Component,
 * or a client clock seeded from the server — so a render never reads the wall clock and
 * the two sides agree.
 */

/** BK-24 adds these to tape rows; optional here so this branch renders without them. */
export interface MarketTiming {
  /** unix seconds; null when the market could not be resolved. */
  closeTime?: number | null;
  closed?: boolean;
}

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/** Jupiter stamps its market windows in Eastern Time; that is the only zone we translate from. */
export const WINDOW_SOURCE_ZONE = "America/New_York";

/** Fallback for a caller that has no viewer zone yet (server render). Truthful, never invented. */
export const FALLBACK_ZONE = "UTC";

/**
 * Intl in this runtime renders Africa/Lagos as "GMT+1". WAT is the name a Lagos reader
 * expects and the zone has no DST, so the mapping is safe year round. Every other zone
 * keeps Intl's own abbreviation, which is at worst "GMT+5:30" — explicit, never a guess.
 */
const ZONE_NAMES: Record<string, string> = {
  "Africa/Lagos": "WAT",
};

const MONTHS = [
  "january",
  "february",
  "march",
  "april",
  "may",
  "june",
  "july",
  "august",
  "september",
  "october",
  "november",
  "december",
];

/**
 * One timestamp parser for both shapes in the codebase: TradeRow carries an ISO string,
 * the close contract carries unix seconds. A value above 1e12 is already milliseconds.
 */
function toMs(value: string | number | null | undefined): number | null {
  if (value === null || value === undefined) return null;
  if (typeof value === "number") {
    if (!Number.isFinite(value) || value <= 0) return null;
    return value > 1e12 ? value : value * 1000;
  }
  const text = value.trim();
  if (text === "") return null;
  if (/^\d+$/.test(text)) return toMs(Number(text));
  const parsed = Date.parse(text);
  return Number.isFinite(parsed) ? parsed : null;
}

interface ClockParts {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
}

function clockParts(ms: number, timeZone: string): ClockParts {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(new Date(ms));

  const get = (type: Intl.DateTimeFormatPartTypes): number => {
    const part = parts.find((candidate) => candidate.type === type);
    return part ? Number(part.value) : 0;
  };

  return {
    year: get("year"),
    month: get("month"),
    day: get("day"),
    hour: get("hour"),
    minute: get("minute"),
    second: get("second"),
  };
}

/** Offset of a zone at an instant, in ms, derived from Intl rather than a hand-kept table. */
function zoneOffsetMs(ms: number, timeZone: string): number {
  const p = clockParts(ms, timeZone);
  const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  return asUtc - Math.floor(ms / 1000) * 1000;
}

/** A wall-clock time inside `timeZone` -> the instant it names. Refines once for a DST edge. */
function wallToInstant(
  year: number,
  month: number,
  day: number,
  hour: number,
  minute: number,
  timeZone: string,
): number {
  const wall = Date.UTC(year, month - 1, day, hour, minute);
  const first = zoneOffsetMs(wall, timeZone);
  let instant = wall - first;
  const second = zoneOffsetMs(instant, timeZone);
  if (second !== first) instant = wall - second;
  return instant;
}

function zoneAbbreviation(ms: number, timeZone: string): string {
  const named = ZONE_NAMES[timeZone];
  if (named) return named;
  const part = new Intl.DateTimeFormat("en-US", { timeZone, timeZoneName: "short" })
    .formatToParts(new Date(ms))
    .find((candidate) => candidate.type === "timeZoneName");
  return part?.value ?? timeZone;
}

interface WallClock {
  /** "31 Dec" */
  dayMonth: string;
  /** "23:59" */
  time24: string;
  /** "11:59" */
  time12: string;
  /** "PM" */
  meridiem: string;
  /** "Dec 31" */
  monthDay: string;
  year: number;
}

function wallClock(ms: number, timeZone: string): WallClock {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).formatToParts(new Date(ms));
  const get = (type: Intl.DateTimeFormatPartTypes): string =>
    parts.find((candidate) => candidate.type === type)?.value ?? "";

  return {
    dayMonth: `${get("day")} ${get("month")}`,
    monthDay: `${get("month")} ${get("day")}`,
    time24: new Intl.DateTimeFormat("en-GB", {
      timeZone,
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    }).format(new Date(ms)),
    time12: `${get("hour")}:${get("minute")}`,
    meridiem: get("dayPeriod"),
    year: clockParts(ms, timeZone).year,
  };
}

/**
 * "32s ago" / "4m ago" / "2h ago". Coarse on purpose: the label must not tick on every
 * render, and a reader only needs to know whether a back is seconds or hours old.
 */
export function betAge(timestamp: string | number, now: number): string {
  const then = toMs(timestamp);
  if (then === null) return "time unknown";
  const seconds = Math.floor((now - then) / 1000);
  if (seconds < 10) return "just now";
  if (seconds < 60) return `${seconds}s ago`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
}

/**
 * "closes in 4m" / "closes in 3h" / "closes 31 Dec 23:59 WAT" / "closed 20h ago".
 * Returns null when there is no close time: the caller renders nothing rather than a guess.
 * `timeZone` should be the viewer's zone; when omitted the runtime's zone is used.
 */
export function closeLabel(
  closeTimeSec: number | null | undefined,
  now: number,
  timeZone: string = FALLBACK_ZONE,
): string | null {
  const closeMs = toMs(closeTimeSec);
  if (closeMs === null) return null;

  const diff = closeMs - now;
  if (diff <= 0) {
    const past = -diff;
    if (past < MINUTE) return "closed just now";
    if (past < HOUR) return `closed ${Math.floor(past / MINUTE)}m ago`;
    if (past < DAY) return `closed ${Math.floor(past / HOUR)}h ago`;
    return `closed ${Math.floor(past / DAY)}d ago`;
  }

  if (diff < MINUTE) return `closes in ${Math.max(1, Math.round(diff / 1000))}s`;
  // A countdown rounds up: with 3m59s left a reader is told four minutes, not three.
  if (diff < HOUR) return `closes in ${Math.ceil(diff / MINUTE)}m`;
  if (diff < DAY) return `closes in ${Math.ceil(diff / HOUR)}h`;

  const clock = wallClock(closeMs, timeZone);
  const zone = zoneAbbreviation(closeMs, timeZone);
  const thisYear = clockParts(now, timeZone).year;
  const year = clock.year === thisYear ? "" : ` ${clock.year}`;
  return `closes ${clock.dayMonth}${year} ${clock.time24} ${zone}`;
}

interface ParsedWindow {
  startMs: number;
  endMs: number;
  /** Everything before the window text ("Solana Up or Down - "), so a longer title survives. */
  prefix: string;
}

/** "December 4, 8:00PM-8:05PM ET" and its near variants, anywhere inside a title. */
const WINDOW_PATTERN =
  /(?:([A-Za-z]{3,9})\s+(\d{1,2})(?:,\s*(\d{4}))?,\s*)?(\d{1,2}):(\d{2})\s*(AM|PM)\s*[–—−-]\s*(\d{1,2}):(\d{2})\s*(AM|PM)\s*(?:E\.?T\.?|EST|EDT)\b/i;

function monthIndex(name: string): number {
  const lower = name.toLowerCase();
  return MONTHS.findIndex((month) => month === lower || month.startsWith(lower));
}

function parseWindow(rawTitle: string, now: number): ParsedWindow | null {
  const match = WINDOW_PATTERN.exec(rawTitle);
  if (!match) return null;

  const [, monthName, dayText, yearText, startHourText, startMinuteText, startMeridiem, endHourText, endMinuteText, endMeridiem] =
    match;
  const prefix = rawTitle.slice(0, match.index).replace(/\s+$/, "");

  const nowInSource = clockParts(now, WINDOW_SOURCE_ZONE);
  const month = monthName === undefined ? nowInSource.month : monthIndex(monthName) + 1;
  if (month < 1) return null;
  const day = dayText === undefined ? nowInSource.day : Number(dayText);
  const year = yearText === undefined ? nowInSource.year : Number(yearText);

  const to24 = (hourText: string, meridiem: string): number => {
    const hour = Number(hourText) % 12;
    return meridiem.toUpperCase() === "PM" ? hour + 12 : hour;
  };

  const build = (candidateYear: number): ParsedWindow => {
    const startMs = wallToInstant(
      candidateYear,
      month,
      day,
      to24(startHourText, startMeridiem),
      Number(startMinuteText),
      WINDOW_SOURCE_ZONE,
    );
    let endMs = wallToInstant(
      candidateYear,
      month,
      day,
      to24(endHourText, endMeridiem),
      Number(endMinuteText),
      WINDOW_SOURCE_ZONE,
    );
    if (endMs <= startMs) endMs += DAY; // a window that runs past midnight
    return { startMs, endMs, prefix };
  };

  if (yearText !== undefined) return build(year);

  // No year in the title: the nearest occurrence to now wins, so a December title read in
  // January is still December just gone and not eleven months away.
  let window = build(year);
  if (window.startMs < now - 180 * DAY) window = build(year + 1);
  else if (window.startMs > now + 180 * DAY) window = build(year - 1);
  return window;
}

/**
 * Rewrites "December 4, 8:00PM-8:05PM ET" into the viewer's clock,
 * e.g. "Dec 5, 2:00–2:05 AM WAT" for a Lagos reader. A window inside a longer title
 * ("Solana Up or Down - December 4, 8:30PM-8:45PM ET") keeps its prefix. Any title
 * without a window is returned untouched.
 */
export function windowLabel(rawTitle: string, now: number, timeZone: string = FALLBACK_ZONE): string {
  const window = parseWindow(rawTitle, now);
  if (!window) return rawTitle;

  const start = wallClock(window.startMs, timeZone);
  const end = wallClock(window.endMs, timeZone);
  const zone = zoneAbbreviation(window.startMs, timeZone);

  let label: string;
  if (start.monthDay !== end.monthDay) {
    label = `${start.monthDay}, ${start.time12} ${start.meridiem} – ${end.monthDay}, ${end.time12} ${end.meridiem} ${zone}`;
  } else if (start.meridiem !== end.meridiem) {
    label = `${start.monthDay}, ${start.time12} ${start.meridiem} – ${end.time12} ${end.meridiem} ${zone}`;
  } else {
    label = `${start.monthDay}, ${start.time12}–${end.time12} ${end.meridiem} ${zone}`;
  }

  return window.prefix === "" ? label : `${window.prefix} ${label}`;
}

/**
 * The number inside a bare threshold ("↑ 100", "↓ 40,000", "$250", "100"), or null.
 * Long-form titles are not thresholds: "Marine Le Pen", "No change" and "25 bps increase"
 * all contain something that is not a lone number, so they fall through untouched.
 */
export function strikeValue(title: string): number | null {
  const match = /^[↑↓]?\s*\$?\s*(\d{1,3}(?:,\d{3})+|\d+)(?:\.(\d{1,2}))?$/.exec(title.trim());
  if (!match) return null;
  const whole = Number(match[1].replace(/,/g, ""));
  const fraction = match[2] === undefined ? 0 : Number(`0.${match[2]}`);
  const value = whole + fraction;
  return Number.isFinite(value) ? value : null;
}

/**
 * BK-44: Polymarket never filled the blank in some event titles — "Bitcoin above ___ on December
 * 11?" with the real level in each sub-market ("50,000"). Measured on the live events feed: four
 * events carry a blank, and every one of them has a numeric market title that answers it. Printing
 * the template as published leaves an underscore where the number belongs, so fill it when we can
 * and leave the title untouched when we cannot.
 */
export function fillTitleBlank(
  eventTitle: string | null | undefined,
  marketTitle: string | null | undefined,
): string {
  // BK-44 regression: a tape row with no market title passed `undefined` into strikeValue, which
  // calls `.trim()` and threw during render — React unmounted the tree and the page went blank.
  if (typeof eventTitle !== "string" || !/_{2,}/.test(eventTitle)) return eventTitle ?? "";
  if (typeof marketTitle !== "string") return eventTitle;
  const target = strikeValue(marketTitle);
  if (target === null) return eventTitle;
  return eventTitle.replace(/_{2,}/, `$${formatTarget(target)}`);
}

function formatTarget(value: number): string {
  return new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 }).format(value);
}

/**
 * "target $100" for a bare threshold, null otherwise. The headline half of `strikeLabel`,
 * for surfaces that print the close separately and must not say it twice.
 */
export function strikeHeadline(title: string): string | null {
  const target = strikeValue(title);
  return target === null ? null : `target $${formatTarget(target)}`;
}

/** The rest of a strike label — "3c · closes 31 Dec 23:59 WAT" — without repeating the target. */
export function strikeDetail(
  title: string,
  cents: number | null | undefined,
  closeTimeSec: number | null | undefined,
  now: number,
  timeZone: string = FALLBACK_ZONE,
): string | null {
  if (strikeValue(title) === null) return null;

  const segments: string[] = [];
  const price = typeof cents === "number" && Number.isFinite(cents) ? Math.round(cents) : 0;
  if (price > 0) segments.push(`${price}c`);
  const close = closeLabel(closeTimeSec, now, timeZone);
  if (close !== null) segments.push(close);

  return segments.length === 0 ? null : segments.join(" · ");
}

/**
 * "target $100 · 3c · closes 31 Dec 23:59 WAT" for a bare threshold, null otherwise.
 * The price segment is dropped when there is no usable price and the close segment when
 * there is no close time: a segment that would have to be invented is not rendered.
 */
export function strikeLabel(
  title: string,
  cents: number | null | undefined,
  closeTimeSec: number | null | undefined,
  now: number,
  timeZone: string = FALLBACK_ZONE,
): string | null {
  const headline = strikeHeadline(title);
  if (headline === null) return null;
  const detail = strikeDetail(title, cents, closeTimeSec, now, timeZone);
  return detail === null ? headline : `${headline} · ${detail}`;
}
