Report for R6 part C
Commit tested: 9061e60

Part C covers Corkbark (apps/reptile) and the Reptiles dashboard card (cards/reptile-room-card.js). It has two parts: (1) the D9 part C repros run again on 9061e60, and (2) a hunt for new cases of the four R6 classes.

**How I tested**
- Corkbark ran in jsdom with the D9 boot (`repro/lib.js`). The card ran on the D9 card rig (`repro/card-rig.js`), and the old record shapes came from `repro/oldseed.js`.
- The D9 repros are copied unchanged into `repro/d9/`, except for two things: the default REPO is now `/root/w/r6wC`, and output goes to `out/d9/`. I used `c7-comma.js` as it was, but it reads only the toast, while Corkbark now refuses in the sheet's error line. So `repro/r6-confirm.js` reads that line instead.
- The new repros are `repro/r6-readers.js`, `r6-nochange.js`, `r6-card.js`, `r6-junk.js` and `r6-confirm.js`. Their output is in `out/`. `repro/run-all.sh` runs everything with `REPO=<checkout>`.
- WT is unchanged (`git status` is clean). I added no worktrees.

**What I couldn't run**
- Playwright and Chromium aren't installed, so nothing here checks layout, drawing or PDFs. Text was read from the DOM.
- jsdom clears an impossible value in a `type="date"` box the way a WebView does, so a stored "12/20/2026" shows as an empty box. That is the cause of several findings below, and a real phone does the same.
- The live Home Assistant scripts weren't run, because that would mean contacting an outside service. I tested their JS copy, `app/www/reptilelogic.js`.
- Corkbark's owner-only HA link (`apps/reptile/link/rlink.js`, test builds) wasn't booted. Findings that need records to cross between the card and Corkbark say so.

## Release blockers

1. **DATA, Corkbark:** the Edit sheets for breeding entries are the D9 blocker 6 twin. Paired, Lock and the other pairing kinds, Clutch, Live Birth, Candled, Egg Loss and Hatched, saved with nothing changed, move a date that isn't YYYY-MM-DD to today. See new finding 1.

## Part 1: D9 part C findings re-run (`repro/d9/`, `out/d9/`)

