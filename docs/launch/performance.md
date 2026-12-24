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
