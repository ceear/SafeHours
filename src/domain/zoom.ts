import { COLW, MAX_ZOOM, MIN_ZOOM, WEEK, ZOOM_STEP } from "./constants";

/**
 * Zoom for the planning view only — the browser's own zoom is untouched.
 *
 * 100 % is the design's COLW of 26px per hour. Everything the grid draws is a
 * multiple of the hour column, so scaling that one number scales the whole
 * canvas: track width, week width, block chips, the scroll positions.
 */

export const clampZoom = (zoom: number) => Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, zoom));

/** Pixels per hour at a zoom level given in percent. */
export const colWidth = (zoom: number) => (COLW * zoom) / 100;

/**
 * The zoom that puts one whole week into `trackPx` pixels of track — the
 * overview. Not snapped to ZOOM_STEP: the point is that the week fits exactly.
 */
export const fitZoom = (trackPx: number) => clampZoom((trackPx / (WEEK * COLW)) * 100);

/**
 * The next multiple of ZOOM_STEP strictly above (`dir` 1) or below (`dir` -1)
 * the current level. Stepping off a fitted zoom of 32.4 % therefore lands on
 * 35 % and 30 %, not on 37.4 % and 27.4 %.
 */
export const stepZoom = (zoom: number, dir: 1 | -1) =>
  clampZoom(
    dir > 0
      ? Math.floor(zoom / ZOOM_STEP + 1) * ZOOM_STEP
      : Math.ceil(zoom / ZOOM_STEP - 1) * ZOOM_STEP,
  );
