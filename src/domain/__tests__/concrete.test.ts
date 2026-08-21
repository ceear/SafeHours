import { describe, expect, it } from "vitest";
import { checkDate, mondayOfDate, resolveWindowDate, scanYear } from "../concrete";
import type { Unit } from "../model";
import { weekdayOf } from "../time";

const unit = (tz: string, name: string, blocks: Unit["blocks"], id = 1): Unit => ({ id, name, tz, blocks });
const MO_FR = [0, 1, 2, 3, 4];

/** Berlin and New York switch on different dates; both are on the north. */
const newYork = unit("America/New_York", "Support NY", [{ start: "09:00", end: "17:00", days: MO_FR }]);
/** A zone that never switches, so it drifts against Berlin twice a year. */
const tokyo = unit("Asia/Tokyo", "Hub Tokio", [{ start: "09:00", end: "17:00", days: MO_FR }], 2);

const REF = "Europe/Berlin";
const ANCHOR = "2026-08-17"; // the generic week the grid is drawn from

describe("resolving a date for the window", () => {
  it("moves an arbitrary date forward to the window's weekday", () => {
    // winStart 22 -> Monday 22:00, so every result must be a Monday.
    expect(resolveWindowDate("2026-10-19", 22)).toBe("2026-10-19"); // already Monday
    expect(resolveWindowDate("2026-10-20", 22)).toBe("2026-10-26"); // Tuesday -> next Monday
    expect(resolveWindowDate("2026-10-25", 22)).toBe("2026-10-26"); // Sunday -> next day
  });

  it("handles a window on another weekday", () => {
    const thursday = 3 * 24 + 2; // Thursday 02:00
    for (const from of ["2026-10-19", "2026-10-22", "2026-10-25"]) {
      expect(weekdayOf(resolveWindowDate(from, thursday))).toBe(3);
    }
  });

  it("finds the Monday of a date's calendar week", () => {
    expect(mondayOfDate("2026-10-25")).toBe("2026-10-19");
    expect(mondayOfDate("2026-10-19")).toBe("2026-10-19");
  });
});

describe("checking a window against a concrete date", () => {
  it("sees no change for a zone that switches together with the reference", () => {
    // Berlin and New York are six hours apart in both regimes.
    const summer = checkDate([newYork], REF, 22, 2, ANCHOR, "2026-08-17");
    const winter = checkDate([newYork], REF, 22, 2, ANCHOR, "2027-01-18");
    expect(summer.units[0].relMin).toBe(-360);
    expect(winter.units[0].relMin).toBe(-360);
    expect(summer.shifted).toEqual([]);
    expect(winter.shifted).toEqual([]);
  });

  it("catches the weeks when only one of the two has switched", () => {
    // The US springs forward on 2026-03-08, Europe not before 2026-03-29.
    const between = checkDate([newYork], REF, 22, 2, ANCHOR, "2026-03-16");
    expect(between.date).toBe("2026-03-16");
    expect(between.units[0].relMin).toBe(-300); // five hours, not six
    expect(between.units[0].genericRelMin).toBe(-360);
    expect(between.shifted).toEqual([0]);
  });

  it("catches a zone without daylight saving drifting against the reference", () => {
    const winter = checkDate([tokyo], REF, 22, 2, ANCHOR, "2027-01-18");
    expect(winter.units[0].relMin).toBe(480); // +8 h in winter
    expect(winter.units[0].genericRelMin).toBe(420); // +7 h in the August week
    expect(winter.shifted).toEqual([0]);
  });

  it("reports the window in each unit's local time", () => {
    const check = checkDate([newYork], REF, 22, 2, ANCHOR, "2026-08-17");
    expect(check.refLocal).toBe("22:00–00:00");
    expect(check.units[0].local).toBe("16:00–18:00");
    expect(check.anchor).toBe("2026-08-17");
  });

  it("turns a shifted offset into a different set of affected units", () => {
    // Monday 14:00 Berlin: New York is at 08:00 normally, still outside its
    // 09:00 shift — but at 09:00 during the March window, so it is hit.
    const normal = checkDate([newYork], REF, 14, 1, ANCHOR, "2026-08-17");
    const between = checkDate([newYork], REF, 14, 1, ANCHOR, "2026-03-16");
    expect(normal.hit).toEqual([]);
    expect(between.hit).toEqual([0]);
  });
});

describe("scanning the next year for deviating dates", () => {
  it("finds both transition windows for a US unit and folds them into runs", () => {
    const hits = scanYear([newYork], REF, 22, 2, ANCHOR, "2026-01-05");
    expect(hits.length).toBeGreaterThan(0);
    for (const hit of hits) {
      expect(weekdayOf(hit.fromDate)).toBe(0);
      expect(hit.weeks).toBeGreaterThan(0);
      expect(hit.shifted).toEqual([0]);
    }
    // The March window spans three weeks between the two switch dates.
    const march = hits.find((h) => h.fromDate.startsWith("2026-03"));
    expect(march).toBeDefined();
    expect(march!.weeks).toBe(3);
  });

  it("reports nothing when every zone keeps its distance all year", () => {
    const berlin = unit("Europe/Berlin", "Werk Hamburg", [{ start: "09:00", end: "17:00", days: MO_FR }]);
    expect(scanYear([berlin], REF, 22, 2, ANCHOR, "2026-01-05")).toEqual([]);
  });

  it("has nothing to say without units", () => {
    expect(scanYear([], REF, 22, 2, ANCHOR, "2026-01-05")).toEqual([]);
  });
});
