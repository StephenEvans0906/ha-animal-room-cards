Report for R10 part S
Commit tested: 594b96e

Scope: Siphon (app/www) and the Fish Room dashboard card (cards/animal-room-cards.js, applayout.js, calculators.js, shared.js).
1. Every R9 part S repro (including part U's Siphon sync repros) re-run on this commit, and each R9 finding I own (combined R9 report: 2, 11, 12, 13 Siphon part, 14, 21, 22 Siphon items) marked fixed, still broken or changed on purpose.
2. The Due First colors and size in the Siphon app and the fish card, read from the CSS cascade for every urgency state.
3. A new hunt for the four classes in Siphon and the fish card.

How it ran:
- Repros are in `repro/`. Each runs as `REPO=<checkout> node repro/<file>.js` from any directory. `DASH=1` runs the dashboard card where the file says so.
- `sh repro/run-all-r10.sh` re-runs every copied R9 repro (65 runs, about 22 minutes on the shared machine). `sh repro/run-new-r10.sh` runs the new `r10s-*` repros (about 3 minutes).
- The R9 repros were copied unchanged apart from the default REPO.
- Output is in `out/`. Files ending `-on-558c103.txt` came from a worktree of 558c103 (the R9 build), used to tell new cases from old ones. That worktree was removed at the end.
- WT (/root/w/r10wS) is unchanged (`git status` clean).

## Release blockers

None in part S. Siphon isn't part of the Corkbark / Leaflitter closed-test call, and nothing below loses counts or Money. The worst new case is finding 1: in two uncommon Edit Tank saves, the save adds a Filter Clean entry that nobody logged. It is the same on 558c103.

## 1. R9 re-check

| R9 finding (combined # / part #) | Now | Evidence |
|---|---|---|
| 2 / S1: a Regular Dose renamed onto another dose row's name merges the two histories | **Fixed**: "⚠️ Easy Green Is Listed Twice", and nothing is saved. Renaming away and back (C2, C3) keeps the two doses apart. App and dashboard are identical. Side effects: finding 3 (removed names) and finding 8 (rows already saved twice) | `out/r9s-rename-more.txt` C, `-dashboard.txt` |
| 11 / S2: importer, Water Change % and Gallons in one row become two water changes; Top Off gallons dropped | **Fixed for numbers in both columns**: one water change at the percent, with a line when the gallons disagree ("'10 gal' Is 50% Of Reef 20, Not 30% (Used 30%)"). Top Off keeps both, with a line when they're far apart. **Still two water changes** when the % cell is a tick ("yes"), text, or gallons ("10 gal"): finding 4 | `out/r9s-import-compete.txt`, `out/r10s-import-compete2.txt` |
| 12 / S3: after a custom water value is renamed, a new value with its old name is refused | **Fixed across two saves**: the new "Copper" gets key `c_copper_2` and saves. **Still refused when both happen in one save**: finding 5 | `out/r9s-rename-more.txt` A2, `out/r10s-custom-onesave.txt` H1 |
| 13 (Siphon) / S4: fish_tank_update takes trips and rules the forms refuse | **Fixed for every R9 case**. Refused now: a 3-year trip, a 1990 trip, 400 trips, an id `{}`, two trips with one id, a 5,000-character extra field, months `[true]` / `[[4]]` / `["4.0"]`, `alt.every: true`, a rule with extra keys. Units "mL\n" and " mL " are stored as "mL". The form's limits and the script's agree at each edge (120 / 121 days, 365 / 366 days ago, 730 / 731 days ahead). What's left: finding 7 | `out/r9s-voice-r9.txt`, `out/r10s-voice-r10.txt` part 2 |
| 14 / S5: the sync keeps text values out of the range it holds plain numbers to | **Fixed for the R9 fields**: "150%", "-30%", "100.5%", "-$5", "$20,000,000", "2,000,000 fish", "-3 fish" and Every "5000 days" are dropped. The card's cleanLog drops them too. Money This Month now reads In $12.50, Spent $0.00. **Other numbers on an entry still have no range**: finding 6 | `out/r9s-sync-kept.txt`, `out/r10s-sync-ranges.txt` |
| 21 / S9: a Siphon job due later in a trip is amber "Due In 2d" | **Fixed**: "With The Sitter", class plain (`duebig `), up to the last night away, as in Leaflitter and Corkbark (AGENTS.md:180, R9) | `out/r9s-away-long.txt` case 3 |
| 22 / S6: Edit Entry summary "30%%"; a "$12.50" sale's summary loses its price | **Fixed**: the toast reads "Sat, Dec 19 · Planted 20 · Water Change · 30%", the summary "2026-12-19 · … · 30%", and the sale keeps "· $12.50". **Leftover**: inches, gallons and a Dose amount kept as text still drop out of the summary, and a Treatment kept with Days "7 days" can't be saved at all: finding 2 | `out/r9s-kept-onechange*.txt`, `out/r10s-summary-kept.txt` |
| 22 / S7: importer Qty and Count ignore the file's decimal comma | **Fixed**: Qty "1.000" in a comma file is 1000 | `out/r9s-import-more.txt` |
| 22 / S8: the Pet Sitter Sheet's own date reader | **Fixed**: `dayOf` is ARC.oldDate. "12/28/26", "28 Dec 2026", "28 December 2026", "2026.12.28", "2026-12-28T09:00:00" and "December 28th, 2026" all read as Dec 28. The sheet and oldDate also agree on 17 further shapes | `out/r9s-sitter-dates.txt`, `out/r10s-olddate.txt` |
| 22 / S10: swapping two equipment names swaps their Seasonal rules | **Fixed**: the rules follow the pieces ("Right" HOB every 10, "Left" sponge every 4). A rule left under the new name is replaced by the renamed piece's own (case E: every 10, not 5). **Leftover in the same save**: finding 1 | `out/r9s-rename-more.txt` E, F |
| 22 / S11: Started "Dec 15" read as December 2015 | **Changed on purpose** (AGENTS.md R9): "Dec 15" is Dec 15 of the latest year it has passed. "Mar 24" is now Mar 24, 2026, not March 2024; a year needs 4 digits or an apostrophe ("Nov '24") | `out/r9s-started-day.txt` |

Every other R9 part S repro gives the same output as in R9 (diff 0):
- d9s-import-junk, noid, old-fields, old-sizes (app and dashboard), several-dose, topoff-old, voice;
- r6s-calc-comma, edit-others (both), editentry-old (both), import-cols, readers, topoff-edit, voice-more;
- r7s-autodose-nochange (both), duefirst (both), editentry-more, editentry-orphan (both), edittank-shapes (both), import-comma, readers2 (both), schednote, voice-more2;
- r8s-away-nochange, cascade (app and dashboard), duefirst-away, edittank-more (both), edittank-rowchange, import-junk, probe-readers, rg-junk, started, supnote, voice-ha;
- r9s-dose-shapes, entry-compete, supplies-kept;
- the four form fuzzers: log 559 cases, edit 310, several 45, money 94;
- part U's sip-sync-clean and sip-clean-table.

Notes on the part U copies:
- **sip-sync-clean's one FAIL is the harness, as in R9.** The dashboard reads today as Dec 27 and the phone as Dec 22, so every row differs by exactly 5 days.
- **css-cascade:** 0 FAIL. Apart from shifted line numbers, its only change is outside part S: Corkbark's `.tdue` is now 1.2em (19.2px), up from 1.05em (R9 22, part C).

Existing tests pass on 594b96e: 35, 47, 3176, 3233, 3250-3257, 3340, 3343, 3350-3354, 3390-3393 and the new 3440-3446 (`out/existing-tests.txt`).

## 2. Due First colors and size, by the CSS cascade

The CSS that decides these rows is the same as in R9; only line numbers moved. `out/r8s-cascade-app.txt` and `-dashboard.txt` are identical to R9's. Part U's resolver (`out/u-css-cascade.txt`) gives the same answers, with 0 FAIL.

How it was checked:
- Both scripts rank every matching rule themselves: `!important`, then specificity, then order. They don't use jsdom's getComputedStyle, which gets specificity wrong.
- Style order in the app's shadow root: STYLE (shared.js), then F_THEME (animal-room-cards.js), then APP.CSS (applayout.js). The dashboard has no APP.CSS.

The rules that decide it:
- `.kv span:first-child {var(--t-soft)}`: animal-room-cards.js:7697, 0,2,1.
- `.kv span.duebig, .rgrow span.duebig {inherit; 1.1em; 700}` and `….warnc` / `….neg` (0,3,1): animal-room-cards.js:7699.
- App only: `.kv span:first-child {var(--a-mu)}` at applayout.js:143 (0,2,1), then `.kv span.duebig {color: inherit}` at :144 (0,2,1). The :144 rule comes later, so a plain line keeps the ink color.

| State | Dashboard card | Siphon app |
|---|---|---|
| Due In 20d / 36d (plain) | `.kv span.duebig` inherit → ink #e2f0f4 | applayout.js:144 → ink #e8eef0 |
| Due Today / Due In 2d (`warnc`) | `.kv span.duebig.warnc` 0,3,1 → #f2b84b | the same rule → #f2b14c |
| Overdue (`neg`) | `.kv span.duebig.neg` 0,3,1 → #ef6b6b | → #ff8a7a |
| Off Season · Back In April | plain → ink | plain → ink |
| No schedule ("Dosed Yesterday", "Never Logged") | plain → ink, "No Schedule" under it muted | plain → ink, "No Schedule" #a3bbc1 |
| With The Sitter: due now, and **new in R9, due later in the trip** | the dashboard has no trips | `class="duebig "` (r9s-away-long case 3, r8s-duefirst-away), the plain rule → ink |
| Room Equipment plain / `warnc` / `neg` (also "Due Now: Gallons Reached") | `.rgrow span.duebig…` → ink / #f2b84b / #ef6b6b | → #e8eef0 / #f2b14c / #ff8a7a |
| Small line (`muted small`) | `.muted` → #8db0bd, ≈11.9px | `.muted` (applayout.js:143) → #a3bbc1, 13px |

Size:
- **The big line is bold 700 in every state.**
- **Tank page:** 1.1em of a .93em `.kv` = 16.37px, with the label at 14.88px.
- **Room Equipment:** 17.6px, with the label at 16px.
- **Small lines:** 13px in the app, ≈11.9px on the dashboard.

Contrast, worked out from the hex values against #0a181e / #10232a / #163038 (no pixels):
- ink 15.4 / 13.8 / 11.8;
- amber 9.6 / 8.6 / 7.4;
- red 7.9 / 7.1 / 6.1;
- muted 9.0 / 8.1 / 6.9.

Result: correct in every state, in the app and on the dashboard.

## 3. New cases, worst first

### 1. BROKEN (low): Edit Tank logs a Filter Clean nobody did when a piece is renamed onto a name whose saved Last is older (a swap, or a rename onto a removed piece)
**Class:** saves that change what wasn't touched; renames.

**Repro:** `REPO=<checkout> node repro/r10s-rename-gone.js`, cases G5 and G2 (`out/r10s-rename-gone.txt`; the dashboard is identical, `-dashboard.txt`).

**G5 steps:**
1. Tank "Swap Gear" has "Left" (HOB, Last Dec 18, with its Dec 18 clean) and "Right" (sponge, Last Nov 20, with its Nov 20 clean).
2. Edit Tank → type "Right" in the first row and "Left" in the second → Save.

**Expected:** only the names change. R9's swap fix moves each piece's entries and rules with it, and no entry is added.

**Actual:**
- The toast reads "✅ Saved Swap Gear · **Logged: Right Cleaned (Dec 18)**", and a third Filter Clean entry is added: `[g5a Dec 18 "Right"], [g5b Nov 20 "Left"], [local-… Dec 18 "Right"]`.
- The HOB now has two cleans on Dec 18. One of them sits in its history, the Log and Undo, although nobody logged it.
- G2 does the same. In one save, remove "Right" and rename "Left" to "Right": "Logged: Right Cleaned (Dec 18)", and an extra entry.
- Same on 558c103 (`out/r10s-rename-gone-on-558c103.txt`), so this isn't new in R9. R9's swap fix makes it reachable as an ordinary swap.

**Where:**
- cards/animal-room-cards.js:3941-3949 (`_editCleans`): it compares each row with the saved piece **of the same name** (`was.get(String(g.name))`, :3946), not the row's own piece. The renamed row's Dec 18 Last then looks like a new clean of "Right" (saved Nov 20).
- Called at :3882; the extra `fish_log` is at :3903-3906.

### 2. BROKEN (low): Edit Entry can't save a Treatment kept with Days as text ("7 days"), even a note; other kept values still drop out of the summary
**Class:** two readers for one value.

**Repro:** `REPO=<checkout> node repro/r10s-summary-kept.js` (`out/r10s-summary-kept.txt`; dashboard and 558c103 identical).

**Steps:** entries in shapes the sync keeps and cleanLog reads (R7: "7 days", "2 in"). Edit Entry → type a note → Save.

**Actual:**
- **The Treatment is refused:** Paraguard, days "7 days" (the Log tab shows "Day 5 Of 7"): "⚠️ Course Length Must Be At Least 1 Day", and nothing can be saved. The Days box wasn't touched.
- **Top Off with in "2 in":** saved, but the summary is "2026-12-19 · Planted · Top Off". The page shows "2 In (≈2.5 Gal)".
- **Top Off with gal "1.5 gal":** the summary has no gallons.
- **Dose with amount "2 mL":** the summary is "… · Dose · Prime ·  mL" (no amount, two spaces).
- R9 fixed `pct`, `price`, `count` and `days` in the summary text only.

**Expected:** the check and the summary read these values with cleanLog, as the page does ("7 Days", "2 In (≈2.5 Gal)", "2 mL").

**Where:**
- cards/animal-room-cards.js:2903: `!(+d.days >= 1)` on the raw value.
- :3034, :3035, :3040 (`_summaryFor`): `+d.in`, `+d.gal`, `fmtNum(d.amount)` on raw values.

### 3. BROKEN (low): a Regular Dose renamed onto the name of a dose that was removed either merges the two histories for good or leaves its own history behind
**Class:** renames (what's left of R9 finding 2).

**Repro:** `r10s-rename-gone.js`, cases G1 and G3 (app and dashboard identical).

**G3, two saves:**
1. Remove the Potassium row (Dose entries Dec 1).
2. Later, rename "Easy Green" (entries Dec 18) to "Potassium".

**Actual (G3):**
- The Easy Green entries are renamed onto "Potassium", so both doses' entries are now "Potassium".
- Renaming the row back to "Easy Green" takes **both** (`g3a:Easy Green, g3b:Easy Green`). The old Potassium dose is now in Easy Green's history, with no Undo.
- Same on 558c103.

**G1, one save:** remove Potassium and rename Easy Green to "Potassium".
- R9's new check (`had0`) leaves the Easy Green entries under the old name. The renamed row then shows Potassium's history and rule: "Off Season · Back In March · **Dosed 19d Ago** · Every 3 Days", although this product was dosed Dec 18.
- On 558c103 the entries moved (merged).

**Equipment does it the other way (G2, G4):** a piece renamed onto a removed piece's name always takes its entries, so the two histories merge, in one save or two.

**Expected:** a removed dose's or piece's entries stay its own, and a rename moves only the renamed row's entries. Or such a rename asks first.

**Where:**
- app/www/fishlogic.js:729-731: `had0` counts a dose removed in this save.
- No check for entries of a dose removed earlier (:732-735 rename every entry of the new name's key).
- Gear: :706-708.

### 4. BROKEN (low): the importer still makes two water changes from one row when the % cell is a tick, text, or gallons
**Class:** competing inputs (R9 finding 11, other shapes).

**Repro:** `REPO=<checkout> node repro/r10s-import-compete2.js` (`out/r10s-import-compete2.txt`).

**Steps:** a 20 gal tank; columns Water Change (%) and Water Change (Gallons).

**Actual:**

| % cell | Gallons cell | Result |
|---|---|---|
| "yes" | "10" | two water changes: one with no amount, one at 50% |
| "30" | "lots" | 30%, and a second water change with note "lots" |
| "10 gal" | "5" | 50% and 25% |
| "30" | "6" (agrees) | one water change |
| ".3" | "6" (agrees) | one water change |

The summary says "8 Water Changes" for 5 rows (558c103: 10).

**Expected:** one water change per row, the way R9 now does it when both cells are numbers.

**Also (POLISH):** the problem list's heading is "2 Values Left Out", over lines that end "(Kept Both As Typed)" and "(Used 30%)". Nothing was left out.

**Where:**
- app/www/importer.js:1026-1027: `wp` needs `args.pct > 0`, and `wg` takes only a gallons entry.
- Heading: app/www/app.js:2970.

### 5. CONFUSING: renaming a custom water value and adding a new one with its old name, in one save, is refused "Copper Is Listed Twice"
**Class:** renames (R9 finding 12, in one save).

**Repro:** `REPO=<checkout> node repro/r10s-custom-onesave.js`, H1 (`out/r10s-custom-onesave.txt`; dashboard identical; same on 558c103).

**Steps:** Edit Tank → rename "Copper" to "Copper (Seachem)" → + Add Water Value → Custom, "Copper" → Save.

**Actual:** "⚠️ Copper Is Listed Twice", and nothing is saved. In two saves, the same change works (R9's fix).

**Also (H2):** two new values "Iron" and "Iron!" in one save are refused "Iron! Is Listed Twice", because both get key `c_iron`. Their names differ.

**Where:**
- cards/animal-room-cards.js:3640: `byName` finds the saved row by the new row's name, although that row is being renamed in this save. The new row takes its key `c_copper`.
- :3645: `taken` checks only the saved rows, not other new rows.
- :3671: the refusal.

### 6. CONFUSING (Home Assistant chat or hand edits): the sync and the card still keep other numbers on an entry in any range
**Class:** junk that gets through; two readers (what's left of R9 finding 14).

**Repro:** `REPO=<checkout> node repro/r10s-sync-ranges.js` (`out/r10s-sync-ranges.txt`).

**Kept by the sync's cleaner and read by the card as stored:**
- a Top Off of -5 gal or "500 in";
- a Water Change of 99,999,999 gal;
- a Dose of -40 mL;
- pH "-3", Temp "500°F", Ammonia -2 (the tank page shows "pH -3" and "Temp 500°F");
- a sale of 2.5 fish and a loss of "0.5 fish" ("Lost In The Last 12 Months" shows 1);
- a gear Last of "2099-12-01" or "12/01/2099" ("Due In 26658d · Cleaned In 26644d").

**The ranges themselves are 10× the forms':** the sync keeps prices up to $10,000,000 and counts up to 1,000,000, while every form and `fish_log` stop at $1,000,000 and 100,000 whole.

`fish_log` and the forms refuse all of these, so they come only from Home Assistant hand edits or old data. Same on 558c103.

**Where:**
- app/www/store.js:175-237 (`cleanRecord`): ranges only `price`, `pct`, `count` and Every. `count` isn't checked for whole numbers, and gear `last` is never checked against today.
- cards/animal-room-cards.js:345 (`LOG_RANGE`): no `gal`, `in`, `amount` or `p_*`.

### 7. CONFUSING (Home Assistant chat only): fish_tank_update takes a trip whose id another tank's trip already uses, and a 1,000-character dose name
**Class:** junk that gets through (the fish voice script JS copy).

**Repro:** `REPO=<checkout> node repro/r10s-voice-r10.js` (`out/r10s-voice-r10.txt`).

**Two tanks, one trip id:**
- Tank Beta is given `{id "trip1", Mar 1-5, note "Beta's own trip"}`, while Alpha already has `{id "trip1", Jan 10-14}`. The script says OK.
- The app reads one trip per id across the room (away.js:52), so Beta's trip becomes Alpha's Jan 10-14. Beta isn't away on Mar 3, and its note is gone.

**Long dose name:** a 1,000-character Regular Dose name is stored. Edit Tank's box takes 200.

The live YAML needs the same checks, through the Code HA session.

**Where:**
- app/www/fishlogic.js:272-276 (`checkAway`): it checks ids within this tank's list only.
- :196-203: no length cap on a dose's `what`.

### 8. POLISH: dose rows already saved twice (by R8) still both show the first row's schedule
**Class:** two readers (legacy data from R9 finding 2).

**Repro:** `REPO=<checkout> node repro/r10s-dose-twice-old.js` (`out/r10s-dose-twice-old.txt`; dashboard identical).

**Actual:**
- A tank saved with "Easy Green" every 3 and "Easy Green" every 7 shows "Due In 1d · Every 3 Days" on both rows.
- Edit Tank saves it with "No Changes", as R9 intends. Nothing tells the user that the second row's own schedule is never used.

**Where:** cards/animal-room-cards.js:6224 (`t.doseAll.find((y) => y.what === x.what)`, by name).

## Clean
- **Away Dates limits:** the script copy and the form agree at every edge: 120 / 121 days, ended 365 / 366 days ago, leave 730 / 731 days ahead (`r10s-voice-r10.txt` part 2).
- **Dose rows in `fish_tank_update`:**
  - "Prime" and "prime " are refused as one name;
  - an amount of 0 or "2 mL" is refused;
  - Every 4000 is refused;
  - Every "weekly" is kept (a value the card reads).
- **Dose units with spaces** saved before R9: a no-change Edit Tank says "No Changes". Another row's change leaves them as saved, and a change to that row stores the unit trimmed, as AGENTS.md R9 says (`r10s-unit-spaces.txt`, app and dashboard identical).
- **Custom value names swapped** in one save: each name keeps its key and readings. That is reasonable for water values, which are named by what they measure (H3).
- **Sitter dates:** ARC.oldDate and the Sitter Sheet agree on every shape tried in both repros (`r10s-olddate.txt`). Neither reads "12-28-2026" or "28.12.2026", and "1/1/70" reads as 2070. Both read the same, so there's nothing to report.
- **Today on a trip:** Today leaves out jobs due later in a trip (reminders pause, away.js:177-193), while the tank page says "With The Sitter". The two agree.
- **No-change saves** on the R9 shapes are unchanged: 1,008 fuzz cases, every r6s / r7s / r8s / r9s no-change repro.
- **Importer columns:** every target (date, time, tank, wc, wcgal, topoff, topoffin, fed, custom, param / value / unit, item, price, count, cat, seller, live, size, skip) is covered by `d9s-import-junk`, `r6s-import-cols`, `r7s-import-comma`, `r8s-import-junk`, `r9s-import-more`, `r9s-import-compete` and `r10s-import-compete2`. The only new case is finding 4.

## Not tested / estimated
- **No rendering:** Playwright and Chromium aren't installed. Colors and sizes come from reading the cascade (part 2), and contrast from hex values; no pixels, wrapping or layout at 360px.
- **The live Home Assistant YAML scripts:** not in the repo. Findings 6 and 7 and R9's script checks were run on the JS copy (app/www/fishlogic.js) only.
- **`node build/build.js` and the full `npm test`:** not run (only the Siphon tests listed above), so that dist/ in WT stays unchanged.
- **Dashboard with `use_scripts: true`:** not checked (renames there go through the live script without `renamedFrom`, on purpose).

Release blockers: none
