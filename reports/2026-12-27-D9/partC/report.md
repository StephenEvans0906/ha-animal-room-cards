Report for D9 part C
Commit tested: 57c100f

Part C covers D9 steps 1, 2 and 3 for Corkbark (apps/reptile) and the Reptiles dashboard card (cards/reptile-room-card.js): every box a person can type or pick in, including Import A Spreadsheet's column mapping, Hand Over Records, the Pet Sitter Sheet and Settings, then old data and saving old records.

**How I tested**

- **Corkbark:** the real app (`apps/reptile/www/index.html` and its 16 scripts) in jsdom, booted the way test2100+ do. The boot is a copy of D5's `lib.js` (`OUT/repro/lib.js`). Every sheet is opened through its own `data-act`, a junk value is typed into the box, and Save is tapped.
- **Reptiles card:** drawn on a copy of the card's test rig (`OUT/repro/card-rig.js`, from `test/reptile-rig.js`). That rig has JavaScript copies of `script.reptile_log` and `script.reptile_update`.
- **Old shapes** (`OUT/repro/oldseed.js`), taken from git history and the Home Assistant scripts:
  - the first dashboard card (2458d63, Dec 8), where every box was free text: Acquired "Spring 2024", Sex "male", Feeds Every "7" as a string, Day Temps "88-90°F warm hide", Humidity "55-65%", Paid "150";
  - the card's own shed select, which writes `quality: "sections"` ("In Sections");
  - the card's gear `{name, kind, every: null}`;
  - `script.reptile_update`, whose `changes` takes any object: no id, no `v`, Feeds Every "every 10 days" or "10-14", Sex "F", Acquired "10/15/2026", Hatched "2024", Stage "Adult", `tgt.tDay: "84-88"`, care as strings, Quarantine "12/01/2026" / "60 days";
  - log entries with dates "12/20/2026", "Dec 21, 2026" and "2026-12-18T10:00:00", grams "1500" and "52g", rh "60%", `count: null`, an entry with no id;
  - feeders with grams "30g", supplies with expires "06/2027", settings with payday "12/19/2026" and Maintenance Days as strings;
  - older Corkbark builds: b728435 (first build) and 8546da2 (Corkbark 27) shapes, `noFeedTracking` as the only feeding switch, gear `{name, every, last}` without `kind`.
- **Repros:** `OUT/repro/*.js`, each runnable as `REPO=<checkout> node OUT/repro/<file>.js` (default `REPO` is the worktree). `run-all.sh` runs them all. Outputs are in `OUT/out/`.
  - Step 1: `c1-fields.js` (850 tries) and `c1-table.js`.
  - Steps 2 and 3: `c2-old.js`, `c2-startcrash.js`, `c3-save.js`.
  - The card: `c4-card.js`.
  - Importer and Hand Over: `c5-import.js`.
  - Pet Sitter Sheet: `c6-sitter.js`.
  - Focused repros: `c7-comma.js`, `c8-gear.js`, `c9-misc.js`, `c10-halogic.js`, `c2-handover-date.js`.
- **The worktree is unchanged** (`git status` is clean; configure.js only writes its gitignored copies). I added no worktrees.

**What I couldn't run**

- **Layout and drawing:** Playwright and Chromium aren't installed, and jsdom has no layout or canvas. So nothing here checks how a screen, a label or a PDF looks. Text was read from the DOM and from the Vet Sheet and Pet Sitter Sheet previews.
- **Date boxes:** jsdom clears an impossible value in a `type="date"` box, as a phone's WebView does, so junk typed into one arrives as "". A real phone's date picker can't produce junk at all. What I did test is old dates already stored in other shapes.
- **Comma-decimal keyboards:** I typed "," myself. That is what a phone set to a comma-decimal language gives from `inputmode="decimal"`.
- **The live Home Assistant scripts** (an outside service): I fed the junk to their JavaScript copy, `app/www/reptilelogic.js`, which test210 keeps in step with the live scripts. The live Jinja can behave differently; see finding 15.
- **The owner-only Home Assistant link** (test builds) isn't part of this boot. Finding 1 explains how it carries records across: whole, with no clean-up (`apps/reptile/link/rlink.js:33-60`).
- Steps 4 and 5 (first-release upgrades, two phones) are other parts' work.

## Release blockers

1. **BROKEN: one feed or refusal whose date isn't YYYY-MM-DD stops Corkbark from starting.** See finding 1.
2. **DATA: a decimal comma is read as a bigger number in every Corkbark number box, with no question asked.** "0,05" mL of Baytril saves as 5 mL, and "3,5" g saves as 35 g. The dashboard card reads both correctly. See finding 2.
3. **DATA: Edit Animal, saved without touching anything, throws away what the person typed.** Sex, Acquired, Hatched, Stage, Quarantine Since, Feeds Every text, Prey % and text targets all go. It also strips gear `kind` and writes today as `last` on gear that had none. See finding 3.
4. **DATA: Edit Entry, saved without changes, moves an entry dated "12/20/2026" to today and turns the card's "In Sections" shed into "Complete (One Piece)".** See finding 4.
5. **DATA: Restore From A File drops log entries whose dates are in another shape and clears Acquired / Hatched values like "Spring 2024", "10/15/2026" and "2024".** See finding 5.
6. **DATA: the dashboard card's Edit, saved without changes, clears a text Acquired (its own first version's box) and an Acquired with a time.** It also gives gear with no `kind` a wrong kind. Together with blocker 3, a heat lamp becomes a UVB bulb. See finding 6.

## Findings, worst first
### 1. BROKEN: one feed or refusal with a date in another shape and Corkbark won't start
- **Where:**
  - `apps/reptile/www/rmodel.js:217`: `cleanLog` turns a date that isn't `YYYY-MM-DD` into "".
  - `rmodel.js:280`: the animal's next feed is `addDays(lastOffer.d.date, …)`. `addDays("")` throws `RangeError: Invalid time value` (`dstr`, `rmodel.js:18`).
  - The throw is in `M.build`, which `refresh()` calls at start-up and after every change.
- **Repro:** `REPO=<checkout> node OUT/repro/c2-startcrash.js` (out/c2-startcrash.txt).
  - One animal plus one `feed` or `refuse` entry dated "2026-12-18T10:00:00", "12/18/2026", "Dec 18, 2026", "2026-12-18 10:00", "12/18", "" or null.
  - The app doesn't start (`__reptileStart` throws), in all 7 shapes for both kinds.
  - Any other kind with those dates starts fine (weights, sheds, vet, med, brumation).
  - The Reptiles card draws the same entries without an error and shows "No Feeds Logged" (`c9-misc.js`).
- **How such an entry gets in:**
  - Restore (`rstore.js:320`) and Hand Over Records (`rimport.js:96`) leave it out, and the importer reads dates, so none of those gets it in.
  - The owner-only Home Assistant link (test builds) copies Home Assistant's items whole (`apps/reptile/link/rlink.js:33-60`, no clean-up). So one item in `todo.reptile_log` with such a date stops the phone. It could be written by the chat with `todo.add_item`, or by `reptilelogic.log`, which stores `date: "12/26"` as given (`c10-halogic.txt`).
  - The person then can't reach Backup or Settings to fix it.
- **Expected:** a bad date never stops the app. The entry is kept, its date is read where it can be ("12/18/2026" is Dec 18), and otherwise it is shown as "No Date" (as weights already are) and left out of due dates.
- **Actual:** the app can't start.

### 2. DATA: a decimal comma in any Corkbark number box is read as a bigger number ("0,05" mL → 5 mL), saved without a question
- **Where:** `apps/reptile/www/rapp.js:1297-1302` (`numIn`): `raw.replace(/[$,\s]/g, "")` removes every comma and space, then `+raw`. The same reader is used in rbreedui.js and rfeeders.js through `R.numIn`.
- **Repro:** `REPO=<checkout> node OUT/repro/c7-comma.js` (out/c7-comma.txt).
  - Log Medication with Dose "0,05" mL: stored `doseMl: 5`. The animal page and Today say "Baytril · 5 mL", and so does the Log CSV.
  - Log Weight "3,5" g on a 3.2 g hatchling: stored 35 g, "📈 Up 31.8 g In 4 Days", 35 in the CSV. Corkbark has no jump check; the card asks "Tap Weigh Again If Right".
  - The dashboard card reads the same "3,5" as 3.5 g (`readNum`, `cards/shared.js:108`).
  - The same reader also takes "1 5" as 15, "0x10" as 16 and "1e3" as 1000 (`c1-fields.txt`). Pasted "4⏎5" becomes 45 because the box itself joins the lines (the card does the same).
- **Expected:** read "0,05" as 0.05 the way the card's `readNum` does, or refuse it and name the box ("Dose: Write 0.05").
- **Actual:** the stored number is 10 to 100 times too big, with no warning, in every number box. The table below lists them (Weight, Prey Weight, Dose, Course, Temps and Humidity, targets, Feeds Every, care Every, Paid, Cost, Fees, freezer counts and price, bulb months, cultures, clutch counts).

### 3. DATA: Edit Animal, saved without changing anything, throws away what was typed
- **Where:**
  - `rapp.js:1475-1532` (`s.kind === "animal"`): every field is rewritten from the form, including ones that can't show the old value.
  - `sex: pressed("picks")` (`:1506`) has only the chips Male / Female / Unknown, matched exactly.
  - `stage: pressed("pickst")` takes keys only.
  - Acquired, Hatched and Quarantine Since are `type="date"` boxes, so a stored "Spring 2024" shows as "" and is saved as "".
  - `feedDays: fd.v || 7`.
  - Text targets: `tgt[k] = null` when the boxes are blank and `T0[k] != null`.
  - Gear (`:1510`): `gear.push({ name, every: e.v || 0, last: old && old.last ? old.last : today() })` keeps only these three fields and invents `last`.
