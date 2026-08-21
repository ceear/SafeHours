import { createContext, useContext } from "react";
import type { ReactNode } from "react";
import type { Lang, Strings } from "./strings";
import { STRINGS, detectLang } from "./strings";

export type { Lang, Strings };
export { LANGS, STRINGS, detectLang } from "./strings";

/**
 * The active language, reachable from anywhere in the tree.
 *
 * A context rather than props: nearly every component renders text, and
 * threading a translator through the grid would put a parameter on functions
 * that otherwise take pure geometry.
 */
const LangContext = createContext<Strings>(STRINGS.en);

export function LangProvider(props: { lang: Lang; children: ReactNode }) {
  return <LangContext.Provider value={STRINGS[props.lang]}>{props.children}</LangContext.Provider>;
}

/** The strings of the active language. */
export function useT(): Strings {
  return useContext(LangContext);
}

/** The language the browser asks for, falling back to English. */
export function initialLang(): Lang {
  if (typeof navigator === "undefined") return "en";
  return detectLang(navigator.languages ?? navigator.language);
}
