Report for R6 part L
Commit tested: 9061e60

Part L covers Leaflitter (`apps/isopod`) and the Isopod Grove card on the dashboard (`cards/isopod-room-card.js`). That
includes the JS copies of `script.isopod_log` / `script.isopod_add` (`IsopodLogic.isoLog`, `IsoScripts.isopodAdd`) and
Restore From A Backup.

It has two parts:
1. Every D9 part L repro was re-run on 9061e60.
2. A hunt for new cases of the four R6 classes.

**How it ran.**
- Everything ran in jsdom.
  - The app ran through `test/iso-boot.js`.
  - The dashboard ran on test1201's mount: the card on Home Assistant's lists, run by the scripts' JS copies.
- The D9 repros were copied to `repro/` without changes. All of them run as `REPO=<checkout> node /root/w/r6L/repro/<file>.js`.
- New repros: `r6L-nochange.js`, `r6L-dash-nochange.js`, `r6L-junk.js`, `r6L-readers.js`, `r6L-readers2.js`,
  `r6L-recheck.js`, `r6L-misc.js` and `r6L-entry-side.js`. Their output is in `out/`.
- The new no-change repros snapshot every stored field of every list (and the phone's page storage) before and after each
  save, and diff the two.

**Baseline.** The 48 Leaflitter tests all pass on 9061e60: test250–259, 950–959, 1201, 2700–2704, 3000–3008 and the
new 3220–3232 (`out/baseline-isopod-tests.txt`).

**What I couldn't run.**
- Playwright and Chromium aren't installed, so there's no real WebView. Layout, canvas and the PNG export weren't checked.
- The clipboard and the Photo Timeline were stubbed to run in jsdom (`r6L-junk.js`, `r6L-readers.js`). The Photo Timeline
  finding (8) reads the group the colony page hands to the timeline. No photo was drawn.
- The live HA YAML scripts aren't in the repo. Only their JS copies were run.
  - The D9 prompt for the YAML side is `docs/playbook/ha-prompt-2026-12-27-d9-isopod.md`.
  - Whether Stephen's HA session has applied that prompt can't be seen from here.
- A pasted line break in a one-line box arrives as `1020` in jsdom. What Android's WebView does on a paste wasn't checked.

**Owner's rules.**
- **Nothing mixed two lines or species.** I re-ran D9's 33 dressed-up names ("Orange Dairy Cow", "Cubaris", "ZEBRA",
  "Dаiry Cow" with a Cyrillic а, zero-width spaces, and the rest). They went through Purchase, the voice script's `what`,
  Split → New Bin and Edit Bin → Line / Generation, and every one was refused (`out/d9L-lines.txt`, `out/d9L-junkbin.txt`).
  A restored backup holding such a purchase is restored, and the sheet warns about it ("1 Purchase Put Another Species
  Or Line Into A Colony") (`out/r6L-junk.txt`).
- **Maintenance Days.** A 10-day job running every 7 days wasn't looked for.

## D9 part L findings: re-run on 9061e60

The D9 numbers are those of part L's report; the main D9 report's numbers are in brackets.

| D9 finding | Now | Evidence |
|---|---|---|
| 1 [9] DATA, blocker: restoring the dashboard's Full Backup drops id-less colonies, summary-only lines and week records, and deletes "1,250.50" prices | **Fixed** | 2 colonies and 5 log entries come back, and the Sold keeps `price: 1250.5`; Money In is $1,250.50 (`out/d9L-restore.txt`). The app's own backup round trip reads back 26/26 bins, 9/9 log entries and 3/3 supplies (`out/d9L-old.txt`, `out/d9L-dash-old.txt`). The remaining HEALTH lines in `d9L-old.txt` are a harness artifact: id-less records are matched by the id "undefined". |
| 2 [21] BROKEN: Count Update 0 leaves the count at 40 | **Fixed** | The Log form, Edit Bin and the script all set the count to 0, and each entry keeps `qty: 0` (`out/d9L-count0.txt`). |
| 3 [22] BROKEN: "1,5" read as 15 | **Fixed** | Every box and the scripts refuse it with "⚠️ <Box>: Use A Period For Decimals (3.5)" (`out/d9L-fields.txt`, `out/d9L-more.txt`, `out/d9L-voice.txt`). |
| 4 [23] BROKEN: the Available List takes junk silently | **Fixed** | Price $, Starter Size and Ready are refused with the line and the box named ("⚠️ Zebra: Price Can't Be Negative"), and nothing is copied or kept (`out/d9L-more.txt`). New cases of the same class are findings 2 and 13 below. |
| 5 [20] DATA: Supplies "2 bags" shows 0, + Bought replaces it, Edit deletes "Jan 2027" | **Fixed** | The row reads "2 bags". − Used gives 1 and keeps the unit. Edit keeps "Jan 2027" (`out/d9L-supply.txt`, `out/r6L-recheck.txt` c). The row now says "1 bags" (POLISH, item 19). |
| 6 [24] BROKEN: the voice scripts take any price, fee, quantity or date | **Fixed** | Every junk value is refused with the forms' words, and "$1,250.50" is saved as 1250.5 (`out/d9L-voice.txt`). What remains: a Sold or Loss of How Many "0" is taken and its 0 dropped (POLISH, item 21), and `isopod_add` still takes any `tgt` / `guide` (finding 7). |
| 7 [25] BROKEN: Edit Entry shows "NaN" for old text prices; "25 each" shows $0 | **Fixed** | The box shows "1,250.50" or "12.99 each" as typed. A no-change save says "No Changes", and a Note edit keeps the stored price. The popup shows "Starter Price 25 each" (`out/d9L-editentry.txt`, `out/d9L-old.txt`). What remains is the format of the rebuilt line ("$1250.5", POLISH item 17). |
| 8 [26] BROKEN: "40 adults", "40ish", "20-30 adults", "1 500" show Not Counted | **Fixed** | They read as 40, 40, 25 and 1,500, on the app and on the dashboard. "1,5" now reads as Not Counted (`out/d9L-old.txt`, `out/d9L-dash-old.txt`). |
| 9 [26] BROKEN: "12/20/2026", "2026/12/20", "2026-12-7" and the yearless "Dec 7" aren't read | **Fixed in the card** (tiles, Today, due dates, CSV, Money) | `out/d9L-old.txt`, `out/d9L-sitter.txt`: the starter culture is dated 2026-12-07 and This Year Spent is $25. Three other readers still don't read these dates: the Photo Timeline, the Pet Sitter Sheet and the Monday reset (findings 8, 9 and 10). |
| 10 [32] CONFUSING: a $0 Sale / Purchase goes under Need A Look | **Fixed** | `price: 0` is kept, Money counts In [0], and nothing is under Need A Look (`out/d9L-more.txt`). Cull Or Sell Out still turns a $0 sale into a Traded "Gave Away" (finding 15). |
| 11 [32] CONFUSING: Add Species takes any text as the Rough Count | **Fixed** | Refused like Edit Bin's (`out/d9L-fields.txt`). |
| 12 [32] CONFUSING: text targets "70-80" / "72-80°F" and schedules "14 days" ignored | **Fixed for the room check and the due dates** | The room range reads [70,80] and [72,80], and every "14 days" gives a next Protein 14 days later (`out/d9L-old.txt`, `out/r6L-recheck.txt` e). The popup's Care Targets row and the Pet Sitter Sheet still don't read them (finding 11). |
| 13 [34] POLISH: Split → New Bin takes names with no letters ("🐛", "½", "0") | **Still broken** (not changed on purpose; AGENTS.md says nothing about it) | `out/d9L-junkbin.txt`: "✅ Split 5 From Dairy Cow Into 🐛 (New Bin)". The line itself is kept (`guide` and `parent` carry over). |
| 14 [34] POLISH: smaller number-rule differences | **Fixed** | Arrived Dead "1.5" is refused, Refund "-5" says "Refund Can't Be Negative", waitlist "1.5" / "2.4" are refused, and an old How Many "1,500" counts as 1,500 in Money (`out/d9L-more.txt`, `out/d9L-old.txt` LOG). |

D9's finding 33 (an old Leaflitter phone has no line checks) was part U's and isn't re-run here.

One note on D9's own table: "quarantine true → Shown" was a false pass of D9's harness. A bin with `quarantine: true` shows
no quarantine anywhere: tile, popup, Edit Bin, Pet Sitter Sheet or Available List. It is consistent, just not "shown"
(`out/r6L-misc.txt`).

## Release blockers

None. No two lines or species mixed anywhere, and the D9 blocker is fixed.

Findings 1–3 are DATA. All three are on records older builds, the HA chat or the voice copy wrote, or on an edit screen's
Save. None loses a colony or a log entry.

## Findings, worst first

### 1. DATA: Edit Bin → Save with nothing changed deletes the colony's care targets when its Moisture isn't one of the three choices (app)
- **Repro:** `repro/r6L-nochange.js` (the "Tgt Text" bin); `repro/r6L-junk.js` section 2 (`isopod_add` with
  `tgt {moist: "Humid", t: "70-80"}`). Output: `out/r6L-nochange.txt`, `out/r6L-junk.txt`.
- **Steps:**
  1. A colony has `tgt: {moist: "Humid", t: "70-80"}`. The `isopod_add` copy takes any `tgt` as given (finding 7), and so
     does a restore. Edit Bin itself says "The room check uses 70–80°F from the saved target".
  2. Open Edit Bin and tap Save without touching anything.
- **Expected:** "No Changes", and the targets are kept.
- **Actual:** "✅ Saved: Voice Text", and `tgt` is gone, so the room check has no range for the colony.
- **Why:** the Moisture select has only Dry / Medium / Humid, so "Humid" with a capital H, or "wet", shows as Not Set. The
  save then sees the moisture as changed and writes the targets as the boxes show them: nothing.
- **Same class:** when the colony has `t: "70-80"` (text) and the keeper changes only Moisture, the "70-80" range is
  deleted too, because the Temp boxes are blank.
- **Where:**
  - `apps/isopod/src/isoguide.js:586`: the select.
  - `apps/isopod/src/isoguide.js:594` and `:603-604`: `editRead`'s comparison and the rebuilt `tgt`.
  - `cards/isopod-room-card.js:1397`: `delete next.tgt`.

### 2. DATA: Available List → 📋 Copy writes into colonies nothing was typed for, and overwrites one bin's saved price with another's
- **Repro:** `repro/r6L-junk.js` section 4a (`out/r6L-junk.txt`).
- **Steps:**
  1. Three colonies:
     - Dairy Cow, with no saved price;
     - Zebra, with `sell {size: 10, price: 15}`;
     - Zebra #2, with `sell {size: 20, price: 30}`.

     Zebra and Zebra #2 are one line on the list.
  2. Tools → 📣 Available List. Type nothing and tap 📋 Copy As Text.
- **Expected:** nothing is saved for a line where nothing was typed, and no bin's own price changes.
- **Actual:**
  - The toast says "✅ Copied … · Prices Kept For Next Time".
  - Dairy Cow gets `sell {size: 10}` and a new edit time.
  - Zebra #2's `{size: 20, price: 30}` becomes `{size: 10, price: 15}`.
  - With the sync's newer-wins rule, each of these writes is now the newest copy of the bin.
- **Where:**
  - `apps/isopod/src/isosell.js:175`: a line takes the first bin's `sell`.
  - `apps/isopod/src/isosell.js:267-281` (`keepPrices`): the line's size and price are written to every bin of every line
    that's turned on, typed or not.

### 3. DATA: a sale's DOA report "Change" and "Change Shipping", saved with nothing changed, rewrite the stored dates (app)
- **Repro:** `repro/r6L-nochange.js` section 4 (`out/r6L-nochange.txt`).
- **Steps:**
  1. Open a sale with a DOA report dated Dec 15 (Sales Log → the sale).
  2. Tap ✏️ Change under Arrival, then 💾 Save DOA Report without touching anything.
  3. Do the same with ✏️ Change Shipping.
- **Expected:** "No Changes", or the stored values kept.
- **Actual:**
  - **DOA.** `doa.date` "2026-12-15" becomes "2026-12-24" (today). This happens on every save, including one where only
    the note changed.
  - **Shipping.** A ship date the date box can't show ("Dec 16", older data) is replaced with today's date. A pack value
    that isn't one of the choices ("Heat") is dropped. A stored tracking number "9400 1000 0000" loses its spaces.
  - Both saves write a new edit time and never say "No Changes".
- **Where:**
  - `apps/isopod/src/isosell.js:396`: `date: today()`.
  - `apps/isopod/src/isosell.js:377-383`: the shipping save.
  - `apps/isopod/src/isosell.js:148`: the date box and the pack select.

### 4. BROKEN: Edit Supply → Save with nothing changed always writes (app and dashboard)
- **Repro:** `repro/r6L-nochange.js` section 3; `repro/r6L-dash-nochange.js`. Output: `out/r6L-nochange.txt`,
  `out/r6L-dash-nochange.txt`.
- **Steps:** open ✏️ Edit on any supply and tap Save.
- **Expected:** "No Changes", as Edit Bin, Edit Entry and Edit Care say.
- **Actual:** "✅ Saved: …", with a new `updated` / `v` stamp. With the sync's newer-wins rule, this untouched save can win
  over a real edit made on the other device. Beyond the stamp:
  - a name stored as "leaf litter" is renamed to "Leaf Litter";
  - a How the select doesn't list (`prep: "Baked"`) is deleted;
  - a Note's outer spaces are trimmed.
- **Where:** `cards/isopod-room-card.js:1602-1620`.
  - `:1604`: `titleName`.
  - `:1619`: `set("prep", …)`.
  - `:1620`: `d.updated = Date.now()`, with no no-change check.

### 5. BROKEN: Edit Bin → Save with nothing changed renames and logs when the stored text isn't in the card's own form (app and dashboard)
- **Repro:** `repro/r6L-nochange.js` section 1; `repro/r6L-dash-nochange.js`.
- **Actual:**
  - **Lower case.** A bin named "dairy cow" (as `isopod_add` and the HA chat save a spoken name) becomes "Dairy Cow". Every
    log entry is moved too ("Renamed From dairy cow · 2 Log Entries Moved"), each with a new edit time.
  - **Other names.** "Rubber  Ducky" (two spaces) is renamed, and a name over 200 characters is cut.
  - **Count with spaces.** A count stored as " 40 " is saved as 40, and a new entry is logged: "Count Update 40 · Changed in
    Edit Bin (was 40)".
  - **Notes.** Notes with outer spaces are trimmed.
- **Expected:** "No Changes", as for the other 14 old shapes tried, which all say "No Changes".
- **Where:**
  - `cards/isopod-room-card.js:1330`: `titleName` on the untouched name box.
  - `cards/isopod-room-card.js:1364`: the count / notes diff against `countBox` and the trimmed box.
  - `cards/isopod-room-card.js:1409`: the logged Count Update.

### 6. BROKEN: Restore From A Backup stores what every form refuses
- **Repro:** `repro/r6L-junk.js` section 1 (`out/r6L-junk.txt`).
- **Steps:** More → Restore From A Backup with a hand-made `isopod-backup` file.
- **Actual:** "✅ Restored: 5 Colonies, 6 Log Entries", with no word about any of the following. Each value is stored as
  written, and the screens show it:
  - **Counts.** Count −40 (the tile says About 0).
  - **Starter culture.** Starter Price $5,000,000 (Money Spent $5,000,000); Starter Size −10.
  - **Schedules.** `every.mist` 99999, `every.protein` −3.
  - **Care targets.** `tgt.t` [150, 200] °F: the room check says "Too Cold" for every reading. `moist` "soaking".
  - **Dates in 2099.** Added and last_care 2099-01-01: the colony shows Tended. Quarantine since 2099 for 99999 days:
    "Quarantine: 126305 Days Left".
  - **Kind and Mixed.** `kind: "beetle"`, `mixed: "yes"`.
  - **Sales.** A Sold of 999,999,999 (the count drops to 0). A $5,000,000 sale in Money In.
  - **Treatment.** 99999 days.
  - **Supplies.** On Hand −4; Expires "2026-02-30".
- **What is cleaned:** only the side files (room readings over 130 °F, Maintenance Days, reminder time). A negative sale
  price is deleted silently.
- **Expected:** what a form or the voice script would refuse is refused, or at least named on the Restore sheet.
- **Where:**
  - `apps/isopod/src/isoapp.js:241-300` (`readBackup`): no field checks.
  - `app/www/store.js:172-210` (`cleanRecord`): Siphon's rules (price ≤ 10,000,000, `count` on log entries, livestock rows),
    none of Leaflitter's fields.

### 7. BROKEN: `script.isopod_add`'s JS copy takes any care targets and guide id
- **Repro:** `repro/r6L-junk.js` section 2 (`out/r6L-junk.txt`).
- **Actual:**
  - `tgt {t: [150, 200]}`, `tgt {t: ["abc", 80]}`, `tgt {moist: "Humid", t: "70-80"}` and `guide: "no-such-entry"` are all
    saved ("ok").
  - The room check then uses 150–200 °F.
  - Edit Bin refuses temperatures outside 40–100.
  - AGENTS.md (`todo.isopods` row) gives the shape as `{moist: "dry"|"medium"|"humid", t: [low, high]}`.
- **Where:** `apps/isopod/src/isoscripts.js:72-73`.
- **The live script:** the YAML side needs the same check through the Code HA session.

### 8. BROKEN: two readers for Added: the Photo Timeline puts a yearless Added in 2001 (app)
- **Repro:** `repro/r6L-readers.js` (`out/r6L-readers.txt`).
- **Actual:**
  - Added "Dec 7", the first dashboard card's shape that D9 fixed: Money dates its starter culture 2026-12-07, but the Photo
    Timeline's group starts on 2001-12-07. Every photo of that colony would read "Colony Age 25 Yr".
  - "December 15" behaves the same way.
- **Where:** `cards/isopod-room-card.js:725`. It uses `new Date(a)`, not `careIso` / `iAddedIso`.

### 9. BROKEN: two readers for a schedule: the Pet Sitter Sheet and the card disagree on when protein is due (app)
- **Repro:** `repro/r6L-readers2.js` (`out/r6L-readers2.txt`).
- **Actual:**
  - A never-fed colony with Added "12/01/2026" or "Dec 7": Today says Protein is 9 (or 3) days late. The Pet Sitter Sheet
    says the next one is Jan 7.
  - A colony with every Protein "21 days" (read as 21 since D9): the card says Dec 31. The sheet uses 14 and says Dec 24.
- **Where:**
  - `apps/isopod/src/isositter.js:25-31` (`addedIso`): YYYY-MM-DD and "Mon D, YYYY" only.
  - `apps/isopod/src/isositter.js:36`: `isFinite(+v)` on `every`.

### 10. BROKEN: two readers for Added: the Monday reset doesn't read US, slash or yearless dates (app)
- **Repro:** `repro/r6L-readers2.js` (`out/r6L-readers2.txt`).
- **Steps:** four colonies are checked off with no misting on record, all added before this week. Their Added dates are
  "2026-12-01", "12/01/2026", "Dec 1" and "2026/12/01". Then the Monday reset runs.
- **Expected:** all four are unchecked.
- **Actual:** only the ISO one is unchecked. The other three stay Tended for ever, which is the case the reset exists to
  catch.
- **Where:** `apps/isopod/src/isoapp.js:657-661` (`isoAdded`).

### 11. BROKEN: two readers for a temperature target: the popup and the Pet Sitter Sheet disagree with the room check and Edit Bin (app)
- **Repro:** `repro/r6L-junk.js` section 3 (`out/r6L-junk.txt`).
- **Actual:**

  | Target as stored | Room check and Edit Bin | Popup "Care Targets" | Pet Sitter Sheet |
  |---|---|---|---|
  | `t: "70-80"` (text) | 70–80 °F | "Humid" only | No temperature |
  | Care card's "72-80°F" only | 72–80 °F | No row | No temperature |
  | `["", 80]` | No range | "0–80°F" | 0–80 °F |
  | `[80, 70]` | No range | "80–70°F" | 80–70 °F |

  On the `["", 80]` row, Edit Bin shows a blank Temp Low and 80.
- **Where:**
  - `apps/isopod/src/isoguide.js:171`: `range`, arrays only, and `+""` = 0.
  - `apps/isopod/src/isositter.js:122`: arrays only, `isFinite(+"")`.
  - `apps/isopod/src/isoroom.js:62-66`: the room check's reader, the one Edit Bin shows.

### 12. CONFUSING: two readers for quarantine: a since date the card can't read is "in quarantine" in some places and not in others (app)
- **Repro:** `repro/r6L-misc.js` (`out/r6L-misc.txt`).
- **Steps:** a colony has `quarantine {since: "Dec 20", days: "28"}`, the old shape.
- **Actual:**
  - **Not in quarantine:** the tile, the popup, the due list's "Quarantine Done" and the widget.
  - **In quarantine:** Edit Bin's "In Quarantine" box is ticked. The Pet Sitter Sheet says "Don't Use The Same Spoon… (In
    Quarantine)". The Available List leaves the line off. The Quarantine filter lists the colony.
  - It never reaches "Quarantine Done".
- **Where:**
  - `cards/isopod-room-card.js:492` (`_quarantine`: `realDate(since)`).
  - The truthy-`since` readers: `cards/isopod-room-card.js:1305`, `apps/isopod/src/isositter.js:124`,
    `apps/isopod/src/isosell.js:176` and `apps/isopod/src/isolayout.js:209`.

### 13. BROKEN: the Available List posts a Ready the colonies can't fill (app)
- **Repro:** `repro/r6L-junk.js` section 4b (`out/r6L-junk.txt`).
- **Steps:** Dairy Cow is counted at 100, and the list offers 8 starters of 10. Type Ready 500 and tap Copy.
- **Expected:** a refusal, or at least a warning, beyond what the bins can spare. This text goes to buyers.
- **Actual:** "Dairy Cow · 10 ct · Ask · 500 Ready" is copied. The only limit is 100,000.
- **Where:** `apps/isopod/src/isosell.js:189` (`AV_BOX`) and `:194-199` (`avRead`). Nothing compares Ready with
  `readyFor` (`:208`).
- **Clean in this form:** typing a Ready and then a new Starter Size clears the typed Ready and shows the new one ("4"), as
  the code says (4c). A Starter Size bigger than the colony shows Ready 0, and the line is left off the list.

### 14. CONFUSING: Edit Entry → Save with nothing changed is refused "⚠️ Pick A Date" on dates the Log and Money read
- **Repro:** `repro/r6L-nochange.js` section 2 (the Bought dated "2026-12-7"); `repro/d9L-editentry.js` (the "12/12/2026"
  Protein).
- **Actual:**
  - Since D9, these dates show as Dec 7 and Dec 12 in the Log, Money and Today (`careIso`).
  - Edit Entry's date box is blank, and a save with nothing changed, or with only the Note changed, is refused "⚠️ Pick A
    Date".
  - Other boxes compare trimmed text, so a note stored with outer spaces makes a no-change save write: it trims the note
    and rebuilds the line ("· half a pinch") (`out/r6L-nochange.txt`). The bin's care dates are not moved back
    (`out/r6L-entry-side.txt`).
- **Where:** `cards/shared.js:1680` (YYYY-MM-DD only) and `cards/shared.js:1677` (`.trim()`).

### 15. CONFUSING: Cull Or Sell Out's price: total or each isn't said, and $0 means something different from the Sale form's $0 (app)
- **Repro:** `repro/d9L-more.js` (`out/d9L-more.txt` lines 57, 78, 84).
- **Price box.** The box is "Price $ (Optional)", with no "= $x each" under it as the Sale form has. Selling 10 at "1.5"
  logs $1.50 for all 10.
- **$0.** A price of 0 is saved as a Traded "Gave Away … (Free)". The Sale form now keeps a $0 Sold (Free), so one gift
  shows as a trade in one place and as a free sale in the other (Money, Buyer Book). The code comment says the log script
  drops a $0 price, which hasn't been true since D9.
- **Where:** `apps/isopod/src/isobreed.js:202` (the label) and `:219-221` (`freeSale` → "Gave Away").

### 16. POLISH: Quarantine Days typed with "In Quarantine" unticked is ignored
- **Repro:** `repro/r6L-misc.js`.
- **Actual:** Edit Bin → Quarantine Days 30 with the box unticked → "No Changes". Nothing says the tick is needed.
- **Where:** `cards/isopod-room-card.js:1337-1345`.

### 17–23. POLISH: smaller items
- **17.** After a Note edit, Edit Entry's rebuilt line formats an old "1,250.50" price as "$1250.5"; Money shows
  "$1,250.50" (`out/r6L-recheck.txt` b). `cards/isopod-room-card.js:286`: `+pv.toFixed(2)`.
- **18.** A $0 Sold line says "Sold 10 · 10ct Starter", with no "$0" or "Free". A $0 Bought line says "$0"
  (`out/d9L-more.txt` 57–58). `app/www/isopodlogic.js:315`.
- **19.** Supplies: "2 bags" − Used shows "Now 1 bags"; the unit is kept as typed in the old text
  (`out/r6L-recheck.txt` c). `cards/isopod-room-card.js:1632-1641`.
- **20.** Available List Starter Size: 0 is refused "Must Be At Least 1", but too big is refused "Must Be 0 To 100,000"
  (`out/d9L-more.txt` 176–177). `apps/isopod/src/isosell.js:189, 199`.
- **21.** `isopod_log` takes How Many "0" on a Sold or a Loss and saves the entry with no How Many. The forms refuse 0
  (`out/d9L-voice.txt`). The forms' check isn't in `inputErr` for these events (`app/www/isopodlogic.js`).
- **22.** D9 #13, still: Split → New Bin takes "🐛", "½" and "0" as names (`out/d9L-junkbin.txt`).
  `cards/isopod-room-card.js` `_split` / `IsopodLogic.splitNameCheck`.
- **23.** The popup's Added row prints the stored text: "2026-12-07" for a date Edit Bin saved, and "Dec 24, 2026" for a
  bin from Split or `isopod_add`. `cards/isopod-room-card.js:2049, 2078`. The writers:
  `apps/isopod/src/isoscripts.js:67` and the Split path.

## Cases by class, with file and line

**Competing inputs**
- Clean:
  - Available List Starter Size ↔ Ready: a new size clears a typed Ready and shows the result (`isosell.js:405-417`).
  - Arrived Alive + DOA against the order.
  - Purchase and Sale Total with "= $x each".
  - Edit Bin Temp Low / High with a placeholder that shows the range in use (`isoguide.js:582-587`).
- New:
  - Ready not capped by what the bins hold (finding 13; `isosell.js:189-208`).
  - Cull's total-or-each price, and its $0 meaning (finding 15; `isobreed.js:202, 219`).
  - Quarantine Days without the tick (16; `isopod-room-card.js:1337`).

**Two readers for one value**
- Added date: Photo Timeline (8; `isopod-room-card.js:725`), Pet Sitter Sheet (9; `isositter.js:25`), Monday reset (10;
  `isoapp.js:657`), the popup's raw text (23; `isopod-room-card.js:2049`).
- Schedule "21 days": Pet Sitter Sheet (9; `isositter.js:36`).
- Temperature target (11; `isoguide.js:171`, `isositter.js:122`, `isoroom.js:62`).
- Quarantine since (12; `isopod-room-card.js:492` against `:1305`, `isositter.js:124`, `isosell.js:176`, `isolayout.js:209`).
- Log date: the model against Edit Entry's box (14; `shared.js:1680`).
- Price format in the rebuilt line (17; `isopod-room-card.js:286`).
- Counts: one reader everywhere now (`IsopodLogic.countParse` / `qtyOf`).

**Saves that change what wasn't touched**
- Edit Bin: care targets (1; `isoguide.js:594`, `isopod-room-card.js:1397`); name, count and notes (5;
  `isopod-room-card.js:1330, 1364, 1409`).
- Available List Copy (2; `isosell.js:267-281`).
- DOA Change and Change Shipping (3; `isosell.js:377-396`).
- Edit Supply (4; `isopod-room-card.js:1602-1620`).
- Edit Entry note trimming (14; `shared.js:1677`).
- Clean: Edit Care (number and list fields too), Edit Entry on 12 other old shapes, and Edit Bin on the 26 D9 shapes plus
  14 of the 18 new ones (`out/r6L-nochange.txt`).

**Junk that gets through**
- Restore (6; `isoapp.js:241`, `store.js:172-210`).
- `isopod_add` `tgt` / `guide` (7; `isoscripts.js:72-73`).
- `isopod_log` How Many 0 (21).
- Letterless split names (22).
- Available List Ready (13).
- Clean: every box in the D9 field matrix (`out/d9L-fields.txt`: refusals name the field and the fix, 0 downstream
  NaN / undefined) and every other `isopod_log` / `isopod_add` field (`out/d9L-voice.txt`).
- Leaflitter has no CSV importer.

## Notes for the main session (not findings)
- **Leftover files.** Two throwaway debug scripts are left in `/root/w/r6L/tmp/` (`dbg-av.js`, `dbg-ct.js`). Removing them
  was stopped by the shell's safety check. They are safe to delete; nothing depends on them.
- **The live HA scripts.** Findings 7 and 21 need the matching YAML change in the live `script.isopod_add` /
  `script.isopod_log`, through the Code HA session.

Release blockers: none
