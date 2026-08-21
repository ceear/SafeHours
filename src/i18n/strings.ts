/**
 * Every string the interface shows, in each supported language.
 *
 * `Strings` is a closed type, so a missing or misspelled key in one dictionary
 * is a compile error rather than a blank label discovered by a user. Anything
 * that needs a value substituted is a function, which keeps word order free:
 * German and English do not agree on where a count or a date belongs.
 *
 * Clock times are 24-hour in both languages and format identically, so only
 * dates carry a locale.
 */

export type Lang = "de" | "en";

export const LANGS: Lang[] = ["de", "en"];

export type Strings = {
  /** BCP 47 tag used for Intl date formatting. */
  locale: string;
  /** Value for the document's lang attribute. */
  htmlLang: string;
  documentTitle: string;
  /** Index 0 = Monday. */
  weekdaysShort: readonly string[];
  weekdaysLong: readonly string[];

  header: {
    title: string;
    subtitle: string;
    myZone: string;
    myZoneAria: string;
    dstRegime: string;
    windowLength: string;
    windowLengthAria: string;
    hourUnit: string;
    bestWindow: string;
    view: string;
    zoomOut: string;
    zoomIn: string;
    fitWeek: string;
    fitWeekTitle: string;
    standard: string;
    standardTitle: string;
    plan: string;
    copyLink: string;
    copyLinkTitle: string;
    exportJson: string;
    importJson: string;
    languageTitle: string;
  };

  flash: {
    linkCopied: string;
    copyFailed: string;
    fileUnreadable: string;
    planLoaded: string;
  };

  grid: {
    unitColumn: string;
    maintenanceWindow: string;
    rowMenuTitle: string;
    checkDateItem: string;
    clearDateItem: string;
    checkedOn: (date: string) => string;
    impact: string;
    impactHint: string;
    impactCell: (working: number, total: number) => string;
    chipTitle: (name: string, local: string, tz: string) => string;
    localWindowFree: string;
    localWindowHit: string;
    suggestions: string;
    free: string;
    affectedCount: (n: number) => string;
  };

  panel: {
    collapse: string;
    expand: string;
    units: string;
    addUnit: string;
    newUnitName: string;
    emptyBefore: string;
    emptyAction: string;
    emptyAfter: string;
    unitName: string;
    deleteUnit: string;
    unitZone: string;
    blockStart: string;
    blockEnd: string;
    pickTime: (field: string) => string;
    deleteBlock: string;
    addBlock: string;
  };

  dst: {
    aria: string;
    summer: string;
    winter: string;
    none: string;
    modeAuto: string;
    modeSummer: string;
    modeWinter: string;
    /** "<Regime> from <moment>", one per clock change. */
    changeAt: (regime: string, moment: string) => string;
    assumption: (regime: string, offset: string, source: string, year: number, changes: string) => string;
    sourceAuto: string;
    sourceManual: string;
    noChange: (tz: string, year: number, offset: string) => string;
  };

  check: {
    title: string;
    close: string;
    intro: string;
    noUnits: string;
    dateLabel: string;
    resolved: (weekday: string, date: string, window: string, tz: string) => string;
    verdictDeviates: string;
    verdictHoldsFree: string;
    verdictHoldsHit: (names: string) => string;
    alsoAffected: (names: string) => string;
    notAffected: (names: string) => string;
    shiftedDistance: (names: string) => string;
    colUnit: string;
    colLocal: string;
    colDistance: string;
    colStatus: string;
    insteadOf: (value: string) => string;
    affected: string;
    free: string;
    scanTitle: string;
    scanClear: string;
    scanPick: string;
    scanRange: (from: string, to: string, count: number) => string;
    scanAlsoAffected: (names: string) => string;
    scanNowFree: (names: string) => string;
    scanShifted: (names: string) => string;
    clearDate: string;
    keepDate: string;
    footnote: string;
  };
};

