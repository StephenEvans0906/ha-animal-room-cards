# Big Fish Rooms: Performance (Dec 24, 2026)

Branch `claude/launch-performance` (from `claude/launch-integrate`). The app was measured in Chromium with the CPU slowed
4x (CDP throttling, about a mid-range Android phone), a 412 px phone screen, and a made-up big room:
100 tanks (80 shrimp tubs in Racks A-H, 20 display tanks), 20,000 log entries over 3 years (3,000 water tests, ~1,900 money
entries, 500 livestock rows each started by an Added entry, births / losses / counts carried along each row), 300 plants,
40 supplies. That's 7.9 MB of log. Photos weren't added (the photo store belongs to another helper).

Tools (all in `test/perf/`):
- `bigroom.js`: the data (`make({ tanks, log, ... })`, same seed, same data).
- `harness.js`: serves `app/www` with the card straight from `cards/`, a stand-in Capacitor phone, clock fixed at
  Dec 20 2026 10:00, CPU throttling. `h.time(act, until)` times a tap inside the page, up to the second painted frame.
- `measure.js`: every step below. `node test/perf/measure.js` (RATE, TANKS, LOG, ONLY env vars).
- `profile.js`: sums a CDP CPU profile per function (how the slow parts were found).
- `budget.js`: the budgets test790 checks.

## Before / After (4x slowed, 100 tanks, 20,000 entries)

| Step | Before | After |
|---|---|---|
| Cold launch to tank cards | over 120 s (43.6 s unthrottled) | 2.5 s |
| Open a tank | n/a (launch never finished) | 0.44 s |
| Today tab | n/a | 0.25 s |
| A tap in the Log sheet | n/a | 0.22 s (slowest 0.31 s) |
| Log For 40 Tanks (Water Change) | 61 s* | 2.3 s |
| Search: open | 1.3 s* | 0.19 s |
| Search: each key | 0.07 s | 0.09 s |
| Money tab with chart | 0.20 s* | 0.16 s |
| Share Tank | 0.41 s* | 0.31 s |
| Tank Journal: preview / Share PDF | 0.72 / 0.81 s* | 0.53 / 0.54 s |
| Export, Full Backup | 0.44 s* | 0.42 s |
| Widget rows + 14-day schedule | 0.07 s* | 0.02 s |
| JS heap after launch | 59 MB* | 47 MB |

\* Measured after fix 1, because the original launch didn't finish in time to measure anything else.

Normal room (6 tanks, 300 entries, 4x): launch 1.27 s → 0.74 s, Log For 5 Tanks 0.48 s → 0.18 s. Every other step
changed by less than run-to-run noise. Nothing on screen changes.

## What was slow, and the fixes
1. **The model was rebuilt hundreds of times at launch** (`_model`, cards/animal-room-cards.js). Its cache was keyed on
   list identity, but a list not loaded yet comes back as a new `[]` on every call, so every `_habOf` call (several per
   tank per draw) rebuilt the whole model: 618 builds of 20,000 entries. An empty list is now one key. 43.6 s → 1.5 s
   unthrottled.
2. **Log For Several Tanks saved and redrew once per tank.** Each `fish_log` wrote the 8 MB log twice, journaled it,
   copied every item for the subscribers and redrew the page. New `fish_batch` (app/www/fishlogic.js, app only) works
   each call out on the lists the earlier ones left and saves everything once (one journal entry, so a cut-off save
   undoes all of them). Results are the same as one at a time (test790 checks entry by entry). The card holds its redraws
   and draws once. A batch where a later call would change an item an earlier one adds is refused (`oneByOne`) and
   run one at a time, and so is Home Assistant (no such script). `fish_log` now reads each entry's id and ts once
   (WeakMap) instead of parsing the whole log on every entry. The Play review counter stops at 10 water changes instead
   of parsing the whole log after every one.
3. **Five redraws at launch.** Each list arriving redrew the page. In the app, lists that arrive together are drawn
   once (a microtask). The Home Assistant dashboard is unchanged (cards/shared.js, only when `hass.local`).
4. **The app built the dashboard's tile grid on every draw** and threw it away. It isn't made in the app any more.
5. **Smaller per-draw costs:** the widget's short tank names (an O(rows × tanks) name check, now a lookup) and every tank
   card's "Since Mon YYYY" date (Intl formatting per tank per draw, now worked out once per date).

## Budgets (test790)
`test/test790.js` runs in `npm test` (about 15 s):
1. `fish_batch` gives exactly what the same `fish_log` calls one at a time give: lists, ids, errors. A failing call
   doesn't stop the others. A batch inside a batch and a batch that changes what it adds are refused. Through the Store
   the log is written once.
2. In the app (jsdom), Log For 5 Tanks logs 5 entries, writes the log once (main and spare copy), draws at most twice
   and gives the right toast. The model is built at most once per list arriving and never again for the same data.
