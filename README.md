# SafeHours

Wartungsfenster über Zeitzonen planen. Jede **Einheit** (Standort, Team) ist eine
Zeile, die Achse ist eine sich wiederholende Woche Mo–So mit Stundenauflösung.
Die Arbeitszeiten jeder Einheit werden aus deren Ortszeit in die Referenzzeitzone
des Betrachters umgerechnet, sodass sichtbar wird, wo ein Fenster die wenigsten
Standorte trifft.

Kalenderdaten spielen keine Rolle: die Woche ist generisch und scrollt endlos in
beide Richtungen — nach Sonntag kommt wieder Montag.

Die Anwendung ist eine einzige, in sich geschlossene HTML-Datei ohne Backend.
Sie läuft per Doppelklick von der Festplatte (`file://`) genauso wie auf GitHub
Pages.

**Live:** https://ceear.github.io/SafeHours/

**Download:** [safehours.html](https://github.com/ceear/SafeHours/releases/latest/download/safehours.html)
— die Einzeldatei zum aktuellen Stand von `main`, herunterladen und im Browser
öffnen.

## Bedienung

**Einheiten.** Das Panel rechts legt mit *+ Einheit* eine Zeile an. Jede Einheit
hat einen Namen, eine Zeitzone und beliebig viele Arbeitszeit-Blöcke
(*+ Arbeitszeit-Block*). Ein Block besteht aus Beginn, Ende und einer eigenen
Wochentagsauswahl — Schichten, die nur an bestimmten Tagen gelten, sind damit
je Block abbildbar. Beginn und Ende werden im 24-Stunden-Format eingetippt
(`930`, `9:30` und `0930` werden angenommen) oder über den Auswahlknopf am Feld
aus einer Liste in Halbstundenschritten gewählt. Ein Block mit `end <= start`
läuft in den Folgetag (`22:00–06:00`). Unterhalb von 1200 px Fensterbreite
klappt das Panel automatisch auf 56 px ein.

**Referenzzeitzone.** Die Auswahl *Meine Zeitzone* in der Kopfzeile bestimmt,
in welcher Zeitzone das Raster gelesen wird. Alle Blöcke werden in diese Zone
umgerechnet.

**Zeitregelung.** Der Abstand zweier Zeitzonen ist nicht konstant: er ändert
sich zweimal im Jahr, bei Zonen auf verschiedenen Halbkugeln um zwei Stunden.
Die Pille neben der Zeitzonenauswahl nennt die Regelung, gegen die gerechnet
wird — *Sommerzeit*, *Winterzeit* oder *Keine Umstellung* —, jeweils mit dem
zugehörigen UTC-Offset. Vorgabe ist *Automatisch*: das Raster folgt der
laufenden Woche. Über das Dropdown lässt sich stattdessen Sommer- oder
Winterzeit erzwingen, um ein Fenster zu planen, das erst im anderen Halbjahr
läuft; die Pille ist dann abgesetzt dargestellt. Der Mouse-over nennt die
aktuelle Annahme und beide Umstellungstermine des laufenden Kalenderjahres in
der Referenzzeitzone. Kennt die Referenzzeitzone keine Umstellung, meldet die
Pille das und ist nicht bedienbar — Einheiten in anderen Zonen stellen
davon unabhängig um.

**Fenster setzen.** Ein Klick auf die Fensterspur oder auf die Betroffen-Zeile
setzt das Wartungsfenster auf die angeklickte Stunde; das Band lässt sich
außerdem ziehen. Die Fensterdauer wird in der Kopfzeile in Stunden angegeben
(1 bis 72).

**Konkretes Datum prüfen.** Das Label *Wartungsfenster* links in der
Fensterzeile öffnet ein Menü mit *Konkretes Datum prüfen*. Der Dialog rechnet
das Fenster gegen einen echten Kalendertermin: je Einheit die Ortszeit an
diesem Tag, der Abstand zur Referenzzeitzone und ob sie betroffen ist, jeweils
mit den Abweichungen gegenüber der Wochenansicht. Zusätzlich listet er
unaufgefordert die Termine der nächsten zwölf Monate, an denen die
Wochenansicht nicht gilt — ein Klick übernimmt einen davon in die Prüfung.

Nötig ist das, weil Zonen ihren Abstand nicht ganzjährig halten. Berlin und
New York stellen gemeinsam um und liegen deshalb fast immer sechs Stunden
auseinander; zwischen dem 8. und 29. März 2026 sind es aber fünf, weil die USA
bereits umgestellt haben und Europa noch nicht. Ein Fenster, das in der
Wochenansicht frei aussieht, trifft in diesen Wochen einen Standort. Das
geprüfte Datum lässt sich am Fenster merken und wandert dann im Link und im
JSON-Export mit; das Raster selbst bleibt die generische Woche.

**Betroffen-Zeile.** Unter dem Raster steht je Stunde die Anzahl der Einheiten,
die zu dieser Stunde arbeiten. Die Zusammenfassung nennt Lage, Dauer und die
Zahl der vom aktuellen Fenster betroffenen Einheiten.

**Vorschläge.** *Beste Fenster der Woche* zeigt drei Startzeiten mit der
geringsten Betroffenheit bei der eingestellten Dauer. Die Vorschläge halten
zueinander mindestens die Fensterdauer Abstand, beschreiben also verschiedene
ruhige Phasen. Ein Klick übernimmt einen Vorschlag.

**Ansicht.** Die Gruppe *Ansicht* in der Kopfzeile skaliert nur das Raster,
nicht die Seite — der Browser-Zoom bleibt unberührt. *Ganze Woche* rechnet den
Zoom so aus, dass die vollen 168 Stunden auf die gerade verfügbare Breite
passen, und hält ihn beim Ändern der Fensterbreite oder beim Ein- und
Ausklappen des Panels nach. *Standard* setzt auf 100 % zurück, die Knöpfe *−*
und *+* verstellen ihn in Schritten von 5 Prozentpunkten zwischen 5 % und
200 %; der erste Druck verlässt die automatische Einpassung. Gezoomt wird um
die Mitte der Ansicht. Je enger die Spalten stehen, desto weniger
Stundenbeschriftungen zeichnet der Kopf, und unterhalb lesbarer Breite entfallen
die Zahlen in der Betroffen-Zeile zugunsten der Farbabstufung. Der Zoom gehört
zum Bildschirm, nicht zum Plan, und steckt deshalb weder im Link noch im
JSON-Export.

**Scrollen.** Das Raster scrollt horizontal endlos in beide Richtungen; die
Label-Spalte bleibt stehen. Mit der Maus geht das auf zwei Wegen: das Mausrad
scrollt die Woche seitwärts, und bei gedrückter linker Maustaste folgt das
Raster der Bewegung. Beides gilt überall außer über der
Wartungsfenster-Zeile, die den Zeiger zum Setzen und Ziehen des Fensters
benötigt. Ein Ziehen löst keinen Klick aus, die Betroffen-Zeile verschiebt das
Fenster also nicht beim Scrollen. Wischen auf Touch-Geräten und horizontale
Trackpad-Gesten bleiben unverändert.

## Speichern und Teilen

Der vollständige Planungszustand steckt im Fragment der Adresse. Es gibt keine
Datenbank, kein Konto und keinen Browser-Speicher.

* **Link kopieren** legt den Plan als Fragment an die Adresse
  (`…/SafeHours/#MX5FdXJvcGUv…`). Wer den Link öffnet, sieht denselben Plan
  inklusive Fensterlage und -dauer.
* Die Adresse aktualisiert sich beim Arbeiten entprellt per
  `history.replaceState`; Lesezeichen und Neuladen funktionieren dadurch.
* **Export** schreibt eine `safehours.json`, **Import** liest sie wieder ein.

Das Fragment einer URL wird clientseitig aufgelöst und vom Browser nicht
mitgesendet; die Seite selbst stellt zur Laufzeit keine Netzwerkanfragen
(durchgesetzt per Content-Security-Policy mit `connect-src 'none'`). Der Plan
steckt damit vollständig im Link — wer den Link hat, hat die Daten. Die
base64url-Kodierung hält Namen aus der Klartext-Anzeige der Adresszeile heraus
und ist keine Verschlüsselung.

### Format des Fragments

Vor der base64url-Kodierung:

```
3~<refTz>~<dst>~<datum>~<winDur>~<winStart>~<panelOpen>~<unit>;<unit>;…
dst   := a | s | w                     automatisch | Sommer | Winter
datum := JJJJMMTT | ""                 geprüfter Termin, leer wenn keiner
unit  := <name>|<tz>|<block>,<block>,…
block := HHMM-HHMM-<tagesmaske>        Bit 0 = Montag … Bit 6 = Sonntag
```

Ältere Fassungen werden weiterhin gelesen: Version 2 kannte `<datum>` nicht,
Version 1 weder `<datum>` noch `<dst>`. Beide ergeben die Vorgaben, die sie
immer bedeutet haben.

Vier Einheiten ergeben rund 300 Zeichen. Beim Einlesen wird jedes Feld geprüft:
unbekannte Zeitzonen fallen auf `UTC` zurück, `winDur` wird auf 1…72 geklemmt,
eine unbekannte Zeitregelung und ein unplausibles Datum auf leer, kaputte
Blöcke werden verworfen.

## Entwicklung

```bash
npm install
npm run dev      # Entwicklungsserver
npm test         # Fachlogik-Tests (Vitest), 91 Tests
npm run build    # -> dist/index.html, eine einzelne Datei
```

Vite + React + TypeScript, gebaut mit `vite-plugin-singlefile` zu genau einer
`dist/index.html`. React ist die einzige Laufzeit-Abhängigkeit.

```
src/
  domain/            reine Fachlogik, kein DOM, kein React
    constants.ts     Geometrie, Wochentage, Zeitzonenliste, Farbpalette
    time.ts          tzOffsetMin, utcFrom, Datums- und Formathelfer
    model.ts         Typen (Unit, Block, PlannerState)
    planning.ts      buildSpans, isBusy, hourCounts, unitAffected, suggestWindows
    concrete.ts      Prüfung des Fensters gegen ein Kalenderdatum, Terminsuche
    dst.ts           Umstellungstermine, geltende Regelung, Wahl der Ankerwoche
    urlState.ts      Kodierung des Plans für URL-Fragment und JSON-Datei
    zoom.ts          Spaltenbreite je Zoomstufe, Einpassung, 5er-Schritte
    __tests__/       Tests
  ui/
    tokens.ts        Design-Tokens (Farben, Schriftgrößen, Radien)
    DateCheckDialog.tsx  Bericht zu einem konkreten Termin
    DstPill.tsx      Anzeige und Wahl der angenommenen Zeitregelung
    TimelineGrid.tsx Kopfzeilen, Fensterspur, Einheiten-Zeilen, Betroffen-Zeile
    UnitsPanel.tsx   rechtes Panel inkl. 24-Stunden-Zeitfeld
  App.tsx            Zustand, abgeleitete Werte, Scroll-Loop, Drag, Datenaktionen
```

`src/domain` ist ohne Browser testbar, `src/ui` enthält keine Fachlogik.

### Fachlogik

**Woche.** `origin` ist der UTC-Zeitpunkt von Montag 00:00 in der
Referenzzeitzone. Jede Stunde der Woche ist eine Zahl 0…167; `wrap()` faltet
beliebige Werte darauf zurück. Die Zeitzonen-Umrechnung nutzt `Intl` ohne
weitere Bibliothek.

**Anker.** Der Montag, gegen den alle Offsets aufgelöst werden. Die Anwendung
setzt dafür den Montag der laufenden Woche ein, bei erzwungener Zeitregelung
den Montag einer Woche dieser Regelung. `MONDAY = "2026-08-17"` in
`constants.ts` ist nur noch der Vorgabewert, mit dem die Tests deterministisch
bleiben. `buildSpans` rechnet jeden Wochentag einzeln um, eine Woche mit
Zeitumstellung stellt die Tage danach also um eine Stunde versetzt dar.

**Spans.** `buildSpans` iteriert die Tagesoffsets 0…6; die benachbarte
gerenderte Wochenkopie zeichnet den Überhang an der Wochennaht bereits. Ein
Block mit `end <= start` reicht über 168 hinaus.

**Belegung.** `isBusy` prüft `t − 168`, `t` und `t + 168`, damit ein Span über
einer Wochennaht von beiden Seiten gesehen wird. Aufrufer übergeben
`Stunde + 0.5`, testen also die Mitte des Stundenkorbs.

**Vorschläge.** Für jede Startstunde wird die Summe der betroffenen Einheiten
über die Fensterdauer gebildet, aufsteigend sortiert (bei Gleichstand gewinnt
die frühere Stunde) und gierig ausgewählt, wobei zwischen zwei Vorschlägen
mindestens `winDur` Stunden zirkulärer Abstand liegen.

### Geometrie

Die Werte in `src/domain/constants.ts` bilden den Rasterkontrakt. Sie gelten
bei 100 % Zoom; alle Breiten des Rasters leiten sich aus der Spaltenbreite ab,
die der Zoom zur Laufzeit skaliert.

| Größe | Wert bei 100 % |
|---|---|
| `COLW` — eine Stunde | 26 px |
| `LEFT` — Label-Spalte | 186 px, `box-sizing: border-box` auf jeder Label-Zelle |
| `WEEK` | 168 Stunden |
| `COPIES` | 5 gerenderte Wochenkopien |
| `WPX` | 4368 px pro Woche |
| Canvas | 186 + 5 × 4368 = 22026 px |

Die Stundenlinien sind ein `repeating-linear-gradient` statt DOM-Knoten; unter
6 px Spaltenbreite entfallen sie, weil die Linien dann dichter stünden als sie
breit sind.

**Endlos-Scroll.** Fünf identische Wochenkopien; bei jedem Scroll-Event
(gedrosselt per `requestAnimationFrame`) wird `scrollLeft` um genau eine
Wochenbreite verschoben, sobald es über deren dreifachen Wert steigt oder
darunter fällt. Weil die Kopien identisch sind, ist der Sprung unsichtbar.
Startposition: `2 × Wochenbreite + winStart × Spaltenbreite − 120`. Das
Verschieben per Maus rechnet mit dem Delta pro Frame, weil dieser Sprung eine
gemerkte Ausgangsposition entwerten würde.

## Deployment

`.github/workflows/deploy.yml` baut bei jedem Push auf `main` (bzw. `master`),
lässt die Tests laufen und prüft, dass `dist/` aus genau einer Datei ohne
externe Referenzen besteht. Das Ergebnis geht an zwei Ziele:

* **GitHub Pages** — https://ceear.github.io/SafeHours/
* **Release `latest`** — die gebaute Datei hängt als `safehours.html` an einem
  fortlaufenden Release. Der Downloadlink bleibt konstant:
  `https://github.com/ceear/SafeHours/releases/latest/download/safehours.html`.
  Release und Tag werden bei jedem Lauf neu angelegt, damit der Tag auf dem
  Commit steht, aus dem die Datei gebaut wurde.

Pull Requests werden gebaut und getestet, aber weder veröffentlicht noch
released.

Einmalig einzurichten: *Settings → Pages → Build and deployment → Source:
GitHub Actions*. Danach erscheint jede Änderung an `main` nach etwa einer
Minute unter der Pages-Adresse.

## Lizenz

MIT — siehe [LICENSE](LICENSE).
