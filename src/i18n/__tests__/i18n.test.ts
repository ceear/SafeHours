import { describe, expect, it } from "vitest";
import type { Strings } from "../strings";
import { LANGS, STRINGS, detectLang } from "../strings";

/** Every leaf string a dictionary holds, with the path that leads to it. */
function leaves(value: unknown, path: string, out: Array<[string, string]> = []): Array<[string, string]> {
  if (typeof value === "string") out.push([path, value]);
  else if (Array.isArray(value)) value.forEach((v, i) => leaves(v, `${path}[${i}]`, out));
  else if (value && typeof value === "object") {
    for (const [k, v] of Object.entries(value)) leaves(v, path ? `${path}.${k}` : k, out);
  }
  return out;
}

describe("choosing a language from the browser", () => {
  it("picks German for any German tag", () => {
    expect(detectLang(["de"])).toBe("de");
    expect(detectLang(["de-AT"])).toBe("de");
    expect(detectLang("DE-CH")).toBe("de");
  });

  it("falls back to English for everything else", () => {
    expect(detectLang(["en-GB"])).toBe("en");
    expect(detectLang(["fr-FR"])).toBe("en");
    expect(detectLang([])).toBe("en");
    expect(detectLang(undefined)).toBe("en");
  });

  it("honours the order of preference", () => {
    expect(detectLang(["fr", "de", "en"])).toBe("de");
    expect(detectLang(["fr", "en", "de"])).toBe("en");
  });
});

describe("the dictionaries", () => {
  it("covers both languages", () => {
    expect(LANGS).toEqual(["de", "en"]);
    for (const lang of LANGS) expect(STRINGS[lang]).toBeDefined();
  });

  it("names all seven weekdays in both lengths", () => {
    for (const lang of LANGS) {
      expect(STRINGS[lang].weekdaysShort).toHaveLength(7);
      expect(STRINGS[lang].weekdaysLong).toHaveLength(7);
    }
  });

  it("leaves no string empty", () => {
    // The type system guarantees the keys exist; it cannot see a key stubbed
    // out with "" and forgotten.
    for (const lang of LANGS) {
      for (const [path, value] of leaves(STRINGS[lang], "")) {
        expect(value.trim(), `${lang}.${path} is empty`).not.toBe("");
      }
    }
  });

  it("gives every language the same set of keys", () => {
    const paths = (s: Strings) => leaves(s, "").map(([p]) => p).sort();
    expect(paths(STRINGS.de)).toEqual(paths(STRINGS.en));
  });

  it("keeps the German heading from the design specification untouched", () => {
    expect(STRINGS.de.header.title).toBe("Planungsübersicht Arbeitszeiten");
    expect(STRINGS.de.header.subtitle).toBe("Wochenraster Mo–So, endlos scrollbar");
  });

  it("formats dates per language but clock times alike", () => {
    const at = new Date("2026-10-26T12:00:00Z");
    const date = (locale: string) =>
      new Intl.DateTimeFormat(locale, { day: "2-digit", month: "2-digit", year: "numeric" }).format(at);
    const time = (locale: string) =>
      new Intl.DateTimeFormat(locale, { timeZone: "UTC", hour: "2-digit", minute: "2-digit", hour12: false }).format(at);

    expect(date(STRINGS.de.locale)).toBe("26.10.2026");
    expect(date(STRINGS.en.locale)).toBe("26/10/2026");
    expect(time(STRINGS.en.locale)).toBe(time(STRINGS.de.locale));
  });
});
