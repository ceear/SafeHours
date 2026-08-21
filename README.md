# SafeHours

Plan maintenance windows across timezones. Every **unit** — a site, a team — is
one row, and the axis is a repeating week from Monday to Sunday at hourly
resolution. Each unit's working hours are converted from its own local time
into the viewer's reference timezone, so it becomes visible where a window hits
the fewest places.

Calendar dates play no part: the week is generic and scrolls endlessly in both
directions — Sunday is followed by Monday again.

The application is a single self-contained HTML file with no backend. It runs
by double-clicking it from disk (`file://`) just as well as from GitHub Pages.
The interface is available in German and English.

**Live:** https://ceear.github.io/SafeHours/

**Download:** [safehours.html](https://github.com/ceear/SafeHours/releases/latest/download/safehours.html)
— the single file built from the current state of `main`. Download it, open it
in a browser, done.

## Using it

**Units.** The panel on the right adds a row with *+ Unit*. Each unit has a
name, a timezone and any number of working-hour blocks (*+ Working-hour
block*). A block consists of a start, an end and its own weekday selection, so
shifts that only apply on certain days are expressed per block. Start and end
are typed on a 24-hour clock (`930`, `9:30` and `0930` are all accepted) or
picked from a list in half-hour steps via the button on the field. A block with
`end <= start` runs into the next day (`22:00–06:00`). Below 1200 px of window
width the panel folds itself away to 56 px.

**Reference timezone.** The *My timezone* select in the header decides which
timezone the grid is read in. All blocks are converted into it.

**Clock regime.** The distance between two timezones is not constant: it moves
twice a year, and by two hours when the zones sit on different hemispheres. The
pill next to the timezone select names the regime being computed against —
*Daylight saving time*, *Standard time* or *No clock change* — each with its
UTC offset. The default is *Automatic*: the grid follows the current week. The
dropdown forces daylight saving or standard time instead, which is how a window
is planned for the other half of the year; the pill is then set off visually.
Its tooltip states the current assumption and both clock changes of the running
calendar year in the reference timezone. If the reference timezone has no clock
change, the pill says so and cannot be operated — units in other zones still
switch independently of it.

**Setting the window.** A click on the window track or on the impact row places
the maintenance window on the hour clicked; the band can also be dragged. The
window length is given in hours in the header, from 1 to 72.

**Checking a concrete date.** The *Maintenance window* label on the left of the
window row opens a menu holding *Check a concrete date*. The dialog computes
the window against a real calendar date: per unit its local time on that day,
its distance to the reference timezone and whether it is hit, each with the
deviations from the weekly view. It also lists, unprompted, the dates in the
next twelve months on which the weekly view does not hold — one click adopts
one of them into the check.

This is needed because zones do not keep their distance all year. Berlin and
New York switch together and are therefore almost always six hours apart; from
8 to 29 March 2026 they are five, because the US has switched and Europe has
not. A window that looks clear in the weekly view hits a site during those
weeks. A checked date can be remembered on the window, and then travels in the
link and in the JSON export; the grid itself stays the generic week.

**Impact row.** Below the grid stands, per hour, the number of units working
at that hour, shaded from clear to fully occupied.

**Suggestions.** *Quietest windows of the week* shows three start times with
the lowest impact at the configured length. The suggestions keep at least the
window length apart from one another, so they describe different quiet phases.
A click adopts one.

**View.** The *View* group in the header scales the grid only, not the page —
the browser's own zoom is untouched. *Whole week* solves the zoom so that all
168 hours fit the currently available width, and keeps it solved as the window
is resized or the panel folds. *Default* returns to 100%; *−* and *+* change it
in steps of 5 percentage points between 5% and 200%, and the first press leaves
the automatic fit. Zooming keeps the hour at the centre of the view in place.
The narrower the columns, the fewer hour labels the header draws, and below
legible width the numbers in the impact row give way to the colour ramp.

**Language.** The globe button at the right end of the header switches between
German and English. The initial choice follows the browser and is not stored,
because the page keeps nothing in the browser; switching applies to the current
session.

**Scrolling.** The grid scrolls horizontally and endlessly in both directions;
the label column stays put. With a mouse there are two ways: the wheel scrolls
the week sideways, and holding the left button makes the grid follow the
pointer. Both work everywhere except over the maintenance window row, which
needs the pointer for placing and dragging the window. A drag raises no click,
so the impact row does not move the window while scrolling. Swiping on touch
devices and horizontal trackpad gestures are unchanged.

## Saving and sharing

The complete planning state sits in the fragment of the address. There is no
database, no account and no browser storage.

* **Copy link** puts the plan into the address as a fragment
  (`…/SafeHours/#MX5FdXJvcGUv…`). Opening the link shows the same plan,
  including the window's position and length.
* The address updates itself while working, debounced, via
  `history.replaceState`; bookmarks and reloads therefore work.
* **Export** writes a `safehours.json`, **Import** reads it back.

A URL fragment is resolved client-side and is not sent by the browser; the page
itself makes no network requests at runtime (enforced by a Content-Security-Policy
with `connect-src 'none'`). The plan therefore sits entirely in the link —
whoever holds the link holds the data. The base64url encoding keeps names out
of the plain-text display of the address bar and is not encryption.

### Fragment format

Before the base64url encoding:

```
3~<refTz>~<dst>~<date>~<winDur>~<winStart>~<panelOpen>~<unit>;<unit>;…
dst   := a | s | w                     automatic | summer | winter
date  := YYYYMMDD | ""                 the checked date, empty when none
unit  := <name>|<tz>|<block>,<block>,…
block := HHMM-HHMM-<daymask>           bit 0 = Monday … bit 6 = Sunday
```

Earlier versions are still read: version 2 had no `<date>`, version 1 had
neither it nor `<dst>`. Both resolve to the defaults they always meant.

Four units come to roughly 300 characters. Every field is validated on the way
in: unknown timezones fall back to `UTC`, `winDur` is clamped to 1…72, an
unknown clock regime and an implausible date fall back to empty, and broken
blocks are dropped.

## Embedding

The page can be framed: it sets no `frame-ancestors` and GitHub Pages sends no
`X-Frame-Options`.

```html
<iframe src="https://ceear.github.io/SafeHours/?embed=1#<fragment>"
        width="900" height="500" style="border:0"></iframe>
```

How the view looks is controlled by query parameters, because those are set by
whoever embeds the page rather than by the person reading it:

| Parameter | Values | Default | Effect |
|---|---|---|---|
| `embed` | `1` | off | Preset for the three below: `panel=closed`, `chrome=compact`, `zoom=fit` |
| `panel` | `auto`, `open`, `closed` | `auto` | `auto` folds the units panel away below 1200 px; the other two decide outright |
| `chrome` | `full`, `compact`, `none` | `full` | `compact` drops the title block and tightens the padding; `none` removes the header and the suggestion bar, leaving the bare grid |
| `zoom` | `fit`, `5`…`200` | 100 | `fit` puts the whole week into the available width |

Any explicit parameter overrides the `embed` preset, so
`?embed=1&chrome=full` is a fitted week with the full header. Unknown values
fall back to the default rather than failing.

> **The query string is not the place for plan data.** Everything before the
> `#` is sent to the server and stands in its access log. The plan belongs in
> the fragment, which browsers resolve locally and never send. These parameters
> describe presentation only and contain nothing about units or working hours.

*Copy link* returns a URL without the query, so a link passed on from an
embedded view opens the full page rather than the embedder's compact chrome.

## Development

```bash
npm install
npm run dev      # development server
npm test         # domain tests (Vitest), 112 tests
npm run build    # -> dist/index.html, a single file
```

Vite + React + TypeScript, built with `vite-plugin-singlefile` into exactly one
`dist/index.html`. React is the only runtime dependency.

```
src/
  domain/            pure logic, no DOM, no React
    constants.ts     geometry, weekday mapping, timezone list, colour palette
    time.ts          tzOffsetMin, utcFrom, date and format helpers
    model.ts         types (Unit, Block, PlannerState)
    planning.ts      buildSpans, isBusy, hourCounts, unitAffected, suggestWindows
    concrete.ts      checking the window against a calendar date, scanning a year
    dst.ts           clock changes, the regime in force, choosing the anchor week
    urlState.ts      encoding the plan for the URL fragment and the JSON file
    viewOptions.ts   presentation options from the query string
    zoom.ts          column width per zoom level, fitting, 5-point steps
    __tests__/       tests
  i18n/
    strings.ts       every visible string, in German and English
    index.tsx        language context and the useT hook
  ui/
    tokens.ts        design tokens (colours, font sizes, radii)
    DateCheckDialog.tsx  the report for a concrete date
    DstPill.tsx      display and choice of the assumed clock regime
    LangToggle.tsx   language switch
    TimelineGrid.tsx headers, window track, unit rows, impact row
    UnitsPanel.tsx   the right-hand panel including the 24-hour time field
  App.tsx            state, derived values, scroll loop, drag, data actions
```

`src/domain` is testable without a browser and holds no text; `src/ui` holds no
domain logic.

### Domain logic

**Week.** `origin` is the UTC instant of Monday 00:00 in the reference
timezone. Every hour of the week is a number from 0 to 167; `wrap()` folds
arbitrary values back onto it. Timezone conversion uses `Intl` without a
further library.

**Anchor.** The Monday all offsets are resolved against. The application uses
the Monday of the current week, or the Monday of a week of the forced regime.
`MONDAY = "2026-08-17"` in `constants.ts` is only the default that keeps the
tests deterministic. `buildSpans` converts each weekday separately, so an
anchor week containing a clock change shows the days after it shifted by an
hour.

**Spans.** `buildSpans` iterates day offsets 0…6; the neighbouring rendered
week copy already draws the overhang at the week seam. A block with
`end <= start` reaches beyond 168.

**Occupancy.** `isBusy` checks `t − 168`, `t` and `t + 168`, so a span hanging
over a week seam is seen from both sides. Callers pass `hour + 0.5`, testing
the middle of the hour bucket.

**Suggestions.** For every start hour the number of affected units across the
window length is summed, sorted ascending (an earlier hour wins a tie) and then
picked greedily, keeping at least `winDur` hours of circular distance between
two suggestions.

### Geometry

The values in `src/domain/constants.ts` form the grid contract. They hold at
100% zoom; every width in the grid derives from the column width, which the
zoom scales at runtime.

| Quantity | Value at 100% |
|---|---|
| `COLW` — one hour | 26 px |
| `LEFT` — label column | 186 px, `box-sizing: border-box` on every label cell |
| `WEEK` | 168 hours |
| `COPIES` | 5 rendered week copies |
| `WPX` | 4368 px per week |
| Canvas | 186 + 5 × 4368 = 22026 px |

The hour lines are a `repeating-linear-gradient` rather than DOM nodes; below
6 px of column width they are dropped, because the lines would then stand
closer together than they are wide.

**Endless scroll.** Five identical week copies; on every scroll event
(throttled with `requestAnimationFrame`) `scrollLeft` is shifted by exactly one
week width as soon as it rises above three times that value or falls below it.
Because the copies are identical the jump is invisible. Starting position:
`2 × week width + winStart × column width − 120`. Dragging with the mouse works
from the per-frame delta, because that jump would invalidate a remembered
origin.

## Deployment

`.github/workflows/deploy.yml` builds on every push to `main` (or `master`),
runs the tests and checks that `dist/` consists of exactly one file with no
external references. The result goes to two places:

* **GitHub Pages** — https://ceear.github.io/SafeHours/
* **Release `latest`** — the built file is attached as `safehours.html` to a
  rolling release. Its download URL stays constant:
  `https://github.com/ceear/SafeHours/releases/latest/download/safehours.html`.
  Release and tag are recreated on every run, so the tag points at the commit
  the file was built from.

Pull requests are built and tested, but neither published nor released.

One-time setup: *Settings → Pages → Build and deployment → Source: GitHub
Actions*. After that every change to `main` appears at the Pages address after
about a minute.

## Licence

MIT — see [LICENSE](LICENSE).
