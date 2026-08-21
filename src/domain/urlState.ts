import { DEFAULT_REF_TZ, MAX_DUR, MIN_DUR, WEEK } from "./constants";
import type { DstMode } from "./dst";
import type { Block, PlannerState, Unit } from "./model";
import { isValidTz } from "./time";

/**
 * The whole planning state is carried in the URL *fragment*.
 *
 * Why the fragment and not a query string: a fragment is never sent to the
 * server. Browsers strip everything from "#" onwards before issuing the
 * request, and it is excluded from the Referer header. So the page can be
 * hosted publicly (GitHub Pages) while unit names and working hours never
 * reach the host, its CDN, or any access log.
 *
 * The payload is base64url so that a shared link does not display staff data
 * as readable text in a chat window. That is obfuscation, not encryption —
 * anyone holding the link holds the data. See README, section "Datenschutz".
 *
 * Wire format (version 3), before base64:
 *   3~<refTz>~<dst>~<date>~<winDur>~<winStart>~<panelOpen>~<unit>;<unit>;…
 *   dst   := a | s | w               auto | summer | winter
 *   date  := YYYYMMDD | ""           the concrete date the window was checked against
 *   unit  := <nameEnc>|<tz>|<block>,<block>,…
 *   block := HHMM-HHMM-<daymask>     daymask bit 0 = Monday … bit 6 = Sunday
 *
 * Earlier versions are still read. Version 2 had no <date>, version 1 had
 * neither it nor <dst>; both resolve to the defaults those links always meant.
 */

const VERSION = "3";

const DST_CODE: Record<DstMode, string> = { auto: "a", summer: "s", winter: "w" };
const DST_MODE: Record<string, DstMode> = { a: "auto", s: "summer", w: "winter" };

