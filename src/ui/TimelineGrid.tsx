import { memo } from "react";
import type { CSSProperties, PointerEvent as ReactPointerEvent } from "react";
import { COLW, COPIES, LEFT, WD, WEEK, WPX } from "../domain/constants";
import { C, HOUR_GRID, labelCell, microLabel, tabular } from "./tokens";

const copies = Array.from({ length: COPIES }, (_, k) => k);
const px = (n: number) => `${n}px`;

export const TRACK_WIDTH = COPIES * WPX;
export const CANVAS_WIDTH = LEFT + COPIES * WPX;

/* ------------------------------------------------------------------ */
/* Weekend tint bands — repeated in the hour header and in every row.  */
/* ------------------------------------------------------------------ */

export const WeekendBands = memo(function WeekendBands() {
  const bands: CSSProperties[] = [];
  for (const k of copies) {
    for (let d = 5; d < 7; d++) {
      bands.push({
        position: "absolute",
        left: px((k * WEEK + d * 24) * COLW),
        width: px(24 * COLW),
        top: 0,
        bottom: 0,
        background: C.weekendBand,
        borderLeft: `1px solid ${C.weekendBandBorder}`,
        pointerEvents: "none",
      });
    }
  }
  return (
    <>
      {bands.map((style, i) => (
        <div key={i} style={style} />
      ))}
    </>
  );
});

/* ------------------------------------------------------------------ */
/* Day and hour headers — pure geometry, never re-rendered.            */
/* ------------------------------------------------------------------ */