- **Repro:** `REPO=<checkout> node OUT/repro/c3-save.js` (out/c3-save.txt, "Edit Animal, saved without changes"). Open Edit Animal on each old record and tap Save Changes without typing.
  - **Loki** (first dashboard card): sex "male" → "", acquired "Spring 2024" → "".
  - **Mystery:** sex "female" → "", acquired "2026-12-01T09:00:00" → "".
  - **Betty** (HA chat shape): the first Save is refused with "Quarantine Days: Enter A Whole Number Above 0" for "60 days", a box the person didn't touch. After fixing only that box: sex "F" → "", feedDays "every 10 days" → 7, acquired "10/15/2026" → "", hatched "2024" → "", stage "Adult" → "", `tgt.tDay` "84-88" → null, qSince "12/01/2026" → "".
  - **Snakey:** feedDays "10-14" → 7.
  - **Kyle** (dashboard gear):
    - preyPct "10-15%" → "".
    - gear `kind` dropped from every row.
    - Mister Filter (every 90, never done) and Heat Lamp get `last: "2026-12-24"`. The filter then reads "Last Today · Next Mar 24, 2027" (`c8-gear.txt`).
    - freezerItem "gone_item" → "" silently.
  - The same happens with one change (Notes): "Edit Animal, one change".
- **Expected:**
  - A value the form can't show is kept as stored unless the person changes that box. The dashboard card already does this for Paid (`reptile-room-card.js:1516-1518`).
  - Text that can be read is read: "F" is Female, "10-14" is 10 to 14 days.
  - Gear rows keep their other fields (`kind`), and a row with no `last` keeps none.
- **Actual:** saving with no change loses the person's sex, dates, stage, schedule text, prey %, targets and gear kind, and makes up gear dates.

### 4. DATA: Edit Entry, saved without changes, moves an old entry to today and turns "In Sections" into a complete shed
- **Where:**
  - `rapp.js:1604-1606`: `dateIn("e_date")` falls back to today when the box is empty, and a stored "12/20/2026" can't show in a date box.
  - `rapp.js:1626`: `nd.quality = pressed("pickq") || "clean"`.
  - `M.QUALITY` (`rmodel.js:199`) has no `sections`, so the Edit sheet shows no chip for it.
  - The card's own shed select writes `sections` ("In Sections", `reptile-room-card.js:1375`, since Dec 8). The HA script's field help names it too ("clean, sections, retained").
- **Repro:** `c3-save.js`, "Edit Entry, saved without changes".
  - Loki's weight dated "12/20/2026" → date "2026-12-24" (today). It becomes the newest weight.
  - Loki's shed `sections` → `clean`.
  - Betty's reading with rh "60%" is refused ("Humidity: Enter A Number") and can't be saved.
  - Kyle's weight "52g" shows an empty Weight box and is refused.
- **Also, reading "sections" elsewhere in Corkbark:**
  - Overview: "Last Shed 9 Days Ago · Not Noted".
  - Vet Sheet: "Not Noted" (`rvet.js:92`, `c9-misc.txt`).
  - History and the CSV say "Sections".
  - The importer reads a "Shed" cell "in sections" as Complete (`rimport.js:180`, `c5-import.txt`).
- **Expected:** "sections" reads as In Pieces (or is kept as its own value) everywhere, and an unreadable date is kept as stored unless the person picks one.
- **Actual:** a no-change save silently changes the entry's date and its shed quality.

### 5. DATA: Restore From A File drops entries and clears dates that are only in another shape
- **Where:** `apps/reptile/www/rstore.js:320-321`. A log entry whose date isn't a calendar `YYYY-MM-DD` is left out. An animal's `hatched`, `acquired` and `archivedOn` that aren't one are set to "".
- **Repro:** `c2-old.js`, "Backup" (out/c2-old.txt). Save a backup of the old-shape phone and read it back:
  - Loki's weight dated "12/20/2026" and Kyle's dated "Dec 21, 2026" are dropped. The sheet says "2 Damaged Records Left Out (A Date That Can't Be Read)".
  - acquired "Spring 2024", "10/15/2026", "2026-12-01T09:00:00" → "".
  - hatched "2024" → "".
  - The same file restored in the app gives "✅ Restored 5 Animals And 9 Log Entries · 2 Damaged Records Left Out".
