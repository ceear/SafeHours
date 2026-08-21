import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { CSSProperties, PointerEvent as ReactPointerEvent } from "react";
import {
  COPIES,
  DEFAULT_REF_TZ,
  DEFAULT_ZOOM,
  HOUR_MS,
  LEFT,
  MAX_DUR,
  MAX_ZOOM,
  MIN_DUR,
  MIN_ZOOM,
  PAL,
  TZS,
  WEEK,
} from "./domain/constants";
import type { PlannerState, Unit } from "./domain/model";
import {
  affectedUnits,
  buildSpans,
  hourCounts,
  originFor,
  suggestWindows,
  unitAffected,
  wrap,
} from "./domain/planning";
import type { DstMode } from "./domain/dst";
import { anchorFor } from "./domain/dst";
import { fmtTime } from "./domain/time";
import { colWidth, fitZoom, stepZoom } from "./domain/zoom";
import type { Lang } from "./i18n";
import { LangProvider, initialLang, useT } from "./i18n";
import { decodeState, encodeState, exportJson, importJson, readLocationState, shareLink } from "./domain/urlState";
import { initialZoom, readViewOptions, resolvePanel, startsFitted } from "./domain/viewOptions";
import {
  GridHeader,
  ImpactRow,
  MaintenanceRow,
  NO_PAN_ATTR,
  UnitRow,
  canvasWidth,
  type BlockChip,
} from "./ui/TimelineGrid";
import { DateCheckDialog } from "./ui/DateCheckDialog";
import { DstPill } from "./ui/DstPill";
import { LangToggle } from "./ui/LangToggle";
import { UnitsPanel } from "./ui/UnitsPanel";
import { C, CONTROL_FONT_SIZE, accentButton, iconButton, microLabel, tabular } from "./ui/tokens";

/** Below this width the units panel folds away so the grid keeps its space. */
const WIDE_AT = 1200;

const isWide = () => typeof window === "undefined" || window.innerWidth >= WIDE_AT;

/**
 * Presentation options from the query string. Read once: the query does not
 * change while the page is open, and nothing writes to it.
 */
const VIEW = readViewOptions();

function initialState(): PlannerState {
  const fromUrl = readLocationState();
  const base: PlannerState =
    fromUrl ?? {
      refTz: DEFAULT_REF_TZ,
      dst: "auto",
      winDur: 2,
      winStart: 22,
      checkDate: null,
      panelOpen: true,
      units: [],
    };
  return { ...base, panelOpen: resolvePanel(base.panelOpen, VIEW.panel, isWide()) };
}

/**
 * The language lives above the tree so every component can read it from
 * context. It follows the browser and is deliberately not persisted: the page
 * stores nothing, and keeping it out of the fragment means a shared link opens
 * in the recipient's language rather than the sender's.
 */
export default function App() {
  const [lang, setLang] = useState<Lang>(initialLang);
  return (
    <LangProvider lang={lang}>
      <Planner lang={lang} onLang={setLang} />
    </LangProvider>
  );
}

