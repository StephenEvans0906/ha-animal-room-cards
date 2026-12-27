Report for R7 part C
Commit tested: 9839512

Part C covers Corkbark (apps/reptile) and the Reptiles dashboard card (cards/reptile-room-card.js). It has three parts:
(1) every R6 part C repro and the R6 confirm/ repro run again on 9839512, (2) a new hunt for the four classes, and
(3) a check of the new "Due First" schedule rows.

**How I tested**
- Corkbark ran in jsdom with the D9/R6 boot (`repro/lib.js`). The card ran on the card rig (`repro/card-rig.js`, the
  same as test/reptile-rig.js but reading REPO). Old record shapes came from `repro/oldseed.js`.
- The R6 repros were copied unchanged into `repro/` (d9/ and r6-*.js). Only two things changed: the default REPO is now
  `/root/w/r7wC`, and `d9/c6-sitter.js` line 21 now prints a refused save instead of crashing (the save is now refused,
  so there was no saved record to print). `confirm/r6-nochange.js` is byte-identical to `partC/repro/r6-nochange.js`,
  so one run covers both. Output is in `out/` and `out/d9/`.
- The new repros are `repro/r7-duefirst.js`, `r7-script.js`, `r7-corkbark.js`, `r7-import.js`, `r7-card.js`,
  `r7-ckedit.js` and `r7-sitter.js`. Their output is in `out/r7-*.txt`. `REPO=<checkout> sh repro/run-all.sh` runs
  everything (about 6 minutes, one process at a time).
- The new tests for this area (test3233, test3270-3277, test3290-3294) pass on WT. WT is unchanged (`git status` is
  clean). I made one extra worktree at 4d219c70 (before Due First) to confirm finding 2, then removed it.

**What I couldn't run**
- Playwright and Chromium aren't installed. Nothing here checks layout, size, color on screen or wrapping. Text and
  classes were read from the DOM. The Due First colors were checked by class name (Corkbark `warn` / `late`, card
  `warnc` / `late`) and by finding the CSS rule for each class. The card's `.duebig` class has no CSS rule of its own,
  so the card's "big line" is ordinary-size text over a `.small` line. I couldn't see how that looks.
- The live Home Assistant scripts weren't run, because that would mean contacting an outside service. I tested the
  JS copy, app/www/reptilelogic.js (the same file as apps/reptile/www/reptilelogic.js), against the R6 HA prompt
  (docs/playbook/ha-prompt-2026-12-27-r6-corkbark.md), which asks the live scripts for the same checks.
- Corkbark's owner link (`rlink.js`) wasn't booted. Findings that need records to cross between the card and Corkbark
  give each side's reading of the same stored items.

## Release blockers

None from part C. The R6 blocker (breeding Edit sheets moving old dates to today) is fixed.

## Part 1: R6 part C findings re-run

### D9 part C findings (R6 table, `out/d9/`)