const de: Strings = {
  locale: "de-DE",
  htmlLang: "de",
  documentTitle: "SafeHours – Planungsübersicht Arbeitszeiten",
  weekdaysShort: ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"],
  weekdaysLong: ["Montag", "Dienstag", "Mittwoch", "Donnerstag", "Freitag", "Samstag", "Sonntag"],

  header: {
    title: "Planungsübersicht Arbeitszeiten",
    subtitle: "Wochenraster Mo–So, endlos scrollbar",
    myZone: "Meine Zeitzone",
    myZoneAria: "Referenzzeitzone",
    dstRegime: "Zeitregelung",
    windowLength: "Fensterdauer",
    windowLengthAria: "Fensterdauer in Stunden",
    hourUnit: "h",
    bestWindow: "Bestes Fenster",
    view: "Ansicht",
    zoomOut: "Verkleinern",
    zoomIn: "Vergrößern",
    fitWeek: "Ganze Woche",
    fitWeekTitle: "Die ganze Woche auf die verfügbare Breite legen",
    standard: "Standard",
    standardTitle: "Auf 100 % zurücksetzen",
    plan: "Plan",
    copyLink: "Link kopieren",
    copyLinkTitle: "Der Link enthält den gesamten Plan im Adress-Fragment",
    exportJson: "Export",
    importJson: "Import",
    languageTitle: "Sprache wechseln",
  },

  flash: {
    linkCopied: "Link kopiert",
    copyFailed: "Kopieren nicht möglich",
    fileUnreadable: "Datei nicht lesbar",
    planLoaded: "Plan geladen",
  },

  grid: {
    unitColumn: "Einheit",
    maintenanceWindow: "Wartungsfenster",
    rowMenuTitle: "Optionen zum Wartungsfenster",
    checkDateItem: "Konkretes Datum prüfen…",
    clearDateItem: "Datum entfernen",
    checkedOn: (date) => `Geprüfter Termin: ${date}`,
    impact: "Betroffen",
    impactHint: "Klick setzt Fenster",
    impactCell: (working, total) => `${working} von ${total} Einheiten arbeiten`,
    chipTitle: (name, local, tz) => `${name} · ${local} Ortszeit (${tz})`,
    localWindowFree: " · frei",
    localWindowHit: " · betroffen",
    suggestions: "Beste Fenster der Woche",
    free: "frei",
    affectedCount: (n) => `${n} betroffen`,
  },

  panel: {
    collapse: "Panel einklappen",
    expand: "Panel ausklappen",
    units: "Einheiten",
    addUnit: "+ Einheit",
    newUnitName: "Neue Einheit",
    emptyBefore: "Noch keine Einheiten. Mit ",
    emptyAction: "+ Einheit",
    emptyAfter: " einen Standort anlegen, Zeitzone wählen und Arbeitszeit-Blöcke ergänzen.",
    unitName: "Name der Einheit",
    deleteUnit: "Einheit löschen",
    unitZone: "Zeitzone der Einheit",
    blockStart: "Beginn",
    blockEnd: "Ende",
    pickTime: (field) => `${field} auswählen`,
    deleteBlock: "Block entfernen",
    addBlock: "+ Arbeitszeit-Block",
  },

  dst: {
    aria: "Angenommene Zeitregelung",
    summer: "Sommerzeit",
    winter: "Winterzeit",
    none: "Keine Umstellung",
    modeAuto: "Automatisch (laufende Woche)",
    modeSummer: "Sommerzeit",
    modeWinter: "Winterzeit",
    changeAt: (regime, moment) => `${regime} ab ${moment}`,
    assumption: (regime, offset, source, year, changes) =>
      `Aktuelle Annahme: ${regime} (${offset}), ${source}. Im Kalenderjahr ${year}: ${changes}.`,
    sourceAuto: "automatisch aus der laufenden Woche",
    sourceManual: "manuell gewählt",
    noChange: (tz, year, offset) =>
      `${tz} kennt ${year} keine Zeitumstellung. Ganzjährig ${offset}. ` +
      `Einheiten in anderen Zonen stellen davon unabhängig um.`,
  },

  check: {
    title: "Konkretes Datum prüfen",
    close: "Schließen",
    intro:
      "Das Raster plant eine sich wiederholende Woche. Zeitzonen halten ihren Abstand aber nicht " +
      "das ganze Jahr: zwischen den Umstellungsterminen zweier Zonen verschiebt er sich. Hier wird " +
      "das Fenster gegen ein echtes Datum gerechnet.",
    noUnits: "Noch keine Einheiten angelegt — es gibt nichts zu prüfen.",
    dateLabel: "Fenster am oder nach",
    resolved: (weekday, date, window, tz) => `→ ${weekday}, ${date}, ${window} (${tz})`,
    verdictDeviates: "An diesem Termin gilt die Wochenansicht nicht.",
    verdictHoldsFree: "An diesem Termin gilt die Wochenansicht unverändert — keine Einheit betroffen.",
    verdictHoldsHit: (names) => `An diesem Termin gilt die Wochenansicht unverändert, betroffen: ${names}.`,
    alsoAffected: (names) => `Zusätzlich betroffen: ${names}`,
    notAffected: (names) => `Doch nicht betroffen: ${names}`,
    shiftedDistance: (names) => `Anderer Abstand zur Referenzzeitzone: ${names}`,
    colUnit: "Einheit",
    colLocal: "Ortszeit des Fensters",
    colDistance: "Abstand",
    colStatus: "Status",
    insteadOf: (value) => ` statt ${value}`,
    affected: "betroffen",
    free: "frei",
    scanTitle: "Termine im nächsten Jahr, an denen die Wochenansicht nicht gilt",
    scanClear: "Keine. Alle beteiligten Zonen halten ganzjährig denselben Abstand zur Referenzzeitzone.",
    scanPick: "Dieses Datum in die Prüfung übernehmen",
    scanRange: (from, to, count) => `${from} – ${to} (${count} Termine)`,
    scanAlsoAffected: (names) => ` · zusätzlich betroffen: ${names}`,
    scanNowFree: (names) => ` · doch frei: ${names}`,
    scanShifted: (names) => ` · verschobener Abstand: ${names}`,
    clearDate: "Datum entfernen",
    keepDate: "Datum am Fenster merken",
    footnote:
      "Ein gemerktes Datum wandert im Link und im JSON-Export mit. Das Raster selbst bleibt die " +
      "generische Woche — das Datum hält nur fest, welcher Termin geprüft wurde.",
  },
};

