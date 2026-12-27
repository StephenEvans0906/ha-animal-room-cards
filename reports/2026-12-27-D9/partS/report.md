Report for D9 part S
Commit tested: 57c100f

Scope: D9 steps 1, 2 and 3 for Siphon: the app (app/www) and the Fish Room dashboard card (cards/animal-room-cards.js, cards/applayout.js). That covers Log Something, Edit Tank / Add Tank, Log For Several Tanks, Purchase / Sale, settings, the importer's column mapping, Pet Sitter notes, and the HA voice scripts' JS copies (app/www/fishlogic.js). Steps 4 and 5 (first-release upgrades, two phones on different versions) belong to another part and are not covered here.

## Stephen's case first: the Axolotl tank (size "75g", no volume number)

**Fixed.** fcf89bf works as its commit message says.
- The tank reads as volume 75 for every feature: calculators, stocking warnings, Share, Journal.
- It gets the standard 75 footprint (48 × 18), and the tank popup offers 🚰 +½ / +1 / +2 In, not the gallon buttons.
- Log For Several Tanks offers inches too.
- "+1 In" saves `in: 1, gal: 3.7, std: "75"`.
- "90 gal", "29 Gallon", "5.5g", "10 g" and a volume stored as the string "75" work the same way.

Repro: `repro/d9s-old-sizes.js` (`out/d9s-old-sizes.txt`), `repro/d9s-topoff-old.js`.

**Not fixed: a size with any other words around the number.**
- These get the inch buttons (the footprint guess reads them), but **no volume**: "10g (rack)", "40g Breeder", "20g long", "~20 gal", "75 gallon (48x18x21)", "150g stock tank", "about 31 gal cube (20x18x20 in)".
- So the calculators, stocking warnings, Share card, Journal and the importer's gallons-to-percent step all act as if the tank has no size (findings 3 and 4).
- Editing those tanks loses what was typed (findings 1 and 2).

## Release blockers

1. **Finding 1:** Edit Tank throws away what older versions and the HA chat typed, even on a save with no change:
   - schedules written as words;
   - the size's words ("20g long" loses its long footprint);
   - a volume of "75g";
   - water ranges written as text;
   - an equipment schedule that was null.
2. **Finding 2:** Log For Several Tanks → Dose never saves the amount typed (2 mL is thrown away, with a ✅ toast).

## Findings, worst first

### 1. DATA (blocker): saving an old tank in Edit Tank throws away what the person typed, even when nothing was changed
Repro:
- `REPO=<checkout> node repro/d9s-old-fields.js` (`out/d9s-old-fields.txt`)
- `repro/d9s-old-sizes.js` (`out/d9s-old-sizes.txt`, "Edit Tank on each old record")

**Steps:** seed the tank records below (as older versions or `script.fish_tank_update` from the HA chat wrote them), open each in Edit Tank and tap Save without touching anything. Then do it again after changing only Water Change Every.

**What each save does to the record:**

