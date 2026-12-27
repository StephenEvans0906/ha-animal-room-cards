Report for D9 part L
Commit tested: 57c100f

Part L covers D9 steps 1, 2 and 3 for Leaflitter (`apps/isopod`) and the Isopod Grove card on the dashboard
(`cards/isopod-room-card.js`, the same card code). That includes the Buyer Book, room readings, Pet Sitter notes, settings,
and the JS copies of Home Assistant's `script.isopod_log` / `script.isopod_add` (`IsopodLogic.isoLog`,
`IsoScripts.isopodAdd`). Steps 4 and 5 (first release, two phones) belong to another part.

**How it ran.** Everything ran in jsdom.
- The app ran through `test/iso-boot.js`. Old data went in as the phone files an older build leaves (`fishroom/<list>.json`).
- The dashboard ran on test1201's mount: the card on Home Assistant's lists, run by the scripts' JS copies.
- Every form was driven through its real boxes and buttons, with the D9 junk list: `abc`, `75g`, `1,5`, `½`, `-5`, `0`,
  `999999999`, `🐛`, three spaces, `12/26`, and a pasted `10⏎20`. Some forms also got `1.5`, `$12` and `1,250`.
- After each value was saved, every screen was scanned for NaN / undefined / null / `[object Object]`: the five tabs, the
  colony popup, the Edit boxes, the due schedule, the reminders plan, the widget payload, the three CSVs, and a backup round
  trip.
- Old shapes come from the HA script copies in `docs/playbook/backups` (2026-12-23) and from the first dashboard card
  (2c1e5e3, which had no ids and saved "Dec 7" Added dates). I also tried what the HA chat writes: text counts, US and
  slash dates, text ranges, `every: null`, and supplies such as "2 bags".

**What I couldn't run.**
- Playwright and Chromium aren't installed, so there's no real WebView.
- A pasted line break in a one-line box was checked only the way jsdom handles it: `<input>` drops the break, so `10⏎20`
  arrives as `1020`, and the table says so. What Android's WebView does on a paste (drop the break or turn it into a
  space) wasn't checked.
- Date boxes (`type="date"`) can't hold junk, in jsdom or on a phone. They are listed as pick-only.
- The live HA scripts aren't in the repo. The voice findings come from their JS copies, which test258 keeps in step.

**Baseline.** The 35 Leaflitter tests (test250–259, 950–959, 1201, 2700–2704, 3000–3008) all pass on 57c100f:
`out/baseline-isopod-tests.txt`.

**Repro scripts.** All of them run as `REPO=<checkout> node /root/w/d9L/repro/<file>.js`, from any directory. Their
output is in `/root/w/d9L/out/`.
- `d9L-fields.js`: the UI field matrix, 500 tries.
- `d9L-more.js`: Arrived, the guide targets, $0 entries, the tools, a sale's DOA, the Available List and the waitlist.
- `d9L-voice.js`: the HA scripts.
- `d9L-lines.js` and `d9L-junkbin.js`: the owner's line rule.
- `d9L-old.js`, `d9L-dash-old.js`, `d9L-editentry.js` and `d9L-supply.js`: steps 2 and 3.
- `d9L-restore.js`: the dashboard backup restored into the app.
- `d9L-count0.js`: a count of 0.
- `d9L-sitter.js`: the Pet Sitter Sheet, and the yearless "Dec 7" Added.

