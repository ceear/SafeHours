import { DAY_MS, HOUR_MS, MONDAY, WEEK } from "./constants";
import type { Unit } from "./model";
import { hoursOf, parseDate, shiftDate, splitHours, utcFrom, weekdayOf } from "./time";

/** A work block placed on the week axis, in hours relative to `origin`. */
export type Span = {
  /** Index of the unit in the units array. */
  ui: number;
  /** Start, week hours. May be < 0 or >= 168 (blocks overhanging the seam). */
  a: number;
  /** End, week hours. */
  b: number;
  /** "HH:MM–HH:MM" in the unit's local time, for the chip label. */
  local: string;
};

/** Fold any hour onto 0…167. */
export function wrap(h: number): number {
  return ((h % WEEK) + WEEK) % WEEK;
}

/**
 * UTC instant of week hour 0 = Monday 00:00 in the reference timezone.
 *
 * `anchor` is the Monday the week is resolved against. It decides which
 * daylight-saving offsets apply, so the app passes the current week (or the
 * week of a forced regime); MONDAY is the deterministic default the tests use.
 */
export function originFor(refTz: string, anchor: string = MONDAY): number {
  const { y, m, d } = parseDate(anchor);
  return utcFrom(y, m, d, 0, 0, refTz);
}

/**
 * Convert every unit's blocks into week-hour spans in the reference timezone.
 *
 * Only day offsets 0…6 are iterated. Offsets -1 or +7 would duplicate the
 * blocks that overhang the week seam, because the neighbouring rendered week
 * copy already draws that overhang.
 *
 * Each day resolves its own offset, so an anchor week that contains a clock
 * change renders the days after it shifted by an hour — which is what actually
 * happens.
 */
export function buildSpans(units: Unit[], refTz: string, anchor: string = MONDAY): Span[] {
  const origin = originFor(refTz, anchor);
  const out: Span[] = [];

  units.forEach((unit, ui) => {
    for (let off = 0; off <= 6; off++) {
      const iso = shiftDate(anchor, off);
      const wd = weekdayOf(iso);
      const { y, m, d } = parseDate(iso);

      for (const block of unit.blocks) {
        if (!(block.days || []).includes(wd)) continue;

        const s = hoursOf(block.start);
        const e = hoursOf(block.end);
        if (!Number.isFinite(s) || !Number.isFinite(e)) continue;

        const sp = splitHours(s);
        const ep = splitHours(e);
        const su = utcFrom(y, m, d, sp.h, sp.mi, unit.tz);
        let eu = utcFrom(y, m, d, ep.h, ep.mi, unit.tz);
        if (eu <= su) eu += DAY_MS; // block runs into the next day

        out.push({
          ui,
          a: (su - origin) / HOUR_MS,
          b: (eu - origin) / HOUR_MS,
          local: block.start + "–" + block.end,
        });
      }
    }
  });

  return out;
}

/**
 * Is unit `ui` working at week hour `t`?
 *
 * Checks t-168, t and t+168 so that spans overhanging either week seam are
 * seen from both sides. Callers pass hour + 0.5 to probe the middle of an
 * hour bucket rather than its edge.
 */
export function isBusy(spans: Span[], ui: number, t: number): boolean {
  for (const s of spans) {
    if (s.ui !== ui) continue;
    if ((s.a <= t && s.b > t) || (s.a <= t - WEEK && s.b > t - WEEK) || (s.a <= t + WEEK && s.b > t + WEEK)) {
      return true;
    }
  }
  return false;
}

/** counts[h] = number of units working during hour bucket h, for h = 0…167. */
export function hourCounts(spans: Span[], unitCount: number): number[] {
  const counts: number[] = [];
  for (let h = 0; h < WEEK; h++) {
    let n = 0;
    for (let ui = 0; ui < unitCount; ui++) if (isBusy(spans, ui, h + 0.5)) n++;
    counts.push(n);
  }
  return counts;
}

/** Does the window [winStart, winStart+winDur) touch any working hour of `ui`? */
export function unitAffected(spans: Span[], ui: number, winStart: number, winDur: number): boolean {
  for (let k = 0; k < winDur; k++) {
    if (isBusy(spans, ui, wrap(winStart + k) + 0.5)) return true;
  }
  return false;
}

/** Indices of all units the window touches. */
export function affectedUnits(spans: Span[], unitCount: number, winStart: number, winDur: number): Set<number> {
  const hit = new Set<number>();
  for (let ui = 0; ui < unitCount; ui++) {
    if (unitAffected(spans, ui, winStart, winDur)) hit.add(ui);
  }
  return hit;
}

export type Candidate = { h: number; sum: number };

/**
 * The `n` least disruptive window starts.
 *
 * Every start hour is scored by the sum of affected-unit counts it covers,
 * ties broken by the earlier hour. Candidates are then taken greedily, keeping
 * a circular distance of at least `winDur` between picks so the suggestions do
 * not all describe the same quiet stretch.
 */
export function suggestWindows(counts: number[], winDur: number, n = 3): Candidate[] {
  const cands: Candidate[] = [];
  for (let h = 0; h < WEEK; h++) {
    let sum = 0;
    for (let k = 0; k < winDur; k++) sum += counts[wrap(h + k)];
    cands.push({ h, sum });
  }
  cands.sort((a, b) => a.sum - b.sum || a.h - b.h);

  const picked: Candidate[] = [];
  for (const c of cands) {
    const farEnough = picked.every((p) => {
      const d = Math.abs(p.h - c.h);
      return Math.min(d, WEEK - d) >= winDur;
    });
    if (farEnough) picked.push(c);
    if (picked.length === n) break;
  }
  return picked;
}