- **Expected:** "12/20/2026" and "Dec 21, 2026" are dates and are read. Text like "Spring 2024" is kept as text (Corkbark's Details already shows it as typed). Nothing the person typed is dropped on a round trip of the app's own backup.
- **Actual:** typed values and whole entries are lost. The words "Damaged" and "Can't Be Read" are wrong for "12/20/2026".

### 6. DATA (dashboard card): Edit saved without changes clears a text Acquired and changes gear kinds
- **Where:**
  - `cards/reptile-room-card.js:1497`: Acquired is a `type="date"` box, so "Spring 2024" shows as "".
  - `:1519` only checks a non-empty value. `_diff` then writes "" over the stored text.
  - `:1478`: a gear row with no `kind` is shown as `uvb` on row 1 and `other` below. The no-change save writes that, and row 1 with no Every gets the 182-day default (`:1539`).
- **Repro:** `REPO=<checkout> node OUT/repro/c4-card.js` (out/c4-card.txt, "Edit Animal on the card").
  - Loki: acquired "Spring 2024" → "". The first card's Acquired was a text box, so this is the card's own old data.
  - Mystery: "2026-12-01T09:00:00" → "".
  - Snakey's Corkbark-made gear "Thermostat" gets `kind: "uvb"`.
  - With finding 3, `c8-gear.js` shows the round trip. The card saves Heat Lamp (heat), Mister Filter (other) and UVB Bulb (uvb). Corkbark's Edit drops `kind`. The card's Edit then saves Heat Lamp as `uvb` ("✓ Bulb Changed") and the UVB Bulb as `other`.
  - Betty can't be saved on the card at all: "⚠️ Quarantine Days Must Be A Whole Number" for "60 days", a box she didn't touch.
- **Expected:** the stored Acquired and gear kind are kept unless changed.
- **Actual:** both are rewritten by a save with no change.

### 7. DATA: Feeder and Supply edits saved without changes clear "30g" and "06/2027"
- **Where:**
  - `rapp.js:1562-1572` (feeder): `grams: zg.v`. A stored "30g" shows as an empty Each Weighs box, so it saves as null.
  - `rapp.js:1594-1600` (supply): Expires is a date box, so "06/2027" saves as "".
  - The card's Supplies form does the same with `delete d.expires` (`reptile-room-card.js:928-933`).
- **Repro:** `c3-save.js`, "Feeder sizes and supplies":
  - Weaned Rat `grams: "30g"` → null.
  - Repashy Calcium Plus `expires: "06/2027"` → "".
- **Expected:** "30g" read as 30, and an expiry month kept (or read as the end of that month).
- **Actual:** lost on a no-change save.

### 8. BROKEN: old text that should be read as a number or date isn't, so schedules and charts are wrong (both apps)
- **Where:**
  - Corkbark: `rmodel.js:227` (`feedDays` via `num`), `:219` (grams, preyG… as `num`), `:217` and `:16` (dates), `:196` (`rangeOf` needs an array), `:235` (preyPct needs an array).
  - Card: `reptile-room-card.js:71-80` (`cleanAnimal`).
- **Repro:** `c2-old.js` and `c4-card.js` (popups), `c9-misc.js` (Vet Sheet). What each old value becomes:

  | Field (old text) | Corkbark shows | Card shows | Should be |
  |---|---|---|---|
  | Feeds Every "every 10 days" (Betty) | "Every 7 Days", reminders on 7 | no Feeds Every line | every 10 days |
  | Feeds Every "10-14" (Snakey) | "Every 7 Days" | not read | every 10 (or the range) |
  | Weight grams "52g" (Kyle) | "Weighed" with no number, not on the chart | "Weighed", no number | 52 g |
  | Weight dated "12/20/2026" (Loki) | "No Date"; Growth "No weights yet"; Vet Sheet "Current Weight Not Weighed Yet" | listed under its summary | Dec 20, 2026 |
  | Weight dated "Dec 21, 2026" | "No Date" | shown | Dec 21, 2026 |
  | Reading rh "60%" (Betty) | temperature only, humidity dropped | not read | 60% |
  | Target `tgt.tDay: "84-88"` | no target, no warnings | not read | Day 84–88°F |
  | Day Temps "88-90°F warm hide", Humidity "55-65%" (dashboard text) | not read as targets, and not shown at all (finding 9) | shown as text only | read as targets, or at least shown |
  | Prey % "10-15%" | no prey-size check | dropped | 10–15% |
  | Acquired "10/15/2026", no `added` (never fed) | no first feed date, so never due and no feed reminder | "No Feeds Logged", never due | due from Oct 15 |
  | Quarantine Since "12/01/2026" | Details: "Quarantine Since , 12/0 (60 days Days)" (garbled, `rapp.js:634`) | n/a | Dec 1, 2026 · 60 Days |
  | Payday "12/19/2026" (settings) | Payday box empty, After Payday off | n/a | Dec 19 |
  | Feeder Each Weighs "30g" | no grams, so no prey-size check from the freezer | n/a | 30 g |

- Strings holding plain numbers do read correctly in both apps: "7", "1500", "0.2", care "2", tgt ["60","80"], Maintenance Days ["1","5"], feedDay "6".
- **Expected:** as Siphon now does for "75g" (fcf89bf), the number in old text is read for every feature.
- **Actual:** see the table. The wrong feeding interval is the one that does harm: Betty's reminders come every 7 days instead of 10.

### 9. CONFUSING: what the person typed on the dashboard is kept but never shown in Corkbark (and the Pet Sitter Sheet prints the guide's numbers instead)
- **Where:**
  - `rapp.js:634` (Details rows) has no Day Temps / Night Temps / Humidity (`tempDay`, `tempNight`, `humidity`), Lineage, Enclosure Type / Size (`encType`, `encSize`) or Paid (`price`).
  - Search (`rapp.js:1310`), the Animals CSV (`:2136`), the Vet Sheet (rvet.js) and the Pet Sitter Sheet (rsitter.js) don't read them either.
- **Repro:** `c2-old.js`.
  - "Loki: typed values … '88-90°F warm hide': NOT SHOWN ANYWHERE · '75-78°F' … '55-65%' … 'NERD x local'".
  - Kyle's "Screen" and "48x24x48 in": not shown.
  - Search "warm hide" finds nothing.
  - The Pet Sitter Sheet for Loki prints "From The Care Guide … Humidity 70–80% by day". The keeper's own "55-65%" is in the record and on the dashboard.
  - The card's popup shows all of them (`c4-card.txt`).
- **Expected:** Corkbark shows (and searches, exports, and hands to the sitter) what was typed. Where it would read a target from it, it says so.
- **Actual:** the values are invisible on the phone. They do survive Corkbark's Edit (the logic merges them), but a keeper using only the phone can't see or change them.

### 10. BROKEN: Corkbark's number refusals don't name the fix for too-big or negative values
- **Where:** `rapp.js:1301`: the message is `Enter A Number` / `Enter A Whole Number` plus `Above <min>` only when the minimum is over 0. The range is never named.
- **Repro:** `c1-fields.js` (the "99999999" and "-3" rows of out/c1-fields.txt):
  - "Temp: Enter A Number" for 99999999.
  - "Weight: Enter A Number Above 0" for 99999999.
  - "Price: Enter A Number" for -3.
  - "Dose: Enter A Number Above 0.001", although 0.001 itself is allowed.
- **Expected:** name the field and the range, as the card does ("⚠️ Weight Must Be 0 To 1,000,000", "⚠️ Price Can't Be Negative").
- **Actual:** the message says the number isn't a number.

### 11. CONFUSING: a no-change save is refused over a box the person never touched
- **Where:**
  - Corkbark: `rapp.js:1513` (Quarantine Days), `:1620` (Edit Entry humidity), `:1625` (Edit Entry weight).
  - Card: `reptile-room-card.js:1522`.
- **Repro:** `c3-save.js` and `c4-card.js`.
  - Betty's "60 days": "Quarantine Days: Enter A Whole Number Above 0" in Corkbark, and "⚠️ Quarantine Days Must Be A Whole Number" on the card.
  - "60%" humidity: "Humidity: Enter A Number".
  - "52g" weight: an empty Weight box and "Weight: Enter A Number Above 0".
- **Expected:** read the number in the old text (finding 8), or keep the stored value when the box wasn't changed.
- **Actual:** the person has to fix a field they didn't open the screen for. Once they retype it, finding 3's losses happen.

### 12. CONFUSING: Import A Spreadsheet says columns are read that aren't, and quietly turns unread weights into notes
- **Where:** `apps/reptile/www/rimport.js`.
  - `:145-156` and `:199`: Temp and Humidity map in an animals list. They are listed under "Columns Read" but nothing is stored from them.
  - `:180` (`SHED_Q`): "in sections" → clean.
  - `:262-264`: Hatched and Acquired cells that aren't dates are dropped silently.
  - `:354`: a Weighed row whose weight isn't read is kept as a Note, with no row named.
- **Repro:** `REPO=<checkout> node OUT/repro/c5-import.js` (out/c5-import.txt).
  - **Animals file:** "Columns Read: … Temp, Humidity". No animal gets them, and Ana's "88-90°F warm hide" and "55-65%" are gone. Acquired "Spring 2024" and "2099-01-01" become today, and Hatched "2024" is dropped. None of these is listed under "Rows Skipped".
  - **Log file:**
    - Weights "½", "-3", "0", "99999999", "🐍" and "   " each become a Note ("📓 6 Notes · 4 Weights"), so the weight is gone. Only "12/26" (no year) is named ("Row 10: Date Not Read").
    - Prey "1 lb" → 1 g, because the unit comes from the heading only.
    - Shed "in sections" → Complete.
  - Good: "1,5" → 1.5, "75g" → 75, "Dec 11 2026" and "2026-12-10T10:00" are read, and sex "1.0" / "F" / "Female (probed)" read.
- **Expected:** a cell that isn't read is named in Rows Skipped with its column ("Row 3: Weight ½ Not Read"). Columns that aren't stored aren't listed as read. A unit in the cell is read.
- **Actual:** the summary looks complete while values are dropped.

### 13. DATA: Hand Over Records leaves out care schedules, prey % and feeding text stored as strings
- **Where:** `rimport.js:94` (`keepField` keeps only "the types it writes").
- **Repro:** `c5-import.js`, "Hand Over …":
  - Betty's care `{"mist":"2","water":"3"}` → `{}`.
  - Loki's preyPct `["10","15"]` → left out.
  - Feeds Every "every 10 days" / "10-14" → left out (default 7).
  - Hatched "2024" → left out.
  - `tgt.tDay` "84-88" → dropped.
  - Day Temps / Humidity text → not in the file at all (not in `ANIMAL_KEEP`, `rimport.js:31`).
  - Entries with a date in another shape are left out without a word (`c2-handover-date.txt`: "1 Entry: 1 Weight", the feed silently missing).
  - The sender's own phone keeps everything.
- **Expected:** "2" read as 2 and ["10","15"] as 10–15. The new keeper gets the care schedule the seller had.
- **Actual:** those schedules don't arrive.

### 14. POLISH: "2026-02-30" passes as a real date in the model
- **Where:** `rmodel.js:16` (`realDate` checks the pattern and `Date.parse`, which rolls Feb 30 to Mar 2). rstore.js's `calDate` checks properly.
- **Repro:** `c2-startcrash.txt`: a brumation start dated "2026-02-30" shows "Brumating Since Feb 30". A feed dated so makes the next feed "Mar 9".
- **Expected / Actual:** the date is treated as unreadable / it's shown as Feb 30. It is only reachable through the Home Assistant link.

### 15. CONFUSING: the Home Assistant scripts' copy accepts text in number fields and answers "ok"
- **Where:** `app/www/reptilelogic.js:52-65` (`+x.grams`, `Math.trunc(+x.count)`, `x.date` as given).
- **Repro:** `REPO=<checkout> node OUT/repro/c10-halogic.js` (out/c10-halogic.txt).
  - "75g", "1,5" and "½" grams → `grams: null` with ok.
  - "-3" → stored.
  - price "$100" → null, count "a few" → null, qty "10 bags" → 0.
  - date "12/26" stored as is, so a feed like that stops Corkbark (finding 1).
  - `reptile_update` stores feedDays -3 and "every 10 days".
- The live Jinja scripts weren't run (an outside service). Their `| float` turns "75g" into 0.0, and a bad date makes `as_timestamp` fail. So voice entries may differ from this copy.
- **Expected:** text in a number field is refused, naming the field ("Grams Must Be A Number"), the same on both sides.
- **Actual:** an empty or zero entry is logged with "ok".

### 16. POLISH: the Pet Sitter Sheet takes phone numbers with no digits; the Vet contact sheet, which saves to the same field, refuses them
- **Where:** `app/www/sitter.js:548-550` (no check) versus `rapp.js:1880` ("Phone: Enter A Number").
- **Repro:** `REPO=<checkout> node OUT/repro/c6-sitter.js` (out/c6-sitter.txt). Emergency Vet Phone "call me" saves, and the Vet sheet then shows "call me". A 120-day trip shows the hint "60 days with the sitter: … Back Sat, May 1" over a 6-day preview of other dates.
- **Expected / Actual:** the same rule in both places, and a too-long trip named ("Up To 90 Days") / the two places differ, and the trip hint contradicts itself. The sitter code is shared with Siphon and Leaflitter.

### Clean areas
- **Text boxes everywhere:** emoji, `<b>` and pasted line breaks are stored as typed and shown escaped. Names need a letter or number.
  - Small thing: Title Case capitalizes after "/", so a typed "<b>x</b>" becomes "<b>x</B>". This is cosmetic.
- **The dashboard card's number boxes** all read "1,5" as 1.5. They refuse letters, "75g", "½", "0x10", "1e3", "1 5" and too-big values, naming the field and the range (out/c4-card.txt).
- **Date boxes** (both apps): a future or impossible date is refused or cleared.
- **The widget data and the daily reminder plan** draw correctly with the old shapes (`c2-old.txt`, `c9-misc.txt`).
- **Strings holding plain numbers** ("7", "1500", "0.2", care "2", Maintenance Days "1"/"5") read correctly in both apps.
- **Numeric or missing ids:** an animal with id 42 still matches its entries, and a record with no id gets a stand-in id and works on the phone.
- **The importer** reads decimal commas, "75g", other date shapes, time stamps, °C and sex words.
- **Freezer, Supplies, Bulb, Brumation, For Sale, Cultures and Clutch sheets** refuse junk, naming the field (number boxes subject to finding 2).

## Tables: field → type → junk tried → result → pass / fail

**The junk sets:**
- **Number set (14):** "abc", "75g", "1,5", "½", "-3", "0", "99999999", "🐍", "   ", "12/26", "4⏎5" (pasted line break), "0x10", "1e3", "1 5".
- **Text set (5):** "🐍🦎", "   ", "line1⏎line2", "<b>x</b>", 3000 × "x".
- **Date set (5):** "12/26", "2026-02-30", "2099-01-01", "1900-01-01", "2026-12-20". In a date box the first two arrive as "" (as on a phone).

**How to read the tables:**
- A number box **fails** when junk is saved as a different number. "4⏎5" → 45 isn't counted, because the box itself joins pasted lines.
- A refusal **passes** when it names the field. Finding 10 covers the messages that don't name the fix.
- "Saved … →" is what was stored. For Edit Entry, Feeder and Supply rows it is the stored field.
- Two cells are notes rather than measurements. Paid is stored as a Purchase entry, so its row is filled in from that rule. The UVB Bulb's strength cell reads the first bulb.

### Table 1: Corkbark, every box (step 1; from out/c1-fields.json, made by c1-table.js)
| Screen · field | Stores | Junk tried | Result | Pass / Fail |
|---|---|---|---|---|
| Add An Animal · `a_name` | text | text set (5) | Refused (spaces) ("Name: Give The Animal A Name"). Saved 🐍🦎→"🐍🦎", line1⏎line2→"Line1line2", <b>x</b>→"<b>x</B>", 3000×x→"Xxxxxxxxxxxxxxxxx… | pass |
| Add An Animal · `a_species` | text | text set (5) | Nothing refused. Saved 🐍🦎→"🐍🦎", (spaces)→"", line1⏎line2→"Line1line2", <b>x</b>→"<b>x</B>", 3000×x→"Xxxxxxxxxxxxxxxxx… | pass |
| Add An Animal · `a_feed` | number | number set (14) | Refused abc, 75g, ½, -3, 99999999, 🐍, 12/26 ("Feeds Every: Enter A Whole Number"). Saved 1,5→15, 0→"", (spaces)→7, 4⏎5→45, 0x10→16, 1e3→1000, 1 5→15 | FAIL (1,5→15, 0x10→16, 1e3→1000, 1 5→15) |
| Add An Animal · `a_prey` | text | text set (5) | Nothing refused. Saved 🐍🦎→"🐍🦎", (spaces)→"", line1⏎line2→"Line1line2", <b>x</b>→"<b>x</B>", 3000×x→"Xxxxxxxxxxxxxxxxx… | pass |
| Add An Animal · `a_morph` | text | text set (5) | Nothing refused. Saved 🐍🦎→"🐍🦎", (spaces)→"", line1⏎line2→"Line1line2", <b>x</b>→"<b>x</B>", 3000×x→"Xxxxxxxxxxxxxxxxx… | pass |
| Add An Animal · `a_enc` | text | text set (5) | Nothing refused. Saved 🐍🦎→"🐍🦎", (spaces)→"", line1⏎line2→"line1line2", <b>x</b>→"<b>x</b>", 3000×x→"xxxxxxxxxxxxxxxxx… | pass |
| Add An Animal · `a_src` | text | text set (5) | Nothing refused. Saved 🐍🦎→"🐍🦎", (spaces)→"", line1⏎line2→"line1line2", <b>x</b>→"<b>x</b>", 3000×x→"xxxxxxxxxxxxxxxxx… | pass |
| Add An Animal · `a_notes` | text | text set (5) | Nothing refused. Saved 🐍🦎→"🐍🦎", (spaces)→"", line1⏎line2→"line1\nline2", <b>x</b>→"<b>x</b>", 3000×x→"xxxxxxxxxxxxxxxxx… | pass |
| Add An Animal · `a_paid` | number | number set (14) | Refused abc, 75g, ½, -3, 99999999, 🐍, 12/26 ("Paid: Enter A Number"). Saved (as a Purchase entry, not on the animal) 1,5→$15, 0→$0, 4⏎5→$45, 0x10→$16, 1e3→$1,000, 1 5→$15 | FAIL (1,5→$15, 0x10→$16, 1e3→$1,000, 1 5→$15) |
| Add An Animal · `a_acq` | date (YYYY-MM-DD) | date set (5) | Refused 2099-01-01, 1900-01-01 ("Acquired: Pick A Past Date"). Saved 12/26→"2026-12-24", 2026-02-30→"2026-12-24", 2026-12-20→"2026-12-20" | pass |
| Add An Animal · `a_hatch` | date (YYYY-MM-DD) | date set (5) | Refused 2099-01-01 ("Hatched: Pick A Past Date"). Saved 12/26→"", 2026-02-30→"", 1900-01-01→"1900-01-01", 2026-12-20→"2026-12-20" | pass |
| Add An Animal · `a_care_mist` | number | number set (14) | Refused abc, 75g, ½, -3, 99999999, 🐍, 12/26 ("Misting: Enter A Whole Number"). Saved 1,5→15, 0→(not saved), (spaces)→(not saved), 4⏎5→45, 0x10→16, 1e3→1000, 1 5→15 | FAIL (1,5→15, 0x10→16, 1e3→1000, 1 5→15) |
| Add An Animal · `a_care_soak` | number | number set (14) | Refused abc, 75g, ½, -3, 99999999, 🐍, 12/26 ("Soak: Enter A Whole Number"). Saved 1,5→15, 0→(not saved), (spaces)→(not saved), 4⏎5→45, 0x10→16, 1e3→1000, 1 5→15 | FAIL (1,5→15, 0x10→16, 1e3→1000, 1 5→15) |
| Add An Animal · `a_own_e0` | number | number set (14) | Refused abc, 75g, ½, -3, 0, 99999999, 🐍, (spaces), 12/26 ("Every: Enter A Whole Number Above 0; Outdoor Time: Enter Every How Many Days"). Saved 1,5→15, 4⏎5→45, 0x10→16, 1e3→1000, 1 5→15 | FAIL (1,5→15, 0x10→16, 1e3→1000, 1 5→15) |
| Add An Animal · `a_own_n0` | text | text set (5) | Refused (spaces) ("Your Own Item: Give It A Name (Or Clear Every)"). Saved 🐍🦎→"🐍🦎", line1⏎line2→"Line1line2", <b>x</b>→"<b>x</B>", 3000×x→"Xxxxxxxxxxxxxxxxx… | pass |
| Add An Animal · `a_t_tDay_0` | number | number set (14) | Refused abc, 75g, ½, 99999999, 🐍, (spaces), 12/26, 1e3 ("Day Temp Min: Enter A Number; Day Temp: Enter Both Min And Max (Or Clear Both)"). Saved 1,5→[15,90], -3→[-3,90], 0→[0,90], 4⏎5→[45,90], 0x10→[16,90], 1 5→[15,90] | FAIL (1,5→[15,90], 0x10→[16,90], 1 5→[15,90]) |
| Add An Animal · `a_t_rhDay_1` | number | number set (14) | Refused abc, 75g, 1,5, ½, -3, 0, 99999999, 🐍, (spaces), 12/26, 4⏎5, 0x10, 1e3, 1 5 ("Day Humidity Max: Enter A Number; Day Humidity: Min Is More Than Max") | pass |
| Add An Animal · `a_t_bask_0` | number | number set (14) | Refused abc, 75g, ½, 99999999, 🐍, (spaces), 12/26, 1e3 ("Basking Temp Min: Enter A Number; Basking Temp: Enter Both Min And Max (Or Clear Both)"). Saved 1,5→[15,95], -3→[-3,95], 0→[0,95], 4⏎5→[45,95], 0x10→[16,95], 1 5→[15,95] | FAIL (1,5→[15,95], 0x10→[16,95], 1 5→[15,95]) |
| Add An Animal · `a_t_water_0` | number | number set (14) | Refused abc, 75g, ½, 99999999, 🐍, (spaces), 12/26, 1e3 ("Water Temp Min: Enter A Number; Water Temp: Enter Both Min And Max (Or Clear Both)"). Saved 1,5→[15,80], -3→[-3,80], 0→[0,80], 4⏎5→[45,80], 0x10→[16,80], 1 5→[15,80] | FAIL (1,5→[15,80], 0x10→[16,80], 1 5→[15,80]) |
| Add An Animal · `a_pp_0` | number | number set (14) | Refused abc, 75g, ½, -3, 0, 99999999, 🐍, (spaces), 12/26, 4⏎5, 0x10, 1e3 ("Prey Size Min: Enter A Number Above 0.1; Prey Size: Enter Both Min And Max (Or Clear Both)"). Saved 1,5→[15,15], 1 5→[15,15] | FAIL (1,5→[15,15], 1 5→[15,15]) |
| Add An Animal · `a_gevery0` | number | number set (14) | Refused abc, 75g, ½, -3, 0, 99999999, 🐍, 12/26 ("Replace Every: Enter A Whole Number Above 0"). Saved 1,5→15, (spaces)→0, 4⏎5→45, 0x10→16, 1e3→1000, 1 5→15 | FAIL (1,5→15, 0x10→16, 1e3→1000, 1 5→15) |
| Add An Animal · `a_gear0` | text | text set (5) | Nothing refused. Saved 🐍🦎→"🐍🦎", (spaces)→(not saved), line1⏎line2→"Line1line2", <b>x</b>→"<b>x</B>", 3000×x→"Xxxxxxxxxxxxxxxxx… | pass |
| Add An Animal · `a_qdays` | number | number set (14) | Refused abc, 75g, ½, -3, 0, 99999999, 🐍, 12/26 ("Quarantine Days: Enter A Whole Number Above 0"). Saved 1,5→15, (spaces)→"", 4⏎5→45, 0x10→16, 1e3→1000, 1 5→15 | FAIL (1,5→15, 0x10→16, 1e3→1000, 1 5→15) |
| Add An Animal · `a_qsince` | date (YYYY-MM-DD) | date set (5) | Refused 2099-01-01, 1900-01-01 ("Quarantine Since: Pick A Past Date"). Saved 12/26→"", 2026-02-30→"", 2026-12-20→"2026-12-20" | pass |
| Edit Animal (Rex) · `a_feed` | number | number set (14) | Refused abc, 75g, ½, -3, 99999999, 🐍, 12/26 ("Feeds Every: Enter A Whole Number"). Saved 1,5→15, 0→"", (spaces)→"", 4⏎5→45, 0x10→16, 1e3→1000, 1 5→15 | FAIL (1,5→15, 0x10→16, 1e3→1000, 1 5→15) |
| Edit Animal (Rex) · `a_name` | text | text set (5) | Refused (spaces) ("Name: Give The Animal A Name"). Saved 🐍🦎→"🐍🦎", line1⏎line2→"Line1line2", <b>x</b>→"<b>x</B>", 3000×x→"Xxxxxxxxxxxxxxxxx… | pass |
| Edit Animal (Rex) · `a_notes` | text | text set (5) | Nothing refused. Saved 🐍🦎→"🐍🦎", (spaces)→"", line1⏎line2→"line1\nline2", <b>x</b>→"<b>x</b>", 3000×x→"xxxxxxxxxxxxxxxxx… | pass |
| Edit Animal (Rex) · `a_acq` | date (YYYY-MM-DD) | date set (5) | Refused 2099-01-01, 1900-01-01 ("Acquired: Pick A Past Date"). Saved 12/26→"", 2026-02-30→"", 2026-12-20→"2026-12-20" | pass |
| Edit Animal (Rex) · `a_t_tNight_0` | number | number set (14) | Refused abc, 75g, ½, 99999999, 🐍, (spaces), 12/26, 1e3 ("Night Temp Min: Enter A Number; Night Temp: Enter Both Min And Max (Or Clear Both)"). Saved 1,5→[15,80], -3→[-3,80], 0→[0,80], 4⏎5→[45,80], 0x10→[16,80], 1 5→[15,80] | FAIL (1,5→[15,80], 0x10→[16,80], 1 5→[15,80]) |
| Log feed · `f_preyg` | number | number set (14) | Refused abc, 75g, ½, -3, 0, 99999999, 🐍, 12/26 ("Prey Weight: Enter A Number Above 0"). Saved 1,5→15, (spaces)→(not saved), 4⏎5→45, 0x10→16, 1e3→1000, 1 5→15 | FAIL (1,5→15, 0x10→16, 1e3→1000, 1 5→15) |
| Log feed · `f_prey` | text | text set (5) | Nothing refused. Saved 🐍🦎→"🐍🦎", (spaces)→(not saved), line1⏎line2→"Line1line2", <b>x</b>→"<b>x</B>", 3000×x→"Xxxxxxxxxxxxxxxxx… | pass |
| Log feed · `f_date` | date (YYYY-MM-DD) | date set (5) | Refused 2099-01-01, 1900-01-01 ("Date: Can't Be In The Future; Date: Pick A Real Date"). Saved 12/26→"2026-12-24", 2026-02-30→"2026-12-24", 2026-12-20→"2026-12-20" | pass |
| Log feed · `f_note` | text | text set (5) | Nothing refused. Saved 🐍🦎→"🐍🦎", (spaces)→(not saved), line1⏎line2→"line1\nline2", <b>x</b>→"<b>x</b>", 3000×x→"xxxxxxxxxxxxxxxxx… | pass |
| Log feed · `f_cnt` | number | number set (14) | Refused abc, 75g, ½, -3, 0, 99999999, 🐍, 12/26 ("How Many: Enter A Whole Number Above 0"). Saved 1,5→15, (spaces)→(not saved), 4⏎5→45, 0x10→16, 1e3→1000, 1 5→15 | FAIL (1,5→15, 0x10→16, 1e3→1000, 1 5→15) |
| Log weight · `f_g` | number | number set (14) | Refused abc, 75g, ½, -3, 0, 99999999, 🐍, (spaces), 12/26 ("Weight: Enter A Number Above 0; Weight: Enter A Number"). Saved 1,5→15, 4⏎5→45, 0x10→16, 1e3→1000, 1 5→15 | FAIL (1,5→15, 0x10→16, 1e3→1000, 1 5→15) |
| Log weight · `f_len` | number | number set (14) | Refused abc, 75g, ½, -3, 0, 99999999, 🐍, 12/26, 1e3 ("Length: Enter A Number Above 0.1"). Saved 1,5→15, (spaces)→(not saved), 4⏎5→45, 0x10→16, 1 5→15 | FAIL (1,5→15, 0x10→16, 1 5→15) |
| Log reading · `f_tf` | number | number set (14) | Refused abc, 75g, ½, 99999999, 🐍, (spaces), 12/26, 1e3 ("Temp: Enter A Number; Enter The Humidity, The Temperature, Or Both"). Saved 1,5→15, -3→-3, 0→0, 4⏎5→45, 0x10→16, 1 5→15 | FAIL (1,5→15, 0x10→16, 1 5→15) |
| Log reading · `f_rh` | number | number set (14) | Refused abc, 75g, ½, -3, 99999999, 🐍, (spaces), 12/26, 1e3 ("Humidity: Enter A Number; Enter The Humidity, The Temperature, Or Both"). Saved 1,5→15, 0→0, 4⏎5→45, 0x10→16, 1 5→15 | FAIL (1,5→15, 0x10→16, 1 5→15) |
| Log med · `f_dose` | number | number set (14) | Refused abc, 75g, ½, -3, 0, 99999999, 🐍, 12/26 ("Dose: Enter A Number Above 0.001"). Saved 1,5→15, (spaces)→(not saved), 4⏎5→45, 0x10→16, 1e3→1000, 1 5→15 | FAIL (1,5→15, 0x10→16, 1e3→1000, 1 5→15) |
| Log med · `f_days` | number | number set (14) | Refused abc, 75g, ½, -3, 0, 99999999, 🐍, 12/26, 1e3 ("Course: Enter A Whole Number Above 0"). Saved 1,5→15, (spaces)→(not saved), 4⏎5→45, 0x10→16, 1 5→15 | FAIL (1,5→15, 0x10→16, 1 5→15) |
| Log med · `f_what` | text | text set (5) | Refused (spaces) ("Medication: Enter Its Name"). Saved 🐍🦎→"🐍🦎", line1⏎line2→"line1line2", <b>x</b>→"<b>x</b>", 3000×x→"xxxxxxxxxxxxxxxxx… | pass |
| Log vet · `f_para` | text | text set (5) | Nothing refused. Saved 🐍🦎→"🐍🦎", (spaces)→(not saved), line1⏎line2→"Line1line2", <b>x</b>→"<b>x</B>", 3000×x→"Xxxxxxxxxxxxxxxxx… | pass |
| Purchase · `m_price` | number | number set (14) | Refused abc, 75g, ½, -3, 99999999, 🐍, (spaces), 12/26 ("Cost: Enter A Number"). Saved 1,5→15, 0→0, 4⏎5→45, 0x10→16, 1e3→1000, 1 5→15 | FAIL (1,5→15, 0x10→16, 1e3→1000, 1 5→15) |
| Purchase · `m_count` | number | number set (14) | Refused abc, 75g, ½, -3, 0, 99999999, 🐍, 12/26 ("How Many: Enter A Whole Number Above 0"). Saved 1,5→15, (spaces)→(not saved), 4⏎5→45, 0x10→16, 1e3→1000, 1 5→15 | FAIL (1,5→15, 0x10→16, 1e3→1000, 1 5→15) |
| Purchase · `m_what` | text | text set (5) | Refused (spaces) ("What: Enter What It Was"). Saved 🐍🦎→"🐍🦎", line1⏎line2→"Line1line2", <b>x</b>→"<b>x</B>", 3000×x→"Xxxxxxxxxxxxxxxxx… | pass |
| Purchase · `m_date` | date (YYYY-MM-DD) | date set (5) | Refused 2099-01-01, 1900-01-01 ("Date: Can't Be In The Future; Date: Pick A Real Date"). Saved 12/26→"2026-12-24", 2026-02-30→"2026-12-24", 2026-12-20→"2026-12-20" | pass |
| Sale · `m_fee` | number | number set (14) | Refused abc, 75g, ½, -3, 99999999, 🐍, 12/26 ("Fees: Enter A Number"). Saved 1,5→15, 0→(not saved), (spaces)→(not saved), 4⏎5→45, 0x10→16, 1e3→1000, 1 5→15 | FAIL (1,5→15, 0x10→16, 1e3→1000, 1 5→15) |
| Sale · `m_buyer` | text | text set (5) | Nothing refused. Saved 🐍🦎→"🐍🦎", (spaces)→(not saved), line1⏎line2→"line1line2", <b>x</b>→"<b>x</b>", 3000×x→"xxxxxxxxxxxxxxxxx… | pass |
| Sale · `m_track` | text | text set (5) | Nothing refused. Saved 🐍🦎→"🐍🦎", (spaces)→(not saved), line1⏎line2→"line1line2", <b>x</b>→"<b>x</b>", 3000×x→"xxxxxxxxxxxxxxxxx… | pass |
| Add Feeder Size · `z_name` | text | text set (5) | Refused (spaces) ("Name: Enter The Feeder Size"). Saved 🐍🦎→"🐍🦎", line1⏎line2→"Line1line2", <b>x</b>→"<b>x</B>", 3000×x→"Xxxxxxxxxxxxxxxxx… | pass |
| Add Feeder Size · `z_low` | number | number set (14) | Refused abc, 75g, ½, -3, 99999999, 🐍, 12/26 ("Warn At: Enter A Whole Number"). Saved 1,5→15, 0→0, (spaces)→null, 4⏎5→45, 0x10→16, 1e3→1000, 1 5→15 | FAIL (1,5→15, 0x10→16, 1e3→1000, 1 5→15) |
| Add Feeder Size · `z_qty` | number | number set (14) | Refused abc, 75g, ½, -3, 99999999, 🐍, 12/26 ("How Many: Enter A Whole Number"). Saved 1,5→15, 0→0, (spaces)→(not saved), 4⏎5→45, 0x10→16, 1e3→1000, 1 5→15 | FAIL (1,5→15, 0x10→16, 1e3→1000, 1 5→15) |
| Add Feeder Size · `z_grams` | number | number set (14) | Refused abc, 75g, ½, -3, 0, 99999999, 🐍, 12/26 ("Each Weighs: Enter A Number Above 0"). Saved 1,5→15, (spaces)→null, 4⏎5→45, 0x10→16, 1e3→1000, 1 5→15 | FAIL (1,5→15, 0x10→16, 1e3→1000, 1 5→15) |
| Bought (Freezer) · `z_qty` | number | number set (14) | Refused abc, 75g, ½, -3, 0, 99999999, 🐍, (spaces), 12/26 ("How Many: Enter A Whole Number Above 0; How Many: Enter A Number"). Saved 1,5→15, 4⏎5→45, 0x10→16, 1e3→1000, 1 5→15 | FAIL (1,5→15, 0x10→16, 1e3→1000, 1 5→15) |
| Bought (Freezer) · `z_price` | number | number set (14) | Refused abc, 75g, ½, -3, 99999999, 🐍, 12/26 ("Total Paid: Enter A Number"). Saved 1,5→15, 0→0, (spaces)→(not saved), 4⏎5→45, 0x10→16, 1e3→1000, 1 5→15 | FAIL (1,5→15, 0x10→16, 1e3→1000, 1 5→15) |
| Recount (Freezer) · `z_qty` | number | number set (14) | Refused abc, 75g, ½, -3, 99999999, 🐍, (spaces), 12/26 ("How Many: Enter A Whole Number; How Many: Enter A Number"). Saved 1,5→15, 0→0, 4⏎5→45, 0x10→16, 1e3→1000, 1 5→15 | FAIL (1,5→15, 0x10→16, 1e3→1000, 1 5→15) |
| Add Supply · `u_name` | text | text set (5) | Refused (spaces) ("Name: Enter The Supply"). Saved 🐍🦎→"🐍🦎", line1⏎line2→"Line1line2", <b>x</b>→"<b>x</B>", 3000×x→"Xxxxxxxxxxxxxxxxx… | pass |
| Add Supply · `u_exp` | date (YYYY-MM-DD) | date set (5) | Nothing refused. Saved 12/26→"", 2026-02-30→"", 2099-01-01→"2099-01-01", 1900-01-01→"1900-01-01", 2026-12-20→"2026-12-20" | pass |
| Edit Entry (u-lw) · `e_g` | number | number set (14) | Refused abc, 75g, ½, -3, 0, 99999999, 🐍, (spaces), 12/26 ("Weight: Enter A Number Above 0; Weight: Enter A Number"). Saved 1,5→15, 4⏎5→45, 0x10→16, 1e3→1000, 1 5→15 | FAIL (1,5→15, 0x10→16, 1e3→1000, 1 5→15) |
| Edit Entry (u-lw) · `e_date` | date (YYYY-MM-DD) | date set (5) | Refused 2099-01-01, 1900-01-01 ("Date: Can't Be In The Future; Date: Pick A Real Date"). Saved 12/26→"2026-12-24", 2026-02-30→"2026-12-24", 2026-12-20→"2026-12-20" | pass |
| Edit Entry (u-lf) · `e_preyg` | number | number set (14) | Refused abc, 75g, ½, -3, 0, 99999999, 🐍, 12/26 ("Prey Weight: Enter A Number Above 0"). Saved 1,5→15, (spaces)→(not saved), 4⏎5→45, 0x10→16, 1e3→1000, 1 5→15 | FAIL (1,5→15, 0x10→16, 1e3→1000, 1 5→15) |
| Edit Entry (u-ls) · `e_price` | number | number set (14) | Refused abc, 75g, ½, -3, 99999999, 🐍, (spaces), 12/26 ("Price: Enter A Number"). Saved 1,5→15, 0→0, 4⏎5→45, 0x10→16, 1e3→1000, 1 5→15 | FAIL (1,5→15, 0x10→16, 1e3→1000, 1 5→15) |
| Edit Entry (u-ls) · `e_count` | number | number set (14) | Refused abc, 75g, ½, -3, 0, 99999999, 🐍, 12/26 ("How Many: Enter A Whole Number Above 0"). Saved 1,5→15, (spaces)→(not saved), 4⏎5→45, 0x10→16, 1e3→1000, 1 5→15 | FAIL (1,5→15, 0x10→16, 1e3→1000, 1 5→15) |
| Edit Entry (u-ls) · `e_fee` | number | number set (14) | Refused abc, 75g, ½, -3, 99999999, 🐍, 12/26 ("Fees: Enter A Number"). Saved 1,5→15, 0→(not saved), (spaces)→(not saved), 4⏎5→45, 0x10→16, 1e3→1000, 1 5→15 | FAIL (1,5→15, 0x10→16, 1e3→1000, 1 5→15) |
| Edit Entry (u-lbuy) · `e_qty` | number | number set (14) | Refused abc, 75g, ½, -3, 0, 99999999, 🐍, (spaces), 12/26 ("How Many: Enter A Whole Number Above 0; How Many: Enter A Number"). Saved 1,5→15, 4⏎5→45, 0x10→16, 1e3→1000, 1 5→15 | FAIL (1,5→15, 0x10→16, 1e3→1000, 1 5→15) |
| Edit Entry (u-lm) · `e_dose` | number | number set (14) | Refused abc, 75g, ½, -3, 0, 99999999, 🐍, 12/26 ("Dose: Enter A Number Above 0.001"). Saved 1,5→15, (spaces)→(not saved), 4⏎5→45, 0x10→16, 1e3→1000, 1 5→15 | FAIL (1,5→15, 0x10→16, 1e3→1000, 1 5→15) |
| Edit Entry (u-lr) · `e_tf` | number | number set (14) | Refused abc, 75g, ½, 99999999, 🐍, 12/26, 1e3 ("Temp: Enter A Number"). Saved 1,5→15, -3→-3, 0→0, (spaces)→(not saved), 4⏎5→45, 0x10→16, 1 5→15 | FAIL (1,5→15, 0x10→16, 1 5→15) |
| Edit Entry (u-lr) · `e_rh` | number | number set (14) | Refused abc, 75g, ½, -3, 99999999, 🐍, 12/26, 1e3 ("Humidity: Enter A Number"). Saved 1,5→15, 0→0, (spaces)→(not saved), 4⏎5→45, 0x10→16, 1 5→15 | FAIL (1,5→15, 0x10→16, 1 5→15) |
| Edit Entry (u-lw) · `e_note` | text | text set (5) | Nothing refused. Saved 🐍🦎→"🐍🦎", (spaces)→(not saved), line1⏎line2→"line1\nline2", <b>x</b>→"<b>x</b>", 3000×x→"xxxxxxxxxxxxxxxxx… | pass |
| Add Bulb (UVB) · `b_mon` | number | number set (14) | Refused abc, 75g, ½, -3, 0, 99999999, 🐍, (spaces), 12/26, 1e3 ("Replace After: Enter A Whole Number Above 0; Replace After: Enter A Number"). Saved 1,5→"[{\"id\":\"b-my1o…, 4⏎5→"[{\"id\":\"b-my1o…, 0x10→"[{\"id\":\"b-my1o…, 1 5→"[{\"id\":\"b-my1o… | FAIL (1,5→"[{\"id\":\"b-my1ouao0\",\"kind\":\"uvb\",\"type\":\"t5\",\"…(136), 0x10→"[{\"id\":\"b-my1ouao0\",\"kind\":\"uvb\",\"type\":\"t5\",\"…(402), 1 5→"[{\"id\":\"b-my1ouao0\",\"kind\":\"uvb\",\"type\":\"t5\",\"…(535)) |
| Add Bulb (UVB) · `b_str` | text | text set (5) | Refused 3000×x ("Up To 4 Bulbs For One Animal"). Saved 🐍🦎→"🐍🦎", (spaces)→"🐍🦎", line1⏎line2→"🐍🦎", <b>x</b>→"🐍🦎" | pass |
| Start Brumation · `b_note` | text | text set (5) | Nothing refused. Saved 🐍🦎→"🐍🦎", (spaces)→(not saved), line1⏎line2→"line1\nline2", <b>x</b>→"<b>x</b>", 3000×x→"xxxxxxxxxxxxxxxxx… | pass |
| Vet Contact · `v_phone` | text | text set (5) | Refused 🐍🦎, <b>x</b>, 3000×x, abc ("Phone: Enter A Number"). Saved (spaces)→(not saved), line1⏎line2→{"name":"","phone"…, 3000×x→{"name":"","phone"… | pass |
| Vet Contact · `v_name` | text | text set (5) | Nothing refused. Saved 🐍🦎→{"name":"🐍🦎","ph…, (spaces)→{"name":"","phone":""}, line1⏎line2→{"name":"line1line…, <b>x</b>→{"name":"<b>x</b>"…, 3000×x→{"name":"xxxxxxxxx… | pass |
| For Sale · `fs_price` | number | number set (14) | Refused abc, 75g, ½, -3, 99999999, 🐍, 12/26 ("Price: Enter A Number"). Saved 1,5→15, 0→0, (spaces)→(not saved), 4⏎5→45, 0x10→16, 1e3→1000, 1 5→15 | FAIL (1,5→15, 0x10→16, 1e3→1000, 1 5→15) |
| For Sale · `fs_note` | text | text set (5) | Nothing refused. Saved 🐍🦎→"🐍🦎", (spaces)→(not saved), line1⏎line2→"line1line2", <b>x</b>→"<b>x</b>", 3000×x→"xxxxxxxxxxxxxxxxx… | pass |
| Add Culture · `cf_restart` | number | number set (14) | Refused abc, 75g, ½, -3, 0, 99999999, 🐍, (spaces), 12/26, 4⏎5, 0x10, 1e3, 1 5 ("Restart Every: Enter A Whole Number Above 0; Fruit Flies Is Already On The List: Give This One Another Name (Fruit Flies #2)"). Saved 1,5→{"name":"Fruit Fli… | FAIL (1,5→{"name":"Fruit Flies","restart":15,"care":null}) |
| Add Culture · `cf_care` | number | number set (14) | Refused abc, 75g, ½, -3, 0, 99999999, 🐍, (spaces), 12/26, 4⏎5, 0x10, 1e3, 1 5 ("Feed / Water Every: Enter A Whole Number Above 0; Fruit Flies Is Already On The List: Give This One Another Name (Fruit Flies #2)"). Saved 1,5→{"name":"Fruit Fli… | FAIL (1,5→{"name":"Fruit Flies","restart":14,"care":15}) |
| Add Culture · `cf_name` | text | text set (5) | Nothing refused. Saved 🐍🦎→{"name":"🐍🦎","re…, (spaces)→{"name":"Fruit Fli…, line1⏎line2→{"name":"Line1line…, <b>x</b>→{"name":"<b>x</B>"…, 3000×x→{"name":"Xxxxxxxxx… | pass |
| Log Clutch · `b_count` | number | number set (14) | Refused abc, 75g, ½, -3, 0, 99999999, 🐍, (spaces), 12/26, 1e3 ("Eggs Laid: Enter A Whole Number; Eggs Laid: Enter How Many (1 Or More)"). Saved 1,5→15, 4⏎5→45, 0x10→16, 1 5→15 | FAIL (1,5→15, 0x10→16, 1 5→15) |
| Log Clutch · `b_incf` | number | number set (14) | Refused abc, 75g, 1,5, ½, -3, 0, 99999999, 🐍, 12/26, 4⏎5, 0x10, 1e3, 1 5 ("Incubator Temp: Enter °F Between 50 And 110"). Saved (spaces)→(not saved) | pass |
| Log Clutch · `b_incrh` | number | number set (14) | Refused abc, 75g, ½, -3, 99999999, 🐍, 12/26, 1e3 ("Incubator Humidity: Enter A Percent From 0 To 100"). Saved 1,5→15, 0→0, (spaces)→(not saved), 4⏎5→45, 0x10→16, 1 5→15 | FAIL (1,5→15, 0x10→16, 1 5→15) |
| Log Clutch · `b_good` | number | number set (14) | Refused abc, 75g, 1,5, ½, -3, 99999999, 🐍, 12/26, 4⏎5, 0x10, 1e3, 1 5 ("Good: Enter A Whole Number; Good And Slugs: 15 Is More Than The 2 Eggs Laid"). Saved 0→0, (spaces)→(not saved) | pass |

**Pickers (chips and selects), no junk possible:**
- Life Stage, Type, Feeding, Sex, Feeding Days, What Happened, Shed quality, Fecal Test, Dusting, Food picks, Day / Night, Category, Carrier, Arrived;
- the bulb type and kind, Freezer Feeder, Feeder, Care item and animal pickers;
- Settings: Maintenance Days and Move Due Dates, Feeding Day, After A Refusal, Daily Reminder hour;
- Archive As. Each saves only its own values.
- Settings' one number box, Paid Every (`s_payevery`), uses `numIn`, so finding 2 applies to it. Payday is a date box.
- The Search box only filters.

### Table 2: the Reptiles dashboard card (step 1; out/c4-card.txt)

| Form · box | Stores | Junk tried | Result | Pass / Fail |
|---|---|---|---|---|
| Edit Animal · Feeds Every (Days) `ed_feedDays` | whole number 1–3650 | number set | Refused letters, 75g, 1,5, ½, -3, 0, huge, emoji, 12/26, 0x10, 1e3, 1 5 ("⚠️ Feeds Every (Days) Must Be A Whole Number" / "Must Be 1 To 3,650" / "Can't Be Negative"); spaces clear it | pass |
| Edit Animal · Prey Target Min / Max `ed_pmin` `ed_pmax` | [min, max] % | number set | 1,5 → 1.5; 0 → 0; the rest refused, naming the box | pass |
| Edit Animal · Day / Night Temp and RH Min / Max `ed_t_*` | [min, max] | number set | 1,5 → 1.5; 0 → 0; refusals name the box and the limit | pass |
| Edit Animal · Lights On / Off `ed_t_dayStart` `ed_t_dayEnd` | hour 0–23 | number set | 0 → 0; the rest refused ("Lights On Must Be A Whole Number") | pass |
| Edit Animal · care Every `ed_care_*` | whole days | number set | 0 → 0 (off); the rest refused, naming the box | pass |
| Edit Animal · gear Every `ed_gevery_*` | whole days | number set | 0 → 0; blank → 182 on a UVB row (documented); the rest refused | pass (finding 6 for kind) |
| Edit Animal · Quarantine Days `ed_qDays` | whole days | number set | refused, naming the box; blank clears it | pass |
| Edit Animal · Paid `ed_price` | money | number set | 1,5 → $1.50; 0 → 0; the rest refused | pass |
| Edit Animal · Acquired `ed_acquired` (and Quarantine Since, gear Last) | date | date set | future refused; impossible dates arrive "" | pass (finding 6 for old text) |
| Edit Animal · Name, Species, Sex, Prey, Day / Night Temps, Humidity, Enclosure, Morph, Hets, Lineage, Source, Enclosure Type / Size, Notes | text | text set, "88-90°F warm hide", "55-65%" | saved as typed (name capitalized; a name with no letter or number refused) | pass |
| Weigh `wq` | grams | number set | 1,5 → 1.5; the rest refused ("⚠️ Weight Must Be A Number" / "More Than 0" / "0 To 1,000,000"); a jump of 50% or more asks once | pass |
| Log form · Prey / Body Weight `fg` | grams | number set | 1,5 → 1.5; the rest refused | pass |
| Log form · Course Length `fdays`, How Many `fcount` | whole number | number set | refused, naming the box | pass |
| Log form · Date `fdate` | date | date set | future and impossible refused ("⚠️ Pick A Date", "That Date Is In The Future") | pass |
| Log form · Prey `fprey`, Note `fnote`, What `fwhat` | text | text set | saved as typed; a Note with only spaces refused ("Type The Note First") | pass |
| Freezer · How Many `fzqty` | whole number | number set | refused, naming the box; Recount 0 → 0 | pass |
| Freezer · Total Paid `fzprice` | money | number set | 1,5 → $1.50; the rest refused | pass |
| Freezer · Date `fzdate` | date | date set | future refused | pass |
| Supplies · On Hand / Low At `sup_qty` `sup_low` | amount | number set | 1,5 → 1.5; the rest refused | pass |
| Supplies · Expires `sup_expires` | date | date set | impossible arrive "" | pass (finding 7 for old text) |
| Purchase / Sale (shared money forms) | money, count | not re-run here | the shared `readNum` (finding 2 compares it) | not run in part C |

### Table 3: Import A Spreadsheet, Hand Over Records, the Pet Sitter Sheet, the Home Assistant script copy

| Where · box or column | Stores | Junk tried | Result | Pass / Fail |
|---|---|---|---|---|
| Import (animals) · Name | text | "   ", "🐍" | blank row skipped and named ("Row 5: No Name"); "🐍" added | pass |
| Import (animals) · Sex | Male / Female | "F", "1.0", "Female (probed)", "unknown" | Female, Male, Female; "unknown" left blank | pass |
| Import (animals) · Hatched / Acquired | date | "2024", "Spring 2024", "12/26", "2026-02-30", "2099-01-01", "26/12/2025" | read where it's a date; "Spring 2024", "2024", "2099-01-01" dropped silently (Acquired becomes today) | FAIL (finding 12) |
| Import (animals) · Temp / Humidity columns | nothing | "88-90°F warm hide", "55-65%" | listed under "Columns Read", stored nowhere | FAIL (finding 12) |
| Import (animals) · Feeds Every column | nothing | "7", "every 10 days" | listed under "Not Used" (said plainly) | pass |
| Import (log) · Weight | grams | 1,5, 75g, ½, -3, 0, huge, emoji, spaces, 1,500 | 1,5 → 1.5, 75g → 75; "1,500" → 1.5 here (the same file has "1,5", so it reads as decimal commas); the others become Notes, no row named | FAIL (finding 12) |
| Import (log) · Date | date | 12/26, 2026-12-10T10:00, Dec 11 2026 | "12/26" named ("Date Not Read"); the others read | pass |
| Import (log) · Prey Weight | grams | "40,5", "1 lb" | 40.5; "1 lb" → 1 g (unit ignored) | FAIL (finding 12) |
| Import (log) · Shed | quality | "in sections", "stuck" | sections → Complete; stuck → Stuck | FAIL (finding 4) |
| Import (sensor) · Temperature / Humidity | °F / % | "88-90°F warm hide", "55-65%", "85,5", 150 %, emoji, 999 | range → middle (89 / 60), 85.5, 150 % dropped, emoji and 999 rows named | pass |
| Import (sensor) · Readings For `im_animal` | pick | n/a | picker only | pass |
| Hand Over Records (file in) · animal fields | as the seller's phone writes | the old shapes | care / prey % as strings, Feeds Every text, Hatched "2024", text targets dropped; Day Temps / Humidity never in the file | FAIL (finding 13) |
| Hand Over Records · entries | log | dates "2026-12-18T10:00:00", "12/18/2026", "", "2026-02-30" | left out without a word | FAIL (finding 13) |
| Pet Sitter Sheet · Your / Backup / Vet Name `st_on` `st_bn` `st_vn` | text ≤ 80 | text set | saved as typed (escaped) | pass |
| Pet Sitter Sheet · phones `st_op` `st_bp` `st_vp` | text ≤ 40 | "abc", "call me", "555⏎0100" | saved as typed; the Vet contact sheet refuses the same value | FAIL (finding 16) |
| Pet Sitter Sheet · Notes `st_notes` | text ≤ 2000 | line breaks | kept (two blank lines become one) | pass |
| Pet Sitter Sheet · per-animal note `st_in_<id>` | text ≤ 600 | 700 × "x" | cut to 600 | pass |
| Pet Sitter Sheet · Leave / Back `st_from` `st_to` | date | 12/26, 2026-02-30, a 120-day trip | impossible arrive ""; 120 days: contradictory hint | FAIL (finding 16, POLISH) |
| Vet contact (Details → 🏥) · Phone `v_phone`, Name `v_name` | text | text set, "abc" | a phone with no digit refused ("Phone: Enter A Number"); names as typed | pass |
| Settings · Payday `s_pay` | date | old "12/19/2026" | box empty; saving as shown refused ("Payday: Pick A Date"); the stored text stays | FAIL (finding 8) |
| HA script copy `reptilelogic.log` · grams / price / count / qty / date | numbers, date | "75g", "1,5", "½", "-3", "$100", "a few", "10 bags", "12/26" | ok with null / 0 / -3; date stored as given | FAIL (finding 15) |
| HA script copy `reptilelogic.update` · changes | any | feedDays -3, "every 10 days", sex "F", tgt "84-88" | stored as given | FAIL (finding 15) |

### Table 4: old data (step 2) and saving an old record (step 3), both apps

The step 2 columns say whether the old value is read. The step 3 columns say what an Edit screen saved with no changes does to it. "Lost" means the value the person typed is gone after that save.

| Field · old shape (where it came from) | Corkbark reads it | Card reads it | Corkbark Edit, no change | Card Edit, no change | Pass / Fail |
|---|---|---|---|---|---|
| sex "male" / "female" (card v1 typed) | shown as typed | shown | **lost** ("") | kept | FAIL (3) |
| sex "F" (HA chat) | shown "F" | shown | **lost** | kept | FAIL (3) |
| acquired "Spring 2024" (card v1 text box) | shown as typed | shown | **lost** | **lost** | FAIL (3, 6) |
| acquired "10/15/2026" | shown as typed; never-fed animal never due | same | **lost** | refused first (Quarantine) | FAIL (3, 8) |
| acquired "2026-12-01T09:00:00" | shown as typed | shown | **lost** | **lost** | FAIL (3, 6) |
| hatched "2024" | not shown | n/a | **lost** | n/a | FAIL (3) |
| stage "Adult" (text) | not read (no Life Stage) | n/a | **lost** | n/a | FAIL (3) |
| feedDays "7" (string) | 7 | 7 | 7 | 7 | pass |
| feedDays "every 10 days" / "10-14" | Every 7 Days | not read | **replaced by 7** | refused | FAIL (3, 8) |
| feedDays 0 (card v1: "every 7") | Every 7 Days | Every 7 | written as 7 | kept | pass (card v1 meant 7) |
| preyPct ["10","15"] (strings) | 10–15% | 10–15% | numbers | numbers | pass |
| preyPct "10-15%" (text) | not read | dropped | **lost** | kept | FAIL (3, 8) |
| tgt.tDay "84-88" (text) | not read | not read | **lost** (null) | n/a (refused) | FAIL (3, 8) |
| tgt rhDay ["60","80"], tNight [72,"76"] | read | read | numbers | n/a | pass |
| tgt.dayStart "7", dayEnd "19" | not used by Corkbark | read | kept | kept | pass |
| tempDay / tempNight / humidity text ("88-90°F warm hide", "55-65%") | **not shown anywhere** | shown | kept | kept | FAIL (9) |
| lineage, encType, encSize, price "150" | **not shown** | shown | kept | kept | FAIL (9) |
| care {"mist":"2"} (strings) | Every 2 Days | Every 2d | numbers | kept | pass (Hand Over: finding 13) |
| careOwn every "14" | Every 14 Days | n/a | number | care key dropped, careOwn kept, so still Every 14 | pass |
| qSince "12/01/2026", qDays "60 days" | garbled "Since , 12/0 (60 days Days)" | n/a | refused, then **lost** | refused | FAIL (8, 11) |
| gear {kind: "heat"/"uvb"/"other", every: null} (card) | shown, every null → not tracked | shown | **kind lost**; `last` = today invented | row 1 with no kind → uvb | FAIL (3, 6) |
| gear {name, every: "365", last} (older Corkbark) | Every 365 Days | shown | number | gets kind "uvb" | FAIL (6) |
| freezerItem of a deleted feeder | blank Feeder row | blank | cleared | cleared | pass (POLISH) |
| id missing (HA chat add) | works (stand-in id) | works | still no id | n/a | pass on the phone (the link skips records with no id, `sync.js:61`) |
| id 42 (number), animalId 42 on entries | matched | n/a | kept | n/a | pass |
| `v` / `updated` missing | fine | fine | added | added | pass |
| log date "12/20/2026", "Dec 21, 2026" | "No Date", off the chart, Vet Sheet "Not Weighed Yet" | shown by summary | **moved to today** | n/a | FAIL (4, 8) |
| log date "2026-12-18T10:00:00" / "" on a feed | **app doesn't start** | "No Feeds Logged" | n/a | n/a | FAIL (1) |
| log grams "1500", preyG "40", doseMl "0.2", qty "10", price "100", count "2" (strings) | read | read | numbers | n/a | pass |
| log grams "52g" | no number | no number | refused, box empty | n/a | FAIL (8, 11) |
| log rh "60%" | dropped | n/a | refused | n/a | FAIL (8, 11) |
| log count null, fee null | fine | fine | removed (same meaning) | n/a | pass |
| shed quality "sections" (the card's "In Sections") | "Not Noted" (Overview, Vet Sheet) | "Sections" | **becomes "clean"** | n/a | FAIL (4) |
| shed quality "retained" | Retained | Retained | kept (has a chip) | n/a | pass |
| freezer low "2", grams "40" (strings) | read | read | numbers | n/a | pass |
| freezer grams "30g" | not read | n/a | **lost** (null) | n/a | FAIL (7) |
| supply expires "06/2027" | not shown | not shown | **lost** | **lost** (same code) | FAIL (7) |
| settings payday "12/19/2026" | not read | n/a | box empty, refused | n/a | FAIL (8) |
| settings maint days ["1","5"], feedDay "6" (strings) | read | n/a | n/a | n/a | pass |
| Restore of all the above | entries with other date shapes **dropped**; Acquired / Hatched text **cleared** | n/a | n/a | n/a | FAIL (5) |

Release blockers:
1. BROKEN: a feed or refusal with a date in another shape stops Corkbark from starting (finding 1).
2. DATA: a decimal comma is read as a bigger number in every Corkbark number box ("0,05" mL → 5 mL), with no question (finding 2).
3. DATA: Edit Animal saved without changes loses sex, dates, stage, feeding text, prey %, text targets and gear kind, and makes up gear dates (finding 3).
4. DATA: Edit Entry saved without changes moves other-shape dates to today and turns "In Sections" sheds into Complete (finding 4).
5. DATA: Restore drops entries with other date shapes and clears text Acquired / Hatched (finding 5).
6. DATA: the dashboard card's Edit saved without changes clears text Acquired and rewrites gear kind (finding 6).
