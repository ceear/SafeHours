import { describe, expect, it } from "vitest";
import type { PlannerState } from "../model";
import { SEED_UNITS } from "../model";
import { decodeState, encodeState, shareLink } from "../urlState";

const base: PlannerState = {
  refTz: "Europe/Berlin",
  dst: "auto",
  winDur: 2,
  winStart: 22,
  checkDate: null,
  panelOpen: true,
  units: SEED_UNITS,
};

const enc = (raw: string) => btoa(raw).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

describe("URL state", () => {
  it("round-trips the full planner state", () => {
    const back = decodeState(encodeState(base));
    expect(back).not.toBeNull();
    expect(back!.refTz).toBe(base.refTz);
    expect(back!.winDur).toBe(base.winDur);
    expect(back!.winStart).toBe(base.winStart);
    expect(back!.panelOpen).toBe(true);
    expect(back!.units.map((u) => ({ name: u.name, tz: u.tz, blocks: u.blocks }))).toEqual(
      base.units.map((u) => ({ name: u.name, tz: u.tz, blocks: u.blocks })),
    );
  });

  it("survives names with umlauts, separators and spaces", () => {
    const tricky = { ...base, units: [{ id: 1, name: "Büro ~ Köln; A|B, C", tz: "UTC", blocks: [] }] };
    expect(decodeState(encodeState(tricky))!.units[0].name).toBe("Büro ~ Köln; A|B, C");
  });

  it("keeps per-block weekday selections apart", () => {
    const state = {
      ...base,
      units: [
        {
          id: 1,
          name: "X",
          tz: "UTC",
          blocks: [
            { start: "08:00", end: "10:00", days: [0, 1, 2, 3, 4] },
            { start: "09:00", end: "12:00", days: [5] },
            { start: "22:00", end: "06:00", days: [6] },
          ],
        },
      ],
    };
    expect(decodeState(encodeState(state))!.units[0].blocks).toEqual(state.units[0].blocks);
  });

  it("handles an empty planner and a leading hash", () => {
    const empty = { ...base, units: [], panelOpen: false };
    const payload = encodeState(empty);
    expect(decodeState("#" + payload)).toEqual({ ...empty, units: [] });
  });

  it("rejects junk instead of throwing", () => {
    expect(decodeState("")).toBeNull();
    expect(decodeState("#")).toBeNull();
    expect(decodeState("not-base64-@@@")).toBeNull();
    expect(decodeState(btoa("9~UTC~2~0~1~"))).toBeNull(); // unknown version
    expect(decodeState(btoa("1~UTC"))).toBeNull(); // truncated
  });

  it("clamps and sanitises out-of-range values from a hand-edited link", () => {
    const s = decodeState(enc("1~Mars/Olympus~999~9999~1~X|Not/AZone|0800-1000-31"))!;
    expect(s.refTz).toBe("Europe/Berlin"); // unknown zone -> default
    expect(s.winDur).toBe(72); // clamped to the maximum
    expect(s.winStart).toBe(9999 % 168);
    expect(s.units[0].tz).toBe("UTC"); // unknown zone -> UTC
    expect(s.units[0].blocks).toHaveLength(1);
  });

  it("drops malformed blocks but keeps the rest of the unit", () => {
    const s = decodeState(enc("1~UTC~2~0~1~X|UTC|2500-1000-31,0800-1000-31,0800-1000-999"))!;
    expect(s.units[0].blocks).toEqual([{ start: "08:00", end: "10:00", days: [0, 1, 2, 3, 4] }]);
  });

  it("produces a URL-safe payload with no characters needing escaping", () => {
    expect(encodeState(base)).toMatch(/^[A-Za-z0-9_-]+$/);
  });
});