3. In Chromium at 4x, the big room against budgets, scaled by a calibration run in the same page (`budget.js`, so a
   slower CI machine gets more time). Budgets are about 2x the times above. CI fails if Chromium is missing, like test52.
   For reference, the original model bug would blow the launch budget about 20 times over.

## Not done / left
- A tap still redraws the whole page: 0.18–0.3 s on the big room at 4x. That's over a strict 200 ms but under the
  0.4 s target. The cost is the browser laying out ~13,000 nodes after each `innerHTML`, made worse by the forced
  layout when focus is put back. The fix would be drawing only what changed, or not drawing the Tanks list under a sheet.
  That's a bigger change than is safe right before launch.
- Search open can take ~1 s right after the data changed, while the search text is made ready again
  (`searchIndex`, all 20,000 entries). It's 0.19 s when the data hasn't changed.
- Every save still writes the whole log twice (main and `.new` copy) and journals it. That's the data-safety design,
  not changed here.
- The stand-in phone reads files in a few ms. On a phone the 8 MB read over the Capacitor bridge comes on top of launch.

## Taps In A Room With Photos (Dec 24, 2026, second pass)

Branch `claude/siphon-perf2`. Still Chromium at 4x, but 412 x 915 and the room Stephen meant: 26 tanks, ~800 log entries,
a 1280 px photo on every tank (as Siphon saves them; `test/perf/photoroom.js`, REPS=3). With photos every tap took
0.4-0.9 s. Times below are the quickest of 3 rounds (tabs and search keys: the median of all of them).

| Step | Before | After |
|---|---|---|
| Open a tank | 460 ms | 190 ms |
| A tank page tab | 500-740 ms | 40 ms |
| Log tab → another tab | 520 ms | 110 ms |
| Close a tank | 435 ms | 80 ms |
| Today → Tanks | 537 ms | 180 ms |
| + Log (the Log sheet) / close it | 500 / 529 ms | 76 / 61 ms |
| Search: open / each key | 699 / 87 ms | 73 / 40 ms |
| Log sheet → Water Change form | 960 ms | 190 ms |
| Save a Water Change (to its toast) | 1347 ms | 170 ms (the first save after start ~300-500 ms) |
| Scrolling Tanks, slowest frame | 22 ms | 20-32 ms |

What was slow, and the fixes:
1. **Photos were put back from scratch on every redraw** (`_phFill`). Each tank card's photo (twice: the photo and its blurred
   copy) was written into the page as a ~300 KB `data:` URL in HTML text, run through `esc()` and the full validity regex,
   so every tap parsed ~15 MB of HTML and decoded 52 photos again. Now: a photo record is checked once (`ARC.photos.ok`,
   a WeakSet), the img elements are made with the DOM and put back on the next redraw (same element: nothing decoded
   again), and cards draw from a smaller copy (`ARC.photos.thumb`: 960 px for cards and the tank page's photo, 320 px for
   small thumbnails; made once per photo off the main thread with `createImageBitmap`, a `blob:` URL). The full photo is
   still what the photo viewer, Share Tank, the Tank Journal, backups and the widget use. Where a browser can't make the
   smaller copy (jsdom, an old WebView) the photo is drawn as before.
2. **The page under a popup was drawn again on every tap in it.** In the app the Tanks / Today page (`<ha-card>`) is now
   kept when a redraw would draw it exactly the same (`_appPut`): only the tank page, the Log sheet or the popup on top is
   drawn. A page changed by anything but a draw since (a MutationObserver) is drawn again, and the kept page's elements
   get the same fresh listeners a new page would (the listeners the last draw added are recorded and taken off first,
   so a tap still runs once). Half of a tap's time was that page.
3. **A tank page tab redrew everything.** Every tab's panel is already drawn, so a tab now only shows the other panel
   (`_appTabQuick`), unless the redraw would do more (a menu, form or popup open, the tour, or the + Log button coming back
   when leaving the Log tab).
4. **A save drew everything twice in a row** (`_logVia`, then the Log Something form clearing). Now once.
5. **The species and plant guides' matches** for a tank's rows were worked out when the tank first opened (~0.1 s at 4x).
   They're now worked out a tank at a time while the phone is idle after the start (`_appWarmSoon`; same results).

Locked in by test1080 (jsdom: photos checked once and their img elements kept; the page under a popup kept and exactly
what a fresh draw gives, buttons running once per tap, a hand-changed page drawn again; tabs without a redraw and then
exactly what a redraw draws) and test1081 (Chromium, 4x, the room above, budgets about 2-3x the times above; the old
code is over most of them).

