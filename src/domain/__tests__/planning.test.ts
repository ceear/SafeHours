import { describe, expect, it } from "vitest";
import { WEEK } from "../constants";
import type { Unit } from "../model";
import { SEED_UNITS } from "../model";
import {
  affectedUnits,
  buildSpans,
  hourCounts,
  isBusy,
  suggestWindows,
  unitAffected,
  wrap,
} from "../planning";

const unit = (tz: string, blocks: Unit["blocks"], name = "U"): Unit => ({ id: 1, name, tz, blocks });
const MO_FR = [0, 1, 2, 3, 4];

describe("wrap", () => {
  it("folds any hour onto the week", () => {
    expect(wrap(0)).toBe(0);
    expect(wrap(167)).toBe(167);
    expect(wrap(168)).toBe(0);
    expect(wrap(-1)).toBe(167);
    expect(wrap(-169)).toBe(167);
    expect(wrap(340)).toBe(4);
  });
});

describe("buildSpans", () => {
  it("places a block at its plain week hour when unit and viewer share the zone", () => {
    const spans = buildSpans([unit("UTC", [{ start: "09:00", end: "17:00", days: [0] }])], "UTC");
    expect(spans).toHaveLength(1);
    expect(spans[0]).toMatchObject({ ui: 0, a: 9, b: 17, local: "09:00–17:00" });
  });

  it("shifts a block by the offset difference between unit zone and viewer zone", () => {
    // Mid-August: Berlin is CEST (+2), so 09:00 local is 07:00 UTC.
    const spans = buildSpans([unit("Europe/Berlin", [{ start: "09:00", end: "17:00", days: [0] }])], "UTC");
    expect(spans[0].a).toBe(7);
    expect(spans[0].b).toBe(15);
  });

  it("emits exactly one span per selected weekday, never duplicating the seam", () => {
    // Iterating day offsets -1 or +7 would produce 6 or 7 spans here.
    const spans = buildSpans([unit("UTC", [{ start: "09:00", end: "17:00", days: MO_FR }])], "UTC");
    expect(spans).toHaveLength(5);
    expect(spans.map((s) => s.a)).toEqual([9, 33, 57, 81, 105]);
  });

  it("keeps half-hour block starts intact", () => {
    const spans = buildSpans([unit("Asia/Kolkata", [{ start: "09:30", end: "19:00", days: [0] }])], "UTC");
    expect(spans[0].a).toBe(4); // 09:30 IST = 04:00 UTC
    expect(spans[0].b).toBe(13.5); // 19:00 IST = 13:30 UTC
  });

  it("ignores malformed times instead of producing NaN spans", () => {
    const spans = buildSpans([unit("UTC", [{ start: "oops", end: "17:00", days: [0] }])], "UTC");
    expect(spans).toHaveLength(0);
  });
});

describe("blocks running past midnight", () => {
  const nightShift = unit("UTC", [{ start: "22:00", end: "06:00", days: [0] }]);

  it("extends into the following day when end <= start", () => {
    const spans = buildSpans([nightShift], "UTC");
    expect(spans[0].a).toBe(22);
    expect(spans[0].b).toBe(30); // Tuesday 06:00
  });

  it("marks the small hours of the next day busy, and the hour after free", () => {
    const spans = buildSpans([nightShift], "UTC");
    expect(isBusy(spans, 0, 23.5)).toBe(true); // Mo 23:30
    expect(isBusy(spans, 0, 29.5)).toBe(true); // Di 05:30
    expect(isBusy(spans, 0, 30.5)).toBe(false); // Di 06:30
    expect(isBusy(spans, 0, 21.5)).toBe(false); // Mo 21:30
  });

  it("treats a 24 h block as covering the whole day", () => {
    const spans = buildSpans([unit("UTC", [{ start: "00:00", end: "00:00", days: [0] }])], "UTC");
    expect(spans[0].a).toBe(0);
    expect(spans[0].b).toBe(24);
    expect(isBusy(spans, 0, 23.5)).toBe(true);
    expect(isBusy(spans, 0, 24.5)).toBe(false);
  });
});

