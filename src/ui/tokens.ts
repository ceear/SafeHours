import type { CSSProperties } from "react";
import { LEFT } from "../domain/constants";

/** Design tokens. Every colour in the UI comes from here. */
export const C = {
  page: "#f6f7f9",
  surface: "#fff",
  surfaceSubtle: "#fbfcfd",
  surfaceSunken: "#fafbfc",

  border: "#e3e6ea",
  borderSoft: "#dfe3e8",
  borderFaint: "#eceff2",
  hairline: "#eef0f3",
  hairlineFaint: "#f1f3f6",
  dayDivider: "#d3d8e0",
  weekDivider: "#b9c0cb",
  control: "#d8dce2",
  dashed: "#cfd5dd",

  text: "#14181f",
  textChip: "#31404f",
  textStrong: "#3d4653",
  textPanel: "#3c4653",
  textBody: "#4a5461",
  textSoft: "#5b6472",
  muted: "#7b8494",
  mutedLight: "#8a929f",
  faint: "#a3aab5",

  accent: "#1f4f9e",
  accentFill: "#eef3fc",
  accentBorder: "#c9d3e4",

  freeText: "#215c33",
  freePill: "#eff7f1",
  freeBand: "#dcefe2",
  freePillBorder: "#cfe0d3",
  freeBandBorder: "#6aa886",
  freeLocal: "#3d8b5f",
  freeCount: "#2f7a4c",
  freeCell: "#eaf6ee",
  freeMuted: "#6b8a74",
  freeDash: "#2d8c5f",

  hitText: "#7a2f22",
  hitLocal: "#b3462f",
  hitDelete: "#a04141",
  hitBand: "#f5dfd9",
  hitDeleteFill: "#fdf3f3",
  hitBandBorder: "#c9765f",
  hitDeleteBorder: "#efd7d7",
  hitDash: "#be462d",

  weekendText: "#8a6d2f",
  weekendHead: "#faf6ec",
  weekendBand: "#fbf7ee",
  weekendToggle: "#fbf5e9",
  weekendBandBorder: "#eee3cd",
  weekendToggleBorder: "#d9c9a8",
} as const;

export const FONT_STACK = 'ui-sans-serif, system-ui, "Segoe UI", Helvetica, sans-serif';

/** Below this an hour column is too narrow to carry its own gridline. */
const MIN_GRIDLINE_PX = 6;

/**
 * Hour grid lines are a repeating background, not 840 DOM nodes per row.
 * Zoomed far out the lines would sit closer together than they are wide and
 * flood the row, so below MIN_GRIDLINE_PX the day dividers carry the structure
 * on their own.
 */
export const hourGrid = (colw: number) =>
  colw < MIN_GRIDLINE_PX
    ? "none"
    : `repeating-linear-gradient(to right, ${C.hairline} 0 1px, transparent 1px ${colw}px)`;

export const tabular: CSSProperties = { fontVariantNumeric: "tabular-nums" };

export const microLabel: CSSProperties = {
  fontSize: 10,
  textTransform: "uppercase",
  letterSpacing: "0.06em",
  color: C.mutedLight,
};

/**
 * The sticky label column. Exactly 186px and border-box on EVERY one of these,
 * otherwise the header drifts against the rows as soon as padding differs.
 */
export function labelCell(background: string, zIndex: number): CSSProperties {
  return {
    position: "sticky",
    left: 0,
    zIndex,
    width: LEFT,
    flex: "none",
    boxSizing: "border-box",
    background,
    borderRight: `1px solid ${C.border}`,
  };
}

export const accentButton: CSSProperties = {
  border: `1px solid ${C.accentBorder}`,
  background: C.accentFill,
  color: C.accent,
  borderRadius: 6,
  cursor: "pointer",
  fontSize: 12,
  padding: "5px 10px",
};

/**
 * Form controls inherit the document font (`font: inherit` in index.html), so
 * without an explicit size they render at the 16px page default while the
 * surrounding chrome sits at 11-13px. Every control therefore states its size.
 */
export const CONTROL_FONT_SIZE = 12;

export const inputStyle: CSSProperties = {
  border: `1px solid ${C.borderSoft}`,
  borderRadius: 6,
  padding: "5px 7px",
  background: C.surface,
  fontSize: CONTROL_FONT_SIZE,
  minWidth: 0,
};

/** Small square icon button (delete, disclosure). */
export function iconButton(size: number, border: string, background: string, color: string): CSSProperties {
  return {
    border: `1px solid ${border}`,
    background,
    color,
    borderRadius: 6,
    width: size,
    height: size,
    fontSize: CONTROL_FONT_SIZE,
    lineHeight: 1,
    cursor: "pointer",
    flex: "none",
  };
}
