import { memo, useEffect, useRef, useState } from "react";
import type { CSSProperties, PointerEvent as ReactPointerEvent } from "react";
import { COPIES, LEFT, WEEK } from "../domain/constants";
import { useT } from "../i18n";
import { C, hourGrid, labelCell, microLabel, tabular } from "./tokens";

const copies = Array.from({ length: COPIES }, (_, k) => k);
const px = (n: number) => `${n}px`;

/**
 * Every width below is derived from the hour column, which the zoom level
 * scales at runtime. `colw` is therefore threaded through the whole grid
 * instead of read from the constant.
 */
export const trackWidth = (colw: number) => COPIES * WEEK * colw;
export const canvasWidth = (colw: number) => LEFT + trackWidth(colw);

/**
 * Hour labels thin out as the columns shrink: the first interval whose spacing
 * clears MIN_LABEL_PX wins, so the overview of a whole week keeps readable
 * ticks instead of an unreadable smear.
 */
const MIN_LABEL_PX = 26;
const LABEL_STEPS = [2, 3, 6, 12, 24];
const labelStep = (colw: number) => LABEL_STEPS.find((step) => step * colw >= MIN_LABEL_PX) ?? 24;

/** Below these an impact cell no longer holds its count, resp. its divider. */
const MIN_COUNT_PX = 14;
const MIN_CELL_BORDER_PX = 6;

/* ------------------------------------------------------------------ */
/* Weekend tint bands — repeated in the hour header and in every row.  */
/* ------------------------------------------------------------------ */