describe("the week seam Sunday -> Monday", () => {
  const sundayNight = unit("UTC", [{ start: "22:00", end: "06:00", days: [6] }]);

  it("wraps a Sunday night block onto Monday morning", () => {
    const spans = buildSpans([sundayNight], "UTC");
    expect(spans[0].a).toBe(166); // So 22:00
    expect(spans[0].b).toBe(174); // beyond the week end
    expect(isBusy(spans, 0, 166.5)).toBe(true);
    expect(isBusy(spans, 0, 0.5)).toBe(true); // Mo 00:30 — same shift, seen from the other side
    expect(isBusy(spans, 0, 5.5)).toBe(true); // Mo 05:30
    expect(isBusy(spans, 0, 6.5)).toBe(false);
  });

  it("counts hours on both sides of the seam", () => {
    const counts = hourCounts(buildSpans([sundayNight], "UTC"), 1);
    expect(counts[166]).toBe(1);
    expect(counts[167]).toBe(1);
    expect(counts[0]).toBe(1);
    expect(counts[5]).toBe(1);
    expect(counts[6]).toBe(0);
  });

  it("evaluates a maintenance window that runs across the seam", () => {
    const spans = buildSpans([sundayNight], "UTC");
    expect(unitAffected(spans, 0, 166, 4)).toBe(true); // So 22:00 -> Mo 02:00
    expect(unitAffected(spans, 0, 160, 4)).toBe(false); // So 16:00 -> 20:00
    const quiet = buildSpans([unit("UTC", [{ start: "09:00", end: "17:00", days: MO_FR }])], "UTC");
    expect(unitAffected(quiet, 0, 166, 4)).toBe(false); // So 22:00 -> Mo 02:00 is quiet
    expect(unitAffected(quiet, 0, 166, 12)).toBe(true); // ... but 12 h reaches Monday 10:00
  });

  it("keeps window arithmetic inside the week for any start hour", () => {
    const spans = buildSpans([sundayNight], "UTC");
    for (let h = -400; h < 400; h++) {
      expect(unitAffected(spans, 0, h, 3)).toBe(unitAffected(spans, 0, wrap(h), 3));
    }
  });
});

describe("a site east of the date line", () => {
  // Monday 09:00 in Auckland (NZST, +12 in August) is Sunday 21:00 UTC.
  const auckland = unit("Pacific/Auckland", [{ start: "09:00", end: "17:00", days: MO_FR }], "Werk Auckland");

  it("produces a span reaching before the start of the viewer's week", () => {
    const spans = buildSpans([auckland], "UTC");
    expect(spans).toHaveLength(5);
    expect(spans[0].a).toBe(-3); // Sunday 21:00 UTC
    expect(spans[0].b).toBe(5); // Monday 05:00 UTC
  });

  it("is busy late on Sunday in the viewer's week, via the wrap-around check", () => {
    const spans = buildSpans([auckland], "UTC");
    expect(isBusy(spans, 0, 165.5)).toBe(true); // So 21:30 UTC = Mo 09:30 NZ
    expect(isBusy(spans, 0, 164.5)).toBe(false); // So 20:30 UTC = Mo 08:30 NZ
    expect(isBusy(spans, 0, 4.5)).toBe(true); // Mo 04:30 UTC = Mo 16:30 NZ
    expect(isBusy(spans, 0, 5.5)).toBe(false);
  });

  it("counts Friday's Auckland shift, which ends on Friday morning UTC", () => {
    const counts = hourCounts(buildSpans([auckland], "UTC"), 1);
    // Friday 09:00 NZ = Thursday 21:00 UTC = week hour 93.
    expect(counts[93]).toBe(1);
    expect(counts[100]).toBe(1); // Friday 04:00 UTC
    expect(counts[101]).toBe(0); // Friday 05:00 UTC, shift over
  });

  it("stays consistent when the viewer sits on the other side of the line", () => {
    const spansNz = buildSpans([auckland], "Pacific/Auckland");
    expect(spansNz[0].a).toBe(9); // in its own zone the block is simply Monday 09:00
    expect(spansNz[0].b).toBe(17);
  });
});

describe("occupancy with several blocks of the same unit", () => {
  const hamburg = unit("UTC", [
    { start: "06:00", end: "22:00", days: MO_FR },
    { start: "08:00", end: "14:00", days: [5] },
  ]);

  it("counts a unit once per hour even when two of its blocks overlap", () => {
    const overlapping = unit("UTC", [
      { start: "08:00", end: "17:00", days: [0] },
      { start: "12:00", end: "20:00", days: [0] },
    ]);
    const counts = hourCounts(buildSpans([overlapping], "UTC"), 1);
    expect(counts[13]).toBe(1);
    expect(counts[19]).toBe(1);
    expect(counts[20]).toBe(0);
  });

  it("counts a unit once for a window that touches two different blocks", () => {
    const spans = buildSpans([hamburg], "UTC");
    const saturdayMorning = 5 * 24 + 9; // Sa 09:00
    expect(unitAffected(spans, 0, saturdayMorning, 2)).toBe(true);
    expect(affectedUnits(spans, 1, saturdayMorning, 2).size).toBe(1);
    // A window from Friday evening into Saturday morning crosses both blocks.
    expect(affectedUnits(spans, 1, 4 * 24 + 20, 14).size).toBe(1);
  });

  it("reports Saturday hours outside the Saturday block as free", () => {
    const spans = buildSpans([hamburg], "UTC");
    expect(unitAffected(spans, 0, 5 * 24 + 15, 2)).toBe(false);
    expect(unitAffected(spans, 0, 6 * 24 + 9, 2)).toBe(false); // Sunday: no block at all
  });

  it("aggregates several units into per-hour counts", () => {
    const spans = buildSpans(SEED_UNITS, "Europe/Berlin");
    const counts = hourCounts(spans, SEED_UNITS.length);
    expect(counts).toHaveLength(WEEK);
    expect(counts.some((c) => c === 0)).toBe(true);
    // Reproduces the impact row of the design reference for Monday, hour by hour.
    expect(counts.slice(0, 24)).toEqual([
      0, 0, 0, 1, 1, 1, 3, 3, 3, 3, 3, 3, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 1, 1,
    ]);
    // Austin (15:00-00:00 Berlin) and Singapore (03:00-12:00 Berlin) never
    // overlap, so all four units are never busy at once.
    expect(Math.max(...counts)).toBe(3);
  });
});

