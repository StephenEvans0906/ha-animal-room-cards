# N1R re-check: Search and Everything Together, commit 7d3005c

Scripts are in `reports/2026-12-19-N1R/search/repro/` (run `node <file>` from that folder; code is read from `$REPO`, default `a checkout of counts-from-log at 7d3005c`).
New outputs are in `repro/out/`. The N1 outputs (commit 6df3647) and the N1 report are in `reports/2026-12-19-N1R/search/out-n1/`
(`report-n1.md`). Nothing in the worktree or in git was changed. Timings come from jsdom on this shared 4-CPU box, so compare
them with each other, not with a phone.

**Release blocker: none found.** No DATA findings. The one BROKEN finding is a speed problem: Search → General sale or purchase
draws every sale and purchase (new #1). It recovers on its own and loses nothing. It's the same kind of problem as N1 #5 on a
second route, so the supervisor should decide whether it holds the batch. I wouldn't hold it.

## N1 items

| # | N1 item | Status | Evidence |
|---|---|---|---|
| 1 | Photo data injects attributes (`onerror`) | **Fixed** | `s8_photo_attr.txt`: parseBackup keeps 0, restore adds 0, no `<img>` attributes. Output is `esc()`'d anyway (`cards/animal-room-cards.js:2640`, `:2743`). (The Photos part covers the regex in depth.) |
| 2 | Plant photos never shown | **Fixed** | `s6_plant_photo.txt`, `s16_plant_photo_view.txt`: a thumbnail shows in plant history and Edit Tank, and a tap opens the viewer with 🗑️ Delete. The Tank Map grid still shows no plant thumbnails (tap the name → history). The brief says nothing about this. |
| 3 | General entry can't be opened ("Tank Is Gone") | **Fixed, as decided** ("General entries open in an inline editor in the search popup itself (or the Money popup for sales/purchases)") | `s1_search.txt`: no toast, editor open, Search still open. `s14_general_editor.txt` 1–8: edit, Save, Cancel and the empty-note refusal work. A sale or purchase opens Money with its editor. An entry of a deleted tank still toasts "Tank Is Gone". Left over: that entry's result line still says "General" (`:1841`). |
| 4 | Results unstyled | **Fixed** | `s7_css.txt`: `.offrow` now has 3 rules in the fish card: flex, wrap, full width, 12 px radius, accent left border, `overflow-wrap: anywhere`. |
| 5 | Log result renders every entry | **Fixed, as decided** ("renders only that entry's neighbourhood") | Busy tank in the 1000-tank / 20000-entry set (`s2_perf.json`): open **416 ms** (N1 7907) vs a normal open of 312 ms. Popup 48 KB (N1 1313). Cancel 322 ms (N1 8053). 3000-entry tank, oldest entry (`s3_open_cost.json`): **21 ms** (N1 1531), 8 KB. `s12_open_focus.json`: the newest, 12th, 13th, middle and oldest entries all open the right entry, with up to 10 neighbours and "Show Newest" (15–28 ms). |
| 6 | 50-cap shared, log hidden | **Fixed, as decided** ("cap 50 per group") | `s11_cap.txt`: Livestock and Log both shown, 5 log rows, "Showing 55 Of 65". 1000-tank set "n": "Showing 200 Of 27000". |
| 7 | No accent folding / NFD | **Fixed, as decided** ("accent folding (NFD strip)") | `s1_search.txt`, `s15_fold.txt`: cafe / café / NFD café / pleco / nandu / izmir / ψαρια all match. See new #6 for side effects. |
| 8 | "neon main" finds nothing | **Fixed, as decided** | `s1_search.txt`: `'neon main' total: 1`. |
| 9 | End Course toast | **Changed as decided** ("its toast reads 'Course Ended'") | `s5_buttons.json`: `End Course → "✅ Course Ended"`. |
| 10 | Viewer date numeric | **Fixed** | Viewer shows "1 / 1 · Jan 1, 1970". The date format is fixed; 1970 only appears because the test photo has no time. |
| 11 | Back from a result lands on the main page; plant result skips its history | **Fixed** | `s14` step 9, `s17`: tank, livestock, plant and tank-log results, by app Back and by Esc. Back from the result returns to Search with the query kept, and the next Back closes Search. A tank-log result needs one more Back, which closes the editor first. A plant result opens with `plHist`. The photo viewer on top closes first (app Back, Esc, dashboard history Back). |
| 12 | Mixed case in messages | **Partly fixed** | The plant "is in the list twice" refusal is gone: same-name plants now merge, with the toast "Merged 2 X Rows". Still there: "⚠️ Couldn't Save The Photo: this browser can't keep photos" (`:2657`). |
| 13 | AGENTS.md header text | **Fixed** | AGENTS.md:31 now lists 🔍 and the 2×2 grid. |
| 14 | Hall Log `catch` mode | **Still** (not in the fix brief) | `s9_hall_log.txt` is unchanged from N1. |

Counts: fixed 8, changed as decided 5 (#3, #5–#7 are fixes made the way the brief decided; #9 is a changed result), partly fixed 1, still 1 (outside the brief).

## New findings

### BROKEN

**1. BROKEN (speed): Search → a General sale or purchase opens Money with every sale and every purchase drawn**
`repro/s19_money_all_sales.js` → `out/s19_money_all_sales.json`, and `repro/s18_money_and_gone.js` (a) → `out/s18_money_and_gone.txt`

| sales in the log (tied to tanks) + 1 General sale | open from Search | Cancel the editor | popup | open a tank sale from Search |
|---|---|---|---|---|
| 1000 | 648 ms | 562 ms | 462 KB, 1000 log lines | 22 ms |
| 3000 | **2399 ms** | **2716 ms** | 1394 KB, 3000 log lines | 24 ms |

With 3000 General sales and purchases: 2484 ms to open and 1453 KB, against 32 ms / 21 KB for a normal Money open.
- Expected (brief): "opening a log result renders only that entry's neighbourhood".
- Actual: `moneySaleN: 9999, moneyBuyN: 9999` (`cards/animal-room-cards.js:2856`) makes "Every Sale" and "Every Purchase" list all of them, tank sales included (`cards/shared.js:581`, `:642`). Every re-render while that popup is open costs the same, Save and Cancel included. Only the tank route was fixed. This route already behaved this way in N1, and I missed it then.
- Fix idea: show the 20 newest plus the picked entry's month, or keep 20 and add the picked entry when it's older.

### CONFUSING

**2. CONFUSING: with a General entry's editor open in Search, typing in the search box counts as an unsaved edit**
`repro/s14_general_editor.js` → `out/s14_general_editor.txt`, steps 1c, 1d, 2
```
1c untouched editor, Cancel: toasts []
1d only the query changed, Esc: toasts ["⚠️ Not Saved Yet. Tap Again To Discard"]
1d only the query changed, app Back: toasts ["⚠️ Not Saved Yet. Tap Again To Discard"]
2  (query changed) Cancel: toasts ["Discarded Changes"]
```
- Expected: only the entry's own fields (`le_*`) count. Nothing about the entry was changed.
- Actual: `_edSig` reads every input in `.modal`, including `#sq` (`cards/animal-room-cards.js:1717`). Back or Esc wants two presses and says changes were discarded when there were none.

**3. CONFUSING: a General entry can't be deleted from Search, and an older one can't be deleted anywhere**
`repro/s14_general_editor.js` → step 1: `delete button anywhere in Search popup: 0`, `main page lists this entry (behind): false`
- The Search editor has Cancel and Save only (the shared editor puts ✕ on the list line, which Search doesn't draw). The main page's "Not Tied To A Tank" list shows the newest 6 only (`cards/animal-room-cards.js:3167`). So a General note, dose or feed older than the 6 newest can be found and edited, but never deleted. The only way out is to move it to a tank with the editor's Tank select, then delete it there.
- Where: `_searchEditHtml` `cards/animal-room-cards.js:2825-2829`. Fix idea: draw the entry's normal log line (with ✕) under the editor, or add a Delete button to this editor.

### POLISH

**4. Entry deleted elsewhere while its Search editor is open: an invisible layer and two wrong toasts**
`repro/s18_money_and_gone.js` (b) → `out/s18_money_and_gone.txt`
```
after the remove: editor false, editLog "ul-g1", results "No Matches"
Back 1 → still Search, "⚠️ Not Saved Yet. Tap Again To Discard"
Back 2 → still Search, "Discarded Changes"
Back 3 → closed
```
- Expected: the editor's state clears, with a "That Entry Is Gone" notice like Save gives. One Back closes Search.
- Where: `_searchEditHtml` returns "" but leaves `s.editLog` set (`cards/animal-room-cards.js:2827`). `_formKey` still says `le:` and `_closeTo` uses up the Back (`:1749`). Rare: needs a sync or a second device while the editor is open.

**5. A typed edit is lost without a word when another result is tapped**
`repro/s14_general_editor.js` step 10: dirty General editor → type a new query → tap "Neon Tetra" → tank popup opens, toasts `[]`.
Back and Cancel both warn about unsaved text, but tapping a result doesn't (`reset` in `_searchBindResults`, `cards/animal-room-cards.js:2846`).

**6. Accent folding over-folds non-Latin scripts and misses letters that don't decompose**
`repro/s15_fold.js` → `out/s15_fold.txt`
```
"ガラス" (glass) -> ["ガラス","カラス" (crow)]      dakuten U+3099 is \p{M}
"ปู" (crab)      -> ["ปลา" (fish),"ปู" (crab)]     Thai vowel sign stripped
"मछली"          -> ["मछली","मछला"]                 Devanagari matra stripped
"olstykke" / "strasse" / "lodz" / "neon" (fullwidth Ｎｅｏｎ) -> []
```
Every word still finds itself. The over-folding gives extra matches, never missed ones. The fold is as the brief decided ("NFD strip").
Fix idea: strip only U+0300–U+036F (`/[\u0300-\u036f]/g`) and fold ø, ß, ł, æ, œ by hand. NFKC first would fold fullwidth and ligatures. `cards/animal-room-cards.js:1182`.

**7. Keystroke cost on the big set went up about 3× (now up to 200 rows a keystroke)**
`repro/s2_perf.js` → `out/s2_perf.json`, `repro/s13_keystroke_parts.js` → `out/s13_keystroke_parts.json`
1000 tanks / 20000 entries: 292–392 ms a keystroke (N1: 90–115). For "n": searchModel 19 ms, results HTML 135 ms
(50 log rows × `_formatLog` at about 1.9 ms each, mostly `toLocaleDateString` in `pretty()`), innerHTML 344 ms. The innerHTML
cost is mostly jsdom, since a browser parses 22 KB in a few ms. Caused by the per-group cap, which was decided. Not a problem at
normal sizes. A short debounce on `input` (`cards/animal-room-cards.js:3205`) or one shared `Intl.DateTimeFormat` would cover
the big case.

(The case mix in #12 and the Hall Log `catch` mode in #14 are N1 items carried over. See the table.)

## Clean (checked and fine)

- **Search Back, every kind of result** (`s14` step 9, `s17`). Tank, livestock, plant, tank log, General note, General sale and General purchase, by app Back (`_viaBack`, app.js order), Esc (focus in the editor or the box) and dashboard history Back. Each one returns to Search with the query and results kept, then closes. A General editor in Search: Back closes the editor and keeps Search. A dirty editor asks "Not Saved Yet. Tap Again To Discard" first. The photo viewer on top always closes first.
- **General inline editor** (`s14`). Fields Date, Tank, What Happened, Note. A note with `<b>`, `"`, `'`, `&`, `</div><img onerror>` shows as text in the input, the header and the results (0 elements made, `window.__p` unset). Save toasts "✅ Saved: Thu, Nov 19 · General · Note" and the results refresh. An empty note is refused ("⚠️ Note Can't Be Empty") and the editor stays. Moving the entry to a tank saves ("… · Main 40 · Note"). Typing in the box keeps the editor. On the main page behind, `noEdit` keeps a second editor from showing.
- **Tank-log neighbourhood** (`s12`, `s20`). The right entry is always in the editor. "Show Newest" goes back to the newest 12 with Show More. The newest entry opens as a normal popup with "Showing the newest 12 of 100" and Show More.
- **Everything together** (`s4`, `s5`, `s10`, `s17` D). The Combo tank (3 plants, one removed, tank, row and plant photos, Paraguard Day 3 Of 5, quarantine, Nitrate Rising, Prime dose) renders tile and popup. Every popup button on a fresh card raises no error: WC, Fed, Filter, Prime, Dosed Today, End Course, Restore and Archive (two taps) toast ✅. 📷 opens the picker. Forms open. Log with no note toasts "⚠️ Type The Note First". Archiving mid-course drops the reminders. After a Search → plant → Back → Back round trip the tank opens normally and Dosed Today toasts.
- **AGENTS rules on the new UI.** Every changing button toasts. "Show Newest" changes nothing, so no toast is needed. Labels are Title Case ("Show Newest", "No Matches", "Showing N Of M"); sentences stay normal case. `esc()` covers names, notes, summaries, photo src and data attributes; the `data-sgone` and `data-smoney` values are constants. No new emoji.
- **Search model** at scale: 10.8 ms for a two-word query on 20000 entries (N1 5.7). `\p{M}` with `u` matches regexes the bundle already uses (minSdk 26).