Left: opening a tank (190 ms) and Today → Tanks (180 ms) are still over 100 ms. That's the browser laying out a fresh tank
page (~500 elements, all four tabs' panels) or a fresh Tanks page; drawing only what changed would mean drawing each part
of the page on its own, a bigger change. A save (~170 ms) is under its 300 ms target. Measured in desktop Chromium:
a phone's GPU draws photos differently, so the photo part of the gain may be smaller or larger there.

## Opening A Tank And Today → Tanks (Dec 25, 2026, third pass)

Branch `claude/siphon-perf3`. The same room with photos as the second pass (26 tanks, a 1280 px photo on each, ~800 log
entries, `test/perf/photoroom.js`), Chromium at 4x, 412 x 915. The two steps the second pass left over 100 ms, measured
on one machine with main and this branch run in turn (5 rounds each, the quickest of 3 taps per round). "Today → Tanks"
is timed as test1081 times it: a tap on Today, then on Tanks, with a save before each round, so Today is drawn from
scratch every time.

| Step | Before (main) | After |
|---|---|---|
| Open a tank | 129-136 ms | 75-83 ms |
| Today → Tanks | 130-151 ms | 73-86 ms |
| Close a tank | 45-49 ms | 30-32 ms |
| Log sheet → Water Change form | 114-131 ms | 99-108 ms |

(The second pass's report gave 190 / 180 ms for the first two; the same code measured 129-151 ms in this run, at the same
calibration speed (about 1.0), so both columns here come from this run rather than from that report.)

What was slow (Chromium performance traces: style recalc and layout counts, forced layouts with their JS stacks, a CPU
profile per tap), and the fixes:
1. **Every element was asked for its sideways scroll before each redraw** (`scrollKeep`, cards/applayout.js), ~1,400 reads,
   and with content-visibility (below) each read inside an off-screen card lays that card out on its own. Now only the rows
   that scroll sideways (filters, quick buttons, Money's sub-tabs, the Log sheet's tanks) and any element a scroll event came
   from (or that Siphon scrolled itself) are asked. Same result: an element that was never scrolled is at 0.
2. **Tank cards off screen were styled, laid out and painted** on every fresh Tanks page, and restyled when the page went
   inert under a tank page. They now have `content-visibility: auto` (only where `overflow-clip-margin` also works, so the
   focus ring 4 px outside a card isn't clipped; an older WebView draws every card as before). A card off screen stands in at
   its last height (`contain-intrinsic-size: auto`); a page drawn from scratch gets each tank's last height from the page
   before (noted while the phone is idle, after a draw and after scrolling), so a page scrolled down to a tank still shows
   that tank (test1241).
3. **Scrolling made the page "changed by hand"**: the + Log button shrinking while scrolling was seen by the page's watcher,
   so after any scroll the next tap drew the whole Tanks page from scratch. The shrink is now not counted, and a kept page's
   button is put back to full size, as a fresh draw has it.
4. **Today → Tanks parsed the Tanks page again.** A tab's page left for another tab (Tanks or Today) is now put aside and
   put back when the tab comes back drawn exactly the same (the HTML compared, as for the page under a tank page) and nothing
   changed it while away (its own MutationObserver). Its buttons get fresh listeners, as a new page would. A page with a box
   to type in is never put aside. Photos on it keep their img elements (nothing decoded again).
5. **Every draw from scratch replaced the 120 KB `<style>`**, which the browser parses again and then restyles everything
   with (~10 ms at 4x). The style element now stays when its text is the same.
6. **The old page was laid out once more on its way out:** removing the focused element (the page title, which the app
   focuses after a tab tap) makes the browser bring the page up to date there and then. The new page now goes in after the
   old one and the old one comes out after, so that is the new page's one layout (it goes in below, so the scroll position
   doesn't move).
7. **Today worked out the next 8 days of tasks on every draw** (`widgetRows` for today and the next 7 days, plus the bottom
   bar's count). They are now worked out once per model, day and Pro state, and while the phone is idle after a change;
   each caller gets its own copy of the rows (test1240 checks the rows are exactly what working them out gives).
8. A tank page's `:has(.phhero .phfg)` rule (hide Add Photo when the tank has a photo) restyled the whole tank page when its
   photo went in after the first layout; it is now a sibling rule with the same result.

Not changed (looked at): the tank page's own first style, layout and paint (~500 elements, only the open tab's panel is
styled), and restyling the few visible Tanks cards as the page goes inert under it (needed so TalkBack can't reach it).
Putting `content-visibility` on the tank page's own sections didn't help.

Locked in by test1240 (jsdom: Tanks and Today put back as the same elements and exactly what a fresh draw gives, buttons once
per tap, a page changed while away or with changed tanks drawn again; one `<style>` kept across draws; the button's shrink
not a change; the saved task rows equal to working them out, and not shared between callers) and test1241 (Chromium, 4x, the
room above: open a tank 180 ms and Today → Tanks 200 ms budgets, about 2x the times above and scaled like test1081; cards
skip layout off screen; the same tank at the top after a draw from scratch while scrolled down; the Log sheet's chips keep
where they were scrolled).