| D9 part C finding | Result on 9839512 | Evidence |
|---|---|---|
| 1. A non-ISO feed date stopped Corkbark starting | **Fixed** (still) | out/d9/c2-startcrash.txt |
| 2. A decimal comma read as a bigger number | **Fixed** (still): "3,5" / "0,05" / "29,5" are refused with the sheet's error line; "1,250" saves 1250 | out/r6-confirm.txt |
| 3. Edit Animal no-change save threw away values | **Fixed** (still): all 5 old shapes give "No Changes" | out/d9/c3-save.txt |
| 4. Edit Entry no-change moved "12/20/2026" to today | **Fixed**, and the breeding twin (R6 new 1) is fixed too | out/d9/c3-save.txt, out/r6-nochange.txt |
| 5. Restore dropped non-ISO entries | **Fixed** (still) | out/d9/c2-old.txt |
| 6. The card's Edit no-change save | **Fixed** (still) | out/d9/c4-card.txt |
| 7. Feeder / Supply no-change saves | **Fixed in both apps.** The card's Supplies Edit now gives "No Changes" for "2 bags" / "06/2027" | out/r6-card.txt §2 |
| 8. Old text not read as a number or date | **Fixed in both apps**, gear and bulb dates included (see R6 new 3 and 4) | out/r6-readers.txt |
| 9. Dashboard-only fields not shown in Corkbark | **Fixed** (still) | out/d9/c2-old.txt |
| 10. Refusals don't name the fix | **Fixed** (still): 0 FAIL rows in out/d9/c1-table.md (83 rows) | out/d9/c1-fields.txt |
| 11. A no-change save refused over an untouched box | **Fixed everywhere R6 listed**: For Sale "150 obo", bulb "06/01/2026", the HA-chat clutch "88°F", the card's Edit Entry "12/20/2026" all give "No Changes" | out/r6-nochange.txt, out/r6-card.txt §1 |
| 12. The importer said columns were read that weren't | **Fixed** (still). **Changed on purpose:** "male" / "F" now arrive as "Male" / "Female" (sexOf, AGENTS.md:293) | out/d9/c5-import.txt |
| 13. Hand Over dropped care and feeding text | **Fixed** (still) | out/d9/c5-import.txt |
| 14. "2026-02-30" passed as a date in the model | **Fixed in the model.** Hand Over keeps the text (new finding 4) | out/d9/c2-handover-date.txt |
| 15. The script copy took text in number fields and answered ok | **Fixed** for every R6 case: each is refused naming the field (out/d9/c10-halogic.txt, out/r6-junk.txt B). There is now an HA prompt doc. New gaps are in new finding 3 | out/d9/c10-halogic.txt |
| 16. The Pet Sitter Sheet took a phone with no digits; the 120-day hint | **Fixed.** "call me" → "⚠️ Emergency Vet Phone: Enter A Number"; a 124-day trip says "That's 124 days away: pick 60 days or less." I changed the repro: c6-sitter.js line 21 crashed on the now-refused save | out/d9/c6-sitter.txt, out/r7-sitter.txt |

### R6 new findings (part C numbering)

