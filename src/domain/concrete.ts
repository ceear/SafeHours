import { HOUR_MS } from "./constants";
import type { Unit } from "./model";
import { affectedUnits, buildSpans, originFor, wrap } from "./planning";
import { fmtTime, shiftDate, tzOffsetMin, weekdayOf } from "./time";

/**
 * Checking a generic plan against a real calendar date.
 *
 * The grid is a repeating week, which is the point: a maintenance window is a
 * recurring slot, not an appointment. But the distance between two zones is
 * not constant. Berlin and New York switch together, so they stay six hours
 * apart all year — except for the three weeks in March and the one in October
 * when one has switched and the other has not. In those weeks a window that
 * looked free hits a site, and nothing in the generic view can show it.
 *
 * So the window may carry a date. Everything here answers one question: on
 * that concrete date, is the plan still what the week view claims?
 */

/** Monday of the calendar week containing an ISO date. */
export function mondayOfDate(iso: string): string {
  return shiftDate(iso, -weekdayOf(iso));
}

/**
 * The window's start date on or after `from`.
 *
 * The window sits on a weekday, so an arbitrary date is moved forward to the
 * next occurrence of that weekday. Entering the matching day returns it
 * unchanged.
 */
export function resolveWindowDate(from: string, winStart: number): string {
  const wanted = Math.floor(wrap(winStart) / 24);
  const have = weekdayOf(from);
  return shiftDate(from, (wanted - have + 7) % 7);
}

export type UnitOutcome = {
  ui: number;
  name: string;
  tz: string;
  /** The window in this unit's local time on the checked date. */
  local: string;
  affected: boolean;
  /** Offset to the reference zone, minutes, on the checked date. */
  relMin: number;
  /** The same relation in the generic week the grid is drawn from. */
  genericRelMin: number;
};

export type DateCheck = {
  /** Resolved start date of the window, ISO. */
  date: string;
  /** Monday of that calendar week — the anchor the check computed with. */
  anchor: string;
  startUtc: number;
  endUtc: number;
  /** The window in the reference zone on that date, "HH:MM–HH:MM". */
  refLocal: string;
  units: UnitOutcome[];
  /** Units the window hits on that date, and in the generic week. */
  hit: number[];
  genericHit: number[];
  /** Units whose distance to the reference zone differs from the generic week. */
  shifted: number[];
};

const localWindow = (tz: string, origin: number, winStart: number, winDur: number) =>
  `${fmtTime(tz, origin + wrap(winStart) * HOUR_MS)}–${fmtTime(tz, origin + (wrap(winStart) + winDur) * HOUR_MS)}`;

/** Everything the report needs for one concrete date. */
export function checkDate(
  units: Unit[],
  refTz: string,
  winStart: number,
  winDur: number,
  genericAnchor: string,
  from: string,
): DateCheck {
  const date = resolveWindowDate(from, winStart);
  const anchor = mondayOfDate(date);

  const origin = originFor(refTz, anchor);
  const startUtc = origin + wrap(winStart) * HOUR_MS;
  const endUtc = origin + (wrap(winStart) + winDur) * HOUR_MS;

  const genericOrigin = originFor(refTz, genericAnchor);
  const genericStart = genericOrigin + wrap(winStart) * HOUR_MS;

  const hitNow = affectedUnits(buildSpans(units, refTz, anchor), units.length, winStart, winDur);
  const hitGeneric = affectedUnits(buildSpans(units, refTz, genericAnchor), units.length, winStart, winDur);

  const refRel = tzOffsetMin(refTz, startUtc);
  const refRelGeneric = tzOffsetMin(refTz, genericStart);

  const outcomes: UnitOutcome[] = units.map((unit, ui) => ({
    ui,
    name: unit.name,
    tz: unit.tz,
    local: localWindow(unit.tz, origin, winStart, winDur),
    affected: hitNow.has(ui),
    relMin: tzOffsetMin(unit.tz, startUtc) - refRel,
    genericRelMin: tzOffsetMin(unit.tz, genericStart) - refRelGeneric,
  }));

  return {
    date,
    anchor,
    startUtc,
    endUtc,
    refLocal: localWindow(refTz, origin, winStart, winDur),
    units: outcomes,
    hit: [...hitNow].sort((a, b) => a - b),
    genericHit: [...hitGeneric].sort((a, b) => a - b),
    shifted: outcomes.filter((o) => o.relMin !== o.genericRelMin).map((o) => o.ui),
  };
}

/** A run of consecutive weeks whose outcome deviates in the same way. */
export type ScanHit = {
  fromDate: string;
  toDate: string;
  weeks: number;
  /** Units hit on those dates but not in the generic week, and the reverse. */
  added: number[];
  removed: number[];
  /** Units sitting at a different distance from the reference zone. */
  shifted: number[];
};

const SCAN_WEEKS = 53;

/**
 * The dates within the next year on which the plan does not hold.
 *
 * Every week is checked; consecutive weeks deviating in the same way are
 * folded into one entry, so a three-week transition window reads as one line
 * rather than three.
 */
export function scanYear(
  units: Unit[],
  refTz: string,
  winStart: number,
  winDur: number,
  genericAnchor: string,
  from: string,
): ScanHit[] {
  if (units.length === 0) return [];

  const first = resolveWindowDate(from, winStart);
  const runs: ScanHit[] = [];

  for (let w = 0; w < SCAN_WEEKS; w++) {
    const date = shiftDate(first, w * 7);
    const check = checkDate(units, refTz, winStart, winDur, genericAnchor, date);

    const added = check.hit.filter((ui) => !check.genericHit.includes(ui));
    const removed = check.genericHit.filter((ui) => !check.hit.includes(ui));
    if (added.length === 0 && removed.length === 0 && check.shifted.length === 0) continue;

    const last = runs[runs.length - 1];
    const same =
      last &&
      shiftDate(last.toDate, 7) === date &&
      key(last.added) === key(added) &&
      key(last.removed) === key(removed) &&
      key(last.shifted) === key(check.shifted);

    if (same) {
      last.toDate = date;
      last.weeks += 1;
    } else {
      runs.push({ fromDate: date, toDate: date, weeks: 1, added, removed, shifted: check.shifted });
    }
  }

  return runs;
}

const key = (list: number[]) => list.join(",");
