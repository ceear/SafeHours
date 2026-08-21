import { useEffect, useRef, useState } from "react";
import type { DstMode } from "../domain/dst";
import { anchorInstant, dstTransitions, hasDst, regimeAt } from "../domain/dst";
import { tzOffsetMin } from "../domain/time";
import type { Strings } from "../i18n";
import { useT } from "../i18n";
import { C, CONTROL_FONT_SIZE, tabular } from "./tokens";

const MODES: Array<{ mode: DstMode; label: (t: Strings) => string }> = [
  { mode: "auto", label: (t) => t.dst.modeAuto },
  { mode: "summer", label: (t) => t.dst.modeSummer },
  { mode: "winter", label: (t) => t.dst.modeWinter },
];

/** 120 -> "UTC+2", 330 -> "UTC+5:30", -240 -> "UTC-4". */
function offsetLabel(min: number): string {
  const sign = min < 0 ? "-" : "+";
  const abs = Math.abs(min);
  const h = Math.floor(abs / 60);
  const m = abs % 60;
  return `UTC${sign}${h}${m ? `:${String(m).padStart(2, "0")}` : ""}`;
}

function fmtMoment(locale: string, tz: string, instant: number): string {
  return new Intl.DateTimeFormat(locale, { timeZone: tz, dateStyle: "short", timeStyle: "short" }).format(
    new Date(instant),
  );
}

/**
 * States which daylight-saving regime the grid is computed against, and lets
 * that be overridden.
 *
 * The distance between two zones is not constant: it moves twice a year, and
 * by two hours when one of them is on the southern hemisphere. Planning in
 * August for a window that runs in January therefore needs a way to say which
 * half of the year to reckon with, and a way to see which one is in force.
 */
export function DstPill(props: { refTz: string; mode: DstMode; anchor: string; onChange: (mode: DstMode) => void }) {
  const { refTz, mode, anchor, onChange } = props;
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

  const instant = anchorInstant(anchor);
  const year = new Date(instant).getUTCFullYear();
  const switches = hasDst(refTz, year);
  const regime = regimeAt(refTz, instant);
  const offset = offsetLabel(tzOffsetMin(refTz, instant));

  const regimeLabel = { summer: t.dst.summer, winter: t.dst.winter, none: t.dst.none }[regime];
  const label = `${regimeLabel} · ${offset}`;

  const changes = dstTransitions(refTz, year)
    .map((change) =>
      t.dst.changeAt(change.toMin > change.fromMin ? t.dst.summer : t.dst.winter, fmtMoment(t.locale, refTz, change.at)),
    )
    .join(" · ");

  const title = switches
    ? t.dst.assumption(regimeLabel, offset, mode === "auto" ? t.dst.sourceAuto : t.dst.sourceManual, year, changes)
    : t.dst.noChange(refTz, year, offset);

  // A forced regime is set off from the automatic one, so an override that has
  // been left behind cannot be mistaken for the current state of the world.
  const forced = mode !== "auto" && switches;

  return (
    <div ref={boxRef} style={{ position: "relative", display: "flex" }}>
      <button
        type="button"
        onClick={() => switches && setOpen((o) => !o)}
        disabled={!switches}
        aria-expanded={open}
        aria-label={t.dst.aria}
        title={title}
        style={{
          ...tabular,
          display: "flex",
          alignItems: "center",
          gap: 6,
          height: 30,
          padding: "0 10px",
          borderRadius: 15,
          fontSize: CONTROL_FONT_SIZE,
          border: `1px solid ${forced ? C.accent : switches ? C.accentBorder : C.border}`,
          background: forced ? C.accent : switches ? C.accentFill : C.surfaceSunken,
          color: forced ? C.surface : switches ? C.accent : C.muted,
          cursor: switches ? "pointer" : "default",
          whiteSpace: "nowrap",
        }}
      >
        {label}
        {switches && <span style={{ fontSize: 9, opacity: 0.8 }}>▾</span>}
      </button>

      {open && (
        <div
          role="listbox"
          aria-label={t.dst.aria}
          style={{
            position: "absolute",
            top: "calc(100% + 4px)",
            left: 0,
            zIndex: 8,
            minWidth: 210,
            background: C.surface,
            border: `1px solid ${C.borderSoft}`,
            borderRadius: 8,
            boxShadow: "0 6px 16px rgba(20, 24, 31, 0.12)",
            overflow: "hidden",
          }}
        >
          {MODES.map((entry) => {
            const active = entry.mode === mode;
            return (
              <button
                key={entry.mode}
                type="button"
                role="option"
                aria-selected={active}
                onClick={() => {
                  setOpen(false);
                  if (entry.mode !== mode) onChange(entry.mode);
                }}
                style={{
                  display: "block",
                  width: "100%",
                  border: "none",
                  padding: "7px 12px",
                  background: active ? C.accentFill : "transparent",
                  color: active ? C.accent : C.textBody,
                  fontSize: CONTROL_FONT_SIZE,
                  fontWeight: active ? 600 : 400,
                  textAlign: "left",
                  cursor: "pointer",
                }}
              >
                {entry.label(t)}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
