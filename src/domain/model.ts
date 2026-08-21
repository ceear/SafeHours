import type { DstMode } from "./dst";

/** A work block belongs to a unit, but carries its OWN weekday selection. */
export type Block = {
  /** "HH:MM" in the unit's local time. */
  start: string;
  /** "HH:MM" in the unit's local time. `end <= start` means it runs past midnight. */
  end: string;
  /** 0 = Monday … 6 = Sunday. */
  days: number[];
};

export type Unit = {
  id: number;
  name: string;
  /** IANA timezone identifier. */
  tz: string;
  blocks: Block[];
};

export type PlannerState = {
  /** The viewer's reference timezone; the grid axis is expressed in it. */
  refTz: string;
  /**
   * Which daylight-saving regime the offsets are resolved against.
   * "auto" follows the current week; the other two pin the plan to a week of
   * that regime, which is what makes a window planned in August still correct
   * when it will actually run in January.
   */
  dst: DstMode;
  /** Maintenance window length in whole hours, 1…72. */
  winDur: number;
  /** Window start as a week hour, 0…167 (0 = Monday 00:00 in refTz). */
  winStart: number;
  /**
   * Optional calendar date the window is checked against, "YYYY-MM-DD".
   *
   * The plan itself stays generic — this only records which concrete date was
   * last examined, so a shared link opens on the same one.
   */
  checkDate: string | null;
  panelOpen: boolean;
  units: Unit[];
};

export const DEFAULT_BLOCK: Block = { start: "09:00", end: "17:00", days: [0, 1, 2, 3, 4] };

/**
 * The four units from the design reference. Not loaded at startup (the app
 * starts empty); kept as a fixture for tests and manual checks.
 */
export const SEED_UNITS: Unit[] = [
  {
    id: 1,
    name: "Werk Hamburg",
    tz: "Europe/Berlin",
    blocks: [
      { start: "06:00", end: "22:00", days: [0, 1, 2, 3, 4] },
      { start: "08:00", end: "14:00", days: [5] },
    ],
  },
  { id: 2, name: "Support Austin", tz: "America/Chicago", blocks: [{ start: "08:00", end: "17:00", days: [0, 1, 2, 3, 4] }] },
  {
    id: 3,
    name: "Hub Singapur",
    tz: "Asia/Singapore",
    blocks: [
      { start: "09:00", end: "18:00", days: [0, 1, 2, 3, 4] },
      { start: "09:00", end: "12:00", days: [5] },
    ],
  },
  { id: 4, name: "Service Mumbai", tz: "Asia/Kolkata", blocks: [{ start: "09:30", end: "19:00", days: [0, 1, 2, 3, 4] }] },
];
