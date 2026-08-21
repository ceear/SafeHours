import { useEffect, useState } from "react";
import { PAL, TZS, WD } from "../domain/constants";
import type { Block, Unit } from "../domain/model";
import { normaliseTime } from "../domain/time";
import { C, accentButton, inputStyle, tabular } from "./tokens";

/**
 * 24-hour time field.
 *
 * The design specifies `<input type="time">`, but Chrome renders that control
 * in the *browser's* locale, not the document's: on an English profile the
 * panel would show "10:00 PM" in a field sized for "22:00", clipping the
 * meridiem and displaying a time that reads as 10 in the morning. This field
 * is therefore a controlled text input that always shows HH:MM, accepts
 * "930", "9:30" or "0930", and commits on blur or Enter.
 */
function TimeField(props: { value: string; onCommit: (value: string) => void; label: string }) {
  const { value, onCommit, label } = props;
  const [draft, setDraft] = useState(value);

  useEffect(() => setDraft(value), [value]);

  const commit = () => {
    const next = normaliseTime(draft, value);
    setDraft(next);
    if (next !== value) onCommit(next);
  };

  return (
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
      style={{ ...inputStyle, ...tabular, padding: "4px 6px", flex: 1, textAlign: "center" }}
    />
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
          title={open ? "Panel einklappen" : "Panel ausklappen"}
          aria-label={open ? "Panel einklappen" : "Panel ausklappen"}
          style={{
            border: `1px solid ${C.control}`,
            background: C.surface,
            color: C.textPanel,
            borderRadius: 6,
            width: 28,
            height: 28,
            cursor: "pointer",
            flex: "none",
          }}
        >
          {open ? "›" : "‹"}
        </button>
        {open && (
          <div style={{ display: "flex", alignItems: "center", gap: 8, flex: 1, justifyContent: "space-between" }}>
            <div style={{ fontSize: 13, fontWeight: 650 }}>Einheiten</div>
            <button onClick={onAdd} style={accentButton}>
              + Einheit
            </button>
          </div>
        )}
      </div>

      {open && (
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          {units.length === 0 && (
            <div style={{ fontSize: 12, color: C.muted, lineHeight: 1.5 }}>
              Noch keine Einheiten. Mit <strong style={{ color: C.textStrong }}>+ Einheit</strong> einen Standort
              anlegen, Zeitzone wählen und Arbeitszeit-Blöcke ergänzen.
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
                  aria-label="Name der Einheit"
                  style={{ ...inputStyle, flex: 1, fontWeight: 600 }}
                />
                <button
                  onClick={() => onRemoveUnit(ui)}
                  title="Einheit löschen"
                  aria-label="Einheit löschen"
                  style={{
                    border: `1px solid ${C.hitDeleteBorder}`,
                    background: C.hitDeleteFill,
                    color: C.hitDelete,
                    borderRadius: 6,
                    width: 28,
                    height: 28,
                    cursor: "pointer",
                    flex: "none",
                  }}
                >
                  ×
                </button>
              </div>

              <select
                value={unit.tz}
                onChange={(e) => onPatchUnit(ui, { tz: e.target.value })}
                aria-label="Zeitzone der Einheit"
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
                        label="Beginn"
                      />
                      <span style={{ color: C.faint }}>–</span>
                      <TimeField value={block.end} onCommit={(end) => patchBlock(ui, bi, { end })} label="Ende" />
                      <button
                        onClick={() => onPatchUnit(ui, { blocks: unit.blocks.filter((_, k) => k !== bi) })}
                        title="Block entfernen"
                        aria-label="Block entfernen"
                        style={{
                          border: `1px solid #e6e9ed`,
                          background: C.surface,
                          color: C.muted,
                          borderRadius: 6,
                          width: 26,
                          height: 26,
                          cursor: "pointer",
                          flex: "none",
                        }}
                      >
                        ×
                      </button>
                    </div>

                    {/* Weekdays belong to the block, not to the unit. */}
                    <div style={{ display: "flex", gap: 3 }}>
                      {WD.map((label, d) => {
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
                  + Arbeitszeit-Block
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