const en: Strings = {
  locale: "en-GB",
  htmlLang: "en",
  documentTitle: "SafeHours – Working Hours Overview",
  weekdaysShort: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
  weekdaysLong: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"],

  header: {
    title: "Working Hours Overview",
    subtitle: "Weekly grid Mon–Sun, scrolls endlessly",
    myZone: "My timezone",
    myZoneAria: "Reference timezone",
    dstRegime: "Clock regime",
    windowLength: "Window length",
    windowLengthAria: "Window length in hours",
    hourUnit: "h",
    bestWindow: "Best window",
    view: "View",
    zoomOut: "Zoom out",
    zoomIn: "Zoom in",
    fitWeek: "Whole week",
    fitWeekTitle: "Fit the whole week into the available width",
    standard: "Default",
    standardTitle: "Reset to 100%",
    plan: "Plan",
    copyLink: "Copy link",
    copyLinkTitle: "The link carries the entire plan in the address fragment",
    exportJson: "Export",
    importJson: "Import",
    languageTitle: "Switch language",
  },

  flash: {
    linkCopied: "Link copied",
    copyFailed: "Could not copy",
    fileUnreadable: "File not readable",
    planLoaded: "Plan loaded",
  },

  grid: {
    unitColumn: "Unit",
    maintenanceWindow: "Maintenance window",
    rowMenuTitle: "Maintenance window options",
    checkDateItem: "Check a concrete date…",
    clearDateItem: "Remove date",
    checkedOn: (date) => `Checked date: ${date}`,
    impact: "Impact",
    impactHint: "Click sets the window",
    impactCell: (working, total) => `${working} of ${total} units are working`,
    chipTitle: (name, local, tz) => `${name} · ${local} local time (${tz})`,
    localWindowFree: " · clear",
    localWindowHit: " · hit",
    suggestions: "Quietest windows of the week",
    free: "clear",
    affectedCount: (n) => `${n} hit`,
  },

  panel: {
    collapse: "Collapse panel",
    expand: "Expand panel",
    units: "Units",
    addUnit: "+ Unit",
    newUnitName: "New unit",
    emptyBefore: "No units yet. Use ",
    emptyAction: "+ Unit",
    emptyAfter: " to add one, pick its timezone and give it working-hour blocks.",
    unitName: "Unit name",
    deleteUnit: "Delete unit",
    unitZone: "Unit timezone",
    blockStart: "Start",
    blockEnd: "End",
    pickTime: (field) => `Pick ${field.toLowerCase()}`,
    deleteBlock: "Remove block",
    addBlock: "+ Working-hour block",
  },

  dst: {
    aria: "Assumed clock regime",
    summer: "Daylight saving time",
    winter: "Standard time",
    none: "No clock change",
    modeAuto: "Automatic (current week)",
    modeSummer: "Daylight saving time",
    modeWinter: "Standard time",
    changeAt: (regime, moment) => `${regime} from ${moment}`,
    assumption: (regime, offset, source, year, changes) =>
      `Current assumption: ${regime} (${offset}), ${source}. In ${year}: ${changes}.`,
    sourceAuto: "taken from the current week",
    sourceManual: "chosen manually",
    noChange: (tz, year, offset) =>
      `${tz} has no clock change in ${year}. It stays on ${offset} all year. ` +
      `Units in other zones still switch independently.`,
  },

  check: {
    title: "Check a concrete date",
    close: "Close",
    intro:
      "The grid plans a repeating week. Timezones do not keep their distance all year, though: " +
      "between the clock changes of two zones it shifts. This checks the window against a real " +
      "calendar date.",
    noUnits: "No units yet — there is nothing to check.",
    dateLabel: "Window on or after",
    resolved: (weekday, date, window, tz) => `→ ${weekday}, ${date}, ${window} (${tz})`,
    verdictDeviates: "On this date the weekly view does not hold.",
    verdictHoldsFree: "On this date the weekly view holds unchanged — no unit is hit.",
    verdictHoldsHit: (names) => `On this date the weekly view holds unchanged, hit: ${names}.`,
    alsoAffected: (names) => `Additionally hit: ${names}`,
    notAffected: (names) => `Not hit after all: ${names}`,
    shiftedDistance: (names) => `Different distance to the reference zone: ${names}`,
    colUnit: "Unit",
    colLocal: "Window in local time",
    colDistance: "Distance",
    colStatus: "Status",
    insteadOf: (value) => ` instead of ${value}`,
    affected: "hit",
    free: "clear",
    scanTitle: "Dates in the next year where the weekly view does not hold",
    scanClear: "None. Every zone involved keeps the same distance to the reference zone all year.",
    scanPick: "Check this date",
    scanRange: (from, to, count) => `${from} – ${to} (${count} dates)`,
    scanAlsoAffected: (names) => ` · additionally hit: ${names}`,
    scanNowFree: (names) => ` · clear after all: ${names}`,
    scanShifted: (names) => ` · shifted distance: ${names}`,
    clearDate: "Remove date",
    keepDate: "Remember date on the window",
    footnote:
      "A remembered date travels in the link and in the JSON export. The grid itself stays the " +
      "generic week — the date only records which occurrence was examined.",
  },
};

export const STRINGS: Record<Lang, Strings> = { de, en };

/**
 * Pick a language from what the browser reports. Anything that is not German
 * falls to English, which is the wider default for a public tool.
 */
export function detectLang(preferred: readonly string[] | string | undefined): Lang {
  const list = typeof preferred === "string" ? [preferred] : (preferred ?? []);
  for (const tag of list) {
    const base = tag.toLowerCase().split("-")[0];
    if (base === "de") return "de";
    if (base === "en") return "en";
  }
  return "en";
}
