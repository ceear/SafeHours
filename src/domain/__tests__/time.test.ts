import { describe, expect, it } from "vitest";
import {
  fmtTime,
  hoursOf,
  mondayOf,
  normaliseTime,
  shiftDate,
  splitHours,
  tzOffsetMin,
  utcFrom,
  weekdayOf,
} from "../time";

const iso = (t: number) => new Date(t).toISOString();

describe("tzOffsetMin", () => {
  it("reports the standard and daylight offset of the same zone", () => {
    expect(tzOffsetMin("Europe/Berlin", Date.UTC(2026, 0, 15, 12))).toBe(60); // CET
    expect(tzOffsetMin("Europe/Berlin", Date.UTC(2026, 6, 15, 12))).toBe(120); // CEST
    expect(tzOffsetMin("America/Chicago", Date.UTC(2026, 0, 15, 12))).toBe(-360); // CST
    expect(tzOffsetMin("America/Chicago", Date.UTC(2026, 6, 15, 12))).toBe(-300); // CDT
  });

  it("handles zones with a half-hour offset and no DST", () => {
    expect(tzOffsetMin("Asia/Kolkata", Date.UTC(2026, 0, 15, 12))).toBe(330);
    expect(tzOffsetMin("Asia/Kolkata", Date.UTC(2026, 6, 15, 12))).toBe(330);
  });

  it("handles the southern hemisphere, where DST runs the other way round", () => {
    // Auckland: NZDT (+13) in January, NZST (+12) in July.
    expect(tzOffsetMin("Pacific/Auckland", Date.UTC(2026, 0, 15, 12))).toBe(780);
    expect(tzOffsetMin("Pacific/Auckland", Date.UTC(2026, 6, 15, 12))).toBe(720);
  });

  it("returns 0 for UTC at any instant", () => {
    expect(tzOffsetMin("UTC", Date.UTC(2026, 2, 29, 1))).toBe(0);
    expect(tzOffsetMin("UTC", Date.UTC(2026, 9, 25, 1))).toBe(0);
  });
});

describe("utcFrom across DST transitions", () => {
  it("resolves local time correctly on both sides of the European spring change", () => {
    // Change is 2026-03-29 01:00 UTC (02:00 -> 03:00 local).
    expect(iso(utcFrom(2026, 3, 29, 1, 0, "Europe/Berlin"))).toBe("2026-03-29T00:00:00.000Z"); // CET
    expect(iso(utcFrom(2026, 3, 29, 4, 0, "Europe/Berlin"))).toBe("2026-03-29T02:00:00.000Z"); // CEST
  });

  it("resolves local time correctly on both sides of the European autumn change", () => {
    // Change is 2026-10-25 01:00 UTC (03:00 -> 02:00 local).
    expect(iso(utcFrom(2026, 10, 25, 1, 0, "Europe/Berlin"))).toBe("2026-10-24T23:00:00.000Z"); // CEST
    expect(iso(utcFrom(2026, 10, 25, 5, 0, "Europe/Berlin"))).toBe("2026-10-25T04:00:00.000Z"); // CET
  });

  it("maps a local time inside the spring-forward gap onto the instant the clock jumps to", () => {
    // 02:30 never happens on that date in Berlin.
    const t = utcFrom(2026, 3, 29, 2, 30, "Europe/Berlin");
    expect(iso(t)).toBe("2026-03-29T01:30:00.000Z");
    expect(fmtTime("Europe/Berlin", t)).toBe("03:30");
  });

  it("picks one deterministic instant for a repeated local time in autumn", () => {
    // 02:30 happens twice; the second (standard-time) occurrence is chosen.
    const t = utcFrom(2026, 10, 25, 2, 30, "Europe/Berlin");
    expect(iso(t)).toBe("2026-10-25T01:30:00.000Z");
    expect(fmtTime("Europe/Berlin", t)).toBe("02:30");
  });

  it("resolves the US transition, which falls on a different date than the European one", () => {
    // US spring forward 2026-03-08; Europe has not switched yet at that point.
    expect(iso(utcFrom(2026, 3, 8, 1, 0, "America/Chicago"))).toBe("2026-03-08T07:00:00.000Z"); // CST
    expect(iso(utcFrom(2026, 3, 8, 4, 0, "America/Chicago"))).toBe("2026-03-08T09:00:00.000Z"); // CDT
  });

  it("round-trips wall clock -> UTC -> wall clock for many zones and dates", () => {
    const zones = ["Europe/Berlin", "UTC", "America/Chicago", "Asia/Kolkata", "Pacific/Auckland", "Australia/Sydney"];
    const dates: Array<[number, number, number]> = [
      [2026, 1, 12], [2026, 4, 6], [2026, 8, 17], [2026, 11, 2],
    ];
    for (const tz of zones) {
      for (const [y, m, d] of dates) {
        for (const h of [0, 6, 9, 13, 23]) {
          const t = utcFrom(y, m, d, h, 30, tz);
          expect(fmtTime(tz, t)).toBe(`${String(h).padStart(2, "0")}:30`);
        }
      }
    }
  });
});

