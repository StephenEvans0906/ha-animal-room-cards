Report for R6 part S
Commit tested: 9061e60

Scope: Siphon (app/www) and the Fish Room dashboard card (cards/animal-room-cards.js, cards/applayout.js, cards/calculators.js, cards/shared.js). Two parts:
1. Every repro from D9 part S re-run on this commit.
2. A hunt for new cases of the four R6 classes:
   - competing inputs;
   - two readers for one value;
   - saves that change what wasn't touched;
   - junk that gets through.

Corkbark, Leaflitter and the other cards belong to parts C, L and U.

## Release blockers

None in part S. Most of D9's Siphon findings are fixed, including both blockers. Every Edit Tank no-change save on the old shapes now says "No Changes" and writes nothing, in the app and on the dashboard.

Finding N1 is the closest call. It breaks the same rule as D9 blocker 1 ("an Edit save never replaces old text unless that box was changed"), but in Edit Entry. I didn't list it as a blocker because every screen already showed the converted value before the save (pH 7.3, Nitrate 5). The main session may want to promote it.

## 1. D9 part S re-checked

Each repro was copied to `repro/` (only the default REPO path changed) and run with REPO=/root/w/r6wS. Output is in `out/`.

| D9 finding (report # / part S #) | Now | Evidence |
|---|---|---|
| Blocker 1 (#1 / S1): Edit Tank throws away old typed text on a no-change save | **Fixed** (one leftover, N10) | `out/d9s-old-fields.txt`, `out/d9s-old-sizes.txt`, `out/d9s-old-sizes-dashboard.txt` |
| Blocker 2 (#2 / S2): Several Tanks → Dose drops the amount | **Fixed** | `out/d9s-several-dose.txt` |
| #10 / S3: sizes with words keep no volume; dimensions in the text never read | **Fixed** | `out/d9s-old-sizes.txt` |
| #11 / S4: "20L" / "40L" read as liters | **Fixed**; "60 L" **changed on purpose** | `out/d9s-old-sizes.txt` |
| #12 / S5: old dates, "30%", "$12", "78°F", "7.2-7.4", "<5", "12 adults" dropped on read | **Fixed** (but see N1 for Edit Entry) | `out/d9s-old-fields.txt` |
| #13 / S6: a tank with no id logs to "General" and can't be edited | **Fixed** | `out/d9s-noid.txt` |
| #14 / S7: voice script JS copies take junk | **Fixed for the fields D9 tried**; the rest of the class is N5 | `out/d9s-voice.txt` |
| #15 / S8: Several Tanks Percent reads junk as another number | **Fixed** (blank still logs 30%: N11) | `out/d9s-several-dose.txt`, `out/d9s-fuzz-several.txt` |
| #31 / S9: a Top Off can be more than the tank holds | **Fixed** in Log Something and Several Tanks; **still** in Edit Entry (N6) and the importer (N7) | `out/d9s-topoff-old.txt` |
| S10: a pasted "3⏎4" saves 34 | **Unchanged**, jsdom only | `out/d9s-fuzz-*.txt` |
| #31 / S11: water range limits take impossible values | **Fixed** in Edit Tank; **still** in the voice copy (N5) | `out/d9s-fuzz-edit.txt` |
| #31 / S12: a Top Off in inches refused as "Gallons" | **Fixed** | `out/d9s-fuzz-log.txt` |
| #30 / S13: importer: Tank Size column into notes | **Fixed** | `out/d9s-import-junk.txt` |
| #30 / S13: importer: "5 gal" in Water Change % | **Fixed** | `out/d9s-import-junk.txt` |
| #30 / S13: importer: "abc" in Water Change % makes a water change | **Unchanged, by design** | `out/d9s-import-junk.txt` |
| #30 / S13: importer: pH "1,5" refused while Nitrate "7,5" is read | **Unchanged, by design** | `out/d9s-import-junk.txt` |
| #34 / S14 POLISH: refusals name the wrong range | **Still** | `out/d9s-fuzz-log.txt`, `out/d9s-fuzz-edit.txt`, `out/d9s-voice.txt` |
| #34 / S14 POLISH: Log Something → Expense takes How Many 0 | **Still** | `out/d9s-fuzz-log.txt` |
| #34 / S14 POLISH: amount 0 accepted for Dose / Feed / Treat and Edit Tank dose rows | **Still** | `out/d9s-fuzz-log.txt`, `out/d9s-fuzz-edit.txt` |
| #34 / S14 POLISH: Stocking Planner reads commas as thousands | **Fixed** (test3176 passes; not run separately) | code: app/www/planner.js:26-27 |
| #34 / S14 POLISH: Pet Sitter notes cut at 2,000 characters silently; the PDF drops emoji | **Unchanged** (not re-run) | app/www/sitter.js:44, :551 |
| #34 / S14 POLISH: no-change saves on "75g" / "20L" / "24x12x16" tanks write | **Fixed** | `out/d9s-old-sizes.txt` |

Details for each row:

- **Blocker 1 (#1 / S1).**
  - A no-change save says "No Changes" and writes nothing for every row of D9's table: schedules, sizes, `volume "75g"`, ranges, gear.
  - What the boxes and the model now read:
    - "7 days" → 7, "daily" → 1, "weekly" → 7, "3d" → 3.
    - Gear "monthly" → 30, "30 days" → 30, "12/01/2026" → Dec 1.
    - Ranges "6.5-7.0" → 6.5 to 7, "20 ppm" → 20.
  - "20g long" keeps its text and the 30 × 12 footprint after a one-change save.
  - The old seed's tank with a nameless livestock row still writes on a no-change save (N10).
- **Blocker 2 (#2 / S2).** "✅ Logged: Dosed Prime 2 mL · 2 Tanks", and both entries have `amount 2, unit "mL"`.
- **#10 / S3.**
  - Every size now has a volume: "10g (rack)" 10, "40g Breeder" 40, "20g long" 20, "~20 gal" 20, "75 gallon (48x18x21)" 75, "150g stock tank" 150, "about 31 gal cube" 31.
  - `36"x18"x16"` reads as dimensions: the calculators get 44.9 gal and Top Off offers inches.
  - "150g stock tank" keeps the gallon buttons. That's on purpose: stdFoot never assumes a footprint for a stock tank (animal-room-cards.js:132).
- **#11 / S4.**
  - "20L" / "40L" are now the 20 Long (30 × 12) and 40 Long (48 × 12).
  - "60 L" changed on purpose. It was read as 15.9 gal and is now not read at all: it shows "Size Before: 60 L", with gallon Top Off buttons. Commit 6bdd8a0 / AGENTS: liters only when the text says liters or ltr.
- **#12 / S5.** "12/19/2026" and "2026-12-5" count as water changes; "30%" → 30, "$12" → 12 in Money and the CSV; "78°F" → 78, "7.2-7.4" → 7.3, "<5" → 5; "12 adults" → 12.
- **#13 / S6.**
  - The tank gets a stand-in id and the entry lands on it.
  - "✅ Logged: Water Change · No Id Tank · 10%" and the status becomes "Water Change In 7d".
  - Edit Tank saves and gives the tank the id "no-id-tank".
- **#14 / S7.** count, pct, price, test values, gal, volume, schedules and a blank `what` are now refused with the field named; "$12" is read as 12.
- **#15 / S8.** "75g", "-5" and "1,5" are refused, naming the box.
- **#31 / S9.**
  - On a 20g long, 34 in / 99 in are refused: "Inches Added Can't Be More Than The Tank Is Tall (12 In)".
  - 500 gal / 99,999 gal are refused: "Can't Be More Than The Tank Holds (20 Gal)".
- **S10.** It still saves 34 in jsdom. Whether a real WebView paste does the same wasn't checked.
- **#31 / S11.** "Min For Temp Must Be 32 To 120" and "Max For pH Must Be 0 To 14".
- **#31 / S12.** The refusal now says "Inches Added Must Be A Number".
- **#30 / S13, Tank Size.** "Tank Size" is now its own column. It fills a tank with no size (`out/r6s-import-cols.txt`, newtank).
- **#30 / S13, "5 gal".** It now becomes 7% of the 75 g tank, and "5 gal" is kept as the note.
- **#30 / S13, "abc".** importer.js:1024 keeps words in a water change column as the note on purpose ("Weekly, gravel vac").
- **#30 / S13, pH "1,5".** This follows the per-column decimal-comma rule (importer.js:800-803): the pH column also has "7.2-7.4".
- **#34 / S14, wrong range.** These still say:
  - Log Something: "Temp Must Be 0 To 1,000,000" and "pH Must Be 0 To 1,000,000".
  - Edit Tank: "Min For Temp Must Be 0 To 1,000,000" and "Min For Temp Can't Be Below 0".
  - The voice copy: the same.
- **#34 / S14, Expense How Many 0.** "✅ Logged: Purchase · Black Rose · Ember Tetras · $5".
- **#34 / S14, amount 0.** "✅ Logged: Dose · Black Rose · 0 Prime".

Existing tests: test3150-3159 and test3170-3176 pass on 9061e60 (`out/existing-tests.txt`).

## 2. New cases of each class, worst first

### N1. DATA: Edit Entry saved with no change rewrites old-shape values
**Class:** saves that change what wasn't touched; two readers for one value.

**Repro:** `REPO=<checkout> node repro/r6s-editentry-old.js` (`out/r6s-editentry-old.txt`). The dashboard card does the same: `DASH=1 …` (`out/r6s-editentry-old-dashboard.txt`).

**Steps:**
1. Seed log entries in the shapes D9 used (older versions / the HA chat).
2. Open each with ✏️ on the tank's Log tab.
3. Tap Save without touching anything.

**Expected:** "No Changes", and the record unchanged (Stephen, 26 Dec: an Edit save never replaces old text unless that box was changed).

**Actual:** "✅ Saved: …", and:

| Saved before | After a no-change save |
|---|---|
| `p_ph "7.2-7.4"`, `p_no3 "<5"`, `p_temp "78°F"` | 7.3, 5, 78 (the range and the "<" are gone) |
| `pct "30%"` | 30 |
| `price "$12"` / `"$8.99"` | 12 / 8.99 |
| `date "12/19/2026"`, `"2026-12-5"`, `"Dec 8, 2026"` | made YYYY-MM-DD, with a new `sortKey` |
| `"2026-12-07T10:00:00"` | "2026-12-07" (its time of day lost) |

Entries whose old values are already plain numbers or strings ("30", "12.50", "2", "12") correctly say "No Changes".

**Where:**
- cards/shared.js:1646: the form is drawn from the cleaned entry `l._d`.
- cards/shared.js:1673-1693: the save compares each box with the raw record `parse(it.description)`. So every value the cleaner converted differs from the raw value and is written.
- The date box (:1678-1683) does the same.

### N2. DATA: Supplies: a no-change save deletes On Hand and Expires text, and the list reads "2 bottles" as no amount
**Class:** saves that change what wasn't touched; two readers.

**Repro:** `REPO=<checkout> node repro/r6s-edit-others.js` (`out/r6s-edit-others.txt`, Supplies).

**Steps:** a supply saved with any of the values below; Supplies → open it → Save without touching anything.

**Expected:** "No Changes", nothing deleted. "2 bottles" read as 2, as a livestock count "12 adults" reads as 12.

**Actual:** "✅ Saved …", and:

| Saved before | After a no-change save |
|---|---|
| `qty "2 bottles"` (the list shows no amount), `qty "1,5"` | deleted |
| `expires "Jan 2027"` / `"06/2027"` / `"12/31/2027"` (the date box can't show them) | deleted |
| `low "one"` | deleted |
| `low "1"` | 1 |
| `unit 5`, `note 12` | "5", "12" |
| no id | gets an id |
| `sizeU "ml"` (lower case) | the save is refused: "⚠️ Pick The Size Unit: mL, fl oz Or lb", over a box the person never touched |

**Source:** the app's form has only ever written numbers and YYYY-MM-DD (first version 1526257). So these shapes come only from the HA chat, a hand-edited backup or an import. The same class was D9 finding 20 in Leaflitter.

**Where:**
- cards/animal-room-cards.js:3925-3932: `_supList` reads `qty` with `numOrNull`, not `ARC.oldNum`.
- :4538-4541: form values; `type="date"` for Expires.
- :4553-4575: `_supSubmit` deletes every field, then re-adds only what the boxes give.
- :4057: the size unit check.

### N3. DATA (low): Room Equipment: a no-change save changes the schedule unit and deletes text; its Last Done date isn't read
**Class:** two readers; saves that change what wasn't touched.

**Repro:**
- `REPO=<checkout> node repro/r6s-edit-others.js` (`out/r6s-edit-others.txt`, Room Equipment).
- `repro/r6s-readers.js` (`out/r6s-readers.txt`, part 2).

**Actual:**
- An RO/DI piece saved as `every 90` with no `everyU` is read by the schedule as days: `RG.nextOf`, animal-room-cards.js:8705-8708, where no unit means days. The form shows Months for it: :8789, `gk === "rodi" ? "mo" : "d"`. A no-change save writes `everyU "mo"`, so every 90 days becomes **every 90 months**.
- The same save also:
  - deletes `every "monthly"`, `last "12/01/2026"`, `bought "Dec 2025"`, `price "$25"` and `warranty "2027"`;
  - writes `added` (today) on a piece that had none.
- A tank's equipment reads `last "12/01/2026"` as Dec 1 (cleanTank :258, `ARC.oldDate`). Room Equipment's list doesn't clean anything (`_rgList` :8718-8719). So the same date there counts from `added` instead: "due, 323 days late".

**Source:** only records not written by the form. Room Equipment has existed since Dec 25, and its form always writes `everyU` and YYYY-MM-DD.

### N4. BROKEN: a Started date in any other shape is accepted and kept, but no date feature reads it
**Class:** two readers.

**Repro:** `REPO=<checkout> node repro/r6s-readers.js` (`out/r6s-readers.txt`, part 1).

**Steps:**
1. A tank with Started "12/26/2025" (or "Dec 26, 2025", "2025") and nothing logged.
2. Compare it with the same tank started "2025-12-26".

**Expected:** read as Dec 26, 2025, with `ARC.oldDate` (the "one date reader"), as log dates and equipment dates now are.

**Actual:**

| | ISO tank ("2025-12-26") | "12/26/2025" / "Dec 26, 2025" / "2025" |
|---|---|---|
| Water change status | "Water Change Due (None Logged Yet)" | **"Water Change In 7d"** |
| Popup Started row | "Dec 26, 2025 (12 mo)" | the raw text, no age |
| Share and Journal | the start date | left out |

- The schedule base falls back to today (animal-room-cards.js:2060), so the reminder is never due until something is logged.
- The cycling offer treats the tank as new: app/www/cycling.js:82, `!isDate(t.started)`; read in code, since cycling.js isn't in the boot.

**Who writes these:**
- `fish_tank_update` accepts any text with a year: fishlogic.js:131-133 even takes "13/45/2024" (`out/r6s-voice-more.txt`).
- Edit Tank offers a text box for such a start (:3374).

**Other readers that skip it:** animal-room-cards.js:1676, :2119, :4656, :4832; cards/journal.js:120, :175.

### N5. DATA (HA chat only): the voice script copies still store junk in fields D9's fix didn't check
**Class:** junk that gets through.

**Repro:** `REPO=<checkout> node repro/r6s-voice-more.js` (`out/r6s-voice-more.txt`). Pure FishLogic.

**`fish_log`:**
- **Sale `extra.fee`:** "abc", "-5", "99999999", "1,5" and "$3" are all stored as given. Money's `feeOf` (cards/shared.js:382) then reads "99999999" as a **$99,999,999 fee in Spent**, and reads the others as no fee ("$3" is lost).
- **Test `extra.time`:** "25:99", "abc" and "7pm" are stored.
- **Treatment days:** `extra.days` "abc", "-5", "0" and "99999" are stored; a top-level `days` is dropped without a word.
- **Other fields:** a dose `unit` of spaces, `cat "🐟"` and `cause "abc"` are stored.

**`fish_tank_update` lists:**
- livestock `count -5` (a row at -5);
- a livestock row named "   " (hidden by the card);
- doses `amount "abc"`, `every -7`;
- gear `every "abc"`, `last "12/26"`, `kind "🐟"`;
- water range pH Max 34 (Edit Tank refuses it since D9: the same limit is missing here);
- temp Min "abc";
- `qDays "abc"`;
- `started "13/45/2024"`.

**Where:** app/www/fishlogic.js:91-117 (`checkLogArgs` checks only count, pct, price and extra amount, gal, in and p_*) and :121-136 (`checkTankChanges` checks only TANK_NUMS and started). The Home Assistant YAML side needs the same (docs/playbook/ha-prompt-2026-12-27-d9-scripts.md).

### N6. CONFUSING: Edit Entry on a Top Off by the inch has two boxes for one amount, and no tank limit
**Class:** competing inputs; junk that gets through.

**Repro:** `REPO=<checkout> node repro/r6s-topoff-edit.js` (`out/r6s-topoff-edit.txt`).

**Steps:** a Top Off of 1 in (≈1.2 gal) on a 24 × 12 × 16 in, 20 gal tank; ✏️ Edit Entry. It shows Gallons "1.2" and Inches Added "1".

**Actual:**
- Typing in one box doesn't clear the other.
- With Gallons 3 and Inches 2 both typed, the inches win: "2 in (≈2.5 gal)", and the typed 3 gal is dropped.
- With Gallons alone changed, the inches are dropped. The toast shows the result.
- Gallons 500 and Inches 99 are both saved ("99 in (≈123.4 gal)"). Log Something and Several Tanks refuse both since D9 (topCap).

**Expected:** typing in one box clears the other (`ARC.oneOf`), and the same limits as Log Something. The pair isn't in `ARC.EITHER` or in AGENTS' list of deliberate non-groups.

**Where:** cards/animal-room-cards.js:2881 (the Inches box), :2814-2820 (`_editCheck`), :2696 (`_numKind`: gal / in as "amount", 0 to 1,000,000, no topCap).

### N7. CONFUSING: the importer's check and its save disagree, and other importer columns let junk through
**Class:** junk that gets through; two readers.

**Repro:** `REPO=<checkout> node repro/r6s-import-cols.js` (`out/r6s-import-cols.txt`, one file per junk row). The tank is 20 gal, 24 × 12 × 16 in.

**What happens:**
- **Check passes, then the save refuses the whole file.** Top Off (Gallons) 99999999, or a purchase Qty 99999999, pass the check: "1 Tank · 1 Top Off" and the Import button. The import then stops with "⚠️ Not Imported: Row 2: Gallons Must Be More Than 0, Up To 100,000. Nothing changed." The new fishLog refusals run only at the save, so one cell stops the whole file, and the check screen never listed it.
- **Saved but impossible for this tank:**
  - Top Off (Gallons) 40 into the 20 gal tank (importer.js:1002, no cap).
  - Top Off (Inches) 40 and 999 into the 16 in tank (importer.js:977 caps at 1,000).
  - Water Change (Gallons) 30 or 99999999 into the 20 gal tank becomes a water change with no percent and the gallons as its note. importer.js:1214 drops a percent over 100 without listing it.
- **Dropped without a word:** a purchase Qty of -3, "abc", "1,5" or 0. The purchase is saved without a count and nothing is listed under problems (importer.js:889).
- **Tank Size cells kept as typed:** "abc" and "🐟🐟" become the new tanks' sizes, and "-5 gal" reads as 5 gal (parseOldSize skips the "-").

### N8. CONFUSING: the calculators read a decimal comma that every other box refuses
**Class:** two readers (the comma rule).

**Repro:** `REPO=<checkout> node repro/r6s-calc-comma.js` (`out/r6s-calc-comma.txt`).

**Actual:**
- Calculators → Dosing reads Dose "0,5" mL per 10 gal as 0.5: the rate `{amt: 0.5}` and 1 mL for 20 gal.
- "💾 Save To <tank>'s Doses" saves that rate.
- The Water Volume box reads "12,5" as 12.5.
- Every other Siphon box (`ARC.readNum`, "one comma rule in every app", cdf0752) refuses both: "⚠️ Use A Period For Decimals (3.5)".

**Where:** cards/calculators.js:13-17 (its own `num`); cards/shared.js:121-122.

### N9. BROKEN (low): two readers for old numbers in the fish card
**Class:** two readers.

**Repro:** `repro/r6s-readers.js` (`out/r6s-readers.txt`, part 4).

**Actual:**

| Text | In Volume (the card's `oldVal`) | As a livestock count (`ARC.oldNum`) |
|---|---|---|
| "about 75 gal" | no size: calculators, stocking, Top Off and Share all see none | 75 |
| "75-80 gal" | no size | 77.5 |

The size text "about 31 gal cube" reads as 31 (`parseOldSize`).

**Source:** only from the older HA chat. `fish_tank_update` now refuses a text volume.

**Where:** cards/animal-room-cards.js:192-205 (`oldVal`, used by cleanTank :236) against cards/shared.js:151-166 (`oldNum`). AGENTS asks for one reader for old text.

### N10. CONFUSING: Edit Tank's no-change save still writes when a livestock row has no name
**Class:** saves that change what wasn't touched.

**Repro:** `repro/d9s-old-fields.js` (`out/d9s-old-fields.txt`, "Old Rows").

**Actual:**
- A tank whose livestock holds `{count: 4}` with no name says "✅ Saved Old Rows" on a save with no change.
- The hidden row is removed (`gone: ["r-lv-u"]`, `goneAt`), and "Mystery Row" gains `count: null`.
- Nothing visible changes, but the save writes and syncs.

**Expected:** "No Changes".

**Where:** cleanTank drops nameless rows (cards/animal-room-cards.js:253). Edit Tank skips them (:3456 `if (!name) … continue`), so the row list differs from the record at :3719.

### N11. CONFUSING: Several Tanks → Water Change logs 30% when Percent is cleared
**Class:** junk that gets through (one input, two rules).

**Repro:** `repro/d9s-fuzz-forms.js several` (`out/d9s-fuzz-several.txt`: lm_pct "   " → "✅ Logged: Water Change 30% · 2 Tanks").

**Actual:** a cleared box logs 30% for every tank picked. Log Something and Change All Shrimp Tanks both refuse a blank: "⚠️ Enter The Percent Changed".

**Where:** cards/applayout.js:925 (`|| "30"`); compare cards/animal-room-cards.js:3905.

### N12. CONFUSING: an old schedule that can't be read shows as the default with no note
**Class:** two readers.

**Repro:** `out/d9s-old-fields.txt` ("Sched Comma").

**Actual:**
- `wcDays "10,5"` is shown in Edit Tank as Water Change Every 30, and the model uses 30 ("Overdue 19d").
- `testDays "-7"` shows blank.
- The record keeps the text on save (good), but nothing says it holds something else. Old sizes say "Size Before: …".

**Where:** cards/animal-room-cards.js:248-251.

### POLISH
- **Refusals that contradict each other:**
  - `fish_move` says "Count must be a whole number above 0" for 0 but "Count Must Be 0 To 100,000" for 99999999 (fishlogic.js).
  - Log Something's Inches Added says "Must Be Above 0" for 0 but "Must Be 0 To 1,000,000" for 99999999.
- **Still from D9:**
  - wrong ranges in refusals;
  - Expense count 0;
  - dose / feed / treat amount 0;
  - a pasted "3⏎4" becomes 34 in jsdom.

## Clean
- **Edit Tank on every old shape** (22 sizes, schedules, gear, ranges, start dates, no id, no `v`), app and dashboard: no-change saves say "No Changes"; one-change saves keep the other boxes' text.
- **Size reader:** `ARC.tankGal` gives the same gallons to calculators, stocking, Share, Journal and Shopping / dose on every old size tested. A dims-only tank's Share uses its calcVol (share-card.js:82).
- **Box refusals:** every number box in Log Something, Edit Tank, Purchase, Sale and Several Tanks refuses junk naming the box ("1,5" → "Use A Period For Decimals").
- **Competing inputs:** the calculators' Water Change % / Or Amount and the planner's Gallons / Or Size are wired with `ARC.oneOf`, and the result says which was used.
- **Several Tanks:** Top Off is capped by the tank (topCap); Dose saves its amount.

## How this was tested
- **Boots:**
  - The app: `test/app-boot.js` in jsdom, clock Dec 20 2026 10:00.
  - The dashboard: `DASH=1`, the same boot without the app layout.
  - The importer: `test/import-rig.js`.
  - The voice copies: pure FishLogic.
- **Runs:** `REPO=<checkout> node repro/<file>.js` from any directory; outputs are in `out/`. `d9s-fuzz-forms.js` takes `log` | `edit` | `several` | `money`.
- **Couldn't check:**
  - Playwright and Chromium aren't installed, so there's no device sweep and no real-WebView paste (S10).
  - jsdom has no layout, so I couldn't check whether toasts fit.
  - cycling.js and journal.js aren't in the app boot: N4's cycling and Journal effects are from reading the code.
  - The Home Assistant YAML scripts aren't in the repo; their JS copies were tested.
- **Worktree:** /root/w/r6wS was not changed (`git status` clean). No extra worktrees.

Release blockers: none
