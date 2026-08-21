import { DEFAULT_ZOOM } from "./constants";
import { clampZoom } from "./zoom";

/**
 * Presentation options, read from the query string.
 *
 * These are set by whoever embeds or links to the page, not by the person
 * looking at it, and they carry nothing personal — which is exactly why they
 * may live in the query while the plan may not. Everything before the `#`
 * reaches the server and stands in its access log; the plan therefore stays in
 * the fragment, which browsers never send.
 *
 * The query is untrusted input like the fragment: unknown values fall back to
 * the default instead of throwing.
 */

export type PanelOption = "auto" | "open" | "closed";
export type ChromeOption = "full" | "compact" | "none";

export type ViewOptions = {
  embed: boolean;
  panel: PanelOption;
  chrome: ChromeOption;
  /** "fit" for the whole week, a zoom level in percent, or null for the default. */
  zoom: "fit" | number | null;
};

const PANELS: PanelOption[] = ["auto", "open", "closed"];
const CHROMES: ChromeOption[] = ["full", "compact", "none"];

export const DEFAULT_VIEW_OPTIONS: ViewOptions = {
  embed: false,
  panel: "auto",
  chrome: "full",
  zoom: null,
};

/** What `embed=1` means, before any explicit parameter overrides it. */
const EMBED_PRESET: Omit<ViewOptions, "embed"> = {
  panel: "closed",
  chrome: "compact",
  zoom: "fit",
};

function pickZoom(raw: string | null): "fit" | number | null {
  if (raw === null) return null;
  if (raw === "fit") return "fit";
  const value = Number(raw);
  return Number.isFinite(value) ? clampZoom(Math.round(value)) : null;
}

/**
 * Parse a query string. Takes the string rather than reading `location`, so it
 * stays a pure mapping and can be tested.
 */
export function parseViewOptions(search: string): ViewOptions {
  const params = new URLSearchParams(search.startsWith("?") ? search.slice(1) : search);

  const embed = params.get("embed") === "1";
  const base = embed ? { ...DEFAULT_VIEW_OPTIONS, ...EMBED_PRESET, embed } : DEFAULT_VIEW_OPTIONS;

  const panel = params.get("panel") as PanelOption | null;
  const chrome = params.get("chrome") as ChromeOption | null;
  const zoom = pickZoom(params.get("zoom"));

  return {
    embed,
    panel: panel && PANELS.includes(panel) ? panel : base.panel,
    chrome: chrome && CHROMES.includes(chrome) ? chrome : base.chrome,
    zoom: zoom ?? base.zoom,
  };
}

/** The options of the current document. */
export function readViewOptions(): ViewOptions {
  if (typeof window === "undefined") return DEFAULT_VIEW_OPTIONS;
  return parseViewOptions(window.location.search);
}

/**
 * Whether the units panel is open.
 *
 * "auto" keeps the width heuristic: below WIDE_AT the panel folds away so the
 * grid keeps its space. An explicit choice beats it — otherwise a stored plan
 * opened in an iframe, which is nearly always narrower than that, could never
 * show its panel.
 */
export function resolvePanel(saved: boolean, option: PanelOption, wide: boolean): boolean {
  if (option === "open") return true;
  if (option === "closed") return false;
  return saved && wide;
}

/** The zoom level a fresh view starts at, given the options. */
export function initialZoom(options: ViewOptions): number {
  return typeof options.zoom === "number" ? options.zoom : DEFAULT_ZOOM;
}

/** Whether a fresh view starts fitted to the whole week. */
export const startsFitted = (options: ViewOptions) => options.zoom === "fit";