describe("date helpers", () => {
  it("treats 2026-08-17 as a Monday and walks the week from there", () => {
    expect(weekdayOf("2026-08-17")).toBe(0);
    expect(weekdayOf("2026-08-22")).toBe(5);
    expect(weekdayOf("2026-08-23")).toBe(6);
  });

  it("shifts dates across month boundaries", () => {
    expect(shiftDate("2026-08-17", 6)).toBe("2026-08-23");
    expect(shiftDate("2026-08-31", 1)).toBe("2026-09-01");
    expect(shiftDate("2026-01-01", -1)).toBe("2025-12-31");
  });

  it("finds the Monday of the week an instant falls in", () => {
    // Local time, so the instants are built from local components.
    const at = (y: number, m: number, d: number) => new Date(y, m - 1, d, 12).getTime();
    expect(mondayOf(at(2026, 8, 17))).toBe("2026-08-17"); // the Monday itself
    expect(mondayOf(at(2026, 8, 19))).toBe("2026-08-17"); // Wednesday
    expect(mondayOf(at(2026, 8, 23))).toBe("2026-08-17"); // Sunday, still that week
    expect(mondayOf(at(2026, 8, 24))).toBe("2026-08-24"); // next Monday
  });

  it("finds the Monday across a month and a year boundary", () => {
    const at = (y: number, m: number, d: number) => new Date(y, m - 1, d, 12).getTime();
    expect(mondayOf(at(2026, 9, 2))).toBe("2026-08-31");
    expect(mondayOf(at(2027, 1, 1))).toBe("2026-12-28"); // a Friday
  });

  it("parses and splits HH:MM", () => {
    expect(hoursOf("09:30")).toBe(9.5);
    expect(hoursOf("00:00")).toBe(0);
    expect(splitHours(9.5)).toEqual({ h: 9, mi: 30 });
    expect(splitHours(19)).toEqual({ h: 19, mi: 0 });
  });
});

describe("normaliseTime", () => {
  it("accepts the shapes people actually type", () => {
    const cases: Array<[string, string]> = [
      ["09:30", "09:30"],
      ["9:30", "09:30"],
      ["9:5", "09:05"],
      ["930", "09:30"],
      ["0930", "09:30"],
      ["7", "07:00"],
      ["07", "07:00"],
      [" 8 : 5 ", "08:05"],
      ["0000", "00:00"],
      ["2359", "23:59"],
    ];
    for (const [input, expected] of cases) expect(normaliseTime(input, "12:00")).toBe(expected);
  });

  it("clamps rather than rejecting out-of-range values", () => {
    expect(normaliseTime("2599", "12:00")).toBe("23:59");
    expect(normaliseTime("99:99", "12:00")).toBe("23:59");
    expect(normaliseTime("31:00", "12:00")).toBe("23:00");
  });

  it("keeps the previous value when the field is cleared or unusable", () => {
    expect(normaliseTime("", "08:15")).toBe("08:15");
    expect(normaliseTime("   ", "08:15")).toBe("08:15");
    expect(normaliseTime("abc", "08:15")).toBe("08:15");
  });
});
