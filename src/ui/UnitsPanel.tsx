import { useEffect, useRef, useState } from "react";
import { PAL, TZS } from "../domain/constants";
import type { Block, Unit } from "../domain/model";
import { normaliseTime } from "../domain/time";
import { useT } from "../i18n";
import { C, CONTROL_FONT_SIZE, accentButton, iconButton, inputStyle, tabular } from "./tokens";

/** Half-hour steps offered by the picker. */
const PICKER_STEP_MIN = 30;
const PICKER_ROW_H = 24;
const PICKER_TIMES = Array.from({ length: (24 * 60) / PICKER_STEP_MIN }, (_, i) => {
  const total = i * PICKER_STEP_MIN;
  return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
});

/**
 * 24-hour time field with picker.
 *
 * The design specifies `<input type="time">`, but Chrome renders that control
 * in the *browser's* locale, not the document's: on an English profile the
 * panel would show "10:00 PM" in a field sized for "22:00", clipping the
 * meridiem and displaying a time that reads as 10 in the morning. The field is
 * therefore a controlled text input that always shows HH:MM, accepts "930",
 * "9:30" or "0930", and commits on blur or Enter. The button next to it opens
 * a list of half-hour steps for picking without typing; both paths write the
 * same normalised HH:MM.
 */
function TimeField(props: { value: string; onCommit: (value: string) => void; label: string }) {
  const { value, onCommit, label } = props;
  const t = useT();
  const [draft, setDraft] = useState(value);
  const [open, setOpen] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);

  useEffect(() => setDraft(value), [value]);

  // A click anywhere outside closes the picker.
  useEffect(() => {
    if (!open) return;
    const onDown = (e: Event) => {
      if (!boxRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, [open]);

  const commit = () => {
    const next = normaliseTime(draft, value);
    setDraft(next);
    if (next !== value) onCommit(next);
  };

  const choose = (next: string) => {
    setOpen(false);
    setDraft(next);
    if (next !== value) onCommit(next);
  };

  return (
    <div ref={boxRef} style={{ position: "relative", display: "flex", flex: 1, minWidth: 0 }}>
      <input
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === "Enter") (e.target as HTMLInputElement).blur();
          if (e.key === "Escape") setDraft(value);
        }}
        inputMode="numeric"
        maxLength={5}
        aria-label={label}
        style={{
          ...inputStyle,
          ...tabular,
          padding: "4px 4px",
          flex: 1,
          minWidth: 0,
          textAlign: "center",
          borderTopRightRadius: 0,
          borderBottomRightRadius: 0,
        }}
      />
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-label={t.panel.pickTime(label)}
        aria-expanded={open}
        title={t.panel.pickTime(label)}
        style={{
          border: `1px solid ${C.borderSoft}`,
          borderLeft: "none",
          borderRadius: "0 6px 6px 0",
          background: open ? C.accentFill : C.surface,
          color: open ? C.accent : C.muted,
          width: 20,
          fontSize: 9,
          lineHeight: 1,
          cursor: "pointer",
          flex: "none",
        }}
      >
        ▾
      </button>

      {open && (
        <div
          role="listbox"
          aria-label={label}
          ref={(node) => {
            if (!node) return;
            // Open on the current value instead of at midnight.
            const i = PICKER_TIMES.indexOf(value);
            if (i >= 0) node.scrollTop = Math.max(0, i * PICKER_ROW_H - 2 * PICKER_ROW_H);
          }}
          style={{
            position: "absolute",
            top: "calc(100% + 3px)",
            left: 0,
            right: 0,
            zIndex: 6,
            maxHeight: PICKER_ROW_H * 7,
            overflowY: "auto",
            background: C.surface,
            border: `1px solid ${C.borderSoft}`,
            borderRadius: 6,
            boxShadow: "0 6px 16px rgba(20, 24, 31, 0.12)",
          }}
        >
          {PICKER_TIMES.map((time) => {
            const active = time === value;
            return (
              <button
                key={time}
                type="button"
                role="option"
                aria-selected={active}
                onClick={() => choose(time)}
                style={{
                  ...tabular,
                  display: "block",
                  width: "100%",
                  height: PICKER_ROW_H,
                  border: "none",
                  background: active ? C.accentFill : "transparent",
                  color: active ? C.accent : C.textBody,
                  fontSize: CONTROL_FONT_SIZE,
                  fontWeight: active ? 600 : 400,
                  textAlign: "center",
                  cursor: "pointer",
                }}
              >
                {time}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function UnitsPanel(props: {
  units: Unit[];
  open: boolean;
  onToggle: () => void;
  onAdd: () => void;
  onPatchUnit: (index: number, patch: Partial<Unit>) => void;
  onRemoveUnit: (index: number) => void;
}) {
  const { units, open, onToggle, onAdd, onPatchUnit, onRemoveUnit } = props;
  const t = useT();

  const patchBlock = (ui: number, bi: number, patch: Partial<Block>) =>
    onPatchUnit(ui, {
      blocks: units[ui].blocks.map((b, k) => (k === bi ? { ...b, ...patch } : b)),
    });

  return (
    <div
      style={{
        width: open ? 318 : 56,
        flex: "none",
        boxSizing: "border-box",
        background: C.surface,
        borderLeft: `1px solid ${C.border}`,
        overflow: "auto",
        padding: 14,
        transition: "width .15s ease",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, marginBottom: 12 }}>
        <button
          onClick={onToggle}
          title={open ? t.panel.collapse : t.panel.expand}
          aria-label={open ? t.panel.collapse : t.panel.expand}
          style={iconButton(28, C.control, C.surface, C.textPanel)}
        >
          {open ? "›" : "‹"}
        </button>
        {open && (
          <div style={{ display: "flex", alignItems: "center", gap: 8, flex: 1, justifyContent: "space-between" }}>
            <div style={{ fontSize: 13, fontWeight: 650 }}>{t.panel.units}</div>
            <button onClick={onAdd} style={accentButton}>
              {t.panel.addUnit}
            </button>
          </div>
        )}
      </div>

      {open && (
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          {units.length === 0 && (
            <div style={{ fontSize: 12, color: C.muted, lineHeight: 1.5 }}>
              {t.panel.emptyBefore}
              <strong style={{ color: C.textStrong }}>{t.panel.emptyAction}</strong>
              {t.panel.emptyAfter}
            </div>
          )}

          {units.map((unit, ui) => (
            <div
              key={unit.id}
              style={{
                border: `1px solid ${C.border}`,
                borderRadius: 9,
                padding: 11,
                display: "flex",
                flexDirection: "column",
                gap: 9,
              }}
            >
              <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
                <span
                  style={{
                    width: 9,
                    height: 9,
                    borderRadius: 3,
                    flex: "none",
                    background: PAL[ui % PAL.length],
                  }}
                />
                <input
                  value={unit.name}
                  onChange={(e) => onPatchUnit(ui, { name: e.target.value })}
                  aria-label={t.panel.unitName}
                  style={{ ...inputStyle, flex: 1, fontWeight: 600 }}
                />
                <button
                  onClick={() => onRemoveUnit(ui)}
                  title={t.panel.deleteUnit}
                  aria-label={t.panel.deleteUnit}
                  style={iconButton(28, C.hitDeleteBorder, C.hitDeleteFill, C.hitDelete)}
                >
                  ×
                </button>
              </div>

              <select
                value={unit.tz}
                onChange={(e) => onPatchUnit(ui, { tz: e.target.value })}
                aria-label={t.panel.unitZone}
                style={inputStyle}
              >
                {(TZS.includes(unit.tz) ? TZS : [unit.tz, ...TZS]).map((tz) => (
                  <option key={tz} value={tz}>
                    {tz}
                  </option>
                ))}
              </select>

              <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                {unit.blocks.map((block, bi) => (
                  <div
                    key={bi}
                    style={{
                      display: "flex",
                      flexDirection: "column",
                      gap: 5,
                      background: C.surfaceSunken,
                      border: `1px solid ${C.borderFaint}`,
                      borderRadius: 7,
                      padding: 7,
                    }}
                  >
                    <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
                      <TimeField
                        value={block.start}
                        onCommit={(start) => patchBlock(ui, bi, { start })}
                        label={t.panel.blockStart}
                      />
                      <span style={{ color: C.faint, fontSize: CONTROL_FONT_SIZE, flex: "none" }}>–</span>
                      <TimeField value={block.end} onCommit={(end) => patchBlock(ui, bi, { end })} label={t.panel.blockEnd} />
                      <button
                        onClick={() => onPatchUnit(ui, { blocks: unit.blocks.filter((_, k) => k !== bi) })}
                        title={t.panel.deleteBlock}
                        aria-label={t.panel.deleteBlock}
                        style={iconButton(26, "#e6e9ed", C.surface, C.muted)}
                      >
                        ×
                      </button>
                    </div>

                    {/* Weekdays belong to the block, not to the unit. */}
                    <div style={{ display: "flex", gap: 3 }}>
                      {t.weekdaysShort.map((label, d) => {
                        const on = block.days.includes(d);
                        const weekend = d >= 5;
                        return (
                          <button
                            key={d}
                            onClick={() =>
                              patchBlock(ui, bi, {
                                days: on ? block.days.filter((x) => x !== d) : [...block.days, d].sort((a, b) => a - b),
                              })
                            }
                            aria-pressed={on}
                            style={{
                              flex: 1,
                              padding: "3px 0",
                              fontSize: 10,
                              borderRadius: 4,
                              cursor: "pointer",
                              border: `1px solid ${on ? (weekend ? C.weekendToggleBorder : C.accentBorder) : "#e6e9ed"}`,
                              background: on ? (weekend ? C.weekendToggle : C.accentFill) : C.surface,
                              color: on ? (weekend ? C.weekendText : C.accent) : C.faint,
                            }}
                          >
                            {label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}

                <button
                  onClick={() =>
                    onPatchUnit(ui, {
                      blocks: [...unit.blocks, { start: "09:00", end: "17:00", days: [0, 1, 2, 3, 4] }],
                    })
                  }
                  style={{
                    border: `1px dashed ${C.dashed}`,
                    background: C.surface,
                    color: C.textSoft,
                    borderRadius: 6,
                    padding: 5,
                    cursor: "pointer",
                    fontSize: 12,
                  }}
                >
                  {t.panel.addBlock}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
