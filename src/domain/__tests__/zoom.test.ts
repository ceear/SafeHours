import { describe, expect, it } from "vitest";
import { COLW, MAX_ZOOM, MIN_ZOOM, WEEK, ZOOM_STEP } from "../constants";
import { clampZoom, colWidth, fitZoom, stepZoom } from "../zoom";

describe("zoom", () => {
  it("leaves the design geometry untouched at 100 %", () => {
    expect(colWidth(100)).toBe(COLW);
    expect(WEEK * colWidth(100)).toBe(WEEK * COLW);
  });

  it("fits a whole week into the available width", () => {
    for (const trackPx of [600, 1014, 1440, 2560]) {
      expect(WEEK * colWidth(fitZoom(trackPx))).toBeCloseTo(trackPx, 6);
    }
  });

  it("clamps a fit that would fall outside the zoom range", () => {
    expect(fitZoom(1)).toBe(MIN_ZOOM);
    expect(fitZoom(1e6)).toBe(MAX_ZOOM);
  });

  it("steps in ZOOM_STEP from a level that already sits on the grid", () => {
    expect(stepZoom(100, 1)).toBe(100 + ZOOM_STEP);
    expect(stepZoom(100, -1)).toBe(100 - ZOOM_STEP);
  });

  it("snaps to the neighbouring multiple from a fitted, fractional level", () => {
    expect(stepZoom(32.4, 1)).toBe(35);
    expect(stepZoom(32.4, -1)).toBe(30);
  });

  it("always moves, and never past the range", () => {
    let zoom = MIN_ZOOM;
    for (let i = 0; i < 200; i++) {
      const next = stepZoom(zoom, 1);
      expect(next).toBeGreaterThanOrEqual(zoom);
      expect(next).toBeLessThanOrEqual(MAX_ZOOM);
      zoom = next;
    }
    expect(zoom).toBe(MAX_ZOOM);
    expect(stepZoom(MAX_ZOOM, 1)).toBe(MAX_ZOOM);
    expect(stepZoom(MIN_ZOOM, -1)).toBe(MIN_ZOOM);
  });

  it("clamps arbitrary input", () => {
    expect(clampZoom(-40)).toBe(MIN_ZOOM);
    expect(clampZoom(1e9)).toBe(MAX_ZOOM);
    expect(clampZoom(75)).toBe(75);
  });
});
