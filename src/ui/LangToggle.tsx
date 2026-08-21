import type { Lang } from "../i18n";
import { useT } from "../i18n";
import { C, CONTROL_FONT_SIZE } from "./tokens";

/**
 * Switches the interface language.
 *
 * Drawn as an inline SVG rather than an emoji or an icon font: the page must
 * stay one self-contained file with no external requests, and emoji globes
 * render at wildly different sizes across platforms.
 */
export function LangToggle(props: { lang: Lang; onChange: (lang: Lang) => void }) {
  const { lang, onChange } = props;
  const t = useT();
  const next: Lang = lang === "de" ? "en" : "de";

  return (
    <button
      type="button"
      onClick={() => onChange(next)}
      title={`${t.header.languageTitle} — ${next.toUpperCase()}`}
      aria-label={`${t.header.languageTitle} — ${next.toUpperCase()}`}
      style={{
        display: "flex",
        alignItems: "center",
        gap: 5,
        height: 30,
        padding: "0 9px",
        border: `1px solid ${C.control}`,
        borderRadius: 15,
        background: C.surface,
        color: C.textPanel,
        fontSize: CONTROL_FONT_SIZE,
        fontWeight: 600,
        cursor: "pointer",
      }}
    >
      <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true" style={{ flex: "none" }}>
        <circle cx="8" cy="8" r="6.5" fill="none" stroke="currentColor" strokeWidth="1.2" />
        <ellipse cx="8" cy="8" rx="3" ry="6.5" fill="none" stroke="currentColor" strokeWidth="1.2" />
        <path d="M1.7 6h12.6M1.7 10h12.6" fill="none" stroke="currentColor" strokeWidth="1.2" />
      </svg>
      {lang.toUpperCase()}
    </button>
  );
}
