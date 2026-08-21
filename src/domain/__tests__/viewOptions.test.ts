import { describe, expect, it } from "vitest";
import { DEFAULT_ZOOM, MAX_ZOOM, MIN_ZOOM } from "../constants";
import {
  DEFAULT_VIEW_OPTIONS,
  initialZoom,
  parseViewOptions,
  resolvePanel,
  startsFitted,
} from "../viewOptions";

describe("parsing the query string", () => {
  it("falls back to the defaults when there is nothing to read", () => {
    for (const search of ["", "?", "?utm_source=wiki&ref=1"]) {
      expect(parseViewOptions(search)).toEqual(DEFAULT_VIEW_OPTIONS);
    }
  });

  it("reads each option on its own, with or without the leading question mark", () => {
    expect(parseViewOptions("?panel=open").panel).toBe("open");
    expect(parseViewOptions("panel=closed").panel).toBe("closed");
    expect(parseViewOptions("?chrome=none").chrome).toBe("none");
    expect(parseViewOptions("?zoom=fit").zoom).toBe("fit");
    expect(parseViewOptions("?zoom=140").zoom).toBe(140);
  });

  it("treats embed=1 as a preset", () => {
    expect(parseViewOptions("?embed=1")).toEqual({
      embed: true,
      panel: "closed",
      chrome: "compact",
      zoom: "fit",
    });
    // Anything other than "1" is not the preset.
    expect(parseViewOptions("?embed=yes").embed).toBe(false);
    expect(parseViewOptions("?embed=0")).toEqual(DEFAULT_VIEW_OPTIONS);
  });

  it("lets an explicit option override the preset", () => {
    const s = parseViewOptions("?embed=1&panel=open&chrome=full&zoom=90");
    expect(s).toEqual({ embed: true, panel: "open", chrome: "full", zoom: 90 });
  });

  it("clamps a numeric zoom into the allowed range", () => {
    expect(parseViewOptions("?zoom=1").zoom).toBe(MIN_ZOOM);
    expect(parseViewOptions("?zoom=9999").zoom).toBe(MAX_ZOOM);
    expect(parseViewOptions("?zoom=137.6").zoom).toBe(138);
  });

  it("ignores values it does not know instead of throwing", () => {
    expect(parseViewOptions("?panel=maybe").panel).toBe("auto");
    expect(parseViewOptions("?chrome=slim").chrome).toBe("full");
    expect(parseViewOptions("?zoom=abc").zoom).toBeNull();
    // A junk value must not defeat the preset either.
    expect(parseViewOptions("?embed=1&chrome=slim").chrome).toBe("compact");
  });
});

describe("deriving the starting view", () => {
  it("turns the zoom option into a level and a fit flag", () => {
    expect(initialZoom(parseViewOptions(""))).toBe(DEFAULT_ZOOM);
    expect(startsFitted(parseViewOptions(""))).toBe(false);

    expect(initialZoom(parseViewOptions("?zoom=fit"))).toBe(DEFAULT_ZOOM);
    expect(startsFitted(parseViewOptions("?zoom=fit"))).toBe(true);

    expect(initialZoom(parseViewOptions("?zoom=150"))).toBe(150);
    expect(startsFitted(parseViewOptions("?zoom=150"))).toBe(false);
  });
});

describe("resolving the panel state", () => {
  it("follows the width heuristic on auto", () => {
    expect(resolvePanel(true, "auto", true)).toBe(true);
    expect(resolvePanel(true, "auto", false)).toBe(false);
    expect(resolvePanel(false, "auto", true)).toBe(false);
  });

  it("ignores the width once a choice was made", () => {
    // This is the point: an iframe is nearly always below the threshold.
    expect(resolvePanel(false, "open", false)).toBe(true);
    expect(resolvePanel(true, "closed", true)).toBe(false);
  });
});