**Clean areas.**
- **The owner's rule held everywhere I tried.** I tried 33 kinds of junk around another species' name ("Orange Dairy
  Cow", "Cubaris", "ZEBRA", "Zebras", "Zebra 🐛", "Dairy Cow⏎Zebra", "Restock Zebra", "Starter Culture (Zebra)", "Dairy Cow
  F2" / "Line B" into a bin with no Generation, a Cyrillic "Dаiry Cow", a zero-width space, "Dairy-Cow-Orange", "Dairy Cow,
  Orange"). They went through:
  - Purchase into a guide-linked bin and into a bin the guide can't place;
  - the voice script's `what`;
  - Split → New Bin name;
  - Edit Bin → Line / Generation;
  - bins whose names have no letters (🐛, ½, 0, 1,5).

  Every one was refused, with a toast that names the bins and the fix ("Pick ➕ New Bin Under Bin").
  - Only Whats that name no species got in ("12/26", "-5", "½", "🐛"), and they didn't mix anything.
  - **No two lines or species mixed on any path.** (`out/d9L-lines.txt`, `out/d9L-junkbin.txt`)
- **Edit → Save of old records (step 3).** I opened all 26 old bin shapes in Edit Bin, on the app and on the dashboard.
  - Save with no change says "No Changes" and changes nothing.
  - Save with Notes changed keeps every other field exactly as typed: "40 adults", "10 adults", "25 each", "Dec 7",
    "12/01/2026", `every` with "14 days", `tgt` as strings, `quarantine {since:"Dec 1"}`, "line a" / "f2", `keepMin`.
  - Nothing typed was rewritten into another form. (`out/d9L-old.txt` SAVE lines, `out/d9L-dash-old.txt`)
  - The exceptions are Supplies (finding 5) and Edit Entry's Price box (finding 7).
- **Downstream (step 1).** For every UI value the forms accepted, the scan found no NaN, undefined or broken screen in
  the tabs, the popup, Today, the due schedule, the reminders, the widget, the CSVs or the backup (0 DOWNSTREAM lines in
  `out/d9L-fields.txt`).
- **Refusals that name the field and the fix.** These forms refuse junk in a toast that says the field and what to type:
  - Add Species (Starter Size / Price);
  - Edit Bin: Count, Added, Starter Size / Price, Quarantine Days, the four schedules, Temp Low / High;
  - the Log form: Count Update, Treatment Days, Split, Selected, Loss;
  - Purchase and Sale: Price, How Many, Fees;
  - Supplies: On Hand, Low At;
  - Arrived: Alive, DOA;
  - Room Temperature and Humidity;
  - Add Several Bins and Split Into New Bins.
- **Pet Sitter Sheet.** Contacts and notes are free text. They are capped as their boxes say, kept through save, shown on
  the sheet and kept by the backup. (`out/d9L-sitter.txt`)
- **Importer.** Leaflitter has no CSV importer. The importer row of D9 doesn't apply here. Restore From A Backup is the
  only way data comes in (finding 1).

## Release blockers

### 1. DATA: restoring the dashboard's Full Backup drops older colonies, their log lines and their prices
- **Repro:** `node repro/d9L-restore.js` (`out/d9L-restore.txt`).
- **Steps:**
  1. Home Assistant holds what older builds wrote:
     - a bin from the first dashboard card, which has no `id`;
     - the first scripts' summary-only log lines ("Dec 7 · Dairy Cow · Added · ~about 40");
     - a sale saved by the old `isopod_log` with price `"1,250.50"` (it stripped the $ and kept the comma);
     - a weekly record.

     The dashboard card draws all of it. Its Money shows In $1,250.50.
  2. On the dashboard, ⬇️ Export → Full Backup. The file has 2 bins and 5 log entries.
  3. In Leaflitter, More → Restore From A Backup with that file. The app's own `readBackup` takes this format.
- **Expected:** both colonies, every log line and the $1,250.50 come back. Anything that can't be restored is named.
- **Actual:**
  - The sheet says "It has 1 colony, 2 log entries, 0 supplies (4 damaged records left out)", and the toast says
    "✅ Restored: 1 Colony, 2 Log Entries".
  - The Dairy Cow colony is gone. Its Sold entry is still there, but its price was deleted: the entry reads `{"qty":"10",
    "buyer":"Kim"}` with no price. Money In drops from $1,250.50 to $0, and the sale moves to Need A Look.
  - The two summary-only lines and the weekly record are gone too.
  - None of these records is damaged.
- **The same rules hit the app's own backup** when the phone holds such records. They reach the phone through the owner's
  sync, or they are Leaflitter supplies with no id. The card never gives a supply an id when it saves one
  (`out/d9L-supply.txt`, "Coco Fiber"). The phone backup itself keeps them (`out/d9L-old.txt` HEALTH lines: 26 bins
  saved, 25 read back).
  - Also dropped: a log entry dated "12/12/2026", and an entry with no id.
  - Also deleted: the prices "$1,250.50" and "12.99 each", which the card itself reads (the first as $1,250.50).
- **Where:**
  - `app/www/store.js:127`: a record with no id is skipped.
  - `app/www/store.js:133`: a log entry without a YYYY-MM-DD date is skipped. Week records have none.
  - `app/www/store.js:169`: `cleanRecord` deletes any price `Number()` can't read. That includes "1,250.50", while the
    card reads it with `replace(/[$,]/g, "")` at `cards/isopod-room-card.js:1023`.
  - Leaflitter hands its lists to Siphon's `FishStore.parseBackup` at `apps/isopod/src/isoapp.js:212`.
  - The dashboard writes the file at `cards/isopod-room-card.js:1514`.

Release blockers: 1 (finding 1 above).

## Findings, worst first

### 2. BROKEN: Log Something → Count Update → 0 doesn't set the count to 0
- **Repro:** `node repro/d9L-count0.js` (`out/d9L-count0.txt`).
- **Steps:**
  1. Open a colony that counts 40.
  2. Pick Log Something → Count Update, type `0` and tap Log.
- **Expected:** "Count Now 0", and the entry keeps its 0.
- **Actual:**
  - The toast says "✅ Logged: … Count Update · Count Now 40". The tile still says About 40.
  - The entry is saved with no number at all.
  - Edit Bin → Count 0 and the voice script do set the bin to 0, but their entries also keep no number. The
    script treats 0 as empty (`app/www/isopodlogic.js:208`), so the 0 the person typed exists nowhere in the log.
- **Where:** `cards/isopod-room-card.js:1839-1845` passes the number 0 as `quantity`. Line 1859 sends it, and `isoLog`'s
  `typed()` drops it.

### 3. BROKEN: a comma in the wrong place in a count, a price or a number of animals is read as a bigger number, with no word
- **Repro:** `node repro/d9L-fields.js`, the Count lines; `repro/d9L-more.js`, Cull Or Sell Out → Price, Sale DOA and the
  Buyer Book; `repro/d9L-voice.js`.
- **Actual:**
  - **Counts.** `1,5` saved as 15, with "Count Now 15", from Add Species, Edit Bin → Count, Log → Count Update, Add Several
    Bins, `isopod_add` and `isopod_log`. A whole-number count can't be 1.5, and the shared number rule refuses "7,2" for
    whole numbers.
  - **Cull Or Sell Out → Price.** `1,5` saves a $15 sale. The Sale form reads the same `1,5` as $1.50
    (`out/d9L-more.txt`).
  - **Buyer Book.** `1,5` becomes 15 wanted. Arrived Dead `1,5` becomes 15, then is refused with "Only 10 Were In This
    Sale".
- **Expected:** the shared rule (`readNum`, `cards/shared.js:108`): "1,500" is fine, and "1,5" is refused for a count, or
  read as 1.50 for money, as the Sale form does.
- **Where:**
  - `app/www/isopodlogic.js:25`: `countParse` removes every comma.
  - `apps/isopod/src/isobreed.js:228`: Cull price `replace(/[$,\s]/g, "")`.
  - `apps/isopod/src/isosell.js:331`: the waitlist count.
  - `apps/isopod/src/isosell.js:362`: Arrived Dead.

### 4. BROKEN: the Available List takes junk silently and posts something else
- **Repro:** `node repro/d9L-more.js`, the "Available List" lines.
- **Steps:**
  1. Tools → Available List.
  2. For Zebra, type into Price $, Starter Size or Ready.
  3. Tap 📋 Copy.
- **Actual:** the list is copied ("✅ Copied The Available List … Prices Kept For Next Time") in every case, and no toast
  ever names a field.
  - **Price.** `$12`, `1,250`, `1,5` and `-5` all post as "Ask". `999999999` posts as "$999,999,999" and is kept for next
    time.
  - **Starter Size.** `abc`, `1,5`, `-5`, `0` and `$12` quietly become "10 ct". `1.5` becomes "2 ct". `999999999` posts
    "999,999,999 ct".
  - **Ready.** `abc`, `-5` and `1,5` quietly drop the Zebra line from the post.
- **Expected:** the shared rules (money 0 to 1,000,000; whole counts), with a refusal that names the line and the box.
  This text goes to buyers.
- **Where:** `apps/isopod/src/isosell.js:191-192` (`rowsNow`: `+t.price`, `Math.round(+t.size)`, fallbacks with no
  message).

### 5. DATA: Supplies with a text On Hand (older or HA-chat data) show 0, and a tap or a save throws away what was typed
- **Repro:** `node repro/d9L-supply.js` (`out/d9L-supply.txt`).
- **Steps:** a supply saved as `{qty: "2 bags", low: "1", expires: "Jan 2027"}`, the way the HA chat writes it.
- **Actual:**
  - The row says "Leaf Litter 0", with no Low badge.
  - − Used says "⚠️ Leaf Litter Is Already At 0".
  - + Bought saves `qty: 1`, so "2 bags" is replaced. Undo is offered in the toast only.
  - Edit with only the Note changed is refused ("On Hand Must Be A Number", fine). The Expires box is blank, though,
    because a date box can't show "Jan 2027". Fixing On Hand to 2 and saving deletes `expires: "Jan 2027"`.
  - "3" as a string reads fine.
- **Expected:** read the number out of "2 bags" (2, unit "bags"), or show the text and say why the buttons can't count it.
  A save must not delete an Expires it couldn't show.
- **Where:**
  - `cards/isopod-room-card.js:1550` (and the shopping list, 1562): `+d.qty || 0`.
  - `cards/isopod-room-card.js:1614-1617`: `_supStep`.
  - `cards/isopod-room-card.js:1580, 1593, 1601`: the date box, and `set("expires", g("su_exp"))`.

### 6. BROKEN: the voice scripts (`script.isopod_log`, `script.isopod_add`) take any price, fee or quantity, and Money counts junk as real
- **Repro:** `node repro/d9L-voice.js` (`out/d9L-voice.txt`). It goes through the JS copies. The live HA scripts change
  only through the Code HA session.
- **Actual:** every junk value was accepted ("ok"), and the card then reads it as follows.
  - **Sold price.** `abc`, `75g`, `½`, `12/26` and "25 each" each count as a $0 sale in Money In, not under Need A Look.
    `-5` shows In −$5. `999999999` shows In $999,999,999. `1,5` shows $15.
  - **Fee.** `-5` gives a fee of −$5, which raises Net. `999999999` is taken as is.
  - **Bought price.** `-5` shows Spent −$5.
  - **Count Update quantity.** `999999999` sets the count to 999,999,999; the app's own form caps it at 100,000. `-5`,
    `abc` and `12/26` are saved as text counts, so the colony shows Not Counted.
  - **Sold and Loss quantity.** `999999999` takes the bin to 0 with no warning; the form says "Only 40 … In The Bin".
  - **Treatment days.** Any text, or 999,999,999, is taken.
  - **Date.** `12/26`, `abc` and `-5` are logged as today without a word.
  - **`isopod_add`.** starterPrice "1,500", "1,250.50", "25 each" and "-5" are saved as text that Money never counts.
- **Expected:** the scripts refuse what the forms refuse, with an error that names the field. At the least, the card
  should treat a price it can't read as "Need A Look", not $0, and never count a negative.
- **Where:**
  - `app/www/isopodlogic.js:209-212`: price, quantity and fee are taken as typed; a date that isn't YYYY-MM-DD becomes
    today.
  - `apps/isopod/src/isoscripts.js:54`: `num()` keeps text.
  - `cards/isopod-room-card.js:1023`: `+… || 0` turns unreadable text into $0.

### 7. BROKEN: old text prices make Edit Entry show "NaN", and the popup shows "$0"
- **Repro:** `node repro/d9L-editentry.js` (`out/d9L-editentry.txt`); `node repro/d9L-old.js`, the POPUP lines.
- **Actual:**
  - **Edit Entry.** On the old Sold with price `"1,250.50"` (or the Bought with "12.99 each"), the Price box says
    `NaN`. Saving with only the Note changed keeps the stored price, but the saved line drops it ("Sold 10 · → Kim ·
    checked in D9"). Clearing the NaN box would delete the price.
  - **Popup Details.** A bin from `isopod_add` with `starterPrice: "25 each"` shows "Starter Price $0", and Money has no
    starter culture for it.
- **Where:**
  - `cards/shared.js:1596`: `(+d[k]).toFixed(2)`.
  - `cards/isopod-room-card.js:2056`: `fmtMoney(d.starterPrice)`.
  - `cards/isopod-room-card.js:1080`: `+d.starterPrice`.

### 8. BROKEN: old counts that a person typed as a number aren't read as one (D9: "report every field where old text should be read as a number")
- **Repro:** `node repro/d9L-old.js` (`out/d9L-old.txt`, BIN lines); `node repro/d9L-dash-old.js` (the same on the
  dashboard).
- **Actual:**
  - These show "Not Counted", so they are left out of the Available List, totals and counts:
    - "40 adults": this is what `isopod_add` saved as typed; the first dashboard card read it as 40;
    - "40ish";
    - "20-30 adults";
    - "1 500".
  - "approx. 40", "about 40", "50+", "~1.5K" and "40" as a string are read correctly.
  - The colony itself falls back plainly: the tile and the Edit box keep the text.
- **Expected:** a number or range followed by a word (adults, isopods, ish), and a space as a thousands separator, are
  read as their number, and the word stays in the count's note.
- **Where:** `app/www/isopodlogic.js:21-31` (`countParse`). `script.isopod_log` reads counts the same way.

### 9. BROKEN: old dates in other formats aren't read, so tended colonies show as due
- **Repro:** `node repro/d9L-old.js` (BIN Dates US / Dates Slash; First Card); `node repro/d9L-sitter.js` (Added "Dec 7").
- **Actual:**
  - **Care dates.** `last_care` "12/20/2026" and "2026/12/20", and `protein` "2026-12-7", read as never done. The tile,
    Today, the due schedule and the reminders say Due or Overdue for a colony tended four days ago. "Dec 1, 2026" and
    "December 15" are read.
  - **Added.** "12/01/2026", "2026/12/01" and the yearless "Dec 7" give no colony age. The card's own comment calls
    "Dec 7" the older shape. Its starter culture price is "Undated" in Money, so it is left out of This Month and This
    Year. `careIso` reads a yearless "Dec 10", but `iAddedIso` doesn't read "Dec 7".
  - The CSV keeps the text as typed. Edit keeps it.
- **Where:** `app/www/isopodlogic.js:39-48` (`careIso`); `cards/isopod-room-card.js:130-137` (`iAddedIso`).

### 10. CONFUSING: a Sale or Purchase with Price 0 (a gift, free cuttings) is filed under Need A Look as "Missing Price"
- **Repro:** `node repro/d9L-more.js`, the "Price 0" lines.
- **Actual:**
  - The Sale form's 0 is saved with no price: "Need A Look: Zebra sale". The same happens on Purchase. The script drops
    a 0 (`app/www/isopodlogic.js:208`).
  - Cull Or Sell Out turns a $0 sale into "Gave Away … (Free)" (`apps/isopod/src/isobreed.js:219`).
  - AGENTS.md says a $0 entry shows "Free".
- **Where:** `cards/isopod-room-card.js:1270`, then `isoLog`.

### 11. CONFUSING: Add Species takes any text as the Rough Count, while Edit Bin and Count Update refuse it
- **Repro:** `node repro/d9L-fields.js "Add Species"`.
- **Actual:**
  - `abc`, `75g`, `½`, `🐛` and `12/26` are saved, and the colony shows Not Counted.
  - The same text in Edit Bin → Count, or in Count Update, is refused: "Count Must Be A Number, A Range Like 20-30, Or
    1.5k".
- **Where:** `cards/isopod-room-card.js:1781`. It checks only the range and a minus sign.

### 12. CONFUSING: old care targets as text, and schedules as text, are quietly ignored
- **Repro:** `node repro/d9L-old.js`, BIN Tgt Text Range / Care Text Only / Every Text.
- **Actual:**
  - `tgt.t: "70-80"`, or a care card whose temperature is "72-80°F is ideal…", gives no room check. The sheet does say
    "Link a colony to the Species Guide".
  - `every.protein: "14 days"` falls back to the default, while the Edit box shows "14 days".
- **Where:** `apps/isopod/src/isoroom.js:59` (`range`); `cards/isopod-room-card.js:104-106` (`schedEvery`).

### 13. POLISH: Split → New Bin takes a name with no letters
- **Repro:** `node repro/d9L-fields.js "Split: New Bin"`; `node repro/d9L-junkbin.js`.
- **Actual:**
  - "🐛", "½", "0", "-5", "1,5" and "999999999" are taken as the new bin's name ("✅ Split 5 From Dairy Cow Into 🐛").
  - "abc", "75g" and "Kim 2" are refused, because they name another species.
  - The line is kept (`guide` and `parent` carry over, and every later try to buy or split another species into it was
    refused). But the bin's name no longer says its line, and the Available List lists it as a line called "🐛".
- **Where:** `cards/isopod-room-card.js` `_split` / `splitNameCheck` (`app/www/isopodlogic.js`): a name with no words
  passes.

### 14. POLISH: smaller number rules that differ from the shared one
- Arrived Dead `1.5` becomes 2 without a word.
- Refund `1,250` is refused as "Refund Must Be A Number", and `-5` gets the same toast, not "Can't Be Negative".
- The waitlist count `1.5` becomes 2 and `2.4` becomes 2.
- Old Sold entries with How Many "1,500" (old script) read as 1 in Money: Sold, Avg Each. The line and the CSV keep
  "1,500".
- **Where:** `apps/isopod/src/isosell.js:331, 362`; `cards/isopod-room-card.js:1031` (`parseInt(j.qty)`).

## Table: Leaflitter (app and dashboard card), field → type → junk tried → result → pass/fail

Junk tried, unless a row says otherwise: the D9 list (`abc`, `75g`, `1,5`, `½`, `-5`, `0`, `999999999`, `🐛`, spaces,
`12/26`, `10⏎20`).
- In one-line boxes `10⏎20` arrives as `1020`, because the browser drops the break. That is then a valid number or name,
  and it is not counted against the field.
- Date boxes are pick-only (`type="date"`).
- "Refused" means a ⚠️ toast naming the field and the fix, with nothing saved.

| Field | Stores | Junk tried | Result | Pass/Fail |
|---|---|---|---|---|
| Add Species → Name | text ≤200, title-cased | list | Saved as typed; spaces refused; `12/26` refused as two lines ("/"); duplicate refused | Pass |
| Add Species → Rough Count | text (count or range) | list | `-5`, `999999999` refused; `abc` `75g` `½` `🐛` `12/26` saved as text (Not Counted); `1,5` → 15 | **Fail** (3, 11) |
| Add Species → Starter Size | whole 0–100,000 | list | Refused, naming the field; `0` saved | Pass |
| Add Species → Starter Price | money 0–1,000,000 | list | Refused; `1,5` → $1.50 (decimal comma, shared rule) | Pass |
| Add Species → Kind / Mixed Bin | pick | — | Pick-only | Pass |
| Edit Bin → Name | text ≤200 | list | As Add Species; rename carries the log | Pass |
| Edit Bin → Count | count or range | list | Refused, except `1,5` → "Count Now 15"; `0` → 0 | **Fail** (3) |
| Edit Bin → Added | YYYY-MM-DD (old "Dec 7" kept) | list | Refused "Added Must Be A Date Like 2026-12-07"; blank clears | Pass |
| Edit Bin → Starter Size / Price | whole / money | list | Refused, naming the field | Pass |
| Edit Bin → Notes | text (textarea) | list | Kept as typed, line breaks too | Pass |
| Edit Bin → Quarantine Days | whole 1–3,650 | list | Refused; blank → 28 | Pass |
| Edit Bin → Line / Generation | text ≤40 / ≤12 | list + 33 other-line names | Two lines refused (`1,5`, `12/26`, "x", "/"); other text kept | Pass |
| Edit Bin → From / Selected For | text ≤60 | list | Kept as typed | Pass |
| Edit Bin → Misting / Protein / Calcium / Top-Up Every | whole days 0–3,650 | list | Refused, naming the field; `0` = none | Pass |
| Edit Bin → Temp Low / High (guide target) | whole °F 40–100 | list + `1.5` `$12` `1,250` | Refused "Temperatures Must Be Whole °F From 40 To 100" | Pass |
| Edit Bin → Moisture, Mixed Bin, Keep Exact Date, In Quarantine | pick / tick | — | Pick-only | Pass |
| Log → Count Update → New Count | count or range | list | Refused, except `1,5` → 15; **`0` ignored, "Count Now 40"** | **Fail** (2, 3) |
| Log → Treatment → Days | whole 1–3,650 | list | Refused | Pass |
| Log → Split → How Many | whole | list | Refused | Pass |
| Log → Split → New Bin Name | text ≤200 | list + 12 names | Other species refused; letterless names taken | Pass, POLISH (13) |
| Log → Selected / Loss → How Many | whole | list | Refused; Loss over the count refused | Pass |
| Log → Protein / Calcium → What Was Fed; Note; Date | text ≤60 / text / date | list | Text kept; Note needs text | Pass |
| Purchase → What | text ≤200 | list + 33 other-line names | Other species refused (owner rule); letterless kept | Pass |
| Purchase → Total Paid | money | list | Refused; `1,5` → $1.50; **`0` → Need A Look** | Pass, CONFUSING (10) |
| Purchase → How Many | whole ≥1 | list | Refused; blank allowed | Pass |
| Purchase → From / Platform / Note | text ≤100 | list | Kept | Pass |
| Purchase → Category / Bin / Not Arrived Yet / Date | pick | — | Pick-only | Pass |
| Sale → What / Buyer / Platform / Note | text | list | Kept | Pass |
| Sale → How Many | whole ≥1 | list | Refused; over the bin refused | Pass |
| Sale → Total Received | money | list | Refused; **`0` → Need A Look** | Pass, CONFUSING (10) |
| Sale → Fees | money | list | Refused; more than the price asks once | Pass |
| Sale → Carrier / Tracking / Ship Date / Pack | text ≤40 / ≤60 / date / pick | not typed beyond free text | Free text, capped | Pass (not fuzzed) |
| Arrived → Alive / Dead On Arrival | whole | list + `1.5` `$12` `1,250` | Refused; over the order refused | Pass |
| Edit Entry → Price (old text price) | money | old "1,250.50", "12.99 each" | **Box shows "NaN"**; the line drops the price | **Fail** (7) |
| Edit Entry → other boxes (old shapes) | as the forms | old qty "1,500", "3 adults", "12/12/2026" | Kept; an old date refused "Pick A Date" | Pass |
| Supply → Name / Unit / Note | text | list | Kept; empty name refused | Pass |
| Supply → On Hand / Low At | amount 0–1,000,000 | list | Refused; `1,5` → 1.5 | Pass |
| Supply → Expires / Prepared | date | old "Jan 2027" | **Deleted on save** | **Fail** (5) |
| Supply → − Used / + Bought on old text On Hand | number | old "2 bags" | **Shows 0; + Bought replaces it with 1** | **Fail** (5) |
| Room Temperature → °F / Humidity | 20–130 / 0–100, 1 decimal | list | Refused, naming the field | Pass |
| Buyer Book → Name / Waiting For / Note | text ≤80 | list | Kept (names are free text) | Pass |
| Buyer Book → Waitlist How Many | whole 1–100,000 | list + `1.5` `2.4` `1,000` | Refused; **`1,5` → 15**, `1.5` → 2 | **Fail** (3, 14) |
| Sale → Arrived Dead / Refund (Sales Log) | whole / money | list + extras | **`1,5` → 15**, `1.5` → 2; Refund `1,250` refused | **Fail** (3, 14) |
| Tools → Cull Or Sell Out → How Many | whole | list + extras | Refused; over the count refused | Pass |
| Tools → Cull Or Sell Out → Price | money | list + extras | **`1,5` → $15**; `999999999` taken | **Fail** (3) |
| Tools → Add Several Bins → How Many Bins / Rough Count / Species / Line | 1–50 / count / text | list + extras | Refused, except Rough Count `1,5` → 15 | **Fail** (3) |
| Tools → Split Into New Bins → New Bins / How Many In Each | 1–20 / whole | list + extras | Refused, naming the box | Pass |
| Tools → Available List → Price $ / Starter Size / Ready | money / whole / whole | list + `1.5` `$12` `1,250` | **Silently Ask / 10 ct / line dropped; no toast** | **Fail** (4) |
| Tools → Available List → Title | text | — | Free text | Pass (not fuzzed) |
| Care Card edit (✏️ Edit Care) | text per heading | — | Free text | Pass (not fuzzed) |
| Pet Sitter Sheet → names, phones, notes, colony notes | text ≤80 / ≤40 / ≤2,000 / ≤600 | list (emoji, line breaks, 2,139 chars) | Kept; capped by the box; on the sheet and in the backup | Pass |
| Pet Sitter Sheet → Away From / To | date | — | Pick-only | Pass |
| Daily Reminder time; Maintenance Days | pick | — | Pick-only | Pass |
| Search / Guide search | not stored | — | — | n/a |
| `script.isopod_log` (voice) → quantity / price / fee / date | text as typed | list + `1,500` `$1,250.50` `25 each` | **All taken; junk price → $0 or −$5 in Money; date → today** | **Fail** (6) |
| `script.isopod_log` → what (Bought into a bin) | text | 33 other-line names | Refused (owner rule) | Pass |
| `script.isopod_add` → count / starterSize / starterPrice | text as typed | list + extras | **All taken; `999999999`, `-5` as counts; text prices never counted** | **Fail** (6) |

**Old data (step 2).**

| Old shape | Read as | Pass/Fail |
|---|---|---|
| count "about 40", "approx. 40", "~1.5K", "50+", "40" as text, a number | Their number | Pass |
| count "40 adults", "40ish", "20-30 adults", "1 500" | Not Counted | **Fail** (8) |
| count "1,5" | 15 | **Fail** (3) |
| count null, "lots" | Not Counted | Pass |
| last_care "Dec 10" (no year), "Dec 1, 2026", "December 15" | Their dates | Pass |
| "12/20/2026", "2026/12/20", "2026-12-7" | Never done | **Fail** (9) |
| Added "Dec 7, 2026" | Its date | Pass |
| Added "Dec 7", "12/01/2026", "2026/12/01" | No age; starter price undated | **Fail** (9) |
| `every: null`, `every: "7"` | Defaults | Pass |
| `every {mist:"3"}` | 3 days | Pass |
| `every {protein:"14 days"}` | Default | CONFUSING (12) |
| `tgt.t: ["70","80"]` | Range | Pass |
| `tgt.t: "70-80"`, care text "72-80°F" | No room check | CONFUSING (12) |
| quarantine `{since:"Dec 1", days:"28"}`, `quarantine: true` | Shown | Pass |
| starterSize "10 adults" | Shown as text | Pass |
| starterPrice "25 each" | **$0** | **Fail** (7) |
| starterPrice "25.00" | $25 | Pass |
| missing id, missing v, numbers as strings, `keepMin` | Draw; kept on save | Pass |
| Restore of the above | **Id-less bins and supplies dropped** | **Fail** (1) |
| log qty "10" as text | 10 | Pass |
| log qty "1,500" | 1 in Money | POLISH (14) |
| log qty "3 adults" | Not subtracted, as the old script did | Pass |
| price "25", "$1,250.50" | Read by the card | Pass |
| The same prices on restore | **Deleted** | **Fail** (1) |
| price "12.99 each" | $0 | **Fail** (6, 7) |
| log date "12/12/2026" | Shown; Edit asks for a date | Pass |
| The same entry on restore | **Dropped** | **Fail** (1) |
| summary-only lines, week records | Shown in the Log | Pass |
| The same on restore | **Dropped** | **Fail** (1) |
| supply qty "2 bags" | **0** | **Fail** (5) |
| supply qty "3" as text | 3 | Pass |
| supply expires "Jan 2027" | **Lost on save** | **Fail** (5) |

**Saving an old record (step 3).** Edit Bin on all 26 old bin shapes, no change and one change, on the app and the
dashboard: everything typed is kept. Pass.
- Edit Entry on old log entries keeps the stored values, but shows "NaN" for text prices (finding 7).
- A Supply save loses an Expires it can't show (finding 5).

## Notes for the main session (not findings)
- **The Purchase rule (owner, 26 Dec).** It holds on the app and the dashboard, through the form and through the voice
  script's copy, for "Orange Dairy Cow", "Cubaris" and 31 other dressed-up names (finding list above, "Clean areas").
- **Maintenance Days.** It wasn't part of this part's junk run (pick-only buttons). Per the owner's decision, a 10-day
  job landing every 7 days wasn't looked for.
- **The live HA scripts.** Findings 2 and 6 also sit in the live `script.isopod_log` / `script.isopod_add` (their JS copies
  behave the same, per test258). A fix there goes through the Code HA session.

Release blockers: 1 (finding 1: restoring the dashboard's Full Backup drops older colonies, their log lines and text
prices).
