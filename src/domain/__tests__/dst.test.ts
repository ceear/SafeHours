import { describe, expect, it } from "vitest";
import { anchorFor, anchorInstant, dstTransitions, hasDst, regimeAt } from "../dst";
import { mondayOf, tzOffsetMin, weekdayOf } from "../time";

/** The day part of a transition, as seen in the zone itself. */
const dayIn = (tz: string, at: number) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" }).format(
    new Date(at),
  );

/** Offsets of all seven days of the anchor week. */
const weekOffsets = (tz: string, anchor: string) => {
  const start = anchorInstant(anchor);
  return Array.from({ length: 7 }, (_, i) => tzOffsetMin(tz, start + i * 864e5));
};

describe("finding the clock changes of a year", () => {
  it("finds both European changes of 2026", () => {
    const tr = dstTransitions("Europe/Berlin", 2026);
    expect(tr).toHaveLength(2);
    expect(dayIn("Europe/Berlin", tr[0].at)).toBe("2026-03-29");
    expect([tr[0].fromMin, tr[0].toMin]).toEqual([60, 120]);
    expect(dayIn("Europe/Berlin", tr[1].at)).toBe("2026-10-25");
    expect([tr[1].fromMin, tr[1].toMin]).toEqual([120, 60]);
  });

  it("finds the US changes, which fall on different dates", () => {
    const tr = dstTransitions("America/New_York", 2026);
    expect(tr).toHaveLength(2);
    expect(dayIn("America/New_York", tr[0].at)).toBe("2026-03-08");
    expect(dayIn("America/New_York", tr[1].at)).toBe("2026-11-01");
  });

  it("finds the southern hemisphere's changes, which run the other way round", () => {
    const tr = dstTransitions("Australia/Sydney", 2026);
    expect(tr).toHaveLength(2);
    // Summer ends in April and starts again in October.
    expect([tr[0].fromMin, tr[0].toMin]).toEqual([660, 600]);
    expect([tr[1].fromMin, tr[1].toMin]).toEqual([600, 660]);
  });

  it("reports zones without daylight saving as unchanging", () => {
    for (const tz of ["Asia/Tokyo", "Asia/Kolkata", "UTC", "America/Sao_Paulo"]) {
      expect(dstTransitions(tz, 2026)).toEqual([]);
      expect(hasDst(tz, 2026)).toBe(false);
      expect(regimeAt(tz, Date.UTC(2026, 6, 1))).toBe("none");
    }
    expect(hasDst("Europe/Berlin", 2026)).toBe(true);
  });
});

describe("naming the regime in force", () => {
  it("calls the larger offset summer on both hemispheres", () => {
    expect(regimeAt("Europe/Berlin", Date.UTC(2026, 6, 1))).toBe("summer");
    expect(regimeAt("Europe/Berlin", Date.UTC(2026, 0, 15))).toBe("winter");
    // Sydney's summer is January, its standard time is July.
    expect(regimeAt("Australia/Sydney", Date.UTC(2026, 0, 15))).toBe("summer");
    expect(regimeAt("Australia/Sydney", Date.UTC(2026, 6, 1))).toBe("winter");
  });
});

describe("choosing the anchor week", () => {
  const now = Date.UTC(2026, 7, 21, 10); // a Friday in August 2026

  it("follows the calendar when the mode is automatic", () => {
    expect(anchorFor("Europe/Berlin", "auto", now)).toBe(mondayOf(now));
    expect(anchorFor("Asia/Tokyo", "auto", now)).toBe(mondayOf(now));
  });

  it("returns a Monday whose whole week sits in the requested regime", () => {
    for (const [tz, summerMin, winterMin] of [
      ["Europe/Berlin", 120, 60],
      ["Australia/Sydney", 660, 600],
      ["America/New_York", -240, -300],
    ] as const) {
      for (const [mode, want] of [
        ["summer", summerMin],
        ["winter", winterMin],
      ] as const) {
        const anchor = anchorFor(tz, mode, now);
        expect(weekdayOf(anchor)).toBe(0);
        expect(weekOffsets(tz, anchor)).toEqual(Array(7).fill(want));
      }
    }
  });

  it("stays in the current calendar year", () => {
    for (const mode of ["summer", "winter"] as const) {
      expect(anchorFor("Europe/Berlin", mode, now).slice(0, 4)).toBe("2026");
    }
  });

  it("falls back to the current week for a zone that never switches", () => {
    for (const mode of ["auto", "summer", "winter"] as const) {
      expect(anchorFor("Asia/Tokyo", mode, now)).toBe(mondayOf(now));
    }
  });
});
