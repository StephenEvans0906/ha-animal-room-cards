# Report for N1, part 4 (Search, and everything together) — commit 6df3647

Scripts: `reports/2026-12-18-N1/search/repro/` (run with `node <file>` from that folder; they read the code from `$REPO`, default
`a checkout of counts-from-log at 6df3647`). Outputs: `reports/2026-12-18-N1/search/repro/out/`. `harness.js` boots the real fish card in jsdom the way test85 does
(and borrows test83's fake IndexedDB for photos). Nothing in the worktree was changed.

Counts: DATA 0 · BROKEN 5 · CONFUSING 3 · POLISH 6

---

## BROKEN

### 1. BROKEN (security) — a photo from a backup file can add HTML attributes (e.g. `onerror`) to the page
`repro/s8_photo_attr.js` → `out/s8_photo_attr.txt`

A backup whose photo `data` is `data:image/png;base64,AA" onerror="window.__pwned=1" x="` passes every check
(`parseBackup` keeps it, `ARC.photos.restore` adds it: both only test `^data:image\/`). The card then puts `data` into
`<img src="${d.data}">` without `esc()`:

```
parseBackup ok: true | photos kept: 1
ARC.photos.restore added: 1
banner <img> attributes: src="data:image/png;base64,AA"  onerror="window.__pwned=1"  x=""  alt="Tank Photo" ...
viewer <img> attributes: src="data:image/png;base64,AA"  onerror="window.__pwned=1"  x=""  alt="Photo 1 Of 1"
```

- Expected: photo data escaped (AGENTS rule 8), or restore/parseBackup accept only `^data:image\/[a-z+.-]+;base64,[A-Za-z0-9+/=]+$`.
- Actual: an attribute is injected; `onerror` runs in the app's WebView (no CSP in `app/www/*.html`) as soon as the bad image fails to load.
- Where: `cards/animal-room-cards.js:2479` (thumbnail/banner) and `:2560-2561` (viewer); checks at `cards/shared.js:1326` and `app/www/store.js:120`.
  (Overlaps the photos part; reported here because it's the one esc() gap in the new UI.)

### 2. BROKEN — plant photos can be added but are never shown, so they can't be viewed or deleted
`repro/s6_plant_photo.js` → `out/s6_plant_photo.txt`

```
plant:tc:p1 photos stored: 1
tank popup (Tank Map) | plant thumbs: 0 | plant 📷 buttons: 0 | row thumbs: 2
plant history open | plant thumbs: 0 | plant 📷 buttons: 0 | row thumbs: 2
Edit Tank | plant thumbs: 0 | plant 📷 buttons: 0 | row thumbs: 0
Edit Tank, Java Fern row opened | plant thumbs: 0 | plant 📷 buttons: 1 | row thumbs: 0
```

- Expected (BATCH1_SPEC 4+8): "Livestock rows and plants show a small round thumbnail when they have one" (tap = viewer with Delete).
- Actual: `_phThumb` is only used for livestock rows and the tank banner. The only plant photo UI is the 📷 in Edit Tank's plant editor; after "✅ Photo Saved" nothing appears anywhere, and the photo can only be removed by restoring over it.
- Where: `cards/animal-room-cards.js:1969` (Tank Map plant names, no thumb), `:1914` (editor: 📷 only), `_phThumb` callers `:2875`, `:2918`.

### 3. BROKEN — a General (no tank) entry found by Search can't be opened, and the toast says its tank is gone
`repro/s1_search.js` → `out/s1_search.txt`

Search "gravel vac" → tap "Dec 18 · General · Note bought a new gravel vac":
```
General note (tankId null) click -> toast: ["⚠️ That Entry's Tank Is Gone"]
  ...log editor open?: false
```
- Expected (spec 9): "tap a log entry → opens it in the existing log editor". General entries have an editor on the main
  page ("Not Tied To A Tank" section), and `tankId: null` is the normal "General" entry, not a deleted tank.
- Actual: only sale/expense General entries open (in Money). Any other General entry (note, dose, feed, test…) gets a
  false "Tank Is Gone" toast and can't be opened. Also an entry whose tank really is gone is labelled "General" in the
  result line, then "Tank Is Gone" when tapped.
- Where: `cards/animal-room-cards.js:2615` (`data-smoney` = tank or sale/expense only), `:2623` (the toast).
  Fix idea: for `tankId == null` open the main page with `editLog` set (the "Not Tied To A Tank" list only shows the
  newest 6, so it needs to show the picked entry too); keep "Tank Is Gone" for a tankId that no longer exists.

### 4. BROKEN (looks, checked by reading the CSS) — Search results have no styling in the fish card
`repro/s7_css.js` → `out/s7_css.txt` (lists the rules the card actually puts in its shadow root)

```
.offrow: 0 rule(s)
#sq: 0 rule(s)
```
- Results are `<button class="offrow">` (`cards/animal-room-cards.js:2610`), but `.offrow` is only defined inside
  `R_THEME` (the reptile card, `:3242-3245`, theme starts `:3239`); `F_THEME` (`:3286`) and `ARC.STYLE` have no rule for it.
- Expected: full-width result rows like the rest of the card.
- Actual (by reading; jsdom has no layout): browser-default inline buttons — grey system look, centred text, sized to
  their text, so short results ("Main 40", "Java Fern") sit side by side on one line and long ones wrap as blocks. No overlap
  with other elements, but the list doesn't read as a list at 360 px or anywhere else.

### 5. BROKEN (speed) — opening a log result renders every entry of that tank
`repro/s3_open_cost.js` → `out/s3_open_cost.json`; `repro/s2_perf.js` → `out/s2_perf.txt`

`_searchBindResults` sets `recentN: Math.max(12, t.logs.length)`, so the popup draws the tank's whole history (no Show More):

| tank entries | normal open | open from Search | popup HTML | Cancel the editor (re-render) |
|---|---|---|---|---|
| 100 | 104 ms | 104 ms | 43 KB | 85 ms |
| 500 | 63 ms | 308 ms | 203 KB | 247 ms |
| 1000 | 55 ms | 523 ms | 402 KB | 606 ms |
| 3000 | 56 ms | 1531 ms | 1210 KB | 1969 ms |
| 3000, in the 1000-tank / 20000-entry set | 353 ms | **7907 ms** | 1313 KB | **8053 ms** |

(jsdom on this machine; a phone is slower.) Every later render while that popup is open stays this slow.
- Expected: about the cost of a normal open.
- Fix idea: `recentN` = the entry's position from the newest + 1 (rounded up to 12), not all entries.
- Where: `cards/animal-room-cards.js:2626`.

---

## CONFUSING

### 6. CONFUSING — the 50-result cap is shared by all groups, so matching log entries can disappear entirely
`repro/s11_cap.js` → `out/s11_cap.txt`

60 tanks each keeping "Neon Tetra", 5 loss entries noting "found a dead neon". Search "neon":
```
groups shown: ["Livestock"] | log rows: 0 | Showing 50 Of 65
```
- Expected (spec 9): groups Tanks, Livestock, Plants, Log, with "Log (newest first, max 50 …)".
- Actual: groups fill in order until 50 in total; a common livestock/plant word hides every log result (the 1000-tank set:
  "n" shows 50 livestock rows of 13200 matches, no log). Only a narrower query ("dead neon") reaches the log.
- Where: `cards/animal-room-cards.js:1123-1125`. Fix idea: cap per group (or show a few of each).

### 7. CONFUSING — accents must be typed exactly; a decomposed accent never matches
`repro/s1_search.js`
```
accent 'cafe' tanks (name Café): []
accent 'café' tanks: ["Café Shrimp"]
accent NFC 'café' livestock (row stored NFD Cafe\u0301): []
accent 'pleco' livestock (row Plécostomus): []
```
- Expected: typing "cafe" / "pleco" on a phone keyboard finds "Café" / "Plécostomus"; the same accented word always matches itself.
- Actual: no accent folding and no Unicode normalisation (a name synced from a device that stores NFD never matches what the phone types).
- Where: `cards/animal-room-cards.js:1103-1105`. Fix idea: `s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase()` on both sides.

### 8. CONFUSING — words are matched within one field only
`repro/s1_search.js`: `tank+row words 'neon main' total: 0` (Neon Tetra in tank Main 40). A livestock row or plant is
matched on its own name only, so "neon main" or "fern 40" finds nothing. (Log entries are fine in real data, since their
stored summary carries the tank name.) Where: `cards/animal-room-cards.js:1113-1114`. Fix idea: match rows and plants on
`name + tank name`.

---

## POLISH

9. **End Course toast doesn't say what ended.** `repro/s5_buttons.js`: `End Course → "✅ Logged: Sat, Dec 19 · Combo · Note"`.
   Expected something like "✅ Ended Paraguard Early". `cards/animal-room-cards.js:3150`.
10. **Photo viewer date is the only numeric date in the app** ("1 / 3 · 12/19/2026" vs "Sat, Dec 19" everywhere else).
    `cards/animal-room-cards.js:2560` (`toLocaleDateString()` with no options; use `pretty()`).
11. **Search → result → Back lands on the main page, not the results**, and a plant result opens the tank popup
    without opening that plant's history (`plHist`). `repro/s1_search.js`: "after closing a result's popup, search box
    still there?: false". `cards/animal-room-cards.js:2620-2629`.
12. **Case mixed inside one message:** toast "⚠️ Couldn't Save The Photo: this browser can't keep photos"
    (`cards/animal-room-cards.js:2495`) and refusal (`:2132`) `"<name>" is in the plant list twice. Give each a different name.`
    where every other plant refusal is Title Case.
13. **AGENTS.md "Uniform page structure"** still says the Fish header has one page-specific button (➕ Tank); it now has
    🔍 too, which at ≤560 px turns the header into a 2×2 grid with a half-width 🔍 (`cards/shared.js:1145`). Not wrong
    on screen, just undocumented.
14. **Hall Log card (`cards/hall-log-card.js`, mode `catch`)** — `repro/s9_hall_log.js` → `out/s9_hall_log.txt`:
    `kind: "catch"` is now read in every mode, so a catch shot in the Hall Log list shows under All but the header says
    "1 Fame · 1 Shame" for 3 tiles; and `mode: "catch"` doesn't filter by kind, so with the default entity it titles Fame /
    Shame shots "Catch Of The Day" and counts them as "3 Catches" (🏆 / 🗑️ badges). Harmless while catches live in their
    own list (`todo.aquarium_catches`); filtering by kind in catch mode (`:251-268`) would make it robust. Custom title is
    escaped; empty and error texts are fine.

---

## Clean (checked and fine)

**Search (step 6)** — `repro/s1_search.js`, `s2_perf.js`
- Any word order and case ("TETRA neon" → Neon Tetra); emoji ("🦐" → "🦐 Blue Dream"); archived tanks and their rows
  found and marked "Archived"; removed plants found and marked "Removed".
- HTML in tank, row, plant names and log notes/summaries is shown as text (no `img`/`script`/`b`/`i`/`u` elements made).
- Opening: tank, livestock row, plant and archived-tank results open the right popup; a log entry with a tank opens the
  popup with the log editor; a General sale/expense opens Money with the editor; an entry of a deleted tank toasts.
- Esc (from inside the input) and ✕ close the box; the app's Back presses `close`, which closes it.
- Empty query shows nothing; "No Matches"; "Showing 50 Of N".
- Scale, 1000 tanks (3 rows + 3 plants each) / 20000 entries, jsdom: full page render 331 ms (234 ms with the model
  cached), open search 226-300 ms, each keystroke 90-115 ms (222-256 ms for a two-word query matching 13200), `searchModel`
  alone 5.7-7.5 ms, results HTML 10 ms. Fine apart from #5.
- (Removed livestock rows aren't searchable by name: only their ids are kept in `gone`. Their log entries are found. The
  livestock "Removed" label in the results can't currently appear; not asked for by the spec.)

**Everything together (step 7)** — `repro/s4_combo_dump.js` (`out/combo_popup.html`), `s5_buttons.js` (`out/s5_buttons.json`), `s10_archived_combo.js`

Tank with 3 plants (one removed), a tank photo, a row photo, a plant photo, a running Paraguard course (Day 3 Of 5),
quarantine (one row clearing, one done), rising Nitrate and a regular Prime dose:
- Tile renders with "💊 Paraguard Day 3 Of 5", "🩺 Quarantine: 18 Days Left", "📈 Nitrate Rising" together.
- Popup renders everything: banner (tap → viewer), row thumbnails, Treatment box, quarantine lines, Tank Map with strips
  and Removed/Restore, Water Tests with the rising warning, Regular Doses with "Due In 4 Days".
- Every popup button clicked on a fresh card, no errors: 20/30/50% WC, Fed, Filter, Prime, Dosed Today, Restore and
  Archive (two taps) each toast ✅; End Course toasts (see #9); 📷 buttons open the picker; Test, Trim, Treat, Edit, Move,
  ✏️ edit, plant names, graph chips open their form/view; Log with no note toasts "⚠️ Type The Note First"; ✕ closes.
- Archiving the tank mid-course drops its reminders ("1 Treatment Due" → "All Tanks Current").
- 360 px, checked by reading the CSS (jsdom has no layout): tile badges wrap (`overflow-wrap: anywhere`, `.tile > *
  { max-width: 100% }`); livestock rows wrap at ≤480 px (`.kv { flex-wrap: wrap }`) with the 📷 and "🩺 Clear On …" in the
  right column; Treatment buttons in `.row2` (wrapping flex); Tank Map is `repeat(3, minmax(0,1fr))` with names breaking
  anywhere; banner row wraps; the viewer's bottom bar fits ("Tap Again To Delete" ≈ 300 px total). No fixed widths or
  `nowrap` that overflow — except the unstyled search results (#4).
- AGENTS rules across the new UI: every changing button toasts; short labels Title Case (exceptions in #12); `esc()` on
  every user string except photo data (#1); US units (mL, ppm, days); emoji functional only (💊 🩺 📈 📷 🌱 ✂️ 🔍).