| R6 part C finding | Result on 9839512 | Evidence |
|---|---|---|
| 1. (blocker) Breeding Edit sheets: a no-change save moved a non-ISO date to today and stamped the record | **Fixed.** All 9 breeding entries (Paired, Lock "rex", Clutch, the HA-chat clutch "11/30/2026" with "88°F", Candled, Egg Loss, Hatched, "10/05/2026" Paired, "12/06/2026" Candled) give "No Changes" and nothing is written. Fixing only the incubator boxes on the HA-chat clutch writes only incF / incRh; the date stays "11/30/2026" | out/r6-nochange.txt |
| 2. The card's Supplies Edit wrote On Hand 0 and deleted Expires | **Fixed.** "No Changes" for "2 bags" / "06/2027" and for a Corkbark-made supply | out/r6-card.txt §2 |
| 3. The card didn't read the old values Corkbark reads | **Fixed** for Feeds Every, feed dates, weight dates, sheds, medication courses, prey %, Day target "84-88", quarantine, care "every 2 days", and never-done care (now due today, as Corkbark counts it). **By design, unchanged:** a never-fed animal on the card shows "No Feeds Logged" (no due date), while Corkbark counts from Acquired. The card's Acquired "10/15/2026" shows as typed | out/r6-readers.txt |
| 4. Gear Last and bulb Went In read only as YYYY-MM-DD | **Fixed in both apps.** "06/01/2026" → due Nov 28 / Replace By Jun 1, 2027 | out/r6-readers.txt, out/r6-nochange.txt |
| 5. Hand Over Records let junk through | **Fixed for every R6 case.** 5 of 8 entries and 7 animal values are left out and listed under "Left Out". New leftovers are in new finding 4 | out/r6-junk.txt A |
| 6. Fed kept the usual prey name when another Feeder was picked | **Fixed.** Prey follows the Feeder ("Weaned Rat", 30 g) | out/r6-junk.txt E1 |
| 7. For Sale no-change save rewrote the listing | **Fixed.** "No Changes" for all three; the platform is kept | out/r6-nochange.txt |
| 8. Candled Good and Slugs didn't follow each other | **Fixed.** Good 5 → Slugs 3; a change to Good on reopen moves Slugs. A twin on the Clutch Edit is new finding 6 | out/r6-junk.txt E2 |
| 9. The card's Edit Entry couldn't save "12/20/2026" / "Dec 21, 2026" | **Fixed.** The date shows read and "No Changes" | out/r6-card.txt §1 |
| 10. Corkbark and the card kept supplies in two shapes | **Partly fixed.** The card reads Corkbark's `level`, and a count typed on the card also writes the level. The other direction is still split: new finding 5 | out/r6-card.txt §2, out/r7-corkbark.txt E |
| 11. The script copy accepted junk | **Fixed** for every R6 case (out/r6-junk.txt B). New gaps: new finding 3 | out/r6-junk.txt B |
| 12. The card's Sex box took any text | **Fixed.** It is now a pick list (Not Set / Male / Female / Unknown). An older value is listed "As Saved" with what it reads as, and is kept on a no-change save. The R6 repro now prints `sex ""` only because it writes an invalid value into the select box, which a person can't do (repro artifact, not a bug) | out/r6-junk.txt C, out/r7-card.txt §1 |
| 13. Corkbark showed 4 bulbs, and a 5th blocked every bulb edit | **Fixed.** 5 of 5 shown and editable | out/r6-nochange.txt |
| 14. Bulb no-change save rewrote the bulb | **Fixed** ("No Changes") | out/r6-nochange.txt |
| 15. Vet contact saved as shown rewrote "Dr  Lee" | **Fixed** ("No Changes") | out/r6-nochange.txt |
| 16. The importer kept "2026-02-30" / "12/26" without naming it | **Fixed.** "Row 3: Hatched 2026-02-30 Isn't A Date: Kept As Typed" | out/r6-junk.txt D |

## Part 2: new cases, worst first

### 1. BROKEN: Import A Spreadsheet (a log) fails as a whole on one out-of-range Temp or Prey Weight, and the preview doesn't flag it
- **Repro:** `REPO=<checkout> node repro/r7-import.js` (out/r7-import.txt). Use a log CSV with one good feed row plus one more row:
  - Temp 999 or -60: the preview says "📥 Import 2" with nothing skipped. Tapping Import gives the toast "⚠️ Temp Must Be -40 To 150", **0 entries are stored**, and the sheet stays open. No row is named.
  - Prey Weight 200000: the same, with "⚠️ Prey Weight Must Be 0.01 To 100,000".
  - Control: Temp 85 / RH 60 imports both rows. A sensor CSV with -196.6 °F or 185 °F skips and names that row ("Row 5: Temperature Out Of Range") and imports the rest.
- **Where:**
  - apps/reptile/www/rimport.js:432: a log row's Temp goes into `tempF` with no range check. The sensor path checks it at :376.
  - rimport.js:424: `preyG` has no upper limit.
  - apps/reptile/www/rapp.js:1024: the first entry reptilelogic refuses (it checks these limits since R6) aborts the whole import.
- **Expected:** the row is skipped and named in the preview, as a weight over 100,000 g is (rimport.js:414, "Row 3: Weight 150000 Not Read") and as the sensor path does, and the rest imports.
- **Actual:** nothing imports, and the toast doesn't say which row. A probe's error value (-127 °C) or a typo in another app's export is enough. This came from R6: reptilelogic now refuses the value, but the importer wasn't given the same limits.

