Report for R9 part S
Commit tested: 558c103

Scope: Siphon (app/www) and the Fish Room dashboard card (cards/animal-room-cards.js, applayout.js, calculators.js, shared.js).
1. Every R8 part S repro, plus part U's Siphon sync repros (sip-sync-clean, sip-clean-table, css-cascade), re-run on this commit. Each R8 finding I own (combined R8 report: 3, 6-9, 12, 13 Siphon part, 18-21, 22 Siphon items) is marked fixed, still broken or changed on purpose.
2. The Due First colors and size in the Siphon app and the fish card, read from the CSS cascade for every urgency state.
3. A new hunt for the four classes in Siphon and the fish card.

How it ran:
- Repros: `repro/`, each runnable as `REPO=<checkout> node repro/<file>.js` from any directory. `DASH=1` runs the dashboard card where the file says so.
- `sh repro/run-all.sh` re-runs every copied R8 repro (about 22 minutes on the shared machine).
- Part U's copies are in `repro/u/` and write to `out/` too.
- Output is in `out/`.
- WT (/root/w/r9wS) is unchanged (`git status` clean).
- One extra worktree of e743c5c (the R8 build) was used to tell new from old. It was removed at the end; its outputs are kept as `out/*-on-e743c5c.txt`.

## Release blockers

None in part S. The worst new case is finding 1. It needs a rename onto a name another dose row already has, and it doesn't touch counts or Money.

## 1. R8 re-check

The R8 repros were copied unchanged apart from the default REPO. Part U's copies only had their output folder changed.