| D9 part C finding (main D9 #) | Result on 9061e60 | Evidence |
|---|---|---|
| 1. A feed or refusal dated in another shape stops Corkbark starting (blocker 3) | **Fixed.** The app starts with all 9 date shapes × 9 entry kinds. "12/18/2026", "Dec 18, 2026" and ISO-with-time are read as Dec 18. "12/18", "", null and "2026-02-30" count as no date and are left out of due dates. Hand-over and Restore keep the entry. | out/d9/c2-startcrash.txt, c2-handover-date.txt |
| 2. A decimal comma is read as a bigger number (blocker 4) | **Fixed.** "3,5" g, "0,05" mL and "29,5" °F are refused with "⚠️ Weight: Use A Period For Decimals (3.5)" and nothing is saved. "1,250" saves 1250. "0x10", "1e3" and "1 5" are refused in every box: 0 FAIL rows in out/d9/c1-table.md. I changed the repro: c7 read only the toast, so r6-confirm reads the sheet's error line. | out/r6-confirm.txt, out/d9/c1-fields.txt |
| 3. Edit Animal no-change save throws away typed values (blocker 5) | **Fixed.** All 5 old shapes give "No Changes" and nothing is written. One change (Notes) writes only `notes`. Betty's "60 days" no longer blocks the save. | out/d9/c3-save.txt |
| 4. Edit Entry no-change save moves "12/20/2026" to today and turns "sections" into a whole shed (blocker 6) | **Fixed for Edit Entry.** All 11 old entries give "No Changes". "sections" reads as In Pieces in Overview, History and the CSV. **The same bug is still in the breeding sheets**: new finding 1. | out/d9/c3-save.txt, out/d9/c2-old.txt |
| 5. Restore drops non-ISO entries and clears Acquired / Hatched text (blocker 7) | **Fixed.** The backup reads back 5 animals and 11 entries, with 0 damaged and every record byte-identical. | out/d9/c2-old.txt "Backup" |
| 6. The card's Edit no-change save clears a text Acquired and changes gear kinds (blocker 8) | **Fixed.** All 5 animals give "No Changes". The gear round trip keeps heat, other and uvb in both apps. | out/d9/c4-card.txt, c8-gear.txt |
| 7. Feeder and Supply no-change saves clear "30g" and "06/2027" (D9 #16) | **Fixed in Corkbark** ("No Changes"). **Still broken on the card:** the Supplies Edit deletes "06/2027" and writes On Hand "2 bags" as 0. See new finding 2. | out/d9/c3-save.txt, out/r6-card.txt |
| 8. Old text isn't read as a number or date (D9 #18) | **Fixed in Corkbark:** "every 10 days" → 10, "10-14" → 10, "52g", "60%", "84-88", "10-15%", "30g", Acquired "10/15/2026" (now due), Quarantine "12/01/2026", Payday "12/19/2026". **Still broken on the card** (the table's "Card shows" column), and gear and bulb dates aren't read in either app. See new findings 3 and 4. | out/d9/c2-old.txt, out/r6-readers.txt |
| 9. Dashboard-only fields aren't shown in Corkbark (D9 #28) | **Fixed.** Day / Night Temps, Humidity, Lineage, Enclosure Type / Size and Paid show in Details, Search ("warm hide" finds Loki), the Animals CSV and the Pet Sitter Sheet. A target read from the text says "Read From Day Temps". | out/d9/c2-old.txt |
| 10. Refusals don't name the fix (D9 #19) | **Fixed.** Examples: "Feeds Every: Enter A Whole Number From 0 To 3,650", "Paid: Can't Be Negative". | out/d9/c1-fields.txt |
| 11. A no-change save is refused over an untouched box (D9 #29) | **Fixed for Edit Animal, Edit Entry and the card's Edit Animal.** Twins remain in For Sale ("150 obo"), Bulb (Went In "06/01/2026"), an HA-chat clutch ("88°F") and the card's Edit Entry (date "12/20/2026"). See new findings 1, 4, 7 and 9. | out/r6-nochange.txt, out/r6-card.txt |
| 12. The importer says columns are read that aren't, and turns unread weights into notes (D9 #30) | **Fixed.** Temp / Humidity are stored, "Spring 2024" and "2024" are kept, "1 lb" = 453.6 g, "in sections" = In Pieces, and each weight it can't read is named ("Row 4: Weight ½ Not Read"). **Changed on purpose:** a Hatched / Acquired that isn't a date is kept as typed (AGENTS.md:284). The leftover gap is new finding 16. | out/d9/c5-import.txt |
| 13. Hand Over drops care, prey % and feeding text (D9 #17) | **Fixed.** Care "2" → 2, ["10","15"] → [10,15], "every 10 days" → 10, tgt "84-88" → [84,88], and the temps text and every entry arrive. Quarantine Since / Days aren't carried: they aren't in `ANIMAL_KEEP` (rimport.js:31), probably on purpose because it is the seller's quarantine. Junk values also get through: new finding 5. | out/d9/c5-import.txt, c2-old.txt |
| 14. "2026-02-30" passes as a real date in the model (D9 #34) | **Fixed in the model:** a feed or brumation dated Feb 30 counts as no date. The importer and Hand Over still keep it as text (new findings 5 and 16). | out/d9/c2-startcrash.txt |
| 15. The script copy takes text in number fields and answers "ok" | **Still broken.** reptilelogic.js didn't change since 57c100f, and there is no HA-prompt doc for the reptile scripts (Siphon and Leaflitter got one). More cases are in new finding 11. | out/d9/c10-halogic.txt, out/r6-junk.txt B |
| 16. The Pet Sitter Sheet takes a phone with no digits, and the 120-day trip hint contradicts itself (D9 #34) | **Still broken.** Vet phone "call me" saves through the sheet (app/www/sitter.js:515), and the Vet contact sheet refuses the same value (rapp.js:1991). A 120-day trip still says "60 days with the sitter … Back Sat, May 1" over a 6-day preview. sitter.js is shared with Siphon and Leaflitter. | out/d9/c6-sitter.txt |

## Part 2: new cases, worst first

### 1. DATA (release blocker): breeding Edit sheets saved with nothing changed move the date to today and stamp the record
- **Repro:** `REPO=<checkout> node repro/r6-nochange.js` (out/r6-nochange.txt, section "Breeding and other entries"). Each entry is opened with ✏️ (`editlog`) and saved without typing.
  - Paired dated "10/05/2026" → `date: "2026-12-24"` (today).
  - Candled dated "12/06/2026" → today.
  - A Clutch dated "11/30/2026", written by the HA chat with incF "88°F" and incRh "90%":
    - The first save is refused with "⚠️ Incubator Temp: Enter °F Between 50 And 110", a box nobody touched.
    - After fixing only that box, the save also moves the laid date to today. That resets the hatch window and countdown. It also writes "perlite" → "Perlite".
  - Every no-change save of a breeding entry, ISO-dated too, writes `updated` / `v` and rebuilds the line ("✅ Saved: …", never "No Changes"). Lock "rex" becomes "Rex".
  - A Candled with no stored slugs gets `slugs: 2` written (eggs − good).
- **Where:**
  - apps/reptile/www/rbreedui.js:176: `dateBox` puts the raw stored date in a `type="date"` box, so "10/05/2026" shows empty.
  - rbreedui.js:274, :291, :331: `R.dateIn("b_date")`.
  - rapp.js:1349: `dateIn` turns an empty box into today.
  - rbreedui.js:271-360 (`save`): has no `anyChanged()` / `same()` check, unlike saveEditLog (rapp.js:1719-1722).
  - rbreedui.js:259-266: `rewrite` stamps and re-titles every time.
- **Expected:** what D9 #6 now does for Edit Entry. Read the stored date for the box ("10/05/2026" is Oct 5) or keep it unless changed, keep untouched boxes, and write nothing on no change ("No Changes").
- **Actual:** the pairing or clutch silently moves to today. Old breeding entries come from the HA chat (`script.reptile_log` takes any `date`), from older builds, and through the owner link.

### 2. DATA (card): Supplies Edit saved with nothing changed writes On Hand 0 and deletes Expires
- **Repro:** `REPO=<checkout> node repro/r6-card.js` (out/r6-card.txt, section 2).
  - Sphagnum, stored `qty: "2 bags"` and `expires: "06/2027"`: the form shows On Hand "0" and Expires "". Save gives "✅ Saved Sphagnum" with `qty: "2 bags" → 0` and `expires: "06/2027" → (gone)`.
  - A Corkbark-made supply (`level: "ok"`) saved the same way gains `qty: 0`.
- **Where:**
  - cards/reptile-room-card.js:915: `rNum(x.qty)` makes unreadable text 0, and `realDate(x.expires)` turns "06/2027" into "".
  - :939-946: `qty … : 0`, then `else delete d.expires`. There is no no-change check.
- **Expected / actual:** as D9 #7 now is in Corkbark (`readExpiry` reads "06/2027" as Jun 30, 2027; text On Hand is kept), and "No Changes". Instead the stored values are replaced. This is the card half of D9 #7.

### 3. BROKEN: the dashboard card doesn't read the old values Corkbark reads (two readers for one record)
The same items were drawn by both apps, with both clocks on Dec 21, 2026.
- **Repro:** `REPO=<checkout> node repro/r6-readers.js` (out/r6-readers.txt).

| Stored (HA chat or an older build) | Corkbark | Card |
|---|---|---|
| Feeds Every "every 10 days" / "10-14" / "2 weeks" | 10 / 10 / 14 days | `""`: no Feeds Every line; the next feed is worked out with 7 days |
| Fed, dated "12/18/2026", "Dec 18, 2026" or "2026-12-18T10:00:00" | Last fed Dec 18, next Dec 25 | "No Feeds Logged" |
| Weight dated "12/15/2026" | 1500 g on Dec 15 | 1500 g with no date |
| Shed dated "11/15/2026" | counted | dropped from Sheds |
| Medication course from "12/18/2026" | "Baytril: Day 4 Of 7, Dose Due" | no course |
| Prey % "10-15%" | prey check, "Time To Size Up" | no prey check |
| Day target "84-88" | Day Temp 84–88°F | no Day Target |
| Quarantine Since "12/01/2026" | Day 21 of 60 | no quarantine |
| Care Misting "every 2 days" | every 2 days | no schedule |
| Care Misting every 2, never done, no `careSet` (HA chat) | Due today | due 2 days from today, every day, so never due |

- **Where (cards/reptile-room-card.js):**
  - :98 (`cleanRLog`: `realDate(d.date) ? d.date : ""`).
  - :88 (feedDays through `rNum`, which reads "10 days" but not "every 10 days", "10-14" or "2 weeks").
  - :89 (preyPct must be an array).
  - :78 (`tgtRows` arrays only).
  - :993 (`_quar` needs ISO).
  - :981-983 (`_courses` uses the raw date).
  - :187-189 (care `rNum`; `from = … || today`).
  - Corkbark's readers are in rmodel.js (`readDays`, `readRange`, `readDate`, line 291 for animal dates, 276 for log dates).
- **Expected / actual:** one reading of a stored value in both apps (AGENTS.md:284 "Old stored text is read" covers Corkbark only). The dashboard instead shows a different schedule, and no feed, quarantine or medication course, for records the HA chat wrote. This is the card half of D9 #8.
- **Not counted here:** the card feeding on Saturdays is by design. That the card's Day / Night Temps text gives no targets is by design too (AGENTS.md:305).

### 4. BROKEN: gear "last" and bulb "went in" dates are read only as YYYY-MM-DD, in both apps
- **Repro:** r6-readers.js `gr1` and `bu1`, and r6-nochange.js bulb `b1`.
  - Gear Thermostat every 180, last "06/01/2026": Corkbark and the card both show last "" and due "", so it is never reminded.
  - A UVB bulb that went in "06/01/2026" shows "Add The Date It Went In" with no Replace By.
  - Its Edit sheet shows an empty Went In box and refuses a no-change save with "⚠️ Went In: Pick The Date The Bulb Went In".
- **Where:**
  - apps/reptile/www/rmodel.js:191 (`realDate(b.installed)`) and :467 (`realDate(g.last)`).
  - cards/reptile-room-card.js:196.
  - rapp.js:1809 (the sheet shows `raw.installed`) and :1820-1828.
  - Every other Corkbark date goes through `readDate`.
- **Expected:** read as Jun 1 like the other dates (AGENTS.md:284: "every date … is read through rmodel.js").
- **Actual:** the schedule is silently off.

### 5. BROKEN: Hand Over Records lets junk values through
- **Repro:** `REPO=<checkout> node repro/r6-junk.js` (out/r6-junk.txt, section A). A damaged or hand-edited file adds "Pip" with 8 entries ("✅ Added Pip With 8 Entries"). Every value is stored and used as given:
  - weights -5, 99999999 and "abc"; the page says "Weight 99999999 g (3527399 oz)";
  - a feed dated 2099-01-01 with preyG -3 and count 1e9; the page says "Last Fed Jan 1, 2099 · Next Feed Jan 8, 2099", so no feeding reminder for 72 years;
  - a reading of 999°F and 500%;
  - a medication with days -4 and dose 1e9;
  - a shed dated "2026-02-30" and quality "<b>bad</b>";
  - targets `[500,-40]` and RH `[-5,900]` (shown as "Day Humidity -5–900%");
  - care every -2 and 99999 days ("Every 99999 Days");
  - sex "🐍🐍" and Hatched 2099.
- **Where:** apps/reptile/www/rimport.js:
  - :112-115 (`readHandover` keeps any string or number in an entry; only the type is checked);
  - :55-62 (`tgt` and `care` take any finite number);
  - :53 (Hatched is never checked against today);
  - :79 (any string up to 200, sex included).
  - The comment at :108 says "a crafted or damaged file can't add more". That holds for which fields arrive, not for their values.
- **Expected:** the same range checks the forms use (weight > 0 up to 100000, no future dates, temp -40 to 150, RH 0 to 100, days 1 to 3650), with a value that fails left out and named on the sheet.
- **Actual:** junk is stored and drives due dates and warnings.

### 6. DATA: Corkbark's Fed form keeps the animal's usual prey name when another Feeder is picked
- **Repro:** r6-junk.js E1. Rex usually eats Small Rat. Open Fed and pick Feeder "Weaned Rat":
  - Prey Weight follows (40 → 30), but Prey stays "Small Rat".
  - Save stores `prey: "Small Rat"`, `preyG: 30` and `freezerItem: "weaned_rat"`, and toasts "Weaned Rat Taken From The Freezer". The freezer goes to Weaned Rat 9.
  - History and Last Fed say "Small Rat".
- **Where:** apps/reptile/www/rapp.js:
  - :1196 (Prey starts as `a.prey`);
  - :1383-1386 (only Prey Weight follows the Feeder: "competing inputs (D9)");
  - :1476.
- **Expected:** Prey follows the Feeder pick until typed, as Prey Weight does. The card already does this (reptile-room-card.js:1765 uses the picked size's name).
- **Actual:** the log names a food that wasn't fed.

### 7. DATA (minor): For Sale saved with nothing changed rewrites the listing, and refuses a text price nobody touched
- **Repro:** r6-nochange.js, section "For Sale".
  - Luna: `forSale {price: "$150", note, platform: "MorphMarket"}` becomes `{price: 150, note}`. The platform is gone, `updated` / `v` are stamped, and the toast says "✅ Luna Is For Sale".
  - Cy, in Corkbark's own shape, is stamped with no change.
  - Bo's "150 obo" gives "⚠️ Price: Enter A Number" over the untouched box.
- **Where:** apps/reptile/www/rapp.js:833-839. `fs` is rebuilt from since, price and note only, and there is no change check.
- **Expected / actual:** "No Changes" and the stored fields kept / a rewrite and a stamp. A stamp makes the phone's record win the next sync on the owner link: "Corkbark keeps the newer record whole".

### 8. CONFUSING: Candled's Good and Slugs don't follow each other, so eggs drop out of every count
- **Repro:** r6-junk.js E2. Clutch of 8 eggs:
  - Candled opens with Good "8" and Slugs "0". Typing Good 5 and saving gives "5 Good · 0 Slugs".
  - The clutch then reads Eggs 8, Good 5, Slugs 0, Still Incubating 5. 3 eggs are in no count.
  - An old candle with no `slugs` gets eggs − good written on a no-change save (finding 1).
- **Where:** apps/reptile/www/rbreedui.js:238 (Slugs starts as `c.slugs`) and :335-341.
- **Expected:** Slugs follows Good (8 − 5 = 3) until typed, or the sheet says "3 Eggs Not Counted".
- **Actual:** the numbers don't add up and nothing says so.

### 9. CONFUSING (card): Edit Entry can't save an entry dated "12/20/2026" or "Dec 21, 2026", even with nothing changed
- **Repro:** r6-card.js, section 1. Loki's weight "12/20/2026" and Kyle's "Dec 21, 2026" show an empty Date box. Save gives "⚠️ Pick A Date". The note can't be edited without re-picking the date.
- **Where:**
  - cards/shared.js:1650 (`type="date"` with the raw value);
  - shared.js:1679 (`_okDate(v, {required: true})` unless `v === old.date`).
  - The card's own Edit Animal shows such dates in a text box (reptile-room-card.js:1470).
- **Expected / actual:** keep the date when the box is left as shown, or show it read (Corkbark's Edit Entry does) / the save is refused.

### 10. CONFUSING (owner link): Corkbark and the card keep supplies in two shapes on one list
- **Repro:** r6-card.js, section 2.
  - Corkbark's `level: "ok"` / `"out"` supplies show on the card as "Low: 0", every one of them.
  - Corkbark reads the card's counted supplies by `level` and calls them "ok" (never Low).
- **Where:** apps/reptile/www/rmodel.js:534 (level) versus cards/reptile-room-card.js:915 (qty / low). Both read `todo.reptile_supplies` (rstore.js:145 and rlink.js:5).
- **Expected / actual:** one shape, or each app reads the other's / each shows the other's items wrongly. This only reaches users through the owner link.

### 11. CONFUSING: the voice script copy accepts junk, and an animal named only spaces renames it to ""
- **Repro:** r6-junk.js B and out/d9/c10-halogic.txt. Every call below returns ok and is stored:
  - `reptile_update`: feedDays "abc", -3 and 0.5; acquired "2099-01-01" and "not a date"; sex "🐍"; qDays "forever"; tgt [90,80] and "hot"; care -2; preyPct [50,5]; gear "UVB".
  - `{name: "   "}` stores `name: ""` and renames the item to "".
  - `reptile_log`: weight 0 and -1500; preyG 1e9 with count -2; feeds dated 2099-01-01 and "yesterday"; a reading of 999°F / -5%; a medication with days -3 and dose "lots"; a sale of -$100 with count 0; a freezer buy of -10 for -$20; type "bogus".
- **Corkbark is defensive** with what it reads: a tgt with min > max or a preyPct [50,5] is ignored silently, feedDays -3 reads as none, and 0.5 as 1.
- **Where:** app/www/reptilelogic.js:47-66 (log), :70-95 (update; :89 `String(ch.name || …).trim()`).
- **Expected / actual:** refusals naming the field, as fishlogic and isopodlogic now do (`readArg`, test3172 / test3226), with a reptile HA-prompt doc / "ok". This is D9 #15, still open.

### 12. CONFUSING: the card's Sex box takes any text, and Corkbark can't use it
- **Repro:** r6-junk.js C.
  - The card's Edit saves "Mael", "🐍" or "probably female" with "✅ Saved Rex". Corkbark shows them as typed. `sexOf` gives "", so the animal is neither male nor female for breeding.
  - "0.1" is read as Female.
- **Where:** cards/reptile-room-card.js:1476 (`t("sex", "Sex")`, a free text box) and :1513. Corkbark uses chips (Male / Female / Unknown).
- **Expected / actual:** a pick list, or text read with `sexOf` and refused otherwise / anything is stored.

### 13. POLISH: Corkbark shows at most 4 bulbs, and a 5th stored one blocks every bulb edit
- **Repro:** r6-nochange.js, "Ivy (5 bulbs stored …)".
  - The page lists 4 of the 5 bulbs, and bulb 5 opens "This bulb is gone".
  - Editing bulb 1 is refused with "⚠️ Up To 4 Bulbs For One Animal".
- **Where:** apps/reptile/www/rmodel.js:188 (`slice(0, BULB_MAX)`) and rapp.js:1836 (the count is checked on an edit too).
- **Reachable:** only via the HA chat (`bulbs` in `changes`).

### 14. POLISH: bulb Edit saved with nothing changed still rewrites the bulb
- **Repro:** r6-nochange.js, bulbs b2-b4:
  - months "12" is dropped when it equals the type's usual;
  - "basking bulb" becomes "Basking Bulb";
  - a bulb with no type gains `type: "t5", brand: "", strength: ""`.
  - Each is stamped, and the toast says "✅ Saved …".
- **Where:** apps/reptile/www/rapp.js:1815-1840 (no change check).

### 15. POLISH: Vet contact saved as shown rewrites the name
- **Repro:** r6-nochange.js. "Dr  Lee" (two spaces) becomes "Dr Lee", with "✅ Vet Saved".
- **Where:** apps/reptile/www/rapp.js:1990-1993 (it compares after collapsing spaces).

### 16. POLISH: Import keeps an impossible or yearless Hatched / Acquired as text without naming it
- **Repro:** r6-junk.js D. "2026-02-30", "13/40/2025" and "12/26" are stored and shown as typed ("Hatched 2026-02-30"). Rows Skipped stays empty, while a future Acquired is named ("Is In The Future: Not Used").
- **Where:** apps/reptile/www/rimport.js:283-287.
- **On purpose:** kept as typed (AGENTS.md:284). Only the naming is missing.

## The four classes: every case found
- **Competing inputs:** new findings 6 and 8 (cases).
  - Clean: Prey Weight follows the Feeder; Feeds Every 0 follows Don't Track; bulb Replace After follows its Type; Expected Hatch over the computed window says "Your Expected Date".
  - Documented and left as is: the card's Paid versus Purchase entries; Feeding Day versus Maintenance Days versus Payday; the card's Temps text versus Targets.
- **Two readers for one value:** new findings 3, 4 and 10 (cases), and the card's never-done care rule (inside 3).
  - Clean inside Corkbark: breeding, the Vet Sheet, the Pet Sitter Sheet and the model all read targets, weights, dates and Feeds Every the same way. `a.tgt` is normalized in the model, and the sitter uses it.
- **Saves that change what wasn't touched:** new findings 1, 2, 7, 9, 14 and 15 (cases).
  - Clean: Corkbark's Edit Animal, Edit Entry (note, waste, handle, clean, vet, move, dose, care, gear, brum, bulb and expense entries tried too), Feeder, Supply, Payday and Vet (no changes); the card's Edit Animal.
- **Junk that gets through:** new findings 5, 11, 12 and 16, and D9 #16 (sitter phone).
  - Clean: every Corkbark form box (83 rows pass in out/d9/c1-table.md) and every card form box (out/d9/c4-card.txt).

Release blockers: new finding 1 (Corkbark breeding Edit sheets move a non-ISO date to today on a save with no change: the twin of D9 blocker 6).
