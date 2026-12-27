Report for R7 part S
Commit tested: 9839512

Scope: Siphon (app/www) and the Fish Room dashboard card (cards/animal-room-cards.js, cards/applayout.js, cards/calculators.js, cards/shared.js). Three parts:
1. Every repro from R6 part S re-run on this commit.
2. A new hunt for the four classes:
   - competing inputs;
   - two readers for one value;
   - saves that change what wasn't touched;
   - junk that gets through.
3. The new "Due First" rows: Equipment and Regular Doses, plus Room Equipment as a related check.

Corkbark, Leaflitter and the other cards belong to parts C, L and U. R6's `confirm/` folder is Corkbark (part C's no-change sweep), so I didn't re-run it here.

## Release blockers

None in part S. Every R6 part S finding is fixed, apart from one small leftover (year-only Started dates).

Finding N1 is the closest call. It breaks the D9 blocker-1 rule ("an Edit save never replaces old text unless that box was changed"), this time in Edit Tank's dose, water range and plant rows. I didn't list it as a blocker for two reasons:
- Every shape it loses came from the Home Assistant chat or a hand edit. The app's own forms have always written numbers there (first Play build e2ac8b8, cards/animal-room-cards.js:2832-2838 at that commit).
- Most of the lost values were already hidden on screen.

The main session may want to promote it, as R6 said of its own N1.

## 1. R6 part S re-checked

Each repro was copied to `repro/` (only the default REPO changed) and run with REPO=/root/w/r7wS. Output is in `out/`. No repro needed any other change.

| R6 finding | Now | Evidence |
|---|---|---|
| N1 DATA: Edit Entry no-change save rewrites old-shape values | **Fixed** (app and dashboard): all 14 shapes say "No Changes" | `out/r6s-editentry-old.txt`, `out/r6s-editentry-old-dashboard.txt` |
| N2 DATA: Supplies no-change save deletes On Hand / Expires text; "2 bottles" read as none | **Fixed**: 12 of 12 say "No Changes"; the list reads "2 bottles" as 2 (one POLISH leftover, P3) | `out/r6s-edit-others.txt`, `out/r6s-readers.txt` part 3 |
| N3 DATA (low): Room Equipment no-change save; every 90 → 90 months; Last Done "12/01/2026" unread | **Fixed**: 6 of 6 say "No Changes"; the form shows Days; Last Done is read as Dec 1 (next Dec 31) | `out/r6s-edit-others.txt`, `out/r6s-readers.txt` part 2 |
| N4 BROKEN: Started in other shapes not read | **Fixed** for "12/26/2025" and "Dec 26, 2025": "Dec 26, 2025 (12 mo)", "Water Change Due (None Logged Yet)", in Share. **Still** for a year alone ("2025") or words ("Spring 2024", which fish_tank_update accepts): see P2 | `out/r6s-readers.txt` part 1, `out/d9s-old-fields.txt` |
| N5 DATA (HA chat): voice copies store junk in fee, time, days, cat, cause, list rows, qDays, started | **Fixed** for every field R6 tried (each refused with the field named; a bad test time is dropped, test2001; a unit of spaces is dropped). Other fields still take junk: N8 | `out/r6s-voice-more.txt` |
| N6 CONFUSING: Edit Entry inch Top Off has two boxes for one amount, no tank limit | **Fixed**: typing in one clears the other; 500 gal / 99 in refused with the tank's limits | `out/r6s-topoff-edit.txt` |
| N7 CONFUSING: importer check and save disagree; junk in other columns | **Fixed**: each bad cell is listed at the check ("Left Out") and the rest imports. A related decimal-comma gap remains: N6 | `out/r6s-import-cols.txt` |
| N8 CONFUSING: calculators read a decimal comma | **Fixed**: "⚠️ Use A Period For Decimals (3.5)" | `out/r6s-calc-comma.txt` |
| N9 BROKEN (low): Volume "about 75 gal" / "75-80 gal" read as no size | **Fixed**: 75 / 77.5 / "~75" 75 | `out/r6s-readers.txt` part 4 |
| N10 CONFUSING: Edit Tank no-change save writes with a nameless livestock row | **Fixed**: "No Changes"; one change writes only that field | `out/d9s-old-fields.txt` ("Old Rows") |
| N11 CONFUSING: Several Tanks logs 30% for a blank Percent | **Fixed**: "⚠️ Enter The Percent Changed" | `out/d9s-fuzz-several.txt` |
| N12 CONFUSING: an unreadable old schedule shows as the default with no note | **Fixed**: "Saved Before: 10,5 (Can't Be Read; Kept Until You Change This Box)" under the box | `out/r7s-schednote.txt` |
| POLISH: refusals with the wrong range (Log Something, Edit Tank, voice) | **Fixed**: "Temp -5 Is Not Possible (32 To 120)", "Min For pH Must Be 0 To 14" | `out/d9s-fuzz-log.txt`, `out/d9s-fuzz-edit.txt`, `out/d9s-voice.txt` |
| POLISH: Expense How Many 0; dose / feed / treat amount 0; Edit Tank dose row 0 | **Fixed** in the forms ("Count Must Be 1 To 100,000", "Amount Must Be More Than 0, Up To 1,000,000"). The voice copy still takes them: N8 | same |
| POLISH: fish_move "whole number above 0" vs "0 To 100,000" | **Fixed**: "Count Must Be A Whole Number From 1 To 100,000" | `out/d9s-voice.txt` |
| D9 S10: a pasted "3⏎4" saves 34 | **Unchanged, on purpose** (docs/playbook/r6-siphon-repros.md: a real text box drops the line break). jsdom only; a WebView wasn't checked | `out/d9s-fuzz-*.txt` |
| D9: Pet Sitter notes cut at 2,000 characters; the PDF drops emoji | **Unchanged, on purpose** (same doc) | not re-run |
| Every other D9 row R6 called fixed (sizes, Several Tanks dose, no-id tank, top-off caps, importer Tank Size) | **Still fixed**; output identical to R6's | `out/d9s-old-sizes*.txt`, `out/d9s-several-dose.txt`, `out/d9s-noid.txt`, `out/d9s-topoff-old.txt`, `out/d9s-import-junk.txt` |

