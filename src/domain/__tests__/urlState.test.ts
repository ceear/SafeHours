import { describe, expect, it } from "vitest";
import type { PlannerState } from "../model";
import { SEED_UNITS } from "../model";
import { decodeState, encodeState } from "../urlState";

const base: PlannerState = {
  refTz: "Europe/Berlin",
  winDur: 2,
  winStart: 22,
  panelOpen: true,
  units: SEED_UNITS,
};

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
    const enc = (raw: string) => btoa(raw).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
    const s = decodeState(enc("1~Mars/Olympus~999~9999~1~X|Not/AZone|0800-1000-31"))!;
    expect(s.refTz).toBe("Europe/Berlin"); // unknown zone -> default
    expect(s.winDur).toBe(72); // clamped to the maximum
    expect(s.winStart).toBe(9999 % 168);
    expect(s.units[0].tz).toBe("UTC"); // unknown zone -> UTC
    expect(s.units[0].blocks).toHaveLength(1);
  });

  it("drops malformed blocks but keeps the rest of the unit", () => {
    const enc = (raw: string) => btoa(raw).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
    const s = decodeState(enc("1~UTC~2~0~1~X|UTC|2500-1000-31,0800-1000-31,0800-1000-999"))!;
    expect(s.units[0].blocks).toEqual([{ start: "08:00", end: "10:00", days: [0, 1, 2, 3, 4] }]);
  });

  it("produces a URL-safe payload with no characters needing escaping", () => {
    expect(encodeState(base)).toMatch(/^[A-Za-z0-9_-]+$/);
  });
});