### 2. BROKEN (new in Due First): on a Pet Sitter trip, an overdue gear row shows red "26 Days Late"
- **Repro:** `REPO=<checkout> node repro/r7-duefirst.js` (out/r7-duefirst.txt, last section). Set Pet Sitter dates Dec 22 – Dec 28 (today Dec 24). Thermostat is every 180 days, last Jun 1, so due Nov 28.
  - The animal page's Gear row shows `<tdue late> "26 Days Late"`, with the row class `s-ok`.
  - The care rows that are due say "With The Sitter".
  - Today lists nothing, and the Done button isn't highlighted.
  - On 4d219c70 (just before Due First) the same row read "Every 180 Days · Last Jun 1 · Next Nov 28", with no red.
- **Where:**
  - apps/reptile/www/rapp.js:640: the gear row calls `dueLine(g.late)` with no `g.away` check. The care row at :638 checks `c.away`.
  - apps/reptile/www/rmodel.js:491-494: sets `g.away = true; g.isDue = false` and leaves `g.late`.
- **Expected:** "With The Sitter", as the care rows show (AGENTS.md:289: "On the trip scheduled feeds, care, gear and UVB bulbs that are due show nothing … 'With The Sitter'").
- **Actual:** a red overdue line that nothing else on the page agrees with.

### 3. BROKEN: the script copy (reptilelogic.js, and the R6 HA prompt) still lets several kinds of junk through
- **Repro:** `REPO=<checkout> node repro/r7-script.js` (out/r7-script.txt). Every call below returns ok and is stored. Section C shows what Corkbark then displays.
- **reptile_update:**
  - `archived: "no"` or `"false"`: **the animal is archived.** It leaves the Animals list, Today and reminders, because `!!"no"` is true. rmodel.js:295 and the card's `cleanAnimal` read it as true.
  - `noFeedTracking: "false"`: the page says "Feeding Not Tracked" and the feeding reminders stop.
  - `price: -150` and `price: "abc"`: Details shows "Paid -150" and "Paid abc". `price` is the field Paid uses in both apps (rapp.js:823, the card's `ed_price`). The check is on `paid` (reptilelogic.js:96, and the prompt's table row `paid`), which no app writes: `{paid: -150}` is refused, `{price: -150}` isn't.
  - `careSet: {mist: "2099-01-01"}`: Misting shows "Due In 26312 Days", so it is never reminded. `careSet` isn't checked at all.
  - `gear: [{every: -5, last: "2099-12-01"}]`: Details shows "UVB Tube (Every -5 Days)" and the Gear row "Last Dec 1, 2099". Only "is a list" is checked (reptilelogic.js:136).
  - Also stored:
    - bulbs with installed "not a date" and months 999;
    - careOwn with every -3 and a blank name;
    - forSale with since 2099 and price "-5";
    - trackWeight / keepExact "no";
    - feedMode "bogus";
    - acquired "2099" and "2026-02-30" (a digit is enough, reptilelogic.js:105-106);
    - tgt key "foo": 999.
- **reptile_log:**
  - A clutch of 0 eggs. The form refuses this with "Eggs Laid: Enter How Many (1 Or More)".
  - A clutch with good 50 / slugs 40 of 8 eggs.
  - **hatch 400 on an 8-egg clutch**: Luna's page says "8 Eggs … 400 Of 8 Hatched · 400 Waiting To Be Added".
  - eggloss 300 on the same clutch.
  - A candle on a clutchId that doesn't exist.
  - A reading with no temp or humidity.
  - A care entry with no care key, or with "bogus".
  - A clutch with expect "2099-99-99".
  - A handle entry with minutes -30.
  - A shed with quality `<img …>` (stored; shown escaped).