| Old record | Edit Tank shows | Saved without changes | Saved with one change |
|---|---|---|---|
| `wcDays "7 days"`, `feedDays "daily"`, `testDays "weekly"`, `topDays "3d"` | 30 / blank / blank / blank | "✅ Saved", `wcDays 30`, `feedDays ""`, `testDays ""`, `topDays ""` | the same |
| `wcDays "10,5"`, `feedDays "1.5"`, `testDays "-7"` | 30 / 2 / blank | `wcDays 30`, `feedDays 2`, `testDays ""` | the same |
| `size "20g long"` with `volume 20` | Volume 20 | `size "20 gal"`: footprint becomes 24 × 12 instead of 30 × 12, so every later inch top off is about 20% short (288 vs 360 sq in) | the same |
| `size "40g Breeder"` / `"10g (rack)"` with a volume | Volume 40 / 10 | `size "40 gal"` / `"10 gal"`: the words are gone | the same |
| `size "20g long"`, no volume, then Volume typed as 20 | "Size Before: 20g long (kept until Volume or Dimensions are filled in)" | (kept) | `size "20 gal"`, footprint 24 × 12 (the D9 example, exactly) |
| `volume "75g"` (unit in the number field), no size | Volume empty, no "Size Before" line | "✅ Saved", `volume ""`: the 75 is gone for good | the same |
| `waterParams [{k:"ph", lo:"6.5-7.0"}, {k:"no3", hi:"20 ppm"}]` | pH and Nitrate ranges blank | ranges deleted | the same |
| gear `{Canister, every:null}`, `{Sponge, every:"monthly"}`, `{UV, every:"30 days", last:"12/01/2026"}` (no kind) | Every blank (the kind's default as placeholder) | Canister `every 60` (it had no schedule), Sponge `every 90` (it was monthly), UV `kind "canister"`, `every 60`, last-done date deleted | the same |
| `size "75g"` | Volume 75 | "✅ Saved Axolotl", `size "75 gal"` (nothing lost, but a no-change save writes and syncs) | – |

**Expected:**
- A save with no change says "No Changes" and writes nothing.
- A changed field never takes the others' old text with it.
- Text that reads plainly as a number ("7 days", "weekly", "monthly", "30 days", "20 ppm", "6.5-7.0", "75g", "12/01/2026") is read as that number.
- Text that doesn't read as a number is kept and shown, as "Size Before" already does.
- The size's words ("long", "breeder", "rack") survive a typed Volume.

**Actual:** as in the table. In the model before any save:
- "7 days" already reads as **30 days**, so the water change reminder is monthly instead of weekly.
- "daily" reads as no feeding schedule, and "monthly" as no gear schedule.

**Where:**
- cards/animal-room-cards.js:192-195: `days(v) || 30` and `|| ""` for schedules.
- :200-201: gear `every` and `last`.
- :207: range `lo` / `hi`.
- :185 with parseOldSize :163-168: only exact "75g" / "24x12x16".
- :3527-3541: Edit Tank builds `size` from `sizeText(fields)` whenever any number is set, and saves the boxes' cleaned values over the raw ones.
- :3383-3392: a blank Every becomes the kind's default.

### 2. DATA (blocker): Log For Several Tanks → Dose never saves its amount
Repro: `REPO=<checkout> node repro/d9s-several-dose.js` (`out/d9s-several-dose.txt`)

**Steps:**
1. Tanks → ＋ → Log For Several Tanks.
2. Pick two tanks, then Dose.
3. Product Prime, Amount 2, then Log.

**Expected:** both entries have `amount 2, unit "mL"`, as Log Something's Dose does.

**Actual:**
- "✅ Logged: Dosed Prime · 2 Tanks".
- Both entries have no amount and no unit (summary "… · Dose · Prime").
- The dose history, mL-left counts and journal never see the 2 mL.

**Where:** cards/applayout.js:938 sends `{type:"dose", what, amount, unit}`. fishLog (app/www/fishlogic.js:211-226) only takes an amount from `extra`, so the batch drops it. The toast doesn't name the amount, so nothing looks wrong.

### 3. DATA: old text sizes with words keep no volume; dimensions inside the text are never read
Repro: `repro/d9s-old-sizes.js` (`out/d9s-old-sizes.txt`, first table); dashboard card: `DASH=1 … d9s-old-sizes.js` (`out/d9s-old-sizes-dashboard.txt`, same model results).

**Expected:**
- The number before g / gal is the volume: "40g Breeder" 40, "10g (rack)" 10, "20g long" 20, "~20 gal" 20, "150g stock tank" 150, "about 31 gal cube" 31.
- "(48x18x21)" / "(20x18x20 in)" / `36"x18"x16"` are the dimensions.
- Note: the app's own sort-by-size `galOf` (cards/applayout.js:668-675) already reads "40g Breeder" as 40.

**Actual:**

| Size | Volume | Calculators / stocking / Share / Journal | Top Off |
|---|---|---|---|
| "40g Breeder", "10g (rack)", "20g long", "~20 gal", "75 gallon (48x18x21)" | none | none | inch (footprint guessed from the text) |
| "150g stock tank" | none | none | gallon buttons |
| "about 31 gal cube (20x18x20 in)" | none | none | gallon buttons, though its text gives 20 × 18 |
| `36"x18"x16"` | none | none | gallon buttons, no dimensions |
| "24x12x16" | read as dimensions | (pass) | (pass) |

- The importer (app/www/app.js:2687 `siTanks`, importer.js:1205) reads the raw `volume`, so a gallons-changed column gives no percent for any of these, "75g" included.

**Where:** parseOldSize cards/animal-room-cards.js:163-168 (anchored `^…$`), stdFoot :124-135.

### 4. DATA: an old size "20L" / "40L" is read as 20 / 40 liters (5.3 / 10.6 gal)
Repro: `repro/d9s-old-sizes.js`, rows l20, l40.

**Steps:** a tank with `size "20L"` and no volume.

**Expected:** In US fishkeeping "20L" is a 20 Long, and stdFoot's own comment says "20L" / "40L" pick the long variant (cards/animal-room-cards.js:121). With US units only, it should read as 20 gal with the 30 × 12 footprint, or at least ask.

**Actual:**
- volume 5.3 gal, footprint "5.5" (16 × 8), so +1 In = 0.6 gal.
- Dosing and the stocking warnings use 5.3 gal.
- After one Edit Tank save the size is "5.3 gal" for good.
- "40L" becomes 10.6 gal, with no footprint and gallon buttons.

**Where:** parseOldSize :165-166 (`l` unit), applied in cleanTank :185.

### 5. DATA: other old values that should read as numbers or dates are dropped on read
Repro: `repro/d9s-old-fields.js` (`out/d9s-old-fields.txt`, Model / Logs as read / CSV).

| Old value | What happens | Why it matters |
|---|---|---|
| Water change dated "12/19/2026" or "2026-12-5" | read as undated (`date ""`) | the tank says "Water Change Due (None Logged Yet)", Today lists it 42 days late, the log CSV has a blank date |
| `pct "30%"` | dropped | |
| Sale `price "$12"` | dropped | shown as unpriced ("Need A Look"), missing from Money totals and from the Money CSV Amount |
| Test `p_temp "78°F"`, `p_ph "7.2-7.4"`, `p_no3 "<5"` | dropped | the Dec 19 test is empty in charts, Latest and the log CSV (the backup keeps the raw text) |
| Livestock `count "12 adults"` | null | `"12"` reads fine |

**Where:**
- cards/animal-room-cards.js:231 (`realDate` only).
- :237 (`numOrNull` on every number).
- Compare the importer, which reads "7.2-7.4" as 7.3, "<5" as 5 and "78°F" as 78 (`out/d9s-import-junk.txt`).

### 6. DATA: a tank saved without an id silently logs everything to "General" and can't be edited
Repro: `REPO=<checkout> node repro/d9s-noid.js` (`out/d9s-noid.txt`)

**Steps:** a tank record with no `id`. Open it and tap 10% Water Change. Then Edit Tank, change Water Change Every, Save.

**Expected:** the entry lands on the tank, or the tank is given an id on read; Edit Tank saves.

**Actual:**
- "✅ Logged: Water Change · 10%", but the entry has `tankId null`, summary "General".
- The tank still says "None Logged Yet".
- Edit Tank: "⚠️ Not Saved: No tank matches ". `fish_tank_update` by name works.

**Where:** quick logs `base = { tank: t.id }` (cards/animal-room-cards.js:6313), Edit Tank `tank: t.id` (:3631). cleanTank keeps `id` undefined.

### 7. DATA: the HA voice scripts' JS copies (fishlogic.js) store junk as numbers, or save it as given
Repro: `REPO=<checkout> node repro/d9s-voice.js` (`out/d9s-voice.txt`). Pure FishLogic, as `script.fish_log` / `fish_tank_update` from the HA chat run it.

**fish_log:**

| Field | Junk | Result |
|---|---|---|
| count | "twelve", "75g", "1,5", "½", "🐟", "12/26" | OK, stored as **0** (an Added of 0) |
| count | "-5" on an **Added** | OK, the row drops 12 → 7 |
| count | "-5" on a **Loss** | OK, the row rises 12 → 17 |
| count | "12.7" | 12 |
| pct | "abc" | 0% |
| pct | "-5" | -5% |
| pct | "99999999" | 99999999% |
| price | "$12" | **$0**, so the sale shows as Free |
| price | "-5" | $-5 |
| test values (`extra.p_temp`) | "abc", "75g" | stored as the text, later dropped on read (finding 5) |
| top off `extra.gal` | "2 gal", "-5" | stored as the text |
| what | "   " | makes a livestock row named "   " (2 animals the card then hides: it filters blank names) |

**fish_tank_update:** stores `volume "75g" / "abc" / "-5" / "0"`, `wcDays "weekly" / "-7"`, `size "   "` and `started "abc"` as given. Those then hit finding 1 on the next Edit Tank save.

**fish_move:** refuses junk correctly ("Count must be a whole number above 0").

**Expected:** the same refusals as the app's forms ("Count Must Be A Whole Number"), or at least no negative Added / Loss and no "$12" → $0.

**Where:** app/www/fishlogic.js:54-56 (`toInt` / `toFloat` → 0, Jinja `| int` parity), :219-226, :401 (`{ ...old, ...ch }` with no checks). The YAML scripts aren't in the repo; test35's recorded HA cases suggest HA does the same, so the fix is on both sides. Not a blocker: only the owner's HA chat writes this way, but everything it writes syncs into the app.

### 8. DATA: Log For Several Tanks reads junk in Percent as another number
Repro: `repro/d9s-several-dose.js` (second half); `repro/d9s-fuzz-forms.js several` (`out/d9s-fuzz-several.txt`)

**Steps:** Log For Several Tanks → Water Change. Type each value below in Percent Changed, then Log.

**Expected:** "⚠️ Percent Changed Must Be A Whole Number", as Log Something says.

**Actual** (each a ✅ for every tank picked):

| Typed | Logged |
|---|---|
| "75g" | 75% |
| "-5" | 5% |
| "1,5" | 15% |

**Where:** cards/applayout.js:926 `replace(/[^\d.]/g, "")`. The Top Off and Dose boxes (:920, :937) use their own checks, not `readNum`, so they say "Must Be A Number Above 0" where the rest of the app says "Must Be A Number".

### 9. CONFUSING: a Top Off can be far more than the tank holds
Repro: `repro/d9s-topoff-old.js` (`out/d9s-topoff-old.txt`)

**Steps:** on a 20g long (12 in tall), Log Something → Top Off, and type each amount below.

**Expected:** a refusal naming the tank's size.

**Actual:**

| Typed | Result |
|---|---|
| 34 In | "✅ Top Off: 34 In (≈53 Gal)" |
| 99 In | 154.3 gal |
| 500 Gal | saved |
| 99999 Gal | saved |

The only limits are 100 inches (:6391) and none for gallons, so these numbers reach any total of water added.

### 10. CONFUSING: a pasted value with a line break joins its digits
Repro: `repro/d9s-fuzz-forms.js` (every "3\n4" row in `out/d9s-fuzz-*.txt`)

**Steps:** paste "3⏎4" into any one-line number box.

**Actual:**
- It saves 34: Percent 34%, Top Off 34 In (≈95 gal on a 40), Temp 34°F, Count 34, Price $34, Every 34 days, Volume 34 gal.
- Pasted names join their words: "line one⏎line two" becomes "Line Oneline Two".

**Expected:** refused as not a number (two lines pasted), and words joined with a space.

**Caveat:** jsdom strips line breaks the way HTML's value rule says. A real Android WebView paste is very likely the same, but that wasn't checked on a phone. **Where:** every `<input>` read with `.value.trim()`, e.g. cards/shared.js:108 `readNum`.

### 11. CONFUSING: water range limits take values a test can't have
Repro: `repro/d9s-fuzz-forms.js edit` (`out/d9s-fuzz-edit.txt`, `rows_wp` rows)

**Steps:** in Edit Tank's Water Ranges, set pH Max 34, Temp Min 0 (or 1.5), or Nitrate Max 0.

**Actual:** all saved. With pH Max 34 nothing is ever flagged high, and a Temp Min of 1.5 °F means nothing is ever flagged low. A test outside 0-14 / 32-120 is refused ("pH 34 Is Not Possible (0 To 14)").

**Expected:** the same limits as tests (`WP_RANGE`, cards/animal-room-cards.js:248).

### 12. CONFUSING: a Top Off typed in inches is refused as "Gallons"
Repro: `out/d9s-fuzz-log.txt`, `log:topoff | f_gal` rows.

**Steps:** a tank with a footprint, Log Something → Top Off, unit In, type "abc".

**Expected:** "⚠️ Inches Added Must Be A Number".

**Actual:** "⚠️ Gallons Must Be A Number"; also "Gallons Can't Be Negative" and "Gallons Must Be 0 To 1,000,000".

**Where:** `_numLabel("gal")` at :6369, before the In / Gal choice is looked at (:6388).

### 13. CONFUSING: importer column mapping: a size column goes into every reading's note; junk in Water Change % makes a water change
Repro: `REPO=<checkout> node repro/d9s-import-junk.js` (`out/d9s-import-junk.txt`)

**What happens:**
- A "Tank Size" column is guessed as Keep As Note, so every test gets "Tank Size: 75g" in its note and the tank's size is never filled (importer.js:85 lists "tank size", "size", "volume" under note).
- In the Water Change % column:
  - "5 gal" becomes a water change with note "5 gal": no percent and no gallons, though the importer has a gallons-to-percent step.
  - "abc" becomes a water change with note "abc".
- pH "1,5" says "Isn't A Number", while Nitrate "7,5" in the same file reads as 7.5.

Everything else in that file was handled well:
- "½", "-5", "🐟" and 99999999 were left out, each named.
- "25 C" was read as 77 °F, and "12/26" as Dec 26.

### 14. POLISH: smaller ones
- **Wrong range in refusals.** Test values and range limits say "Temp Must Be 0 To 1,000,000" / "pH Must Be 0 To 1,000,000" for 99999999. The real limit is 32-120 / 0-14 (readNum runs before readWp).
- **Expense count of 0.** Log Something → Expense takes How Many 0 ("✅ Logged: Purchase …"); the Purchase form refuses it ("How Many Must Be At Least 1").
- **Dose amount of 0.** A dose row (Edit Tank) and Log Something → Dose / Feed take amount 0 ("0 Prime").
- **Planner reads commas as thousands.** The Stocking Planner's size boxes (app/www/planner.js:26 `posNum`) read "1,5" as 15 gal and drop "75g" without a word. This is from reading the code; not run.
- **Pet Sitter notes.** Notes over 2,000 characters are cut silently (textarea `maxlength` and `para(…, 2000)`, app/www/sitter.js:44, :551). Emoji and non-Latin letters print as nothing or "?" in the PDF (journal.js `win`); the PNG and text versions keep them. Line breaks, only-spaces and phone text are kept as typed: pass.
- **No-change saves that write.** A save without changes on "75g" / "20L" / "24x12x16" tanks writes and says "✅ Saved" (finding 1's table, last row).

### Clean
- **Log Something.** Every number box goes through `readNum` and is refused with the box named ("⚠️ Percent Must Be A Whole Number", "⚠️ Count For Ember Tetras Can't Be Negative", "⚠️ pH 34 Is Not Possible (0 To 14)"). That holds for count, pct, price, amount, days, gallons / inches, every water test value, and the Time and Date pickers. "1,5" reads as 1.5 where decimals are allowed and is refused where a whole number is needed. Text boxes keep emoji and markup as text (escaped on screen).
- **Edit Tank number boxes.** Volume, Length / Width / Height, Water Change / Test / Top Off / Feed Every, Quarantine Days, livestock counts, gear and dose Every, dose amounts and range limits: all junk is refused with the box named ("⚠️ Volume Must Be A Number", "⚠️ Volume Must Be More Than 0", "⚠️ Days For Canister Filter Must Be A Whole Number"), apart from findings 10 and 11.
- **Start dates.** Started is a date picker for a YYYY-MM-DD date and a text box for older free text ("12/26/2025", "2025" are kept on save).
- **Purchase and Sale forms.** All junk is refused with the box named; Fees more than the price asks first.
- **Other forms.** Rack water change, Move, Arrived, Supplies, Automatic Doses, Seasonal Schedules, Room Equipment and the new-tank Guide read through `readNum` / `readDate` (read in code; the Guide's Tank Size box gives "⚠️ Tank Size Must Be A Number").
- **Missing `v`, ids in log entries and gear `every "30"`.** A log entry with no id is shown and counted; a tank with no `v` saves normally; gear `every "30"` is read as 30.
- **Existing tests.** test3110, 3113, 3115, 3116, 3117 and 1402 pass on this commit (`out/existing-tests.txt`).

## Siphon field table: field → type → junk tried → result → pass/fail

Junk set for number boxes: "abc", "75g", "1,5", "½", "-5", "0", "99999999", "🐟", "   ", "12/26", "3⏎4". For text boxes: "   ", "🐟🐟", "line one⏎line two", "<b>x</b>". Full rows: `out/d9s-fuzz-{log,edit,several,money}.txt`.

| Form / field | Stores | Junk tried | Result | Pass / fail |
|---|---|---|---|---|
| Log Something: Percent Changed (wc) | whole 1-100 | all | refused, named; "3⏎4" → 34 | pass (paste: finding 10) |
| Log Something: Top Off amount (In / Gal) | number > 0; in ≤ 100 | all | refused, but named "Gallons" in In mode; 34-99 In and any gallons accepted | fail (findings 9, 12) |
| Log Something: Count / How Many (added, loss, sale, count, birth, berried, spawn, fry, expense) | whole 0-100,000 | all | refused, named; Expense takes 0 | pass (Expense 0: POLISH) |
| Log Something: Price / Total (sale, expense, added) | money 0-1,000,000 | all | refused, named; "1,5" → $1.50 | pass |
| Log Something: Amount (feed, dose, treat) | 0-1,000,000, 3 decimals | all | refused, named; 0 accepted | pass (0: POLISH) |
| Log Something: Days (treat) | whole 1-3,650 | all | refused, named | pass |
| Log Something: water test values (temp, pH, nitrate) | numbers within kit limits | all | refused, named; huge says "0 To 1,000,000" | pass (wording: POLISH) |
| Log Something: Time | "HH:MM" | all | time picker, junk can't be entered | pass |
| Log Something: Date | YYYY-MM-DD | all | date picker, junk can't be entered | pass |
| Log Something: What / Note / Unit / Buyer | text | text set | kept as typed, escaped; line breaks joined | pass (finding 10) |
| Edit Tank: Name | text, unique | text set | kept; blank refused ("Give It A Name") | pass |
| Edit Tank: Volume | number > 0 (gal) | all | refused, named ("Volume Must Be A Number" / "Must Be More Than 0") | pass |
| Edit Tank: Length / Width / Height | number > 0 (in) | all | refused, named | pass |
| Edit Tank: Water Change / Test / Top Off / Feed Every | whole 0-3,650 (blank = none) | all | refused, named | pass |
| Edit Tank: Quarantine Days | whole 1-3,650 | all | refused, named | pass |
| Edit Tank: Started / Start Note | date picker or old free text; text | all | kept / picker | pass |
| Edit Tank: livestock Count | whole 0-100,000 | all | refused, named | pass |
| Edit Tank: gear Every | whole 0-3,650, blank = the kind's default | all | refused, named; blank → default | pass (old null: finding 1) |
| Edit Tank: dose Amount / Every | number / whole | all | refused, named; 0 accepted | pass (0: POLISH) |
| Edit Tank: water range Min / Max | number ≥ 0 | all | refused, named; impossible values accepted | fail (finding 11) |
| Several Tanks: Percent Changed | whole 1-100 | all | "75g" → 75%, "-5" → 5%, "1,5" → 15% | **fail** (finding 8) |
| Several Tanks: Inches / Gallons Added | number > 0 | all | refused (own wording); "1,5" → 1.5 | pass |
| Several Tanks: Dose Amount | number > 0 | all | refused when bad; **a good amount is never saved** | **fail** (finding 2) |
| Several Tanks: What / Note | text | text set | kept | pass |
| Purchase: What / How Many / Total Paid / Date / Note | text / whole ≥ 1 / money / date / text | all | refused, named; date picker | pass |
| Sale: How Many / Total Received / Fees / Buyer / Date / Note | whole ≥ 1 / money / money / text / date / text | all | refused, named; Fees > price asks | pass |
| Settings: Reminder Time | "HH:MM" | – | time picker | pass |
| Pet Sitter: names, phones, notes | text (80 / 40 / 2,000) | text set, long text | kept; over 2,000 cut silently; PDF drops emoji | pass (POLISH) |
| Importer mapping: value columns | numbers per kind | "½", "1,5", "-5", "🐟", 99999999, "7.2-7.4", "<5", "78°F", "25 C" | left out and named, or read sensibly; "1,5" pH refused while "7,5" read | pass (CONFUSING: finding 13) |
| Importer mapping: Water Change % | percent | "5 gal", "abc" | a water change with the text as note | fail (finding 13) |
| Importer mapping: Tank Size | (note) | "75g" | copied into every reading's note | fail (finding 13) |
| Voice `fish_log` count / pct / price | whole / percent / money | all | junk → 0, negatives applied, "$12" → $0 | **fail** (finding 7) |
| Voice `fish_log` date | YYYY-MM-DD | "12/26", "2026-12-5", "yesterday", "2026-13-01" | refused, named | pass |
| Voice `fish_log` test values / top off gal | numbers | all | stored as text | fail (findings 5, 7) |
| Voice `fish_tank_update` volume / schedules / size / started | numbers / text | all | stored as given | fail (findings 1, 7) |
| Voice `fish_move` count | whole > 0 | all | refused, named | pass |

### Old data (step 2): fields where old text should read as a number and doesn't
- **Size:**
  - "10g (rack)", "40g Breeder", "20g long", "~20 gal", "75 gallon (48x18x21)", "150g stock tank", "about 31 gal cube (20x18x20 in)", `36"x18"x16"`: finding 3.
  - "20L" / "40L": finding 4.
  - `volume "75g"`: finding 1.
- **Schedules:** `wcDays` "7 days" / "weekly" / "10,5"; `feedDays` "daily"; `testDays` "weekly"; `topDays` "3d". Finding 1.
- **Equipment:** `every` "monthly" / "30 days" / null, `last` "12/01/2026": finding 1.
- **Water ranges:** `lo` "6.5-7.0", `hi` "20 ppm": finding 1.
- **Log entries:** dates "12/19/2026" / "2026-12-5", `pct` "30%", `price` "$12", `p_temp` "78°F", `p_ph` "7.2-7.4", `p_no3` "<5": finding 5.
- **Livestock:** `count` "12 adults": finding 5. A row with no name is hidden but kept in the record.
- **Missing tank id:** finding 6.

Pass: "75g", "90 gal", "29 Gallon", "5.5g", "10 g", "60 L" (15.9 gal), "24x12x16", volume "75", `wcDays` "7", counts "12", gear `every` "30", `gal` "2", `started` "12/26/2025" / "2025" (kept as text), missing `v`.

### Saving an old record (step 3)
Fails for every row of finding 1's table. Passes (nothing lost) for:
- "Size Before" tanks saved without a typed Volume;
- livestock rows with null or text counts (untouched by the save);
- start dates in other formats;
- tanks with no `v`.

## How this was tested
- **Builds.** The real app (index.html + app.js and the card files) in jsdom through `test/app-boot.js`, with the clock fixed at Dec 20 2026 10:00. The dashboard card is the same boot with `layout: false` (`DASH=1`). The importer uses `test/import-rig.js`.
- **Clicks.** Every form was driven through its own buttons: Log Something's `#logbtn`, Edit Tank's `#edsave`, Several Tanks' `#lmgo`, Money's `#bsave` / `#ssave`.
- **Old records.** Written straight into the phone's files, shaped as the spec lists.
- **Runs.** `REPO=<checkout> node repro/<file>.js`. The repro scripts print to stdout; their output is in `out/`. `d9s-fuzz-forms.js` takes `log` | `edit` | `several` | `money` and also writes `out/d9s-fuzz-forms-<part>.json`.
- **Couldn't check here:**
  - jsdom has no layout, so I couldn't check whether refusal toasts fit, or what a real WebView paste does with line breaks (finding 10).
  - Playwright and Chromium aren't installed, so no device sweep.
  - The dashboard tank popup has no Top Off quick buttons for any tank in this boot, so Top Off buttons on the dashboard were not compared; its model, footprints and calculators match the app's.
- **Not covered:** steps 4 and 5 (first-release upgrades, mixed versions) belong to another part.
- **Worktree.** Not changed; `git status` is clean.

Release blockers:
1. Finding 1: Edit Tank saves throw away old typed text and the long footprint.
2. Finding 2: Log For Several Tanks → Dose drops the amount.