describe("the daylight-saving mode in the fragment", () => {
  it("round-trips every mode", () => {
    for (const dst of ["auto", "summer", "winter"] as const) {
      expect(decodeState(encodeState({ ...base, dst }))!.dst).toBe(dst);
    }
  });

  it("reads a version 1 link, which predates the field, as automatic", () => {
    const s = decodeState(enc("1~Europe/Berlin~2~22~1~Werk|Europe/Berlin|0900-1700-31"))!;
    expect(s.dst).toBe("auto");
    expect(s.refTz).toBe("Europe/Berlin");
    expect(s.winStart).toBe(22);
    expect(s.units[0].blocks).toEqual([{ start: "09:00", end: "17:00", days: [0, 1, 2, 3, 4] }]);
  });

  it("falls back to automatic for a hand-edited mode it does not know", () => {
    expect(decodeState(enc("2~UTC~q~2~0~1~X|UTC|0800-1000-31"))!.dst).toBe("auto");
  });

  it("still keeps the units intact when the field is present", () => {
    const s = decodeState(enc("2~UTC~w~2~0~1~X|UTC|0800-1000-31"))!;
    expect(s.dst).toBe("winter");
    expect(s.units[0].blocks).toEqual([{ start: "08:00", end: "10:00", days: [0, 1, 2, 3, 4] }]);
  });
});

describe("the checked date in the fragment", () => {
  it("round-trips a date and its absence", () => {
    expect(decodeState(encodeState({ ...base, checkDate: "2026-10-26" }))!.checkDate).toBe("2026-10-26");
    expect(decodeState(encodeState({ ...base, checkDate: null }))!.checkDate).toBeNull();
  });

  it("reads versions 1 and 2, which predate the field, as no date", () => {
    expect(decodeState(enc("1~UTC~2~0~1~X|UTC|0800-1000-31"))!.checkDate).toBeNull();
    expect(decodeState(enc("2~UTC~w~2~0~1~X|UTC|0800-1000-31"))!.checkDate).toBeNull();
  });

  it("rejects a hand-edited date that is not a date", () => {
    for (const bad of ["20261332", "abcdefgh", "2026-10-26", "20260000"]) {
      expect(decodeState(enc(`3~UTC~a~${bad}~2~0~1~X|UTC|0800-1000-31`))!.checkDate).toBeNull();
    }
  });

  it("keeps the other fields in place alongside the date", () => {
    const s = decodeState(enc("3~Europe/Berlin~w~20261026~4~14~0~Werk|Asia/Tokyo|0900-1700-31"))!;
    expect(s.refTz).toBe("Europe/Berlin");
    expect(s.dst).toBe("winter");
    expect(s.checkDate).toBe("2026-10-26");
    expect(s.winDur).toBe(4);
    expect(s.winStart).toBe(14);
    expect(s.panelOpen).toBe(false);
    expect(s.units[0].tz).toBe("Asia/Tokyo");
  });
});

describe("the shared link", () => {
  /** shareLink reads window.location; the suite runs under node, so stub it. */
  const withLocation = <T,>(href: string, run: () => T): T => {
    const previous = (globalThis as Record<string, unknown>).window;
    (globalThis as Record<string, unknown>).window = { location: { href } };
    try {
      return run();
    } finally {
      if (previous === undefined) delete (globalThis as Record<string, unknown>).window;
      else (globalThis as Record<string, unknown>).window = previous;
    }
  };

  it("drops the query, which holds the embedder's presentation options", () => {
    const link = withLocation("https://ceear.github.io/SafeHours/?embed=1&chrome=none#old", () =>
      shareLink(base),
    );
    expect(link.startsWith("https://ceear.github.io/SafeHours/#")).toBe(true);
    expect(link).not.toContain("embed=1");
    expect(link).not.toContain("chrome=none");
  });

  it("keeps the path and carries the current plan", () => {
    const link = withLocation("https://example.invalid/tools/safehours.html", () => shareLink(base));
    expect(link).toBe(`https://example.invalid/tools/safehours.html#${encodeState(base)}`);
  });

  it("replaces a fragment that was already there", () => {
    const link = withLocation("https://example.invalid/#stale", () => shareLink(base));
    expect(link.split("#")).toHaveLength(2);
    expect(link.endsWith(encodeState(base))).toBe(true);
  });
});