export const GridHeader = memo(function GridHeader() {
  const dayHeads: Array<{ key: string; label: string; style: CSSProperties }> = [];
  const hourLabels: Array<{ key: string; label: string; style: CSSProperties }> = [];

  for (const k of copies) {
    for (let d = 0; d < 7; d++) {
      const weekend = d >= 5;
      dayHeads.push({
        key: `${k}-${d}`,
        label: WD[d],
        style: {
          position: "absolute",
          left: px((k * WEEK + d * 24) * COLW),
          width: px(24 * COLW),
          top: 0,
          bottom: 0,
          display: "flex",
          alignItems: "center",
          paddingLeft: 8,
          fontSize: 11,
          fontWeight: 600,
          color: weekend ? C.weekendText : C.textStrong,
          background: weekend ? C.weekendHead : C.surface,
          borderLeft: `1px solid ${d === 0 ? C.weekDivider : C.dayDivider}`,
          boxSizing: "border-box",
        },
      });
    }
    for (let h = 0; h < WEEK; h += 2) {
      const hh = h % 24;
      hourLabels.push({
        key: `${k}-${h}`,
        label: String(hh).padStart(2, "0"),
        style: {
          position: "absolute",
          left: px((k * WEEK + h) * COLW),
          width: px(2 * COLW),
          top: 0,
          bottom: 0,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          fontSize: 10,
          ...tabular,
          color: hh === 0 ? C.textStrong : C.mutedLight,
          borderLeft: `1px solid ${hh === 0 ? C.dayDivider : "transparent"}`,
          boxSizing: "border-box",
        },
      });
    }
  }

  return (
    <div style={{ position: "sticky", top: 0, zIndex: 6, background: C.surface, borderBottom: `1px solid ${C.borderSoft}` }}>
      <div style={{ display: "flex", height: 26 }}>
        <div style={labelCell(C.surface, 7)} />
        <div style={{ position: "relative", width: px(TRACK_WIDTH), flex: "none" }}>
          {dayHeads.map((d) => (
            <div key={d.key} style={d.style}>
              {d.label}
            </div>
          ))}
        </div>
      </div>
      <div style={{ display: "flex", height: 24 }}>
        <div
          style={{
            ...labelCell(C.surface, 7),
            display: "flex",
            alignItems: "center",
            paddingLeft: 12,
            ...microLabel,
          }}
        >
          Einheit
        </div>
        <div style={{ position: "relative", width: px(TRACK_WIDTH), flex: "none", background: HOUR_GRID }}>
          <WeekendBands />
          {hourLabels.map((h) => (
            <div key={h.key} style={h.style}>
              {h.label}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
});

/* ------------------------------------------------------------------ */
/* Maintenance window row                                              */
/* ------------------------------------------------------------------ */

/**
 * Marks a subtree the wheel-to-horizontal handler in App must leave alone.
 * The maintenance row reacts to the pointer itself (click sets the window,
 * drag moves the band), so the grid must not slide out from under it.
 */
export const NO_WHEEL_ATTR = "data-no-wheel-scroll";

export function MaintenanceRow(props: {
  winStart: number;
  winDur: number;
  label: string;
  affected: boolean;
  onTrackDown: (e: ReactPointerEvent<HTMLDivElement>) => void;
  onBandDown: (e: ReactPointerEvent<HTMLDivElement>) => void;
}) {
  const { winStart, winDur, label, affected, onTrackDown, onBandDown } = props;
  return (
    <div
      {...{ [NO_WHEEL_ATTR]: "" }}
      style={{ display: "flex", height: 34, background: C.surfaceSubtle, borderBottom: "1px solid #e9ecf0" }}
    >
      <div
        style={{
          ...labelCell(C.surfaceSubtle, 4),
          display: "flex",
          alignItems: "center",
          paddingLeft: 12,
          fontSize: 11,
          fontWeight: 600,
          color: C.textStrong,
        }}
      >
        Wartungsfenster
      </div>
      <div
        onPointerDown={onTrackDown}
        style={{
          position: "relative",
          width: px(TRACK_WIDTH),
          flex: "none",
          background: HOUR_GRID,
          cursor: "crosshair",
          touchAction: "pan-x",
        }}
      >
        <WeekendBands />
        {copies.map((k) => (
          <div
            key={k}
            onPointerDown={onBandDown}
            style={{
              position: "absolute",
              left: px((k * WEEK + winStart) * COLW),
              width: px(winDur * COLW),
              top: 4,
              bottom: 4,
              borderRadius: 6,
              background: affected ? C.hitBand : C.freeBand,
              border: `1px solid ${affected ? C.hitBandBorder : C.freeBandBorder}`,
              color: affected ? C.hitText : C.freeText,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              cursor: "grab",
              touchAction: "none",
              boxSizing: "border-box",
              overflow: "hidden",
            }}
          >
            <span style={{ fontSize: 11, fontWeight: 600, ...tabular }}>{label}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Unit row                                                            */
/* ------------------------------------------------------------------ */

export type BlockChip = { key: string; style: CSSProperties; label: string; title: string };

export const UnitBlocks = memo(function UnitBlocks({ chips }: { chips: BlockChip[] }) {
  return (
    <>
      {chips.map((b) => (
        <div key={b.key} style={b.style} title={b.title}>
          {b.label}
        </div>
      ))}
    </>
  );
});

export function UnitRow(props: {
  name: string;
  tz: string;
  localWindow: string;
  hit: boolean;
  chips: BlockChip[];
  winStart: number;
  winDur: number;
}) {
  const { name, tz, localWindow, hit, chips, winStart, winDur } = props;
  const dash = hit ? C.hitDash : C.freeDash;
  const fill = hit ? "rgba(190,70,45,0.10)" : "rgba(45,140,95,0.10)";

  return (
    <div style={{ display: "flex", borderBottom: `1px solid ${C.hairline}` }}>
      <div
        style={{
          ...labelCell(C.surface, 4),
          padding: "8px 12px",
          display: "flex",
          flexDirection: "column",
          gap: 1,
          justifyContent: "center",
        }}
      >
        <div style={{ fontSize: 13, fontWeight: 600, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
          {name}
        </div>
        <div style={{ fontSize: 10, color: C.mutedLight, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
          {tz}
        </div>
        <div style={{ fontSize: 10, color: hit ? C.hitLocal : C.freeLocal, ...tabular }}>{localWindow}</div>
      </div>
      <div style={{ position: "relative", width: px(TRACK_WIDTH), flex: "none", height: 56, background: HOUR_GRID }}>
        <WeekendBands />
        <UnitBlocks chips={chips} />
        {copies.map((k) => (
          <div
            key={k}
            style={{
              position: "absolute",
              left: px((k * WEEK + winStart) * COLW),
              width: px(winDur * COLW),
              top: 0,
              bottom: 0,
              background: fill,
              borderLeft: `2px dashed ${dash}`,
              borderRight: `2px dashed ${dash}`,
              pointerEvents: "none",
              boxSizing: "border-box",
            }}
          />
        ))}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Impact row                                                          */
/* ------------------------------------------------------------------ */

export const ImpactRow = memo(function ImpactRow(props: {
  counts: number[];
  unitCount: number;
  onPick: (hour: number) => void;
}) {
  const { counts, unitCount, onPick } = props;
  const total = Math.max(1, unitCount);

  const cells: Array<{ key: string; hour: number; label: string; title: string; style: CSSProperties }> = [];
  for (const k of copies) {
    for (let h = 0; h < WEEK; h++) {
      const cnt = counts[h] ?? 0;
      const ratio = cnt / total;
      cells.push({
        key: `${k}-${h}`,
        hour: h,
        label: cnt === 0 ? "" : String(cnt),
        title: `${cnt} von ${unitCount} Einheiten arbeiten`,
        style: {
          position: "absolute",
          left: px((k * WEEK + h) * COLW),
          top: 0,
          bottom: 0,
          width: px(COLW),
          background: cnt === 0 ? C.freeCell : `rgba(190,70,45,${0.08 + 0.5 * ratio})`,
          borderLeft: `1px solid ${C.hairlineFaint}`,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          cursor: "pointer",
          fontSize: 11,
          ...tabular,
          fontWeight: 600,
          color: cnt === 0 ? C.freeCount : C.hitText,
          boxSizing: "border-box",
        },
      });
    }
  }

  return (
    <div
      style={{
        display: "flex",
        background: C.surfaceSubtle,
        position: "sticky",
        bottom: 0,
        zIndex: 5,
        borderTop: `1px solid ${C.border}`,
      }}
    >
      <div style={{ ...labelCell(C.surfaceSubtle, 6), padding: "8px 12px" }}>
        <div style={{ fontSize: 11, fontWeight: 600, color: C.textStrong }}>Betroffen</div>
        <div style={{ fontSize: 10, color: C.mutedLight }}>Klick setzt Fenster</div>
      </div>
      <div style={{ position: "relative", width: px(TRACK_WIDTH), flex: "none", height: 44 }}>
        {cells.map((c) => (
          <div key={c.key} onClick={() => onPick(c.hour)} style={c.style} title={c.title}>
            {c.label}
          </div>
        ))}
      </div>
    </div>
  );
});