function b64urlEncode(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = "";
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function b64urlDecode(text: string): string {
  const padded = text.replace(/-/g, "+").replace(/_/g, "/");
  const binary = atob(padded + "=".repeat((4 - (padded.length % 4)) % 4));
  const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

const encName = (s: string) => encodeURIComponent(s).replace(/~/g, "%7E");
const decName = (s: string) => {
  try {
    return decodeURIComponent(s);
  } catch {
    return s;
  }
};

const hhmmPack = (t: string) => t.replace(":", "");
const hhmmUnpack = (t: string) => t.slice(0, 2) + ":" + t.slice(2, 4);
const maskOf = (days: number[]) => days.reduce((m, d) => (d >= 0 && d <= 6 ? m | (1 << d) : m), 0);
const daysOf = (mask: number) => [0, 1, 2, 3, 4, 5, 6].filter((d) => mask & (1 << d));

/** Serialise state into the fragment payload (without the leading "#"). */
export function encodeState(s: PlannerState): string {
  const units = s.units
    .map((u) => {
      const blocks = u.blocks
        .map((b) => `${hhmmPack(b.start)}-${hhmmPack(b.end)}-${maskOf(b.days)}`)
        .join(",");
      return `${encName(u.name)}|${u.tz}|${blocks}`;
    })
    .join(";");

  const raw = [
    VERSION,
    s.refTz,
    DST_CODE[s.dst] ?? "a",
    s.checkDate ? s.checkDate.replace(/-/g, "") : "",
    s.winDur,
    s.winStart,
    s.panelOpen ? 1 : 0,
    units,
  ].join("~");
  return b64urlEncode(raw);
}

const TIME_RE = /^([01]\d|2[0-3])([0-5]\d)$/;
const DATE_RE = /^(\d{4})(0[1-9]|1[0-2])(0[1-9]|[12]\d|3[01])$/;

/** Named fields of one payload, whichever version wrote it. */
type Fields = {
  refTz: string;
  dst: string;
  date: string;
  dur: string;
  start: string;
  panel: string;
  units: string;
};

/**
 * Map a split payload onto the current field set. Each version added a field,
 * so older links simply leave the newer ones empty rather than being rejected.
 */
function fieldsOf(parts: string[]): Fields | null {
  const at = (i: number) => parts[i] ?? "";
  switch (parts[0]) {
    case "3":
      if (parts.length < 8) return null;
      return { refTz: at(1), dst: at(2), date: at(3), dur: at(4), start: at(5), panel: at(6), units: parts.slice(7).join("~") };
    case "2":
      if (parts.length < 7) return null;
      return { refTz: at(1), dst: at(2), date: "", dur: at(3), start: at(4), panel: at(5), units: parts.slice(6).join("~") };
    case "1":
      if (parts.length < 6) return null;
      return { refTz: at(1), dst: "a", date: "", dur: at(2), start: at(3), panel: at(4), units: parts.slice(5).join("~") };
    default:
      return null;
  }
}

function parseBlock(text: string): Block | null {
  const [start, end, mask] = text.split("-");
  if (!TIME_RE.test(start ?? "") || !TIME_RE.test(end ?? "")) return null;
  const m = Number(mask);
  if (!Number.isInteger(m) || m < 0 || m > 127) return null;
  return { start: hhmmUnpack(start), end: hhmmUnpack(end), days: daysOf(m) };
}

/**
 * Parse a fragment payload. Returns null when it is absent or unusable, so the
 * caller can fall back to defaults instead of showing a broken planner.
 * Every field is validated — the fragment is user-supplied input.
 */
export function decodeState(payload: string): PlannerState | null {
  const cleaned = payload.replace(/^#/, "").trim();
  if (!cleaned) return null;

  let raw: string;
  try {
    raw = b64urlDecode(cleaned);
  } catch {
    return null;
  }

  const f = fieldsOf(raw.split("~"));
  if (!f) return null;

  const { dur: durRaw, start: startRaw, panel: panelRaw, units: unitsRaw } = f;

  const refTz = isValidTz(f.refTz) ? f.refTz : DEFAULT_REF_TZ;
  const dst: DstMode = DST_MODE[f.dst] ?? "auto";

  const dateParts = DATE_RE.exec(f.date);
  const checkDate = dateParts ? `${dateParts[1]}-${dateParts[2]}-${dateParts[3]}` : null;

  const dur = Math.round(Number(durRaw));
  const winDur = Number.isFinite(dur) ? Math.max(MIN_DUR, Math.min(MAX_DUR, dur)) : 2;

  const start = Math.round(Number(startRaw));
  const winStart = Number.isFinite(start) ? ((start % WEEK) + WEEK) % WEEK : 0;

  const units: Unit[] = [];
  if (unitsRaw) {
    unitsRaw.split(";").forEach((chunk, i) => {
      const [nameRaw, tzRaw, blocksRaw] = chunk.split("|");
      if (nameRaw === undefined || tzRaw === undefined) return;
      const blocks = (blocksRaw ?? "")
        .split(",")
        .filter(Boolean)
        .map(parseBlock)
        .filter((b): b is Block => b !== null);
      units.push({
        id: i + 1,
        name: decName(nameRaw).slice(0, 120),
        tz: isValidTz(tzRaw) ? tzRaw : "UTC",
        blocks,
      });
    });
  }

  return { refTz, dst, winDur, winStart, checkDate, panelOpen: panelRaw !== "0", units };
}

/** Read the planner state out of the current location, if any. */
export function readLocationState(): PlannerState | null {
  if (typeof window === "undefined") return null;
  return decodeState(window.location.hash);
}

/**
 * Absolute link to the current document carrying `state` in its fragment.
 *
 * The query string is dropped. It holds presentation options set by whoever
 * embedded or linked to this view, and a link passed on should open the full
 * page rather than somebody else's compact chrome.
 */
export function shareLink(state: PlannerState): string {
  const url = new URL(window.location.href);
  url.search = "";
  url.hash = "";
  return `${url.href}#${encodeState(state)}`;
}

/* -------------------------------------------------------------------- */
/* JSON import/export — a file-based backup next to the shareable link.  */
/* -------------------------------------------------------------------- */

function padTime(v: unknown, fallback: string): string {
  const s = String(v ?? "");
  const m = /^(\d{1,2}):(\d{1,2})$/.exec(s);
  if (!m) return fallback;
  return `${m[1].padStart(2, "0")}:${m[2].padStart(2, "0")}`;
}

/**
 * Coerce arbitrary parsed JSON into a valid state.
 *
 * The imported object is pushed through the same encode/decode path the URL
 * uses, so a file can never introduce values the link format would reject.
 */
export function importJson(raw: unknown): PlannerState | null {
  try {
    const o = raw as Record<string, unknown>;
    const rawUnits = Array.isArray(o?.units) ? (o.units as Record<string, unknown>[]) : [];

    const candidate: PlannerState = {
      refTz: String(o?.refTz ?? DEFAULT_REF_TZ),
      dst: DST_MODE[DST_CODE[o?.dst as DstMode] ?? ""] ?? "auto",
      winDur: Math.round(Number(o?.winDur ?? 2)) || 2,
      winStart: Math.round(Number(o?.winStart ?? 0)) || 0,
      checkDate: typeof o?.checkDate === "string" ? o.checkDate : null,
      panelOpen: o?.panelOpen !== false,
      units: rawUnits.map((u, i) => {
        const rawBlocks = Array.isArray(u?.blocks) ? (u.blocks as Record<string, unknown>[]) : [];
        return {
          id: i + 1,
          name: String(u?.name ?? "Einheit"),
          tz: String(u?.tz ?? "UTC"),
          blocks: rawBlocks.map((b) => ({
            start: padTime(b?.start, "09:00"),
            end: padTime(b?.end, "17:00"),
            days: (Array.isArray(b?.days) ? (b.days as unknown[]) : [])
              .map(Number)
              .filter((d) => Number.isInteger(d) && d >= 0 && d <= 6),
          })),
        };
      }),
    };

    return decodeState(encodeState(candidate));
  } catch {
    return null;
  }
}

/** Pretty JSON of the current plan, for download. */
export function exportJson(state: PlannerState): string {
  return JSON.stringify(
    {
      app: "safehours",
      version: 3,
      refTz: state.refTz,
      dst: state.dst,
      winDur: state.winDur,
      winStart: state.winStart,
      checkDate: state.checkDate,
      panelOpen: state.panelOpen,
      units: state.units.map((u) => ({ name: u.name, tz: u.tz, blocks: u.blocks })),
    },
    null,
    2,
  );
}