- **Where:** app/www/reptilelogic.js:60-90 (`checkLog`: no check against the clutch, no 1-egg minimum, nothing on `expect`, `care`, `minutes`, or an empty reading) and :92-138 (`checkChanges`: no `price`, `careSet`, booleans, gear / bulb / careOwn items or forSale). The prompt doc's tables have the same gaps, so the live scripts will too once it is applied.
- **Expected:** refusals naming the field, as for the R6 cases, with true/false read as booleans or refused, and breeding counts checked against the clutch the way the forms check them (rbreedui.js "Only N Eggs Are Still Incubating").
- **Actual:** stored. The worst results are an animal silently archived or untracked, and breeding counts that can't add up.

### 4. BROKEN: Hand Over Records still lets some junk through, and two Left Out lines are wrong
- **Repro:** `REPO=<checkout> node repro/r7-corkbark.js` (out/r7-corkbark.txt, section A). The file adds "Ivy" with 6 entries.
  - **A feed's own `sortKey` from the file decides Last Fed.** A Dec 1 feed with sortKey 9e15 becomes the last feed, so the page says "Last Fed 3 Weeks Ago · Old Feed" and "Feed Overdue Since Dec 8", although a Dec 19 feed is in the same file.
  - careSet "2099-01-01" gives "Misting Due In 26312 Days".
  - A clutch of 9,999 eggs (the form's limit is 500) with expect "2099-01-01": "Ivy · 9999 Eggs · Hatch Expected In 26309 Days".
  - Also stored: a care entry "bogus", a handle with minutes -30, feedMode "bogus", stage "<b>x</b>", careOwn name "   ".
  - Left Out says "Care Every  Days Not Used" for a null care value, with no value and a double space.
  - Left Out says "Shed 2026-02-30: Date Not Read, Kept Without A Date", but the stored entry keeps `date: "2026-02-30"`.
- **Where:**
  - apps/reptile/www/rapp.js:932: the entry keeps the file's `sortKey` / `ts`. rmodel.js `cleanLog` sorts by it.
  - apps/reptile/www/rimport.js:72-76: careSet is checked for shape only, not against today.
  - rimport.js:107: ENTRY_NUM count allows up to 100,000 for every type. Clutch `expect` isn't checked.
  - rimport.js:125 (the null care line) and :131 (the shed line).
- **Expected:** the forms' limits, as R6 #27 promised: no future dates, a clutch of 1 to 500, the sort key worked out from the date. Left Out names what was really left out.
- **Actual:** these values arrive and drive due dates. They need a damaged or hand-edited file.

### 5. CONFUSING (two readers, owner link): Corkbark's Restocked doesn't clear the count the card reads
- **Repro:** r7-corkbark.js section E. Paper Towels is stored with `qty: 0, low: 1, level: "out"` (a count the card wrote).
  - Corkbark → Restocked gives "✅ Paper Towels: Plenty" and stores `level: "ok"` with `qty: 0`.
  - Corkbark then reads "ok" (Plenty).
  - The card reads `isLow: true, out: true`, and its main page Supplies says "Paper Towels Out".
  - Corkbark → Low on Calcium (qty 5) gives the card "Low: 5".
- **Where:**
  - apps/reptile/www/rapp.js:2116 (`supplyLevel` sets only `level`).
  - cards/reptile-room-card.js:992 (Low / Out also from `qty <= low`).
- **Expected:** one meaning: Corkbark's level wins over the count, or Corkbark clears or sets the count when it sets a level.
- **Actual:** the two apps disagree about the same supply. This is what is left of R6 #10. It reaches users only through the owner link.

### 6. CONFUSING (competing inputs): Clutch Edit rewrites the stored Slugs when only Eggs Laid is changed
- **Repro:** r7-corkbark.js section B1. The clutch is stored with Eggs 8, Good 6, Slugs 2. Edit → type 10 in Eggs Laid and touch nothing else.
  - Slugs changes to 4 in the form.
  - Save writes `count 8 → 10` and `slugs 2 → 4`.
- **Where:** apps/reptile/www/rbreedui.js:480-491. `s.typed` starts empty, so the stored Good and Slugs count as "not typed", and a change to Eggs makes Slugs follow Good.
- **Expected:** on Edit, the stored values count as typed. Eggs Laid then changes nothing else, or the sheet says what moved. The usual correction is "2 more good eggs".
- **Actual:** the slug count changes behind a box nobody touched. It is visible in the form before Save, so this is CONFUSING rather than DATA. Kind flipped and flipped back, and the new-Candled follow (Slugs 3, then Good 4), are clean (B2, B3).

### 7. CONFUSING (Due First): Corkbark's UVB bulb rows don't lead with when they are due
- **Repro:** r7-duefirst.js. A T8 bulb that went in Nov 1, 2025 reads `<tx> "Went In Nov 1, 2025 · Replace By May 1 (237 Days Ago) · Typical For T8: 6 Months"`. That is the small soft line, with no due line. The gear row two sections below leads with red "26 Days Late".
- **Where:** apps/reptile/www/rapp.js:1795-1797 (`lightingHtml`).
- **Expected:** the spec lists only Corkbark Care / Gear, so this may be on purpose. A UVB bulb is a replace-every-N-months schedule like gear, and a bulb 237 days overdue is the row most worth leading with "Overdue".
- **Actual:** the overdue state is only in the row class and the fine print.

### 8. POLISH (Due First): wording and shape differ between Corkbark, the card and the spec
- **Repro:** r7-duefirst.js (out/r7-duefirst.txt, "Checks").
  - **Overdue wording.** Corkbark's big line says "5 Days Late" (apps/reptile/www/rapp.js:249). The spec and the card say "Overdue 5d" (cards/reptile-room-card.js:896). Corkbark's "Due In 30 Days" against the card's "Due In 30d" is the app's own style, but "Late" isn't "Overdue".
  - **Gear with no schedule (Corkbark).** It keeps "Last Nov 1" in the small `.tx` line with no big line (rapp.js:640). The card makes the last date the big line, "Done 50d Ago" (reptile-room-card.js:904), as the spec says.
  - **Gear with a schedule but never logged (Corkbark).** It reads "Every 90 Days · Not Logged Yet", schedule first. Corkbark's care rows read "Not Logged Yet · Every 30 Days", and the spec reads "Never Logged · Every 60 Days".
  - **Never-logged wording.** Corkbark care and the card's care say "Not Logged Yet". The card's gear says "No Date Yet", as its big line. The spec says "Never Logged".
  - **The verb for the same gear piece.** The card says "Done 203d Ago" (kind other). Corkbark says "Replaced 7 Months Ago".
- **Expected:** one wording across apps, and the spec's order (last done first, then the schedule).

### 9. POLISH: Import A Spreadsheet drops or changes some values without naming them
- **Repro:** r7-import.js and r7-corkbark.js section D. None of these is listed under Rows Skipped:
  - **A list of animals:**
    - Sex "probably female" and "🐍" are dropped (rimport.js:330).
    - Temp "999" and Humidity "500%" / "-5" are stored as Day Temps / Humidity text (rimport.js:343).
    - Hatched "1800-01-01" is named "Isn't A Date: Kept As Typed" (rimport.js:338). It is a date, too long ago, and it is still kept.
  - **A log:**
    - Humidity 500 becomes a note "Temp".
    - Prey weight -3, count 0 and count 1e9 are dropped.
    - Count 2.5 becomes 2.
    - Length -40 turns the row into a note "Weighed".
- **Expected:** each one is named, as weights are.

### 10. POLISH: Feeder cultures: Edit saved with nothing changed rewrites the culture
- **Repro:** r7-corkbark.js section C.
  - "fruit flies #1" becomes "Fruit Flies #1".
  - A culture whose started is "12/01/2026" shows an empty Started box, and the save sets `started` to today. That restarts its schedule.
  - care "3" becomes 3.
  - The toast is "✅ Saved …", never "No Changes".
- **Where:** apps/reptile/www/rfeeders.js:120-133 (no change check; `start.v || R.today()`) and :34 (`clean` reads `started` only as YYYY-MM-DD, not through readDate like every other Corkbark date).
- **Reach:** only an older or hand-edited backup, because Corkbark writes cultures title-cased and ISO.

## The four classes: every case found
- **Competing inputs:**
  - Cases: new finding 6.
  - Clean: Fed's Prey follows the Feeder; Candled Good / Slugs follow each other; the Kind redraw keeps the opening state; Expected Hatch over the window is named.
- **Two readers for one value:**
  - Cases: new findings 5 and 8 (the same gear says "Done" on the card and "Replaced" in Corkbark).
  - Clean: every R6 reader case (out/r6-readers.txt); gear "06/01/2026" with every "180 days" and careSet "12/01/2026" in both apps.
  - By design: the card has no Maintenance Days and no own care items (AGENTS.md:289-290), and it feeds on Saturdays.
- **Saves that change what wasn't touched:**
  - Cases: new findings 6 and 10.
  - Clean in Corkbark (each opened and saved with nothing changed, then with one box changed): Edit Animal on the R6-reader shapes (targets ["84°F","88°F"], prey % "10-15%", care "every 2 days", careSet "12/01/2026", sex "0.1", gear Last "06/01/2026"), For Sale, a bulb, every breeding sheet, Vet, Edit Entry.
  - Clean on the card: Edit Animal on the same shapes, and Edit Entry on 13 kinds of entry only Corkbark writes (clutch, the HA-chat clutch "11/30/2026", candle, pair, care, gear, bulb, dose, move, brumation, a dusted live feed, a night reading, handling minutes). With nothing changed each gives "No Changes"; with only the note changed, nothing else is written (out/r7-card.txt, out/r7-ckedit.txt).
- **Junk that gets through:**
  - Cases: new findings 1, 3, 4 and 9.
  - Clean: every Corkbark form box (0 FAIL in out/d9/c1-table.md), every card form box (out/d9/c4-card.txt), the sensor CSV path, the Pet Sitter phones.

## Part 3: the new "Due First" rows

Checked in Corkbark (animal page Care Schedule, Gear, UVB & Heat Bulbs) and in the card (animal popup Care block), with
care due 5 days late, today, in 1, 3, 4 and 30 days, never done; gear overdue, with no schedule, and never logged;
bulbs; and a Pet Sitter trip. Source: out/r7-duefirst.txt.

| Spec point | Corkbark | Card |
|---|---|---|
| Big line is the due status | **Yes** for care and scheduled gear (`.tdue` under the name). **No** for bulbs (finding 7) | **Yes** (`.duebig`) |
| Due In / Due Today / Overdue wording | "Due In 30 Days", "Due Today", **"5 Days Late"** (finding 8) | "Due In 30d", "Due Today", "Overdue 5d" |
| Colored by urgency | Overdue `late` (red); today and 1-3 days `warn` (amber); 4+ days plain. Correct | Overdue `late`; today and 1-3 days `warnc`; 4+ plain. Correct |
| Small line = last done + schedule | "Misted 2 Days Ago · Every 3 Days", "Not Logged Yet · Every 30 Days" (Maintenance Days note after it). Gear: "Replaced 7 Months Ago · Every 180 Days" | "Misted 2d Ago · Every 3 Days". Gear: "Done 203d Ago · Every 180 Days" |
| No schedule leads with last done | Gear "Last Nov 1" is the only line, but in the small style (finding 8) | "Done 50d Ago" as the big line. Correct |
| Rows with two actions name which one is due | None: every Corkbark and card schedule row has one button | None |
| On a Pet Sitter trip | Care: "With The Sitter". **Gear: red "26 Days Late"** (finding 2) | (the card has no trip) |

Not checked: how big the big line looks, wrapping on a narrow phone, and contrast. The card's `.duebig` has no CSS
rule, so it is normal-size text above `.small` text.

Release blockers: none
