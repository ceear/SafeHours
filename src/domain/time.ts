import { JS2WD } from "./constants";

/**
 * Formatters are expensive to construct and there are only a handful of zones
 * in play, so each one is built once. Scanning a year for DST transitions calls
 * `tzOffsetMin` a few hundred times per zone; without the cache that dominates
 * the work, and `buildSpans` pays for it on every keystroke too.
 */
function cachedFormat(cache: Map<string, Intl.DateTimeFormat>, tz: string, make: () => Intl.DateTimeFormat) {
  let fmt = cache.get(tz);
  if (!fmt) {
    fmt = make();
    cache.set(tz, fmt);
  }
  return fmt;
}

const offsetFormats = new Map<string, Intl.DateTimeFormat>();
const clockFormats = new Map<string, Intl.DateTimeFormat>();

/**
 * Offset of `tz` from UTC, in minutes, at the given instant.
 *
 * Implemented with `Intl.DateTimeFormat.formatToParts`: we ask what wall-clock
 * time the zone shows at that instant and subtract the instant itself.
 * `(+hour % 24)` guards engines that report midnight as "24".
 */
export function tzOffsetMin(tz: string, instant: number | Date): number {
  const d = instant instanceof Date ? instant : new Date(instant);
  const parts = cachedFormat(
    offsetFormats,
    tz,
    () =>
      new Intl.DateTimeFormat("en-US", {
        timeZone: tz,
        hour12: false,
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
      }),
  ).formatToParts(d);

  const p: Record<string, string> = {};
  for (const part of parts) p[part.type] = part.value;

  const asUtc = Date.UTC(
    +p.year,
    +p.month - 1,
    +p.day,
    +p.hour % 24,
    +p.minute,
    +p.second,
  );
  return (asUtc - Math.floor(d.getTime() / 1000) * 1000) / 60000;
}

/**
 * Wall-clock time in `tz` -> UTC timestamp (ms).
 *
 * Two passes are required because the offset depends on the very instant we
 * are trying to compute: pass 1 guesses with the offset at the naive UTC
 * instant, pass 2 re-reads the offset at that corrected instant. This settles
 * every normal case including DST boundaries.
 *
 * Around a spring-forward gap the local time does not exist and the result is
 * the instant the wall clock skips to; around a fall-back repetition one of the
 * two possible instants is chosen. Both are deliberate: the tool reasons about
 * hour-wide buckets, not about individual seconds.
 *
 * `month` is 1-based.
 */
export function utcFrom(
  year: number,
  month: number,
  day: number,
  hour: number,
  minute: number,
  tz: string,
): number {
  const guess = Date.UTC(year, month - 1, day, hour, minute);
  const pass1 = guess - tzOffsetMin(tz, guess) * 60000;
  return guess - tzOffsetMin(tz, pass1) * 60000;
}

export type YMD = { y: number; m: number; d: number };

/** "2026-08-17" -> { y, m, d } (m is 1-based). */
export function parseDate(iso: string): YMD {
  const [y, m, d] = iso.split("-").map(Number);
  return { y, m, d };
}

/** Shift an ISO date string by whole days. */
export function shiftDate(iso: string, days: number): string {
  const { y, m, d } = parseDate(iso);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

/** Weekday of an ISO date, 0 = Monday … 6 = Sunday. */
export function weekdayOf(iso: string): number {
  const { y, m, d } = parseDate(iso);
  return JS2WD[new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
}

/**
 * ISO date of the Monday of the week containing `now`, read in the device's
 * local time — that is the week the viewer is actually in.
 *
 * `now` is a parameter rather than a `Date.now()` inside, so the function is
 * a pure mapping and can be tested against fixed instants.
 */
export function mondayOf(now: number | Date): string {
  const d = now instanceof Date ? now : new Date(now);
  const pad = (n: number) => String(n).padStart(2, "0");
  const iso = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  return shiftDate(iso, -weekdayOf(iso));
}

/** "09:30" -> 9.5. Returns NaN for malformed input. */
export function hoursOf(hhmm: string): number {
  const [h, m] = hhmm.split(":").map(Number);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return NaN;
  return h + m / 60;
}

/** 9.5 -> { h: 9, mi: 30 } */
export function splitHours(value: number): { h: number; mi: number } {
  const h = Math.floor(value);
  return { h, mi: Math.round((value - h) * 60) };
}

/** Instant -> "HH:MM" in the given timezone, 24h, de-DE. */
export function fmtTime(tz: string, instant: number): string {
  return cachedFormat(
    clockFormats,
    tz,
    () =>
      new Intl.DateTimeFormat("de-DE", {
        timeZone: tz,
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
      }),
  ).format(new Date(instant));
}

/** True when the runtime knows this IANA zone. */
export function isValidTz(tz: string): boolean {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

/**
 * Coerce loosely typed input into "HH:MM" on a 24-hour clock.
 *
 * Accepts "9", "930", "0930", "9:30" and "09:30"; a colon always separates
 * hours from minutes, otherwise the last two digits are the minutes. Hours and
 * minutes are clamped rather than rejected. Empty input yields `fallback`, so
 * clearing a field restores its previous value instead of blanking the plan.
 */
export function normaliseTime(raw: string, fallback: string): string {
  const text = raw.trim();
  if (!text) return fallback;

  let h: number;
  let mi: number;

  const colon = /^(\d{1,2})\s*:\s*(\d{1,2})$/.exec(text);
  if (colon) {
    h = Number(colon[1]);
    mi = Number(colon[2]);
  } else {
    const digits = text.replace(/\D/g, "").slice(0, 4);
    if (!digits) return fallback;
    if (digits.length <= 2) {
      h = Number(digits);
      mi = 0;
    } else {
      h = Number(digits.slice(0, digits.length - 2));
      mi = Number(digits.slice(-2));
    }
  }

  h = Math.min(23, Math.max(0, h));
  mi = Math.min(59, Math.max(0, mi));
  return `${String(h).padStart(2, "0")}:${String(mi).padStart(2, "0")}`;
}
