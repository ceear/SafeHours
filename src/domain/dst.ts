import { DAY_MS } from "./constants";
import { mondayOf, shiftDate, tzOffsetMin } from "./time";

/**
 * Which daylight-saving regime the plan is read against.
 *
 * The grid axis is a generic week, but a week is not generic: the distance
 * between two zones changes twice a year, and by two hours when one of them
 * is on the southern hemisphere. The mode picks an anchor week, and every unit
 * resolves its own offset for that week — so "winter" means "compute the way
 * it really is during northern standard time", not "subtract an hour".
 */
export type DstMode = "auto" | "summer" | "winter";

/** One offset change: the instant it takes effect and the minutes either side. */
export type Transition = { at: number; fromMin: number; toMin: number };

/** A stretch of the year during which the offset does not change. */
type Segment = { from: number; to: number; offMin: number };

const MINUTE_MS = 60000;

/**
 * Offset changes of `tz` during the calendar year, in chronological order.
 *
 * The year is sampled day by day and every change is then narrowed to the
 * minute by bisection. Day-level sampling cannot miss a transition, because no
 * zone switches twice within one day.
 *
 * Zones without daylight saving return an empty array.
 */
export const dstTransitions = memoByYear(function transitions(tz: string, year: number): Transition[] {
  const start = Date.UTC(year, 0, 1);
  const end = Date.UTC(year + 1, 0, 1);
  const out: Transition[] = [];

  let prev = tzOffsetMin(tz, start);
  for (let t = start + DAY_MS; t <= end; t += DAY_MS) {
    const cur = tzOffsetMin(tz, t);
    if (cur === prev) continue;

    let lo = t - DAY_MS;
    let hi = t;
    while (hi - lo > MINUTE_MS) {
      const mid = lo + Math.floor((hi - lo) / 2);
      if (tzOffsetMin(tz, mid) === prev) lo = mid;
      else hi = mid;
    }
    out.push({ at: hi, fromMin: prev, toMin: cur });
    prev = cur;
  }

  return out;
});

/** True when `tz` changes its offset at all during that calendar year. */
export function hasDst(tz: string, year: number): boolean {
  return dstTransitions(tz, year).length > 0;
}

/** The year's stretches of constant offset, chronologically. */
function segmentsOf(tz: string, year: number): Segment[] {
  const start = Date.UTC(year, 0, 1);
  const end = Date.UTC(year + 1, 0, 1);
  const changes = dstTransitions(tz, year);

  const out: Segment[] = [];
  let from = start;
  let offMin = tzOffsetMin(tz, start);
  for (const change of changes) {
    out.push({ from, to: change.at, offMin });
    from = change.at;
    offMin = change.toMin;
  }
  out.push({ from, to: end, offMin });
  return out;
}

/**
 * Which regime holds at `instant`. Summer is simply the larger offset — that
 * definition survives the southern hemisphere, where the summer stretch sits
 * at both ends of the calendar year rather than in the middle.
 */
export function regimeAt(tz: string, instant: number): "summer" | "winter" | "none" {
  const year = new Date(instant).getUTCFullYear();
  if (!hasDst(tz, year)) return "none";

  const offsets = segmentsOf(tz, year).map((s) => s.offMin);
  return tzOffsetMin(tz, instant) === Math.max(...offsets) ? "summer" : "winter";
}

/** An instant inside the anchor's first day, for asking what holds that week. */
export function anchorInstant(anchor: string): number {
  const [y, m, d] = anchor.split("-").map(Number);
  return Date.UTC(y, m - 1, d, 12);
}

/**
 * Monday of a week that lies wholly inside the requested regime.
 *
 * "auto" follows the calendar. Otherwise the longest matching stretch of the
 * current calendar year is taken (the southern hemisphere splits its summer
 * across January and December, so the two halves are compared) and the Monday
 * nearest its middle is returned. A zone that never switches falls back to the
 * current week, since there is no other regime to move to.
 */
export function anchorFor(tz: string, mode: DstMode, now: number): string {
  const here = mondayOf(now);
  if (mode === "auto") return here;

  const year = new Date(now).getUTCFullYear();
  const segments = segmentsOf(tz, year);
  if (segments.length < 2) return here;

  const offsets = segments.map((s) => s.offMin);
  const wanted = mode === "summer" ? Math.max(...offsets) : Math.min(...offsets);
  const matching = segments.filter((s) => s.offMin === wanted);
  if (matching.length === 0) return here;

  const longest = matching.reduce((a, b) => (b.to - b.from > a.to - a.from ? b : a));
  const middle = longest.from + (longest.to - longest.from) / 2;

  // Step back to Monday, then forward if that put the week's start before the
  // stretch begins — a week straddling the change would show two regimes.
  let monday = mondayOf(new Date(middle));
  if (Date.parse(`${monday}T12:00:00Z`) < longest.from) monday = shiftDate(monday, 7);
  return monday;
}

/** Memoise a (tz, year) lookup; the tz list is short and the answers constant. */
function memoByYear<T>(fn: (tz: string, year: number) => T): (tz: string, year: number) => T {
  const cache = new Map<string, T>();
  return (tz, year) => {
    const key = `${tz}|${year}`;
    let hit = cache.get(key);
    if (hit === undefined) {
      hit = fn(tz, year);
      cache.set(key, hit);
    }
    return hit;
  };
}