| R8 finding (combined # / part #) | Now | Evidence |
|---|---|---|
| 3 / U1: the sync's cleaner drops text the card reads ("2 weeks", "12/01/2026", "every 7 days", "$12.50", "30%", log dates "12/19/2026") | **Fixed** (see the notes under this table) | `out/sip-sync-clean.txt`, `out/r9s-sync-kept.txt` part 1 |
| 6 / S2: renaming a Regular Dose resets it to "Never Logged · Overdue 35d" | **Fixed**: "Overdue 3d / Dosed 6d Ago · Every 3 Days". The Dose entry is "Winter Ferts" and the rule moved to `dose:winter fert`. App and dashboard are identical | `out/r8s-edittank-more*.txt` A2 |
| 7 / S3: renaming a custom water value hides its readings | **Fixed**: the key stays `c_copper` and the row shows 0.05. Side effect: new finding 3 | same, B |
| 8 / S4: renaming equipment drops its Seasonal Schedules rule | **Fixed**: the rule moves to `gear:winter canister`, and the row shows "Overdue 5d · Every 10 Days" | same, A1 |
| 9 / S5: the importer's Price ignores the decimal comma | **Fixed**: "12,50" gives 12.5, "1.234,50" gives 1234.5, "7,5" gives 7.5 | `out/r8s-import-junk.txt` eu-money |
| 12 / S1: Away Dates, a no-change Edit Trip rewrites every tank's trips | **Fixed**: all 4 shapes say "No Changes" and nothing is written (order, a 200-character note, "  Grandma  ", `by: "ha"`) | `out/r8s-away-nochange.txt` |
| 13 (Siphon) / S6: on a trip, Due First rows say "Due Today" in amber | **Fixed**: equipment, doses, banners and Room Equipment say "With The Sitter" (class plain), as Today ("Sitter") does. A job due later in the trip: finding 9 | `out/r8s-duefirst-away.txt` |
| 18 / S8: importer "1e3", "$5.999", unreadable times | **Fixed**: "1e3" is refused in Price, Qty, Count and custom columns. "$5.999" is refused ("Can't Read The Price" in a purchases file, "Has More Than 2 Decimals" elsewhere). Times "25:00", "abc" and "19h45" are listed "(Saved Without A Time)" | `out/r8s-import-junk.txt` |
| 18 / S9: Tank Size "1,5 gal" saved unreadable | **Fixed**: saved as "1.5 gal". "1,5 l" is listed as "Isn't A Size" (only "liters" / "ltr" are liters, AGENTS.md) | same; `out/r9s-import-more.txt` size-more |
| 19 / S7: Seasonal Schedules writes when saved with nothing changed on another shape | **Fixed**: all four shapes say "No Changes" | `out/r8s-edittank-more.txt` D |
| 20 (Siphon) / S10: fish_tank_update stores `seasons` / `away` in any shape, and a unit "🐟" | **Fixed** for every R8 case: "Months For wc Must Be 1 To 12", "A Trip's From And To Must Be Dates (YYYY-MM-DD)", "Unit Must Be A Word (Like mL Or Drops)". Gaps that are left: finding 4 | `out/r8s-voice-ha.txt`, `out/r7s-voice-more2.txt` |
| 21 / U2, S11: in the app, a plain Due First line is muted | **Fixed** by the cascade: the plain line is ink #e8eef0 (part 2) | `out/r8s-cascade-app.txt`, `out/css-cascade.txt` (0 FAIL; R8 had 5) |
| 22 / S12: Room Equipment Every takes 3,650 in any unit | **Fixed**: "⚠️ Every Must Be 0 To 121 Months" / "0 To 521 Weeks" | `out/r8s-rg-junk.txt` |
| 22 / S13: Started "Dec 2024" counts from Jan 1; "2024-2025" / "Nov '24" read "In 7d" forever; Track Cycling for old tanks | **Fixed**: from Dec 1, 2024 / Jan 1, 2024 / Nov 1, 2024, and Track Cycling is off for all of them. Side effect: finding 11 | `out/r8s-started.txt` |
| 22 / S14: "No Schedule" in the left subline; "Winter Dose Dose" | **Fixed**: "No Schedule" sits under the big line, and the banner reads "Winter Dose Overdue 3d" | `out/r7s-duefirst*.txt` |
| 22 / C13 (Siphon side): a sitter trip saved as "12/28/2026" is read by nothing | **Fixed** for "12/28/2026", "2026/12/28" and "Dec 28, 2026". Other shapes still read as no date: finding 8 | `out/r9s-sitter-dates.txt` |

Notes on finding 3:
- **In the app:** a phone sync keeps every shape, and a ✓ Cleaned tap followed by a sync keeps them on Home Assistant. Part U's checks went from 11 FAIL to 1.
- **The one FAIL left is the harness, not the app.** In sip-sync-clean the dashboard reads today as Dec 27 (the real date) and the phone as Dec 22 (`setClock`). Every row differs by exactly those 5 days ("Cleaned 26d" against "21d" for the same Dec 1), so the dates agree.
- **sip-clean-table.txt still shows everything dropped.** That is on purpose: it runs store.js in Node, where the card's readers aren't loaded, and the R8 code then keeps the old behaviour (app/www/store.js:33-36, :177-181). `out/r9s-sync-kept.txt` part 1 runs the same cleaner inside the booted app, and there every value is kept.
- **Kept also means out of range:** see finding 5.

Every other R8 part S repro gives the same output as in R8 (diff 0):
- d9s-import-junk, noid, old-fields, old-sizes (app and dashboard), several-dose, topoff-old, voice;
- r6s-calc-comma, edit-others, editentry-old (both), import-cols, readers, topoff-edit, voice-more;
- r7s-autodose-nochange (both), editentry-more, editentry-orphan (both), edittank-shapes (both), import-comma, readers2 (both), schednote;
- r8s-probe-readers, supnote;
- the four form fuzzers: log 559 cases, edit 310, several 45, money 94.

Changes on purpose:
- `r8s-edittank-rowchange`: a custom row no longer gains `"unit": ""` when its Max is changed (R8: "the unit as saved").
- `r7s-duefirst`: "No Schedule" moved under the big line.

Existing tests pass on 558c103: 35, 47, 3176, 3233, 3250-3257, 3340, 3343, 3350-3354, 3390-3393 (`out/existing-tests.txt`).

## 2. Due First colors and size, by the CSS cascade

How it was checked:
- **My script:** `repro/r8s-cascade.js` (app: `out/r8s-cascade-app.txt`; `DASH=1`: `out/r8s-cascade-dashboard.txt`). It ranks every matching rule itself: `!important`, then specificity, then order. It doesn't use jsdom's getComputedStyle, which gets specificity wrong.
- **Part U's resolver:** `repro/u/css-cascade.js` (`out/css-cascade.txt`) gives the same answers.
- **Style order in the app's shadow root:** STYLE (shared.js), then F_THEME (animal-room-cards.js), then APP.CSS (applayout.js). The dashboard has no APP.CSS.

The rules that decide it:
- `.kv span:first-child {var(--t-soft)}`: animal-room-cards.js:7675, 0,2,1.
- `.kv span.duebig, .rgrow span.duebig {inherit; 1.1em; 700}` and `….warnc` / `….neg` (0,3,1): :7677.
- App only: `.kv span:first-child {var(--a-mu)}` at applayout.js:143 (0,2,1), then R8's `.kv span.duebig {color: inherit}` at :144 (0,2,1). The :144 rule comes later, so it wins over :143.

| State (where) | Dashboard card | Siphon app |
|---|---|---|
| Due In 20d / Due In 36d (plain) | `.kv span.duebig` inherit → ink #e2f0f4 | applayout.js:144 inherit → ink **#e8eef0** (R8: muted #a3bbc1) |
| Due Today / Due In 2d (`warnc`) | `.kv span.duebig.warnc` 0,3,1 → #f2b84b | the same rule → #f2b14c |
| Overdue (`neg`) | `.kv span.duebig.neg` 0,3,1 → #ef6b6b | the same rule → #ff8a7a |
| Off Season · Back In April | plain → ink | plain → ink |
| No schedule ("Checked 5d Ago", "Dosed Yesterday", "Never Logged") | plain → ink, "No Schedule" under it muted | plain → ink, "No Schedule" muted #a3bbc1 |
| With The Sitter (new in R8) | the dashboard has no trips (`_awaySitter` false) | the same element and classes as plain (`class="duebig "`, r8s-duefirst-away "[plain]"), so ink |
| Room Equipment plain / `warnc` / `neg` (also "Due Now: Gallons Reached", `neg`) | `.rgrow span.duebig` → ink / #f2b84b / #ef6b6b | → #e8eef0 / #f2b14c / #ff8a7a |
| Small line (`muted small`) | `.muted` → #8db0bd, .8em of .93em ≈ 11.9px | `.muted` (applayout.js:143) → #a3bbc1, 13px |

Size:
- **The big line is bold 700 in every state.**
- **Tank page:** 1.1em on a `.kv` of .93em = 16.37px, with the label at 14.88px.
- **Room Equipment:** 17.6px, with the label at 16px.
- **Small lines:** 13px in the app, ≈11.9px on the dashboard.
- **Result:** the big line is bigger than its label and its small line everywhere. It is about 10% bigger than the label on a tank page, and 1.2px smaller there than on Room Equipment (POLISH at most; not listed as a finding).

Contrast, worked out from the hex values against the app's backgrounds #0a181e / #10232a / #163038 (no pixels):
- ink 15.4 / 13.8 / 11.8;
- amber 9.6 / 8.6 / 7.4;
- red 7.9 / 7.1 / 6.1;
- muted 9.0 / 8.1 / 6.9.

Result: correct in every state, in the app and on the dashboard.

## 3. New cases, worst first

### 1. BROKEN: renaming a Regular Dose to another dose row's name now merges the two doses' histories for good
**Class:** renames; two readers for one value.

**Repro:** `REPO=<checkout> node repro/r9s-rename-more.js`, case C (`out/r9s-rename-more.txt`; the dashboard is identical, `-dashboard.txt`).

**Steps:**
1. Tank "Doses" has Easy Green (every 3, dosed Dec 18) and Potassium (every 7, dosed Dec 10).
2. Edit Tank → rename Potassium to "Easy Green" → Save.

**Expected:** "Easy Green Is Listed Twice" (as water values do), or the two doses kept apart.

**Actual:**
- "✅ Saved Doses", and the tank has two dose rows named "Easy Green".
- Potassium's Dose entry is renamed to "Easy Green" (new in R8; on e743c5c it stayed "Potassium": `out/r9s-rename-more-on-e743c5c.txt`).
- Both rows then read "Due In 1d / Dosed 2d Ago · **Every 3 Days**", although the second is stored every 7.
- Renaming the row back doesn't separate the entries: the other Easy Green row is still there, so its entries stay put (C2, C3).
- Edit Tank has no Undo.

**Where:**
- cards/animal-room-cards.js:3666-3680: no duplicate check on dose rows; `renamedFrom` at :3677.
- app/www/fishlogic.js:701-713: entries are renamed whenever the old name is gone (:708), even onto a name that is taken.
- cards/animal-room-cards.js:6202: each row finds its schedule with `doseAll.find(y => y.what === x.what)`, by name.

### 2. BROKEN (low): the importer makes two water changes from a row with both Water Change (%) and Water Change (Gallons)
**Class:** competing inputs.

**Repro:** `REPO=<checkout> node repro/r9s-import-compete.js` (`out/r9s-import-compete.txt`).

**Steps:** a file with Date, Tank, Water Change (%), Water Change (Gallons), Top Off (Gallons), Top Off (Inches). Row 1 is "30" and "10" (20 gal tank); row 2 is top off "1" gal and "2" in.

**Actual:**
- Row 1 imports as **two** water changes on Dec 1: one `pct 30`, and one `pct 50` with note "10 gal". The summary says "3 Water Changes" for 2 rows of water changes.
- Row 2 keeps only `in: 2`. The gallons are gone without a line.
- Same on e743c5c (`out/r9s-import-compete-on-e743c5c.txt`).

**Expected:** one water change, with a line when the two disagree (10 gal of 20 is 50%, not 30%). A top off with both should say which one was used.

**Where:**
- app/www/importer.js:1048 and :1054: each column pushes its own entry.
- :1004-1006: inches are merged into the gallon entry, and the gallons are later dropped.

### 3. CONFUSING: after a custom water value is renamed, a new value with its old name is refused "Listed Twice"
**Class:** renames (a side effect of R8's fix for finding 7).

**Repro:** `r9s-rename-more.js`, case A.

**Steps:**
1. Rename "Copper" to "Copper (Seachem)". The key stays `c_copper`.
2. Edit Tank again → + Add a custom water value named "Copper" → Save.

**Actual:** "⚠️ Copper Is Listed Twice", and nothing is saved, although only one row is called Copper. On e743c5c this saved.

**Expected:** the new "Copper" gets a key of its own (for example `c_copper_2`) and saves.

**Where:**
- cards/animal-room-cards.js:3627-3629: the new row's key is `customKey("Copper")`, `c_copper`, which the renamed row already holds.
- :3654: the duplicate check compares keys and names the new row.

### 4. CONFUSING (Home Assistant chat only): fish_tank_update's new `away` and `seasons` checks still let through trips and rules the app's own forms refuse
**Class:** junk that gets through (the fish voice script JS copy).

**Repro:**
- `REPO=<checkout> node repro/r9s-voice-r9.js` (`out/r9s-voice-r9.txt`): what the copy accepts.
- `repro/r9s-away-long.js` (`out/r9s-away-long.txt`): what the app then shows.

**Away Dates, accepted as "OK · Updated" although the app's form refuses them:**
- **A trip 3 years long** (the form allows 120 days, away.js:33). The app reads it, so every row of the room says "With The Sitter" (late 0) until 2029.
- **A trip in 1990** (the form refuses a trip that ended over a year ago).
- **400 trips** (20 KB; the form keeps 20).
- **An id that is an object `{}`.**
- **Two trips with one id:**
  - The app reads only the first (away.js:47-56). On Dec 20, during the second trip (Dec 18-27), Old HOB reads "Overdue 40d" in red, not "With The Sitter".
  - An Edit Trip on one of them drops the other (`listFor` keeps one trip per id, away.js:101).

**Seasonal Schedules:**
- months `[true]` are accepted, and the card reads them as January;
- `[[4]]` reads as April;
- `alt.every: true` reads as 1 day;
- a rule takes extra keys of any length (500 characters stored).

**Dose units:** "mL\n" and " mL " are stored as typed (the check trims, the store doesn't).

**Expected:** the same limits as the forms. The live YAML needs the same change, through the Code HA session.

**Where:**
- app/www/fishlogic.js:260-275 (`checkAway`);
- :242 (`monthsOk`: `+true` is 1, `+[4]` is 4);
- :255-256;
- :117 and :203 (units).

### 5. CONFUSING (Home Assistant chat or hand edits): the sync now keeps text values out of the range it holds plain numbers to
**Class:** junk that gets through; two readers (the cleaner's ranges and the card's readers).

**Repro:** `REPO=<checkout> node repro/r9s-sync-kept.js` (`out/r9s-sync-kept.txt`, part 1 and the Money line).

**Actual:** R8 made the cleaner keep text the card reads, but the range checks apply only to plain numbers:

| Field | Kept as text | Dropped as a plain number |
|---|---|---|
| Water Change % | "150%", "-30%", "100.5%" | 150 |
| Price | "-$5", "$20,000,000" | 20000000 |
| Count | "2,000,000 fish", "-3 fish" | 2000000 |
| Every | "5000 days", "500 weeks" | 4000 |

The card then uses them:
- Money This Month reads "In $7.50" (a $12.50 sale and a "-$5" sale), "Spent $20,000,000.00".
- "HOB · Due In 3631d" (the card caps the "5000 days" at 3,650).
- Edit Entry saves these with "No Changes", so they stay.

Before R8 the phone dropped these values; the dashboard already showed them.

**Expected:** a value the card reads is held to the same range as a plain number. Otherwise it is left out, as before.

**Where:**
- app/www/store.js:184-189 (`days`), :200 (`isText`), :206, :208, :209;
- the card's own reader has no range either: cards/animal-room-cards.js:338 (`cleanLog`).

### 6. POLISH: Edit Entry on an entry in a kept shape writes "30%%" and the raw date into its summary
**Class:** two readers for one value.

**Repro:** `REPO=<checkout> node repro/r9s-kept-onechange.js` (`out/r9s-kept-onechange.txt`).

**Steps:** a Water Change dated "12/19/2026" at "30%" → Edit Entry → add a note → Save.

**Actual:**
- The toast and the stored summary read "✅ Saved: 12/19/2026 · Planted 20 · Water Change · **30%%**".
- A sale at "$12.50" gets a summary with no price.
- Home Assistant's to-do list shows these summaries.
- Same on e743c5c. It reached the phone with R8's sync change.

**Expected:** "Sat, Dec 19 · … · 30%" in the toast, and "2026-12-19 · … · 30%" in the summary, as for any other entry.

**Where:** cards/animal-room-cards.js:3013-3020 (`_summaryFor`): `${d.date}`, `` `${d.pct}%` ``, and `isFinite(+d.price)` on the raw values.

### 7. POLISH: the importer's Qty and Livestock Count ignore the file's decimal comma
**Class:** two readers (the comma rule).

**Repro:** `REPO=<checkout> node repro/r9s-import-more.js`, "eu-price-more.csv".

**Actual:** in a semicolon file with "01.12.2026" dates:
- Price "1.234" is 1,234.
- Qty "1.000" in the same file is **1**, without a line.

**Where:** app/www/importer.js:895 and :909 (`readValue(cells[col("count")])` without `dcCol`).

**Also seen:** German headings ("Preis", "Anzahl") aren't recognized, so a purchases file maps them to a custom water value. The mapping step shows this before Import, so it isn't a finding.

### 8. POLISH: the Pet Sitter Sheet's trip days use their own date reader
**Class:** two readers for one value. Shared by all three apps.

**Repro:** `REPO=<checkout> node repro/r9s-sitter-dates.js` (`out/r9s-sitter-dates.txt`).

**Actual:** R8's `dayOf` reads "12/28/2026", "2026/12/28" and "Dec 28, 2026". These shapes read as no date, though `ARC.oldDate` reads them:
- "12/28/26";
- "28 Dec 2026" and "28 December 2026";
- "2026.12.28";
- "2026-12-28T09:00:00";
- "December 28th, 2026".

**Where:** app/www/sitter.js:45-53.

### 9. POLISH: on a trip, a Siphon job due later in the trip is amber, where Leaflitter says "With The Sitter"
**Class:** two answers for one job.

**Repro:** `repro/r9s-away-long.js`, case 3.

**Steps:** a trip Dec 18-27, today Dec 20, a piece due Dec 22.

**Actual:**
- Siphon: "Due In 2d" in amber, which becomes "With The Sitter" on Dec 22.
- Leaflitter: "✈️ With The Sitter" for anything due up to the trip's last day (AGENTS.md:334).

This is as AGENTS.md:180 is written for Siphon ("a row due now"), so it isn't wrong by the rules. I'm noting that the apps disagree.

**Where:** cards/animal-room-cards.js:36-37 (`left <= 0`).

### 10. POLISH: swapping two equipment names in one save swaps their Seasonal Schedules rules
**Class:** renames.

**Repro:** `r9s-rename-more.js`, case F.

**Steps:** "Left" (HOB, rule every 10) and "Right" (sponge, rule every 4). Swap the names in one Edit Tank save.

**Actual:**
- Each rule stays with the name, so the HOB now runs every 4 and the sponge every 10.
- A piece renamed onto a name that still has a leftover rule takes that rule (case E).

**Where:** app/www/fishlogic.js:719 (`sea[b0] === undefined`: a move onto a taken key is skipped).

### 11. POLISH: Started "Dec 15" (a day with no year) now reads as December 2015
**Class:** two readers for one value (a side effect of S13's fix).

**Repro:** `REPO=<checkout> node repro/r9s-started-day.js` (`out/r9s-started-day.txt`).

**Actual:**
- "Dec 15" → "Schedules Count From Dec 1, 2015".
- "Dec 05" → Dec 1, 2005.
- "Mar 24" → Mar 2024.
- "12/15" still reads "Can't Be Read".

The Saved Before note does show the year it used.

**Where:** cards/animal-room-cards.js:251 (a two-digit year after a month name).

## Clean
- **Edit Tank, Edit Entry, Supplies and Room Equipment, saved with nothing changed** on the shapes the sync now keeps: gear Every "2 weeks" / "monthly", Last "12/01/2026" / "Dec 5, 2026", Water Change Every "every 7 days", a "12/19/2026" water change at "30%", a sale at "$12.50", a supply at "$12.50", Room Equipment "2 weeks" / "monthly" with an `everyU`. All say "No Changes" (`out/r9s-sync-kept.txt`, `r9s-supplies-kept.txt`).
- **The same records with one change elsewhere** write only that field: renaming the tank, renaming Sponge (its "2 weeks" and "12/01/2026" kept), HOB's Every 21 (its "Dec 5, 2026" kept), a note (`r9s-kept-onechange.txt`).
  - On the dashboard, renaming the tank also capitalizes a gear name ("Hob" → "HOB"). That is on purpose (AGENTS.md, Equipment names), and the app does the same once at start (applayout.js:1061 `gearTitleOnce`).
- **Dose rows in odd shapes** (" prime ", "Easy Greens" against entries "Easy Green", a Calculators rate) save with "No Changes". A rename keeps the rate (`r9s-dose-shapes.txt`).
- **Dose renames on a tank whose other dose of the same name sits on another tank:** that tank's entries stay its own (case D).
- **Edit Entry on two-value entries** (a top off with gal and in, a water change with pct and gal): "No Changes", and a note-only edit writes only the note (`r9s-entry-compete.txt`).
- **Importer text lengths:** 3,000-character Item, From, Note and livestock names are cut to 200 / 1,000. Price "5-10", "1.234" (period file) and mixed comma columns are listed as skipped with reasons (`r9s-import-more.txt`).
- **Sync round trip:** phone sync, ✓ Cleaned, a sale note and another sync keep every old shape on both sides (`sip-sync-clean.txt`).
- **Form refusals:** all 1,008 fuzz cases are unchanged.

## Not tested / estimated
- **No rendering:** Playwright and Chromium aren't installed. Colors and sizes come from the cascade (part 2), and contrast from hex values; no pixels, wrapping or layout at 360px.
- **The live Home Assistant YAML scripts:** not in the repo. Finding 4, and R8's seasons / away / unit checks, were run on the JS copy only. The YAML side needs the Code HA session.
- **`node build/build.js`:** not run, so that dist/ in WT stays unchanged.
- **Dashboard with `use_scripts: true`:** not checked. There, dose renames go through the live script without `renamedFrom` (animal-room-cards.js:3677), on purpose.

Release blockers: none