function Planner({ lang, onLang }: { lang: Lang; onLang: (lang: Lang) => void }) {
  const t = useT();
  const [state, setState] = useState<PlannerState>(initialState);
  const [flash, setFlash] = useState<string>("");

  /**
   * View zoom. `fitWeek` keeps the level solved for the current width so the
   * whole week stays visible while the window is resized or the panel folds;
   * the first press of + or - hands control back to the number. The zoom is a
   * property of this viewer's screen, not of the plan, so it stays out of the
   * URL fragment and out of the exported JSON.
   */
  const [zoom, setZoom] = useState(() => initialZoom(VIEW));
  const [fitWeek, setFitWeek] = useState(() => startsFitted(VIEW));
  const [trackPx, setTrackPx] = useState(0);

  /** The concrete-date report, opened from the maintenance row's menu. */
  const [checkOpen, setCheckOpen] = useState(false);

  const scrollRef = useRef<HTMLDivElement>(null);
  const rafRef = useRef(0);
  const hashRef = useRef<string>("");
  const wideRef = useRef(isWide());
  const fileRef = useRef<HTMLInputElement>(null);

  const { refTz, dst, winDur, winStart, checkDate, units } = state;
  const colw = colWidth(zoom);

  /* ---------------- derived state ---------------- */

  /**
   * The Monday every offset is resolved against. "auto" follows the calendar,
   * so the grid shows the world as it is this week rather than as it was at
   * some fixed date. A tab left open across a week boundary keeps its anchor
   * until it is reloaded.
   */
  const anchor = useMemo(() => anchorFor(refTz, dst, Date.now()), [refTz, dst]);

  const origin = useMemo(() => originFor(refTz, anchor), [refTz, anchor]);
  const spans = useMemo(() => buildSpans(units, refTz, anchor), [units, refTz, anchor]);
  const counts = useMemo(() => hourCounts(spans, units.length), [spans, units.length]);
  const picks = useMemo(() => suggestWindows(counts, winDur), [counts, winDur]);
  const affected = useMemo(
    () => affectedUnits(spans, units.length, winStart, winDur),
    [spans, units.length, winStart, winDur],
  );

  const at = useCallback((hour: number) => origin + wrap(hour) * HOUR_MS, [origin]);
  const hourLabel = useCallback(
    (hour: number) => `${t.weekdaysShort[Math.floor(wrap(hour) / 24)]} ${fmtTime(refTz, at(hour))}`,
    [at, refTz, t],
  );
  const spanLabel = useCallback(
    (hour: number, dur: number) => `${hourLabel(hour)}–${fmtTime(refTz, origin + (wrap(hour) + dur) * HOUR_MS)}`,
    [hourLabel, origin, refTz],
  );

  /** Chips per unit, laid out across all five week copies. */
  const chipsByUnit = useMemo<BlockChip[][]>(
    () =>
      units.map((unit, ui) => {
        const color = PAL[ui % PAL.length];
        const mine = spans.filter((s) => s.ui === ui);
        const chips: BlockChip[] = [];
        for (let k = 0; k < COPIES; k++) {
          mine.forEach((s, si) => {
            const a = k * WEEK + s.a;
            const b = k * WEEK + s.b;
            if (b <= 0 || a >= COPIES * WEEK) return;
            const ca = Math.max(0, a);
            const cb = Math.min(COPIES * WEEK, b);
            if (cb - ca <= 0.05) return;
            chips.push({
              key: `${k}-${si}`,
              label: s.local,
              title: t.grid.chipTitle(unit.name, s.local, unit.tz),
              style: {
                position: "absolute",
                left: ca * colw + 1,
                // Zoomed far out the inset would eat the whole chip.
                width: Math.max(1, (cb - ca) * colw - 2),
                top: 11,
                height: 34,
                borderRadius: 5,
                background: `${color}1c`,
                border: `1px solid ${color}59`,
                borderLeft: `3px solid ${color}`,
                display: "flex",
                alignItems: "center",
                paddingLeft: 6,
                fontSize: 10,
                color: C.textChip,
                overflow: "hidden",
                whiteSpace: "nowrap",
                boxSizing: "border-box",
              },
            });
          });
        }
        return chips;
      }),
    [spans, units, colw, t],
  );

  /* ---------------- scrolling ---------------- */

  const weekPx = WEEK * colw;

  const goTo = useCallback(
    (weekHour: number) => {
      const el = scrollRef.current;
      if (el) el.scrollLeft = 2 * weekPx + weekHour * colw - 120;
    },
    [weekPx, colw],
  );

  useEffect(() => {
    goTo(state.winStart);
    // Only on mount: afterwards the scroll position belongs to the DOM node.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /**
   * The endless week. Five identical copies are rendered; whenever the viewport
   * drifts past the third or before the second, we shift by exactly one week.
   * Because the copies are identical the jump is invisible, and Sunday ->
   * Monday stays continuous in both directions.
   */
  const onScroll = useCallback(() => {
    if (rafRef.current) return;
    rafRef.current = requestAnimationFrame(() => {
      rafRef.current = 0;
      const el = scrollRef.current;
      if (!el) return;
      if (el.scrollLeft > 3 * weekPx) el.scrollLeft -= weekPx;
      else if (el.scrollLeft < weekPx) el.scrollLeft += weekPx;
    });
  }, [weekPx]);

  /**
   * Mouse gestures for the horizontal week. Both are registered natively rather
   * than through React props: React attaches wheel and pointer listeners
   * passively, where preventDefault is ignored and the page would scroll or
   * select text behind the grid.
   *
   * Wheel: a vertical wheel scrolls the week sideways, because the grid has no
   * vertical axis to spend the gesture on.
   *
   * Drag: holding the left button and moving pans the week.
   *
   * Both skip the maintenance row, which owns the pointer for placing the
   * window. Untouched as well: touch panning (drag is limited to `pointerType
   * === "mouse"`, wheel never sees a finger), trackpad gestures that already
   * carry a horizontal delta, shift+wheel and ctrl+wheel zoom.
   */
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;

    const excluded = (e: Event) => !!(e.target as Element | null)?.closest?.(`[${NO_PAN_ATTR}]`);

    const onWheel = (e: WheelEvent) => {
      if (e.ctrlKey || e.shiftKey || e.deltaY === 0) return;
      if (Math.abs(e.deltaX) >= Math.abs(e.deltaY)) return;
      if (excluded(e)) return;

      // deltaMode 1 counts lines, 2 counts pages; both need pixels here.
      const factor = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? el.clientWidth : 1;
      el.scrollLeft += e.deltaY * factor;
      e.preventDefault();
    };

    // Below this the press is still a click, above it the grid follows the mouse.
    const PAN_THRESHOLD = 3;
    let panId = -1;
    let lastX = 0;
    let panning = false;

    const stopPanning = () => {
      if (panId !== -1 && el.hasPointerCapture(panId)) el.releasePointerCapture(panId);
      panId = -1;
      panning = false;
      document.body.classList.remove("is-panning");
    };

    const onPointerDown = (e: PointerEvent) => {
      // `panning` stays set until the click it swallows, so reset it here too.
      panning = false;
      if (e.pointerType !== "mouse" || e.button !== 0 || excluded(e)) return;
      panId = e.pointerId;
      lastX = e.clientX;
    };

    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerId !== panId) return;
      const dx = e.clientX - lastX;
      if (!panning) {
        if (Math.abs(dx) < PAN_THRESHOLD) return;
        panning = true;
        el.setPointerCapture(e.pointerId);
        document.body.classList.add("is-panning");
      }
      lastX = e.clientX;
      // Moving by the frame delta rather than from a remembered origin: the
      // endless-scroll handler shifts scrollLeft by a whole week behind our
      // back, and an absolute baseline would jump the moment it does.
      el.scrollLeft -= dx;
      e.preventDefault();
    };

    const onPointerUp = (e: PointerEvent) => {
      if (e.pointerId === panId) stopPanning();
    };

    // A pan ends on the same element it started, so the click that follows
    // would land on whatever sits under the pointer — the impact row would
    // reposition the window after every drag.
    const onClickCapture = (e: MouseEvent) => {
      if (!panning) return;
      panning = false;
      e.stopPropagation();
      e.preventDefault();
    };

    el.addEventListener("wheel", onWheel, { passive: false });
    el.addEventListener("pointerdown", onPointerDown);
    el.addEventListener("pointermove", onPointerMove, { passive: false });
    el.addEventListener("pointerup", onPointerUp);
    el.addEventListener("pointercancel", onPointerUp);
    el.addEventListener("click", onClickCapture, true);

    return () => {
      stopPanning();
      el.removeEventListener("wheel", onWheel);
      el.removeEventListener("pointerdown", onPointerDown);
      el.removeEventListener("pointermove", onPointerMove);
      el.removeEventListener("pointerup", onPointerUp);
      el.removeEventListener("pointercancel", onPointerUp);
      el.removeEventListener("click", onClickCapture, true);
    };
  }, []);

  // The document itself is part of the interface: tab title and lang attribute.
  useEffect(() => {
    document.title = t.documentTitle;
    document.documentElement.lang = t.htmlLang;
  }, [t]);

  /* ---------------- zoom ---------------- */

  // Track width available right now: the viewport minus the sticky label column.
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const measure = () => setTrackPx(Math.max(0, el.clientWidth - LEFT));
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
    // Re-measured on unit count too: a vertical scrollbar appearing narrows the
    // track without changing the element's observed box.
  }, [units.length]);

  useEffect(() => {
    if (fitWeek && trackPx > 0) setZoom(fitZoom(trackPx));
  }, [fitWeek, trackPx]);

  /**
   * Zooming keeps the hour under the middle of the viewport in place, so the
   * view widens around what is being looked at instead of jumping to Monday.
   * Before paint, otherwise the old scroll position shows for one frame.
   */
  const lastColw = useRef(colw);
  useLayoutEffect(() => {
    const el = scrollRef.current;
    if (!el || lastColw.current === colw) return;
    const centreHour = (el.scrollLeft + el.clientWidth / 2 - LEFT) / lastColw.current;
    lastColw.current = colw;
    el.scrollLeft = LEFT + centreHour * colw - el.clientWidth / 2;
  }, [colw]);

  const zoomBy = useCallback((dir: 1 | -1) => {
    setFitWeek(false);
    setZoom((z) => stepZoom(z, dir));
  }, []);

  /* ---------------- window placement ---------------- */

  const setWinStart = useCallback((hour: number) => setState((s) => ({ ...s, winStart: wrap(hour) })), []);

  const onTrackDown = useCallback(
    (e: ReactPointerEvent<HTMLDivElement>) => {
      const rect = e.currentTarget.getBoundingClientRect();
      setWinStart(Math.floor((e.clientX - rect.left) / colw));
    },
    [setWinStart, colw],
  );

  const onBandDown = useCallback(
    (e: ReactPointerEvent<HTMLDivElement>) => {
      e.preventDefault();
      e.stopPropagation();
      const x0 = e.clientX;
      const base = winStart;
      const move = (ev: PointerEvent) => setWinStart(base + Math.round((ev.clientX - x0) / colw));
      const up = () => {
        window.removeEventListener("pointermove", move);
        window.removeEventListener("pointerup", up);
        window.removeEventListener("pointercancel", up);
      };
      window.addEventListener("pointermove", move);
      window.addEventListener("pointerup", up);
      window.addEventListener("pointercancel", up);
    },
    [winStart, setWinStart, colw],
  );

  const pick = useCallback(
    (hour: number) => {
      setWinStart(hour);
      goTo(hour);
    },
    [setWinStart, goTo],
  );

  /* ---------------- units ---------------- */

  const patchUnit = useCallback(
    (index: number, patch: Partial<Unit>) =>
      setState((s) => ({ ...s, units: s.units.map((u, k) => (k === index ? { ...u, ...patch } : u)) })),
    [],
  );
  const removeUnit = useCallback(
    (index: number) => setState((s) => ({ ...s, units: s.units.filter((_, k) => k !== index) })),
    [],
  );
  const addUnit = useCallback(
    () =>
      setState((s) => ({
        ...s,
        units: [
          ...s.units,
          {
            id: Date.now(),
            name: t.panel.newUnitName,
            tz: s.refTz,
            blocks: [{ start: "09:00", end: "17:00", days: [0, 1, 2, 3, 4] }],
          },
        ],
      })),
    [],
  );

  /* ---------------- URL as the storage layer ---------------- */

  useEffect(() => {
    const payload = encodeState(state);
    if (payload === hashRef.current) return;
    // Keep a pristine URL until there is something worth carrying.
    if (!state.units.length && !window.location.hash) return;
    const id = window.setTimeout(() => {
      hashRef.current = payload;
      window.history.replaceState(null, "", `#${payload}`);
    }, 250);
    return () => window.clearTimeout(id);
  }, [state]);

  useEffect(() => {
    const onHash = () => {
      const payload = window.location.hash.replace(/^#/, "");
      if (!payload || payload === hashRef.current) return;
      const next = decodeState(payload);
      if (!next) return;
      hashRef.current = payload;
      setState({ ...next, panelOpen: resolvePanel(next.panelOpen, VIEW.panel, isWide()) });
    };
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  useEffect(() => {
    // An explicit panel choice is not a suggestion; only "auto" follows width.
    if (VIEW.panel !== "auto") return;
    const onResize = () => {
      const wide = isWide();
      if (wide === wideRef.current) return;
      wideRef.current = wide;
      setState((s) => ({ ...s, panelOpen: wide }));
    };
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  const say = useCallback((message: string) => {
    setFlash(message);
    window.setTimeout(() => setFlash(""), 2200);
  }, []);

  const copyLink = useCallback(async () => {
    const link = shareLink(state);
    try {
      await navigator.clipboard.writeText(link);
      say(t.flash.linkCopied);
    } catch {
      // Clipboard API needs a secure context; fall back to a selection copy.
      const ta = document.createElement("textarea");
      ta.value = link;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand("copy");
      document.body.removeChild(ta);
      say(ok ? t.flash.linkCopied : t.flash.copyFailed);
    }
  }, [state, say]);

  const download = useCallback(() => {
    const blob = new Blob([exportJson(state)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "safehours.json";
    a.click();
    URL.revokeObjectURL(url);
  }, [state]);

  const upload = useCallback(
    async (file: File | undefined) => {
      if (!file) return;
      try {
        const next = importJson(JSON.parse(await file.text()));
        if (!next) return say(t.flash.fileUnreadable);
        setState({ ...next, panelOpen: resolvePanel(next.panelOpen, VIEW.panel, isWide()) });
        goTo(next.winStart);
        say(t.flash.planLoaded);
      } catch {
        say(t.flash.fileUnreadable);
      }
    },
    [goTo, say],
  );

  /* ---------------- render ---------------- */

  const field: CSSProperties = { display: "flex", flexDirection: "column", gap: 3 };

  // "compact" drops the title block and tightens the padding, which mostly buys
  // width; only "none" frees the row's ~55px of height.
  const compact = VIEW.chrome === "compact";
  const showHeader = VIEW.chrome !== "none";

  return (
    <div style={{ height: "100vh", display: "flex", flexDirection: "column", overflow: "hidden" }}>
      {showHeader && (
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: compact ? 12 : 18,
          padding: compact ? "7px 12px" : "12px 18px",
          background: C.surface,
          borderBottom: `1px solid ${C.border}`,
          flexWrap: "wrap",
        }}
      >
        {!compact && (
        <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
          <div style={{ fontSize: 15, fontWeight: 650, letterSpacing: "-0.01em" }}>{t.header.title}</div>
          <div style={{ fontSize: 11, color: C.muted }}>{t.header.subtitle}</div>
        </div>
        )}

        <div style={field}>
          <div style={microLabel}>{t.header.myZone}</div>
          <select
            value={refTz}
            onChange={(e) => setState((s) => ({ ...s, refTz: e.target.value }))}
            aria-label={t.header.myZoneAria}
            style={{
              border: `1px solid ${C.control}`,
              borderRadius: 6,
              padding: "5px 8px",
              background: C.surface,
              fontSize: CONTROL_FONT_SIZE,
              minWidth: 190,
            }}
          >
            {(TZS.includes(refTz) ? TZS : [refTz, ...TZS]).map((tz) => (
              <option key={tz} value={tz}>
                {tz}
              </option>
            ))}
          </select>
        </div>

        <div style={field}>
          <div style={microLabel}>{t.header.dstRegime}</div>
          <DstPill
            refTz={refTz}
            mode={dst}
            anchor={anchor}
            onChange={(next: DstMode) => setState((s) => ({ ...s, dst: next }))}
          />
        </div>

        <div style={field}>
          <div style={microLabel}>{t.header.windowLength}</div>
          <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <input
              type="number"
              step={1}
              min={MIN_DUR}
              max={MAX_DUR}
              value={winDur}
              onChange={(e) =>
                setState((s) => ({
                  ...s,
                  winDur: Math.max(MIN_DUR, Math.min(MAX_DUR, Math.round(+e.target.value) || MIN_DUR)),
                }))
              }
              aria-label={t.header.windowLengthAria}
              style={{
                width: 56,
                border: `1px solid ${C.control}`,
                borderRadius: 6,
                padding: "5px 6px",
                fontSize: CONTROL_FONT_SIZE,
                textAlign: "center",
              }}
            />
            <span style={{ fontSize: 12, color: C.muted }}>{t.header.hourUnit}</span>
            <button
              onClick={() => picks.length && pick(picks[0].h)}
              style={{ ...accentButton, height: 30, padding: "0 10px" }}
            >
              {t.header.bestWindow}
            </button>
          </div>
        </div>

        <div style={field}>
          <div style={microLabel}>{t.header.view}</div>
          <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <button
              onClick={() => zoomBy(-1)}
              disabled={zoom <= MIN_ZOOM}
              title={t.header.zoomOut}
              aria-label={t.header.zoomOut}
              style={{ ...iconButton(30, C.control, C.surface, C.textPanel), opacity: zoom <= MIN_ZOOM ? 0.4 : 1 }}
            >
              −
            </button>
            <span
              aria-live="polite"
              style={{ ...tabular, fontSize: CONTROL_FONT_SIZE, color: C.textBody, minWidth: 44, textAlign: "center" }}
            >
              {Math.round(zoom)} %
            </span>
            <button
              onClick={() => zoomBy(1)}
              disabled={zoom >= MAX_ZOOM}
              title={t.header.zoomIn}
              aria-label={t.header.zoomIn}
              style={{ ...iconButton(30, C.control, C.surface, C.textPanel), opacity: zoom >= MAX_ZOOM ? 0.4 : 1 }}
            >
              +
            </button>
            <button
              onClick={() => setFitWeek(true)}
              aria-pressed={fitWeek}
              title={t.header.fitWeekTitle}
              style={{
                ...accentButton,
                height: 30,
                padding: "0 10px",
                background: fitWeek ? C.accent : C.accentFill,
                color: fitWeek ? C.surface : C.accent,
              }}
            >
              {t.header.fitWeek}
            </button>
            <button
              onClick={() => {
                setFitWeek(false);
                setZoom(DEFAULT_ZOOM);
              }}
              aria-pressed={!fitWeek && zoom === DEFAULT_ZOOM}
              title={t.header.standardTitle}
              style={{ ...accentButton, height: 30, padding: "0 10px" }}
            >
              {t.header.standard}
            </button>
          </div>
        </div>

        <div style={field}>
          <div style={microLabel}>{t.header.plan}</div>
          <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <button onClick={copyLink} style={{ ...accentButton, height: 30, padding: "0 10px" }} title={t.header.copyLinkTitle}>
              {t.header.copyLink}
            </button>
            <button onClick={download} style={{ ...accentButton, height: 30, padding: "0 10px" }}>
              {t.header.exportJson}
            </button>
            <button onClick={() => fileRef.current?.click()} style={{ ...accentButton, height: 30, padding: "0 10px" }}>
              {t.header.importJson}
            </button>
            <input
              ref={fileRef}
              type="file"
              accept="application/json,.json"
              onChange={(e) => {
                void upload(e.target.files?.[0]);
                e.target.value = "";
              }}
              style={{ display: "none" }}
            />
            {flash && <span style={{ fontSize: 11, color: C.freeCount }}>{flash}</span>}
          </div>
        </div>

        <div style={{ flex: 1 }} />
        <LangToggle lang={lang} onChange={onLang} />
      </div>
      )}

      <div style={{ display: "flex", flex: 1, minHeight: 0 }}>
        <div
          style={{
            flex: 1,
            minWidth: 0,
            display: "flex",
            flexDirection: "column",
            padding: compact ? "8px 10px 10px 12px" : "14px 14px 14px 18px",
            gap: 8,
          }}
        >
          {showHeader && (
          <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
            <div style={{ ...microLabel, fontSize: 11 }}>{t.grid.suggestions}</div>
            {picks.map((candidate) => {
              const hit = affectedUnits(spans, units.length, candidate.h, winDur);
              return (
                <button
                  key={candidate.h}
                  onClick={() => pick(candidate.h)}
                  style={{
                    border: `1px solid ${C.freePillBorder}`,
                    background: C.freePill,
                    color: C.freeText,
                    borderRadius: 999,
                    padding: "4px 11px",
                    fontSize: 12,
                    cursor: "pointer",
                    display: "flex",
                    gap: 8,
                    alignItems: "center",
                  }}
                >
                  <span style={{ ...tabular, fontWeight: 600 }}>{spanLabel(candidate.h, winDur)}</span>
                  <span style={{ color: C.freeMuted }}>{hit.size === 0 ? t.grid.free : t.grid.affectedCount(hit.size)}</span>
                </button>
              );
            })}
          </div>
          )}

          <div
            ref={scrollRef}
            onScroll={onScroll}
            style={{
              flex: 1,
              minHeight: 0,
              overflow: "auto",
              border: `1px solid ${C.border}`,
              borderRadius: 10,
              background: C.surface,
              overscrollBehaviorX: "contain",
              cursor: "grab",
            }}
          >
            <div style={{ position: "relative", width: canvasWidth(colw) }}>
              <GridHeader colw={colw} />

              <MaintenanceRow
                colw={colw}
                checkDate={checkDate}
                onCheckDate={() => setCheckOpen(true)}
                onClearDate={() => setState((s) => ({ ...s, checkDate: null }))}
                winStart={winStart}
                winDur={winDur}
                label={fmtTime(refTz, at(winStart))}
                affected={affected.size > 0}
                onTrackDown={onTrackDown}
                onBandDown={onBandDown}
              />

              {units.map((unit, ui) => {
                const hit = unitAffected(spans, ui, winStart, winDur);
                return (
                  <UnitRow
                    key={unit.id}
                    colw={colw}
                    name={unit.name}
                    tz={unit.tz}
                    hit={hit}
                    localWindow={
                      `${fmtTime(unit.tz, at(winStart))}–${fmtTime(unit.tz, origin + (winStart + winDur) * HOUR_MS)}` +
                      (hit ? t.grid.localWindowHit : t.grid.localWindowFree)
                    }
                    chips={chipsByUnit[ui]}
                    winStart={winStart}
                    winDur={winDur}
                  />
                );
              })}

              <ImpactRow colw={colw} counts={counts} unitCount={units.length} onPick={setWinStart} />
            </div>
          </div>
        </div>

        <UnitsPanel
          units={units}
          open={state.panelOpen}
          onToggle={() => setState((s) => ({ ...s, panelOpen: !s.panelOpen }))}
          onAdd={addUnit}
          onPatchUnit={patchUnit}
          onRemoveUnit={removeUnit}
        />
      </div>

      {checkOpen && (
        <DateCheckDialog
          units={units}
          refTz={refTz}
          winStart={winStart}
          winDur={winDur}
          genericAnchor={anchor}
          date={checkDate}
          onApply={(next) => {
            setState((s) => ({ ...s, checkDate: next }));
            setCheckOpen(false);
          }}
          onClose={() => setCheckOpen(false)}
        />
      )}
    </div>
  );
}