export const WeekendBands = memo(function WeekendBands({ colw }: { colw: number }) {
  const bands: CSSProperties[] = [];
  for (const k of copies) {
    for (let d = 5; d < 7; d++) {
      bands.push({
        position: "absolute",
        left: px((k * WEEK + d * 24) * colw),
        width: px(24 * colw),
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

export const GridHeader = memo(function GridHeader({ colw }: { colw: number }) {
  const t = useT();
  const dayHeads: Array<{ key: string; label: string; style: CSSProperties }> = [];
  const hourLabels: Array<{ key: string; label: string; style: CSSProperties }> = [];
  const step = labelStep(colw);

  for (const k of copies) {
    for (let d = 0; d < 7; d++) {
      const weekend = d >= 5;
      dayHeads.push({
        key: `${k}-${d}`,
        label: t.weekdaysShort[d],
        style: {
          position: "absolute",
          left: px((k * WEEK + d * 24) * colw),
          width: px(24 * colw),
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
    for (let h = 0; h < WEEK; h += step) {
      const hh = h % 24;
      hourLabels.push({
        key: `${k}-${h}`,
        label: String(hh).padStart(2, "0"),
        style: {
          position: "absolute",
          left: px((k * WEEK + h) * colw),
          width: px(step * colw),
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
        <div style={{ position: "relative", width: px(trackWidth(colw)), flex: "none" }}>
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
          {t.grid.unitColumn}
        </div>
        <div style={{ position: "relative", width: px(trackWidth(colw)), flex: "none", background: hourGrid(colw) }}>
          <WeekendBands colw={colw} />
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
 * Marks a subtree the wheel and drag panning in App must leave alone. The
 * maintenance row owns the pointer itself — a click places the window, a drag
 * moves the band — so the grid must not slide out from under it.
 */
export const NO_PAN_ATTR = "data-no-pan";

/**
 * The row's label doubles as its menu: the window is placed by clicking the
 * track, so the only place left for options on it is the sticky label cell.
 */
function RowMenu(props: { checkDate: string | null; onCheckDate: () => void; onClearDate: () => void }) {
  const { checkDate, onCheckDate, onClearDate } = props;
  const t = useT();
  const [open, setOpen] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: Event) => {
      if (!boxRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, [open]);

  const entry: CSSProperties = {
    display: "block",
    width: "100%",
    border: "none",
    background: "transparent",
    padding: "7px 12px",
    textAlign: "left",
    fontSize: 12,
    color: C.textBody,
    cursor: "pointer",
    whiteSpace: "nowrap",
  };

  return (
    <div ref={boxRef} style={{ position: "relative", display: "flex", alignItems: "center", minWidth: 0 }}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-haspopup="menu"
        title={t.grid.rowMenuTitle}
        style={{
          display: "flex",
          alignItems: "center",
          gap: 5,
          minWidth: 0,
          border: `1px solid ${open ? C.accentBorder : "transparent"}`,
          background: open ? C.accentFill : "transparent",
          borderRadius: 6,
          padding: "3px 6px",
          fontSize: 11,
          fontWeight: 600,
          color: open ? C.accent : C.textStrong,
          cursor: "pointer",
        }}
      >
        <span style={{ overflow: "hidden", textOverflow: "ellipsis" }}>{t.grid.maintenanceWindow}</span>
        <span style={{ fontSize: 9, opacity: 0.75 }}>▾</span>
      </button>

      {checkDate && (
        <span
          title={t.grid.checkedOn(checkDate)}
          style={{ ...tabular, fontSize: 10, color: C.accent, marginLeft: 4, whiteSpace: "nowrap" }}
        >
          {checkDate.slice(8, 10)}.{checkDate.slice(5, 7)}.
        </span>
      )}

      {open && (
        <div
          role="menu"
          style={{
            position: "absolute",
            top: "calc(100% + 4px)",
            left: 0,
            zIndex: 20,
            background: C.surface,
            border: `1px solid ${C.borderSoft}`,
            borderRadius: 8,
            boxShadow: "0 6px 16px rgba(20, 24, 31, 0.14)",
            overflow: "hidden",
          }}
        >
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false);
              onCheckDate();
            }}
            style={entry}
          >
            {t.grid.checkDateItem}
          </button>
          {checkDate && (
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setOpen(false);
                onClearDate();
              }}
              style={{ ...entry, borderTop: `1px solid ${C.hairline}`, color: C.muted }}
            >
              {t.grid.clearDateItem}
            </button>
          )}
        </div>
      )}
    </div>
  );
}

export function MaintenanceRow(props: {
  colw: number;
  winStart: number;
  winDur: number;
  label: string;
  affected: boolean;
  checkDate: string | null;
  onCheckDate: () => void;
  onClearDate: () => void;
  onTrackDown: (e: ReactPointerEvent<HTMLDivElement>) => void;
  onBandDown: (e: ReactPointerEvent<HTMLDivElement>) => void;
}) {
  const { colw, winStart, winDur, label, affected, checkDate, onCheckDate, onClearDate, onTrackDown, onBandDown } =
    props;
  return (
    <div
      {...{ [NO_PAN_ATTR]: "" }}
      style={{ display: "flex", height: 34, background: C.surfaceSubtle, borderBottom: "1px solid #e9ecf0" }}
    >
      <div
        style={{
          ...labelCell(C.surfaceSubtle, 20),
          display: "flex",
          alignItems: "center",
          paddingLeft: 6,
        }}
      >
        <RowMenu checkDate={checkDate} onCheckDate={onCheckDate} onClearDate={onClearDate} />
      </div>
      <div
        onPointerDown={onTrackDown}
        style={{
          position: "relative",
          width: px(trackWidth(colw)),
          flex: "none",
          background: hourGrid(colw),
          cursor: "crosshair",
          touchAction: "pan-x",
        }}
      >
        <WeekendBands colw={colw} />
        {copies.map((k) => (
          <div
            key={k}
            onPointerDown={onBandDown}
            style={{
              position: "absolute",
              left: px((k * WEEK + winStart) * colw),
              width: px(winDur * colw),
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
  colw: number;
  name: string;
  tz: string;
  localWindow: string;
  hit: boolean;
  chips: BlockChip[];
  winStart: number;
  winDur: number;
}) {
  const { colw, name, tz, localWindow, hit, chips, winStart, winDur } = props;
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
      <div
        style={{
          position: "relative",
          width: px(trackWidth(colw)),
          flex: "none",
          height: 56,
          background: hourGrid(colw),
        }}
      >
        <WeekendBands colw={colw} />
        <UnitBlocks chips={chips} />
        {copies.map((k) => (
          <div
            key={k}
            style={{
              position: "absolute",
              left: px((k * WEEK + winStart) * colw),
              width: px(winDur * colw),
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
  colw: number;
  counts: number[];
  unitCount: number;
  onPick: (hour: number) => void;
}) {
  const { colw, counts, unitCount, onPick } = props;
  const t = useT();
  const total = Math.max(1, unitCount);

  const cells: Array<{ key: string; hour: number; label: string; title: string; style: CSSProperties }> = [];
  for (const k of copies) {
    for (let h = 0; h < WEEK; h++) {
      const cnt = counts[h] ?? 0;
      const ratio = cnt / total;
      cells.push({
        key: `${k}-${h}`,
        hour: h,
        label: cnt === 0 || colw < MIN_COUNT_PX ? "" : String(cnt),
        title: t.grid.impactCell(cnt, unitCount),
        style: {
          position: "absolute",
          left: px((k * WEEK + h) * colw),
          top: 0,
          bottom: 0,
          width: px(colw),
          background: cnt === 0 ? C.freeCell : `rgba(190,70,45,${0.08 + 0.5 * ratio})`,
          borderLeft: colw < MIN_CELL_BORDER_PX ? "none" : `1px solid ${C.hairlineFaint}`,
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
        <div style={{ fontSize: 11, fontWeight: 600, color: C.textStrong }}>{t.grid.impact}</div>
        <div style={{ fontSize: 10, color: C.mutedLight }}>{t.grid.impactHint}</div>
      </div>
      <div style={{ position: "relative", width: px(trackWidth(colw)), flex: "none", height: 44 }}>
        {cells.map((c) => (
          <div key={c.key} onClick={() => onPick(c.hour)} style={c.style} title={c.title}>
            {c.label}
          </div>
        ))}
      </div>
    </div>
  );
});