describe("suggestWindows", () => {
  const spans = buildSpans(SEED_UNITS, "Europe/Berlin");
  const counts = hourCounts(spans, SEED_UNITS.length);

  it("returns three non-overlapping candidates ordered by disruption", () => {
    const picks = suggestWindows(counts, 2);
    expect(picks).toHaveLength(3);
    expect(picks[0].sum).toBeLessThanOrEqual(picks[1].sum);
    expect(picks[1].sum).toBeLessThanOrEqual(picks[2].sum);
    for (let i = 0; i < picks.length; i++) {
      for (let j = i + 1; j < picks.length; j++) {
        const d = Math.abs(picks[i].h - picks[j].h);
        expect(Math.min(d, WEEK - d)).toBeGreaterThanOrEqual(2);
      }
    }
  });

  it("never proposes a window worse than the best possible one", () => {
    for (const dur of [1, 2, 6, 24]) {
      const picks = suggestWindows(counts, dur);
      let best = Infinity;
      for (let h = 0; h < WEEK; h++) {
        let sum = 0;
        for (let k = 0; k < dur; k++) sum += counts[wrap(h + k)];
        best = Math.min(best, sum);
      }
      expect(picks[0].sum).toBe(best);
    }
  });

  it("finds a genuinely free window for the seed data at 2 h", () => {
    const picks = suggestWindows(counts, 2);
    expect(picks[0].sum).toBe(0);
    expect(affectedUnits(spans, SEED_UNITS.length, picks[0].h, 2).size).toBe(0);
  });

  it("degrades gracefully when no free window exists", () => {
    const alwaysOn = unit("UTC", [{ start: "00:00", end: "00:00", days: [0, 1, 2, 3, 4, 5, 6] }]);
    const c = hourCounts(buildSpans([alwaysOn], "UTC"), 1);
    const picks = suggestWindows(c, 3);
    expect(picks).toHaveLength(3);
    expect(picks.every((p) => p.sum === 3)).toBe(true);
  });

  it("copes with no units at all", () => {
    const picks = suggestWindows(hourCounts([], 0), 2);
    expect(picks).toHaveLength(3);
    expect(picks[0]).toEqual({ h: 0, sum: 0 });
  });
});

describe("the anchor week decides which DST offsets apply", () => {
  const auckland = unit("Pacific/Auckland", [{ start: "09:00", end: "17:00", days: [0] }], "Werk Auckland");

  it("shifts a southern-hemisphere unit by an hour between August and January", () => {
    // Auckland is +12 in August (NZST) and +13 in January (NZDT). Seen from
    // UTC the same local shift therefore starts an hour earlier in January.
    const august = buildSpans([auckland], "UTC", "2026-08-17");
    const january = buildSpans([auckland], "UTC", "2027-01-18");
    expect(august[0].a).toBe(-3);
    expect(january[0].a).toBe(-4);
    expect(january[0].b - january[0].a).toBe(august[0].b - august[0].a);
  });

  it("keeps the default anchor, so the fixed expectations above stay meaningful", () => {
    expect(buildSpans([auckland], "UTC")).toEqual(buildSpans([auckland], "UTC", "2026-08-17"));
  });

  it("moves the days after a clock change inside the anchor week", () => {
    // The week of 2026-10-19 contains the European autumn change on Sunday the
    // 25th: Berlin runs on CEST from Monday to Saturday and on CET on Sunday.
    const berlin = unit("Europe/Berlin", [{ start: "09:00", end: "17:00", days: [0, 6] }], "Werk Hamburg");
    const spans = buildSpans([berlin], "UTC", "2026-10-19");
    expect(spans).toHaveLength(2);

    const monday = spans.find((s) => s.a < 24)!;
    const sunday = spans.find((s) => s.a > 24)!;
    expect(monday.a).toBe(7); // 09:00 CEST = 07:00 UTC
    expect(sunday.a).toBe(6 * 24 + 8); // 09:00 CET = 08:00 UTC, an hour later
  });

  it("leaves a unit without daylight saving untouched by the anchor", () => {
    const tokyo = unit("Asia/Tokyo", [{ start: "09:00", end: "17:00", days: [0] }]);
    expect(buildSpans([tokyo], "UTC", "2026-08-17")[0].a).toBe(
      buildSpans([tokyo], "UTC", "2027-01-18")[0].a,
    );
  });
});