Existing tests pass on 9839512 (`out/existing-tests.txt`):
- test3233 (Due first);
- test3250-3257;
- test3150-3159;
- test3170-3176.

## 2. Due First rows (Siphon Equipment and Regular Doses, the Fish Room card)

**Repro:** `REPO=<checkout> node repro/r7s-duefirst.js`, with output in `out/r7s-duefirst.txt` (`DASH=1` → `out/r7s-duefirst-dashboard.txt`).

**Setup:**
- clock Dec 20 2026;
- one tank with 15 pieces of equipment and 7 regular doses in every shape the spec names;
- plus three Room Equipment pieces.

The app and the dashboard give identical rows.

**What meets the spec:**

| Spec point | Result |
|---|---|
| Big line is the due status | "Due In 20d" (plain), "Due In 2d" and "Due Today" (`warnc`, amber), "Overdue 12d" (`neg`, red). The 3-day amber window holds |
| Small line says what was last done and the schedule | "Cleaned 10d Ago · Every 30 Days"; a piece date only (Edit Tank's Last) reads the same; a new piece reads "Never Logged · Every 60 Days" and counts from its Added; old text "30 days" reads "Every 30 Days" |
| Doses | "Due In 2d / Dosed 5d Ago · Every 7 Days"; never logged: "Overdue 346d / Never Logged · Every 7 Days" (due from the tank's start, as before); a treatment's Dosed Today counts |
| Two buttons (CO2) | "Overdue 5d / Refilled 35d Ago · Every 30 Days · Checked 40d Ago". Both dates are shown, and the button the schedule counts from comes first, as AGENTS.md item 10 says. But see N4 |
| No schedule | gear "Checked 5d Ago" / "Cleaned 2d Ago"; a dose with no Every: "Last Sat, Dec 19 (Yesterday)" |
| Banners and Today agree on the day | "Old HOB Overdue 12d" = row "Overdue 12d" = Today late 12 |

**What doesn't** is listed as N2, N3, N4 and P1 below.

**Couldn't check:** the colors themselves (`.warnc` / `.neg` are defined; jsdom has no rendering), or whether the rows fit at 360px.

## 3. New cases, worst first

### N1. DATA: Edit Tank's no-change save rewrites dose rows, water range rows, plant rows, gear button words and gear Added dates
**Class:** saves that change what wasn't touched.

**Repro:** `REPO=<checkout> node repro/r7s-edittank-shapes.js` (`out/r7s-edittank-shapes.txt`). The dashboard card does the same: `DASH=1` (`out/r7s-edittank-shapes-dashboard.txt`).

**Steps:** seed each tank below, open Edit Tank, and tap Save without touching anything.

**Expected:** "No Changes" and nothing written (AGENTS.md R6: "Untouched boxes keep what was saved, in every Siphon form").

**Actual:**

| Saved before | After a no-change save ("✅ Saved …") |
|---|---|
| dose `amount "2 mL"` | amount **deleted** (the box showed it blank) |
| dose `every "weekly"` | 7 |
| a dose row with `what "   "` or no `what` | row deleted |
| custom water range `{k: "ph2", name: "pH Probe", lo: "6,5", hi: "abc"}` | **key changed to `c_ph_probe`**, lo / hi deleted. Readings saved as `p_ph2` no longer belong to the range |
| a water range row with no `k`, or `k ""` | row deleted |
| gear `act "Polished"`, `act2 "Polished"` | act deleted, act2 "" |
| gear `added "12/01/2026"` (or "abc") | added deleted; the schedule then counts from the tank's start instead |
| plants2 rows `{name: "Java Fern"}` with no id, `"Anubias"` as a plain string, a row named "   " | deleted; the one row kept gains `cells: [], tags: []` |
| `quarantine "abc"` | quarantine false, qDays 28 written |

Shapes that already say "No Changes":
- nameless gear rows;
- gear Every in words, 0 or "abc";
- `founders` as an object;
- odd trips (Away Dates);
- odd seasons;
- Volume in words;
- food / notes / line saved as numbers.

**Source:**
- The app's forms always wrote numbers here (dose rows: readNum since e2ac8b8; custom keys: `customKey`, always `c_`; plants: always with an id).
- These shapes come from the Home Assistant chat: fish_tank_update accepts every one of them (`out/r7s-voice-more2.txt`), or a hand-edited backup.

**Where:**
- **Doses:** cards/animal-room-cards.js:3613-3621. Every dose row is rebuilt from its boxes, with no keep-as-saved check like the gear rows' (`keepEv` / `keepLast`, :3535). cleanTank reads the amount with `numOrNull` (:284), so "2 mL" is drawn blank.
- **Water ranges:** :3577-3581. A custom row keeps its key only if the saved key starts with `c_`; the untouched-box keep (:3584) looks the row up by the new key, so it misses.
- **Gear:**
  - :3550-3556: a word not in GEAR_ACTS marks the select `auto`, so the saved words are dropped;
  - :3547: `added` is kept only when `realDate(prev.added)`;
  - cleanTank reads a piece's `last` with oldDate (:268) but not its `added`.
- **Plants:** cleanPlants (:697) drops rows with no id, and the editor writes back only what it read (:3627-3662).
- **Quarantine:** :3684-3685.

### N2. CONFUSING: Due First rows ignore Seasonal Schedules: the small line gives the wrong interval, and an off-season row doesn't say so
**Class:** two readers for one value.

**Repro:** `repro/r7s-duefirst.js` (pieces "Winter Filter" and "Summer Chiller", dose "Winter Dose").

**Actual:**

| Seasonal rule | Row |
|---|---|
| Canister every 30, "Every 10 Days In Dec", cleaned Dec 5 | **"Overdue 5d"** / "Cleaned 15d Ago · **Every 30 Days**". Cleaned 15 days ago, every 30 days, yet overdue |
| Dose every 14, "Every 3 Days In Dec", dosed Dec 14 | "Overdue 3d" / "Dosed 6d Ago · Every 14 Days" |
| Chiller every 14, runs Apr-Oct, cleaned Sep 20 | "Due In 102d" / "Cleaned 91d Ago · Every 14 Days". The model has `off: "Off Season · Back In April"`, but no row shows it |

**Expected:** the small line names the interval the due date uses ("Every 10 Days In Dec", or `SEASON.txt`), and an off-season row says "Off Season · Back In April", as the water change status does (:2096).

**Where:**
- cards/animal-room-cards.js:6059 (`everyTxt(g.every)`) and :6124 (`everyTxt(due.every)`): both give the base interval;
- the due date comes from `SEASON.next` / `SEASON.every` (:492, sNext :2081-2086);
- `g.off` is set at :2169 and never drawn.

### N3. CONFUSING: Room Equipment rows don't follow Due First
**Class:** Due First check (two layouts for one kind of row).

**Repro:** `repro/r7s-duefirst.js`, last section ("Room Equipment rows").

**Actual:**
- "Air Pump / Every 30 Days · Next: Jan 17, 2027 / Last Checked Dec 18".
- "UV Bulb / Every 30 Days · Overdue 10 Days / Last Done Nov 10".
- The overdue line is amber (`warnc`), not red. The row leads with the name, and the due status sits after the schedule.
- It says "Next: Jan 17, 2027", not "Due In 28d", and "Overdue 10 Days", not "Overdue 10d".

**Expected:** this is a Siphon recurring schedule row on Tanks and the dashboard. The tank Equipment rows above, and Today's "Replace RO Filter", treat the same kind of job Due First.

AGENTS.md item 10 lists only "Siphon Equipment and Regular Doses". If Room Equipment was left out on purpose, it should be listed there as an exception.

**Where:** cards/animal-room-cards.js:8843-8848 (`_rgHtml`).

### N4. CONFUSING: a two-button row doesn't say which button is due, while Today and the banner do
**Class:** Due First check ("rows with two actions name which one is due").

**Repro:** `repro/r7s-duefirst.js` (CO2: Checked Nov 10, Refilled Nov 15, every 30).

**Actual:**
- The row: "Overdue 5d" / "**Refilled** 35d Ago · Every 30 Days · Checked 40d Ago".
- The tank's banner: "CO2 **Check** Overdue 5d".
- Today: "**Check** CO2", and its tick logs `act: "Checked"`.
- So the row's first word is the button that isn't the one asked for.

**Expected:** the big line or the small line names the due job ("Check Overdue 5d"). Otherwise the row and Today say two different things.

**Where:**
- cards/animal-room-cards.js:6058-6059 (`drv`: the button whose date equals `g.eff`);
- Today: :1360-1361 (always the first button);
- banner: :6033 (`actNoun`, first button).

### N5. CONFUSING (low): Edit Entry from Search moves an entry whose tank is gone to General on a no-change save
**Class:** saves that change what wasn't touched.

**Repro:** `REPO=<checkout> node repro/r7s-editentry-orphan.js` (`out/r7s-editentry-orphan.txt`; dashboard identical).

**Steps:**
1. A Water Change entry with `tankId "deleted-tank"`, for example from a tank removed on the Home Assistant side.
2. Search → ✏️ → Save with nothing changed.

**Actual:** "✅ Saved: Thu, Dec 10 · General · Water Change · 30%", and `tankId` is deleted. The Tank box showed "General (No Tank)", because the saved tank isn't among its options.

**Expected:** "No Changes". Offer the saved id as an option, as the type, cause and outcome selects already do for values they don't know (:2972-2974).

General entries, numeric tank ids, unknown types, Health, "7 days" Treatments, odd button words, "Jumped", fee "$3", Moves, custom values, "7:45" times, orders, text counts and a 🐟 unit all say "No Changes" (`out/r7s-editentry-more.txt`). A typed change followed by a change of What Happened keeps the typed value.

**Where:** cards/animal-room-cards.js:2976 (the tankId options); cards/shared.js:1709 (the select rule).

### N6. CONFUSING: the importer reads decimal commas in test columns but not in the gallons / inches columns
**Class:** two readers for one value (the comma rule).

**Repro:** `REPO=<checkout> node repro/r7s-import-comma.js` (`out/r7s-import-comma.txt`).

**Steps:** a European file (semicolons, decimal commas throughout) with pH 7,2, Water Change (Gallons) 5,5, Top Off (Gallons) 1,5 and Top Off (Inches) 0,5.

**Actual:**
- pH imports as 7.2.
- The water change imports with **no amount** and `note "5,5"`; the top off imports with `note "1,5"`. Neither is listed under problems.
- The inches are listed as "Isn't A Number".
- A column holding only "1,5" / "0,5" does the same.

**Expected:** the column's decimal-comma setting (`dcCol`, app/www/importer.js:803) applies to these columns too, or each cell is listed under problems.

**Where:** app/www/importer.js:979 (`readValue(... )` for inches) and :1003 (`rowEntries`), both without `dcCol[c.i]`.

### N7. CONFUSING (HA chat / hand-edited data): old text that one part of the card reads and another doesn't
**Class:** two readers for one value.

**Repro:** `REPO=<checkout> node repro/r7s-readers2.js` (`out/r7s-readers2.txt`; dashboard identical).

| Saved | Read here | Not read there |
|---|---|---|
| Sale `fee "$3"` (price "$12" is read as 12) | the Money CSV writes "$3" in Fee $ | Money totals: fee 0 (`MONEY.feeOf`, cards/shared.js:390, uses `+fee`) |
| Treatment `days "7 days"` | Edit Entry shows it | no course runs (treatRun empty; `numOrNull(d.days)`, cards/animal-room-cards.js:2197); cleanLog (:311) doesn't read `days` or `fee` |
| Regular Dose `amount "2 mL"` (a livestock count "12 adults" reads as 12) | — | Today says "Dose Prime" with no amount; Edit Tank draws it blank, and N1 then deletes it (cleanTank :284, `numOrNull` instead of `oldNum`) |
| Equipment `added "12/01/2026"` (a tank's Added and a piece's Last in this shape are read) | — | the piece reads "Overdue 323d"; the same date in ISO reads "Due In 11d" (cleanTank :242 reads only the tank's `started` / `added`) |
| `qDays "14 days"` | — | quarantine runs 28 days and Edit Tank shows 28 (:2218, `+t.qDays`) |

### N8. CONFUSING (HA chat only): the voice script copies still take values the forms refuse
**Class:** junk that gets through.

**Repro:** `REPO=<checkout> node repro/r7s-voice-more2.js` (`out/r7s-voice-more2.txt`). Pure FishLogic.

**fish_log accepts:**
- **Any future date.** "2027-03-01" is accepted; the forms refuse anything past tomorrow (`readDate`, cards/shared.js:201). Downstream, the Due First rows read "Cleaned **In** 16d · Every 30 Days" and "Dosed In 16d" (`out/r7s-duefirst.txt`, "Future Clean" / "Future Dose").
- **Top off amounts the tank can't hold.** `gal 500` on a 20 gal tank and `in 40` on a 16 in tank. Log Something, Several Tanks, Edit Entry and the importer all refuse these (topCap). The gallons go into Room Equipment's "Or After (Gallons)" count (`_rgGalSince`).
- **Zero amounts and counts.** Dose / feed amount 0, Expense count 0, Sale count 0. The forms refuse all of these since R6.
- **Odd types and names.** `type "xyz"` (stored and shown as "Xyz"), and a dose with no `what`.

**fish_tank_update accepts:**
- **Junk equipment.** A row named "   ", `act` / `act2` with any word, `added "abc"` or a future date, a future `last` (Edit Tank refuses a future Last), and "9999 months" (stored, then read as 3,650 days).
- **Junk dose and range rows.** A dose named "   ", a water range with Min over Max (pH lo 8 hi 6), and a range key "🐟".
- **Two livestock rows "Otos" / "otos".** Every later Edit Tank save, even a no-change one, is then refused with "⚠️ "Otos" is in the livestock list twice" (`out/r7s-edittank-shapes.txt`, "Dup Rows").
- **Words in yes/no fields.** `archived "yes"` and `quarantine "abc"` (N1 shows what Edit Tank then writes).
- **A plants2 row without an id** (N1).

**Where:** app/www/fishlogic.js:
- :335-342 (fishLog checks only the date's shape and that it is a real day);
- :91-138 (checkLogArgs);
- :151-189 (checkRows: no name check on gear or dose rows, no `act` / `added` check, no future check in `realDay` :143, no Min ≤ Max);
- :191-211 (checkTankChanges: archived / quarantine / plants2 not checked).

The Home Assistant YAML needs the same as docs/playbook/ha-prompt-2026-12-27-r6-siphon.md.

### N9. CONFUSING (low): Automatic Doses: a no-change save on a pump line saved in lower case starts a new version
**Class:** saves that change what wasn't touched.

**Repro:** `REPO=<checkout> node repro/r7s-autodose-nochange.js` (`out/r7s-autodose-nochange.txt`; dashboard identical).

**Steps:** a pump line `what "easy green"` (the app always saves titleName, so this comes from the HA chat); open it and tap Save without touching anything.

**Actual:** "✅ Changed Automatic Dose: Easy Green · 2 mL · Every Day". The old version gets `to: "2026-12-19"`, and a new version starts Dec 20.

**Expected:** "No Changes", as for `ml "2"` as text and a 7-day `wd`, which already say it.

**Where:** cards/animal-room-cards.js:4308 (`same` compares the saved `what` with `titleName` of the box).

### POLISH
- **P1, Due First wording:**
  - A row with no schedule says "Checked 5d Ago" for gear but "Last Sat, Dec 19 (Yesterday)" for a dose.
  - A piece with no schedule that was never logged shows nothing beside its name (Light), where a dose says "Never Logged".
  - `.duebig` has no style rule anywhere, so the "big" line is the normal size; only the small line is smaller.
  - Code: cards/animal-room-cards.js:6060 and :6124.
- **P2, R6 N4 leftover:**
  - A Started of "2025" or "Spring 2024" is shown as typed with no age. The water change base falls back to today, so the status reads "Water Change In 7d" every day and never comes due (`out/r6s-readers.txt`, "Year Start").
  - fish_tank_update accepts words with a year on purpose (fishlogic.js:203-206).
  - Expected: fall back to the first entry's date or Jan 1 of the year, or say "No Start Date".
  - Code: cards/animal-room-cards.js:2076.
- **P3, Supplies On Hand "1,5":** the box is blank and the value is kept on save (good), but there's no "Saved Before: 1,5 (Can't Be Read; …)" note as Edit Tank has. Code: cards/animal-room-cards.js:4591.

## Clean
- **No-change saves:**
  - Edit Entry on 27 shapes (R6's 14 plus 13 new), app and dashboard: all "No Changes" except N5.
  - Supplies on 12 shapes, Room Equipment on 6 shapes.
  - Edit Tank on R6's 22 sizes and schedules, plus 8 of the 14 new shapes.
  - Automatic Doses with text ml or a 7-day week.
- **Competing inputs:**
  - Edit Entry Gallons / Inches is now a one-of.
  - The Calculators and the Stocking Planner are unchanged and still one-of.
  - Several Tanks Top Off is capped.
  - I found no new "Or" box. test3176's guard passes.
- **Form refusals:** every number box in Log Something (559 cases), Edit Tank (310), Several Tanks (45) and Purchase / Sale (94) refuses junk naming the box with one range.
  - Saved values that are by design: price 0 (free), pH 0 (in the kit range), counts 0 for Berried / Spawn / Fry, and blank optional boxes.
- **Voice copies:** every field R6 named is now refused with the field and the fix.
- **Importer:** bounds, tank caps, bad Qty and bad Tank Size are listed at the check, and the rest imports.

## How this was tested
- **Boots:**
  - The app: `test/app-boot.js` / `test/r6s-rig.js` in jsdom, clock Dec 20 2026 10:00.
  - The dashboard: `DASH=1`, the same boot without the app layout.
  - The importer: `test/import-rig.js`.
  - The voice copies: pure FishLogic.
- **Runs:** `REPO=<checkout> node repro/<file>.js` from any directory; outputs are in `out/`. `d9s-fuzz-forms.js` takes `log` | `edit` | `several` | `money` and writes its text to stdout (saved as `out/d9s-fuzz-<k>.txt`) and its JSON to `out/`.
- **Couldn't check:**
  - Playwright and Chromium aren't installed, so there's no device sweep, no real-WebView paste, and nothing on whether rows fit or what the colors look like.
  - jsdom has no layout, so the Due First sizes were judged from the CSS rules alone.
  - The Home Assistant YAML scripts aren't in the repo; their JS copies were tested.
- **Worktree:** /root/w/r7wS was not changed (`git status` clean). No extra worktrees were made.

Release blockers: none
