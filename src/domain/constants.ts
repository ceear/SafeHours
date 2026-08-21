// Geometry — these numbers are the design contract. Changing one of them
// misaligns the sticky label column against the rows. See README.
export const COLW = 26; // px per hour at 100 % zoom
export const LEFT = 186; // px label column, border-box on EVERY label cell
export const WEEK = 168; // hours Mo 00:00 .. So 24:00
export const COPIES = 5; // rendered week copies (endless scroll illusion)
export const WPX = WEEK * COLW; // 4368 px per week at 100 % zoom

// Zoom range for the planning view. See src/domain/zoom.ts.
export const ZOOM_STEP = 5; // percentage points per press of + or -
export const MIN_ZOOM = 5;
export const MAX_ZOOM = 200;
export const DEFAULT_ZOOM = 100;

/** Weekday labels, index 0 = Monday. */
export const WD = ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"] as const;

/** Date#getUTCDay() (0 = Sunday) -> WD index (0 = Monday). */
export const JS2WD = [6, 0, 1, 2, 3, 4, 5] as const;

/**
 * An arbitrary Monday. Calendar dates carry no meaning in this tool — the axis
 * is a generic week. This date exists only to anchor DST offsets, i.e. to give
 * `Intl` a concrete instant to resolve each timezone against.
 */
export const MONDAY = "2026-08-17";

export const HOUR_MS = 36e5;
export const DAY_MS = 864e5;

/** Unit colours, cycled by index. */
export const PAL = ["#3b7ddd", "#2f9e6f", "#c2762c", "#8759c8", "#c0504d", "#2b9fa8", "#7a8b34"];

/** Offered in both timezone selects. Nothing depends on this list. */
export const TZS = [
  "Europe/Berlin", "Europe/London", "Europe/Lisbon", "Europe/Warsaw", "Europe/Istanbul",
  "UTC",
  "America/New_York", "America/Chicago", "America/Denver", "America/Los_Angeles",
  "America/Sao_Paulo", "America/Mexico_City",
  "Asia/Dubai", "Asia/Kolkata", "Asia/Singapore", "Asia/Shanghai", "Asia/Tokyo", "Asia/Seoul",
  "Australia/Sydney", "Pacific/Auckland",
];

export const DEFAULT_REF_TZ = "Europe/Berlin";
export const MIN_DUR = 1;
export const MAX_DUR = 72;
