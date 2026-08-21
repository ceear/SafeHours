import { useEffect, useMemo, useState } from "react";
import type { DateCheck, ScanHit } from "../domain/concrete";
import { checkDate, scanYear } from "../domain/concrete";
import type { Unit } from "../domain/model";
import { weekdayOf } from "../domain/time";
import { C, accentButton, inputStyle, tabular } from "./tokens";

const WD_LONG = ["Montag", "Dienstag", "Mittwoch", "Donnerstag", "Freitag", "Samstag", "Sonntag"];

const fmtDate = (iso: string) =>
  new Intl.DateTimeFormat("de-DE", { day: "2-digit", month: "2-digit", year: "numeric" }).format(
    new Date(`${iso}T12:00:00Z`),
  );

/** 60 -> "+1 h", -30 -> "-0:30 h". */
function relLabel(min: number): string {
  const sign = min < 0 ? "-" : "+";
  const abs = Math.abs(min);
  const h = Math.floor(abs / 60);
  const m = abs % 60;
  return `${sign}${h}${m ? `:${String(m).padStart(2, "0")}` : ""} h`;
}

/** Today, in the device's local time, as YYYY-MM-DD. */
function todayIso(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/**
 * Checks the generic plan against a real calendar date.
 *
 * Two answers, because there are two questions. "Does my window hold on the
 * 26th?" is the one people ask; "when does it stop holding?" is the one they
 * cannot ask, because it needs the transition dates of every zone involved.
 * The list of deviating dates therefore comes unprompted.
 */
export function DateCheckDialog(props: {
  units: Unit[];
  refTz: string;
  winStart: number;
  winDur: number;
  genericAnchor: string;
  date: string | null;
  onApply: (date: string | null) => void;
  onClose: () => void;
}) {
  const { units, refTz, winStart, winDur, genericAnchor, date, onApply, onClose } = props;
  const [draft, setDraft] = useState(date ?? todayIso());

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  const valid = /^\d{4}-\d{2}-\d{2}$/.test(draft) && !Number.isNaN(Date.parse(`${draft}T12:00:00Z`));

  const result: DateCheck | null = useMemo(
    () => (valid ? checkDate(units, refTz, winStart, winDur, genericAnchor, draft) : null),
    [valid, units, refTz, winStart, winDur, genericAnchor, draft],
  );

  const hits: ScanHit[] = useMemo(
    () => scanYear(units, refTz, winStart, winDur, genericAnchor, todayIso()),
    [units, refTz, winStart, winDur, genericAnchor],
  );

  const added = result ? result.hit.filter((ui) => !result.genericHit.includes(ui)) : [];
  const removed = result ? result.genericHit.filter((ui) => !result.hit.includes(ui)) : [];
  const deviates = added.length > 0 || removed.length > 0 || (result?.shifted.length ?? 0) > 0;
  const nameOf = (ui: number) => units[ui]?.name ?? `Einheit ${ui + 1}`;

  return (
    <div
      onPointerDown={(e) => e.target === e.currentTarget && onClose()}
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 50,
        background: "rgba(20, 24, 31, 0.34)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 20,
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Konkretes Datum prüfen"
        style={{
          background: C.surface,
          border: `1px solid ${C.border}`,
          borderRadius: 12,
          width: "min(680px, 100%)",
          maxHeight: "100%",
          overflow: "auto",
          padding: 20,
          display: "flex",
          flexDirection: "column",
          gap: 16,
          boxShadow: "0 18px 48px rgba(20, 24, 31, 0.22)",
        }}
      >
        <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: 12 }}>
          <div style={{ fontSize: 15, fontWeight: 650 }}>Konkretes Datum prüfen</div>
          <button onClick={onClose} style={{ ...accentButton, height: 28 }}>
            Schließen
          </button>
        </div>

        <div style={{ fontSize: 12, color: C.textBody, lineHeight: 1.55 }}>
          Das Raster plant eine sich wiederholende Woche. Zeitzonen halten ihren Abstand aber nicht
          das ganze Jahr: zwischen den Umstellungsterminen zweier Zonen verschiebt er sich. Hier wird
          das Fenster gegen ein echtes Datum gerechnet.
        </div>

        {units.length === 0 ? (
          <div style={{ fontSize: 12, color: C.muted }}>Noch keine Einheiten angelegt — es gibt nichts zu prüfen.</div>
        ) : (
          <>
            <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
              <label style={{ fontSize: 12, color: C.textSoft }} htmlFor="checkdate">
                Fenster am oder nach
              </label>
              <input
                id="checkdate"
                type="date"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                style={{ ...inputStyle, ...tabular }}
              />
              {result && (
                <span style={{ ...tabular, fontSize: 12, color: C.textStrong }}>
                  → {WD_LONG[weekdayOf(result.date)]}, {fmtDate(result.date)}, {result.refLocal} ({refTz})
                </span>
              )}
            </div>

            {result && (
              <div
                style={{
                  border: `1px solid ${deviates ? C.hitBandBorder : C.freeBandBorder}`,
                  background: deviates ? C.hitBand : C.freeBand,
                  color: deviates ? C.hitText : C.freeText,
                  borderRadius: 8,
                  padding: "10px 12px",
                  fontSize: 12,
                  lineHeight: 1.5,
                }}
              >
                {deviates ? (
                  <>
                    <strong>An diesem Termin gilt die Wochenansicht nicht.</strong>
                    {added.length > 0 && <div>Zusätzlich betroffen: {added.map(nameOf).join(", ")}</div>}
                    {removed.length > 0 && <div>Doch nicht betroffen: {removed.map(nameOf).join(", ")}</div>}
                    {result.shifted.length > 0 && (
                      <div>Anderer Abstand zur Referenzzeitzone: {result.shifted.map(nameOf).join(", ")}</div>
                    )}
                  </>
                ) : (
                  <strong>
                    An diesem Termin gilt die Wochenansicht unverändert
                    {result.hit.length === 0 ? " — keine Einheit betroffen." : `, betroffen: ${result.hit.map(nameOf).join(", ")}.`}
                  </strong>
                )}
              </div>
            )}

            {result && (
              <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12 }}>
                <thead>
                  <tr style={{ color: C.mutedLight, textAlign: "left" }}>
                    <th style={{ padding: "4px 6px", fontWeight: 600 }}>Einheit</th>
                    <th style={{ padding: "4px 6px", fontWeight: 600 }}>Ortszeit des Fensters</th>
                    <th style={{ padding: "4px 6px", fontWeight: 600 }}>Abstand</th>
                    <th style={{ padding: "4px 6px", fontWeight: 600 }}>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {result.units.map((u) => {
                    const moved = u.relMin !== u.genericRelMin;
                    return (
                      <tr key={u.ui} style={{ borderTop: `1px solid ${C.hairline}` }}>
                        <td style={{ padding: "5px 6px" }}>
                          <div style={{ fontWeight: 600 }}>{u.name}</div>
                          <div style={{ fontSize: 10, color: C.mutedLight }}>{u.tz}</div>
                        </td>
                        <td style={{ padding: "5px 6px", ...tabular }}>{u.local}</td>
                        <td style={{ padding: "5px 6px", ...tabular, color: moved ? C.hitLocal : C.textBody }}>
                          {relLabel(u.relMin)}
                          {moved && <span style={{ color: C.mutedLight }}> statt {relLabel(u.genericRelMin)}</span>}
                        </td>
                        <td style={{ padding: "5px 6px", color: u.affected ? C.hitText : C.freeCount }}>
                          {u.affected ? "betroffen" : "frei"}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}

            <div>
              <div style={{ fontSize: 12, fontWeight: 650, marginBottom: 6 }}>
                Termine im nächsten Jahr, an denen die Wochenansicht nicht gilt
              </div>
              {hits.length === 0 ? (
                <div style={{ fontSize: 12, color: C.freeCount }}>
                  Keine. Alle beteiligten Zonen halten ganzjährig denselben Abstand zur Referenzzeitzone.
                </div>
              ) : (
                <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                  {hits.map((hit) => (
                    <button
                      key={hit.fromDate}
                      onClick={() => setDraft(hit.fromDate)}
                      title="Dieses Datum in die Prüfung übernehmen"
                      style={{
                        border: `1px solid ${C.borderFaint}`,
                        background: C.surfaceSunken,
                        borderRadius: 6,
                        padding: "6px 9px",
                        textAlign: "left",
                        cursor: "pointer",
                        fontSize: 12,
                        color: C.textBody,
                      }}
                    >
                      <span style={{ ...tabular, fontWeight: 600 }}>
                        {hit.weeks === 1
                          ? fmtDate(hit.fromDate)
                          : `${fmtDate(hit.fromDate)} – ${fmtDate(hit.toDate)} (${hit.weeks} Termine)`}
                      </span>
                      {hit.added.length > 0 && <span> · zusätzlich betroffen: {hit.added.map(nameOf).join(", ")}</span>}
                      {hit.removed.length > 0 && <span> · doch frei: {hit.removed.map(nameOf).join(", ")}</span>}
                      {hit.added.length === 0 && hit.removed.length === 0 && hit.shifted.length > 0 && (
                        <span> · verschobener Abstand: {hit.shifted.map(nameOf).join(", ")}</span>
                      )}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div style={{ display: "flex", gap: 8, justifyContent: "flex-end", flexWrap: "wrap" }}>
              {date && (
                <button onClick={() => onApply(null)} style={{ ...accentButton, height: 30 }}>
                  Datum entfernen
                </button>
              )}
              <button
                onClick={() => result && onApply(result.date)}
                disabled={!result}
                style={{
                  ...accentButton,
                  height: 30,
                  background: C.accent,
                  color: C.surface,
                  opacity: result ? 1 : 0.4,
                }}
              >
                Datum am Fenster merken
              </button>
            </div>

            <div style={{ fontSize: 11, color: C.muted, lineHeight: 1.5 }}>
              Ein gemerktes Datum wandert im Link und im JSON-Export mit. Das Raster selbst bleibt die
              generische Woche — das Datum hält nur fest, welcher Termin geprüft wurde.
            </div>
          </>
        )}
      </div>
    </div>
  );
}
