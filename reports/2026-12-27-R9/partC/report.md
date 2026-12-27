Report for R9 part C
Commit tested: 558c103

Part C covers Corkbark (apps/reptile) and the Reptiles dashboard card (cards/reptile-room-card.js). It has four parts:
the two release blockers first, then (1) every R8 part C and confirm/ repro run again, (2) the Due First colors and size
by the CSS cascade, and (3) a new hunt for the four classes.

**How I tested**
- Corkbark ran in jsdom with the D9/R6/R7/R8 boot (`repro/lib.js`). The card ran on the card rig (`repro/card-rig.js`),
  in two modes: the rig's stand-in Home Assistant scripts (the dashboard default) and `use_logic` (the script copy,
  app/www/reptilelogic.js). Both read `REPO`, with a default of `/root/w/r9wC`.
- The R8 part C repros were copied into `repro/` unchanged. The only edit is the default REPO path (lib.js,
  card-rig.js, d9/lib.js, d9/card-rig.js, d9/c10-halogic.js, and a comment in run-all-r8.sh). R8's confirm/r8-gearblank.js
  and confirm/r8-lights.js are byte-identical to r8/r8-gearblank.js and r8/r8-lights.js, so each ran once.
- New repros are in `repro/r9/`, with output in `out/r9-*.txt`. `REPO=<checkout> sh repro/run-all-r9.sh` runs everything,
  one process at a time (about 8 minutes; the R8 part took 5.5 minutes).
- `out/r8-vs-r9.diff` is every R8 output file compared with this run.
- 64 tests for this area pass on WT (out/tests.txt): 200-211, 900, 906, 2100-2147, 2650, 3220, 3233, 3270-3277,
  3290-3294, 3340, 3341, 3360-3368 and 3380-3383. `git status` in WT is clean. I made no extra worktree.

**What I couldn't run**
- Playwright and Chromium aren't installed, so nothing was rendered.
- Colors, weight and size come from the cascade script (`repro/r8/r8-cascade.js`) and my own reading of the CSS. jsdom's
  getComputedStyle still ignores specificity (out/confirm-spec.txt).
- The live Home Assistant scripts weren't run, because that would mean contacting an outside service. The card's
  default mode used the rig's stand-in scripts.
- Corkbark's owner link wasn't booted.

## Release blockers

### (a) A gear piece with Replace Every blank must save as No Schedule

**Fixed in Corkbark. Fixed on the card except for one default.** (out/r9-blockers.txt, out/r8-gearblank.txt)

- **Corkbark:** every case saves `every: 0`, and the page reads "No Schedule":
  - Add An Animal with Every blank, spaces, "0" or " 0 ", in each of the three rows.
  - Edit Animal, adding a second piece with Every blank, spaces or "0".
  - Clearing an existing piece's Every from 180 to blank. Only `every` changes; kind, Last and note stay.
- **The card (default and use_logic):** a blank, spaces or "0" Every saves `every: 0` when the row's Kind is Other or
  Heat. That covers Edit and Add An Animal, and the second row, whose Kind defaults to Other.
- **One case left on the card:** the first gear row's Kind defaults to "UVB Bulb" whatever name is typed. A blank Every
  on a UVB row saves `every: 182`. This is finding 3, CONFUSING. It isn't a refusal, so I don't count it as a blocker.

### (b) Renaming a gear piece must change only its name

**Fixed in Corkbark. Still broken on the card** (finding 1). Every stored field of every gear row was diffed
(out/r9-blockers.txt, section (b)).

**Corkbark Edit Animal: fixed.**
- These renames change only `name`, and the page keeps each row's Last and due date:
  - Thermostat (kind heat, note "Herpstat", plus a `brand` and an `id`) to "Thermostat 2".
  - The UVB Tube in row 2, whose Last is stored "06/15/2026", to "Arcadia T5".
  - The no-kind Cork Hide (every 0) to "Cork Bark Hide".
  - A piece whose Last is stored "Spring 2026".
- Rename plus an Every change: only `name` and `every` change.
- After a ✓ logged Dec 1 under the old name, the rename writes Last "2026-12-01", and the page stays "Due In 157d".
  AGENTS.md (Corkbark R8) asks for exactly this.
- A capitals-only rename is "No Changes", because names are saved capitalized.
- Left:
  - Every stored as text can't be renamed (finding 4).
  - Swapping two names is refused with an odd message (finding 9).
  - `every: null` becomes `every: 0`. Both mean No Schedule.

**The card: still broken (finding 1).**
- These work:
  - A rename in place keeps Last, note and extra fields when the stored Last is the newest date.
  - Rows past three are kept.
- These don't:
  - It drops a ✓ logged after the stored Last.
  - It writes kind "other" on a piece that has no kind.

Corkbark itself has no release blocker. The card's rename is a DATA case on the dashboard, not in the Corkbark store
build.

## Part 1: R8 re-run

### R8 part C findings (out/r8-*.txt, out/d9/, out/r6-*, out/r7-*)

| R8 part C finding | Result on 558c103 | Evidence |
|---|---|---|
| 1. Gear with no schedule refused (blocker) | **Fixed** in Corkbark and on the card (one card default left: finding 3) | r8-gearblank.txt, r9-blockers.txt |
| 2. Lights On / Off "Unknown Target dayStart" | **Fixed.** The card saves and changes them (7 → 8). Hand Over adds Kyle with 1 entry. Make Animals adds 2 hatchlings. The script copy takes `{dayStart: 7}` and reads "7" as 7 | r8-lights.txt, d9/c2-old.txt, d9/c5-import.txt |
| 3. Card Edit deletes gear past the third | **Fixed.** A no-change save gives "No Changes". With only Notes changed, only notes is written | r8-rows.txt |
| 4. Corkbark rename resets Last, drops kind and note (blocker) | **Fixed** in Corkbark. Leftovers are findings 4 and 9. The card has finding 1 | r8-gearblank.txt, r9-blockers.txt |
| 5. UVB bulb due after the trip says "With The Sitter" | **Fixed:** "Due In 17d" | r8-duefirst.txt, r7-duefirst.txt |
| 6. Day Temps in °C read as °F | **Fixed** for "28-30°C", "28–30 C" and "26-32" (82–86°F and 79–90°F, no alert). **New edge cases:** finding 5 | r8-celsius.txt, r9-temps.txt |
| 7. Only 3 gear / 8 own care shown, nothing said | **Fixed in Corkbark:** "2 more gear pieces are saved but not shown here." The card is still silent (finding 12) | r9-readers.txt |
| 8. Script copy junk | **Mostly fixed:** long text, unknown stage / type / gear kind / bulb kind and type, repeated gear names, a fifth bulb, dust / fecal / brum, empty move / dose / lock are refused, naming the field. **Still ok:** guide "no-such-guide", pair mateId "nobody", a bulb entry for "nope", a gear entry "No Such Gear". New gaps: finding 10 | r8-script.txt, r7-script.txt, r9-script.txt |
| 9. Supplies: Expiring 14 vs 30 days, counted 0 + Low | **Fixed.** A supply expiring in 20 days is on Corkbark's Today ("Expires Jan 13, 2027") and on the card ("1 Supply Expiring"). Counted 0 and marked Low reads Out in both | r9-supplies.txt, d9/c2-old.txt |
| 10. Maintenance Day not on the due line | **Fixed:** "Overdue 3d (Maintenance Day)", "Due In 4d (Maintenance Day)", also on bulbs and gear | r8-duefirst.txt |
| 11. Feeder cultures in older shapes | **Fixed.** Restart "14 days" reads 14. Care "every 3 days" reads 3. lastCare "12/20/2026" and "Dec 19, 2026" are read. "LOW" reads Low. Springtails no longer says "13 Days Late". Edit shows the values, and a save as shown gives "No Changes" | r8-cultures.txt |
| 12a. Today rows say "Days Late" | **Fixed:** "Thermostat: Replace (Overdue 26d)", "Fresh Water: Overdue 5d". The verb left over is finding 13 | r8-duefirst.txt |
| 12b. Verb "Done" on the card vs "Replaced" in Corkbark | **Fixed:** both apps follow the kind (UVB "Bulb Changed", Other "Done", heat or no kind "Replaced") | d9/c8-gear.txt, d9/c4-card.txt |
| 12c. Corkbark due line barely bigger than the name | **Unchanged:** 1.05em bold under a 1em bold name (styles.css:81, :83) | r8-cascade.txt |
| 12d. Card care row puts the small line beside the big one | **Unchanged:** not rendered; no CSS changed since R8 | — |
| 13. Old sitter trip "12/28/2026" read by nothing | **Fixed:** the sheet shows Dec 28 – Jan 3, and the model's away is set | d9/c6-sitter.txt |

### The R8 report's findings for Corkbark and the card

| R8 report finding | Result |
|---|---|
| Blocker 1, Blocker 2 | See the release blockers above: fixed in Corkbark; the card's rename is finding 1 |
| 4. Card Edit deletes gear past the third | Fixed |
| 5. Lights On / Off "Unknown Target" | Fixed |
| 13 (Corkbark part). UVB bulb after the trip says "With The Sitter" | Fixed |
| 14. Day Temps in Celsius | Fixed for °C; new edge cases in finding 5 |
| 15. Rows not shown aren't mentioned | Fixed in Corkbark; the card is finding 12 |
| 16. Script copy still accepts junk | Mostly fixed; leftovers in finding 10 |
| 17. Expiring 14 vs 30 days; counted 0 + Low | Fixed |
| 22 (Corkbark items) | Maintenance Day fixed. Cultures fixed. The old sitter trip shape is fixed. Corkbark's due line size is unchanged (POLISH, 12c) |

### Every other repro (D9, R6, R7) and what changed on purpose
- **Clean as in R8:**
  - out/d9/c1-table.md: 0 FAIL, 83 pass.
  - The no-change saves in r6-nochange, r6-card, r7-card and r7-ckedit write nothing.
  - r6-confirm, r6-readers, r6-junk, r7-corkbark, r7-import, r7-sitter, d9/c3, c7, c9 and c10 are byte-identical to R8.
- **r7-duefirst.txt** still has four Corkbark FAIL lines and one card FAIL line. As in R8, they come from R7's old
  wording ("Due In 1 Day"); r8-duefirst.txt checks the current wording, and it passes.
- **Changed on purpose (AGENTS.md "Corkbark R8"):**
  - Text over the box limits is refused in Add An Animal and Edit Animal and named, for example "⚠️ Species Can Be Up To
    80 Characters" (d9/c1-fields.txt). The boxes now have maxlength too.
  - A gear Every of 0 or spaces saves 0 (c1-fields).
  - Hand Over cuts long text and names it ("Hets Is Longer Than 120 Characters: Cut To Fit").
  - A supply expiring within 30 days is on Today (d9/c2-old.txt).
  - Gear verbs follow the kind.

## Part 2: Due First colors and size, by the cascade (out/r8-cascade.txt)

No CSS changed since R8: `git diff e743c5c..HEAD` touches neither apps/reptile/www/styles.css nor the card's style or
cards/shared.js. I re-ran the cascade script, read the rules myself, and the result is the same as R8's. The only output
change is the T5 bulb on a trip, which now reads "Due In 17d" in the ink color. Window widths 1024 and 400 give the same
result.

| App | State | Winning rule (specificity) | Result |
|---|---|---|---|
| Corkbark | Overdue ("Overdue 5d", also "… (Maintenance Day)") | `.late` (0,1,0); no competing color rule on `.tdue` | red #dc664d, 700, 1.05em ≈ 16.8px |
| Corkbark | Due Today / ≤3 days | `.warn` (0,1,0) | amber #e8a640, 700, 16.8px |
| Corkbark | 4+ days, Never Logged, "Replaced 53d Ago", With The Sitter | no color rule: inherited from `body` (bulb rows through `button { color: inherit }`) | ink #f6eadb, 700, 16.8px |
| Card | Overdue | `.kv span.duebig.late` (0,3,1) beats `.kv span:first-child` (0,2,1) and `.kv span.duebig` (0,2,1) | red #dc664d, 700, 1.1em ≈ 16.4px |
| Card | Due Today / ≤3 days | `.kv span.duebig.warnc` (0,3,1) | amber #e8a640 |
| Card | 4+ days, Never Logged, "Replaced …" / "Done …" | `.kv span.duebig` (0,2,1), later than `:first-child`: `color: inherit` | ink #efe6d6 from `.modal` |

**Verdict:** every urgency state gets its color in both apps. The size points are unchanged from R8. Corkbark's due line is
1.05× the bold name above it (POLISH, R8 12c). The card's big line is 1.38× its small line. Nothing was rendered.

## Part 3: findings, worst first

### 1. DATA (release blocker (b), card only): renaming a gear piece on the card drops a ✓ logged since its stored Last
- **Repro:** `REPO=<checkout> node repro/r9/r9-blockers.js`, the line "Card default row 1 rename after a ✓ logged Dec 1
  under the old name". It fails the same way with use_logic.
- **Steps:**
  1. Rex's Thermostat is stored as every 180, Last Jun 1, with a ✓ (gear entry) logged Dec 1. The popup says "Due In
     160d" (the rig's today is Dec 21).
  2. Edit → rename it to "Thermostat 2" → Save.
- **Expected:** only the name changes, and the piece stays "Due In 160d". Corkbark does this by writing Last
  "2026-12-01".
- **Actual:** "✅ Saved Rex". Only `name` is written, but the popup now says "Overdue 23d": the Dec 1 ✓ was logged under
  the old name and no longer counts. On a real dashboard, a job just done turns red again.
- **Where:**
  - cards/reptile-room-card.js:1693. `keepLast = last || (was && wasLast && wasLast.last)` uses the ✓ date only when the
    Last box is empty.
  - The Last box always shows the stored Last (:1602 `RR.readDate(g.last)`), so the ✓ date is never used.
  - Corkbark's version, which works, is apps/reptile/www/rapp.js:1622-1625.

### 2. DATA (low, release blocker (b), card only): a card rename gives a no-kind piece kind "other", which changes its verb in both apps
- **Repro:** r9-blockers.js, "Card default row 3 Cork Hide (no kind, every 0) → Cork Bark Hide". It fails the same way with
  use_logic.
- **Steps:** a piece made in Corkbark has no `kind`. On the card, rename it in Edit and touch nothing else.
- **Expected:** only `name` changes.
- **Actual:** `kind undefined → "other"`. The verb goes from "Replaced" to "Done" on the card, and in Corkbark once the
  record is copied there (rmodel.js:121 `gearAct`).
- **Where:**
  - The Kind select shows "Other" for a row with no kind (reptile-room-card.js:1602).
  - The save keeps a missing kind only when the row is left exactly as shown (`asWas`, :1695).

### 3. CONFUSING (competing inputs, card): the first gear row defaults to Kind "UVB Bulb", so a blank Every becomes 182 days
- **Repro:** r9-blockers.js, section (a), the card FAIL lines. They happen in default and use_logic mode, in both Edit and
  Add An Animal.
- **Steps:** on the card, type "Cork Hide" in the first gear row, leave Every blank and leave Kind as shown → Save.
- **Expected:** No Schedule, which is what Corkbark saves for the same typing.
- **Actual:** stored `{"name":"Cork Hide","kind":"uvb","every":182}`, and the row's ✓ button says "Bulb Changed".
- **Where:** reptile-room-card.js:1602 (`k === (g.kind || (i === 0 && !g.name ? "uvb" : "other"))`) and :1694 (`kind ===
  "uvb" ? 182 : 0`). The placeholder "182" is the only hint.

### 4. CONFUSING (renames, both apps): a gear piece whose Every is stored as text can't be renamed until Every is retyped
- **Repro:** r9-blockers.js, "Every stored as text "2 weeks" → rename".
- **Steps:** "Mister Nozzle" is stored with every "2 weeks". Both readers read that as 14, and the R7 / R8 prompts keep it.
  Rename the piece in Edit.
- **Expected:** the name changes and "2 weeks" stays.
- **Actual:**
  - Corkbark: "⚠️ Replace Every: Enter A Whole Number".
  - The card: "⚠️ Mister Nozzle 2 Every Must Be A Whole Number".
  - Nothing is saved in either app.
- **Where:**
  - Corkbark: rapp.js:1233 puts the raw `g.every` in the box, and :1614 checks the whole row as soon as the name changes.
  - The card: :1685, which keeps the stored Every only when the row is left exactly as shown.
- **Reach:** records from Home Assistant chat or a hand edit.

### 5. CONFUSING (junk read wrong, both apps): Day / Night Temps with both units, or °F hibernation temps, read as °C
- **Repro:** `REPO=<checkout> node repro/r9/r9-temps.js` (out/r9-temps.txt).
- **Cases:**

| Day / Night Temps text | Reading | Target read (Corkbark and the card) | Alert |
|---|---|---|---|
| "84-88°F (29-31°C)" | 86°F | 183–190°F | "Too Cool: 86°F" |
| "39-46" (a tortoise hibernation fridge, °F, no unit) | 42°F | 102–115°F | "Too Cool: 42°F" |
| Night Temps "40-45" | — | 104–113°F | — |

- "29-31°C (84-88°F)" happens to give 84–88.
- **Where:** `readTemp` in apps/reptile/www/rmodel.js:39 and the card's copy at reptile-room-card.js:102:
  - Any "C" in the text converts the whole range, even when it also says °F.
  - With no unit, both ends under 50 counts as °C.
- **Expected:** text with °F is read as °F. An unmarked range that is plausible in °F (brumation / hibernation) isn't
  converted, or the conversion is shown.

### 6. BROKEN (new refusal from R8's text limits): Make Animals fails as a whole when the mother's Species is over 80 characters
- **Repro:** `REPO=<checkout> node repro/r9/r9-handover.js` (out/r9-handover.txt), "Make Animals, mother Species 100
  characters".
- **Steps:** a mother whose stored species is over 80 characters. Clutch → Hatchlings → Make All.
- **Actual:** "⚠️ Species Can Be Up To 80 Characters", and 0 hatchlings are added.
- **Reach:**
  - Corkbark's own Species box had no limit before this build (R8's c1-table saved a 3,000-character species).
  - The card's Species box still has none.
  - Restores keep old records.
- **Where:** apps/reptile/www/rbreedui.js:418 copies `dam.species` as it is. app/www/reptilelogic.js:143 caps species
  at 80.
- **Expected:** cut it and say so, as Hand Over now does (rimport.js:143).
- Same check, all clean: Feeds Every "10-14" / "every 10 days", care "every 3 days" and feedMode "bogus" all make the
  hatchlings.

### 7. BROKEN (new refusal from R8, low): Import A Spreadsheet drops a Vet row whose note is over 120 characters
- **Repro:** `REPO=<checkout> node repro/r9/r9-import.js`, the last line.
- **Steps:** import a log with a Vet row whose Notes cell has 200 characters.
- **Actual:**
  - The preview says "1 Vet Visit" and "📥 Import 2".
  - The import toast says "✅ Imported 1 Entry · Left Out Row 2: What Can Be Up To 120 Characters". The file has no What
    column.
  - Importing that row alone gives "⚠️ Nothing Imported".
- **Where:** apps/reptile/www/rimport.js:475 (`if (ev === "vet") f.what = note || "Vet Visit"`) puts the whole note into
  `what`. reptilelogic.js:99 caps `what` at 120.
- Clean: a Note row with 600 characters is cut to 500. Prey is cut to 60.

### 8. CONFUSING (no-change save, Corkbark): Edit Animal can't save an animal whose name is over 60 characters and has a lower-case word
- **Repro:** `REPO=<checkout> node repro/r9/r9-oldnames.js`.
- **Steps:** "Pastel lesser clown het pied female 2024 from Bob Smith reptiles #12" (68 characters). Hand Over kept names up to
  80 as typed before this build (e743c5c rimport.js:179). Type only in Notes → Save.
- **Actual:** "⚠️ Name Can Be Up To 60 Characters", and nothing is saved.
  - The same name with every word capitalized saves.
  - The card (use_logic) saves.
- **Where:** apps/reptile/www/rapp.js:1649 (`if (name !== a.name) ch.name = name`). `name` is the title-cased box, so an
  untouched name with a lower-case word counts as changed, and reptilelogic.js:143 refuses it.
- **Related (POLISH):** a stored "rex" is renamed "Rex" by any Corkbark Edit save. The card keeps "rex".

### 9. CONFUSING (low, renames): swapping two gear names, or renaming onto another piece's name
- **Repro:** r9-blockers.js, the "swap" and "renamed to row 3's name" lines.
- **Corkbark swap:** refused with "⚠️ UVB Tube Last Must Be A Date (YYYY-MM-DD)". The row brings its Last "06/15/2026"
  into a new place, where reptilelogic.js:214 checks it.
- **Card swap:** saves a mix. Note, brand and id move with the name; Last, kind and Every stay in place. "UVB Tube" ends
  up kind heat with the Thermostat's 180-day schedule.
- **Card in default mode, renaming onto row 3's name:** saves two "Cork Hide" rows, which share one set of ✓ entries, and
  row 1 loses its note.
- **Refused as expected:** use_logic and Corkbark say "Cork Hide Is Already In The Gear List".
- **Where:**
  - rapp.js:1619 (a matching name elsewhere wins over the row's own place).
  - reptile-room-card.js:1689-1694 (`same` by name, with the boxes by place).
  - The card has no duplicate check of its own.

### 10. CONFUSING (script copy: voice / HA chat): what reptilelogic.js still takes
- **Repro:** `REPO=<checkout> node repro/r9/r9-script.js` (out/r9-script.txt). Each call below returns ok.
- **Left from R8 #16:**
  - guide "no-such-guide".
  - pair mateId "nobody".
  - a bulb entry for bulb "nope".
  - a gear entry "No Such Gear".
- **New: no length cap on:**
  - reptile_update: an own care name (5,000 characters), a gear note (50,000), a bulb brand and a heat bulb name (5,000),
    lineage, encType (`<img src=x>` × 400) and sireName.
  - reptile_log: prey, buyer, an expense category (5,000), and unknown `extra` keys (`foo: "<script>…"`).
- **A gear Every of spaces** (`"   "`) is refused "Cork Hide Every Must Be A Whole Number". Both apps save spaces as No
  Schedule, and the R8 prompt says blank is No Schedule. " 0 " and "0" are stored as text.
- **Where:** app/www/reptilelogic.js:99 (log text list), :143 (update text list), :211-231 (gear, bulb and careOwn rows).
  The live YAML needs the same change.
- **Hand Over of a hand-edited Lights On 24** fails as a whole ("⚠️ Lights On Must Be An Hour From 0 To 23", 0 animals).
  Only a hand edit makes one (r9-handover.txt).

### 11. CONFUSING (two readers, low): a gear piece added today has a Last in Corkbark and none on the card
- **Repro:** `REPO=<checkout> node repro/r9/r9-readers.js`, line 3.
- **Corkbark:** "Thermostat" every 180 added today stores `last: "2026-12-24"`: "Replaced Today", due Jun 22.
- **The card:** the same typing stores no Last: "Never Logged", no due date.
- **Where:** rapp.js:1621 (`if (!old) row.last = today()`) vs reptile-room-card.js:1698.

### 12. POLISH (two readers): the card shows 3 of 5 stored gear pieces and doesn't say so
- **Repro:** r9-readers.js, line 1. Corkbark now says "2 more gear pieces are saved but not shown here."
- **Where:** reptile-room-card.js:270 (`.slice(0, R_GEAR_MAX)`).

### 13. POLISH (wording): Corkbark's Today row says "Replace" for every gear piece
- **Repro:** r9-readers.js, line 2. Today rows "Mister Filter: Replace (Overdue 3d)" and "UVB Tube: Replace (Overdue 26d)"
  have the buttons "Done" and "Bulb Changed".
- **Where:** apps/reptile/www/rmodel.js:542.

### 14. POLISH (no-change save, card, low): Edit saved with nothing typed drops a gear row that isn't an object
- **Repro:** r9-readers.js, line 4. The gear list is `["heat mat", {Thermostat}]`, from HA chat or a hand edit.
- **Expected:** "No Changes", which is what Corkbark gives.
- **Actual:** "✅ Saved Rex", and the "heat mat" row is gone.
- **Where:** reptile-room-card.js:1680-1683 (a non-object row is skipped, then the rebuilt list differs from the stored
  one at :1702).

### 15. POLISH: Import A Spreadsheet cuts long text without saying so
- **Repro:** r9-import.js. Name (70 → 60), Species (100 → 80), Morph and Hets (150 → 120), Notes (2,500 → 2,000) and Temp
  (80 → 60) import with "(none skipped)" in the preview and "✅ Imported 2 Animals".
- **Where:** rimport.js:348, :357, :381, :384.
- **Expected:** AGENTS.md (Corkbark R8) says "Hand Over and the importer cut text to those limits and name it". Hand Over
  does name it.

### 16. POLISH (unchanged from R8 12c and 12d)
- Corkbark's due line is 1.05em, barely bigger than the bold name.
- The card's care row puts the small line beside the big one.

## The four classes: every case

**Competing inputs**
- Cases: finding 3 (styles card :1602, :1694); finding 9 (rapp.js:1619; card :1689-1694).
- Clean:
  - Card No Feed Tracking with Feeds Every 10 typed: stored `noFeedTracking: true`, read as Don't Track.
  - Corkbark Clutch Edit, Prey following the Feeder, and the bulb Type pick (a typed Replace After is kept).
  - "Your Gear item … moves here" on Add A Bulb (by design).

**Two readers for one value**
- Cases:
  - finding 5 (rmodel.js:39, card :102)
  - finding 8's "rex" → "Rex" (rapp.js:1649)
  - finding 11 (rapp.js:1621 vs card :1698)
  - finding 12 (card :270)
  - finding 13 (rmodel.js:542)
- Clean:
  - The gear verb by kind.
  - Supplies at 0 and Expiring at 30 days.
  - Maintenance Day.
  - Cultures.
  - The old sitter trip.
  - `readDays`, `readDate` and `readRange` (test3290, test3360).

**Saves that change what wasn't touched (no-change saves and renames on old-shape records)**
- Cases:
  - finding 1 (card :1693)
  - finding 2 (card :1695)
  - finding 4 (rapp.js:1233, :1614; card :1685)
  - finding 8 (rapp.js:1649)
  - finding 9
  - finding 14 (card :1680-1683)
- Clean, every stored field diffed (out/r9-renames.txt):
  - Feeder culture rename and save as shown.
  - Heat bulb rename.
  - UVB bulb brand change.
  - Freezer item rename and save as shown.
  - Supply rename and save as shown.
  - Own care rename (key, careSet and its ✓ kept; due unchanged).
  - Animal rename.
  - Every R6 / R7 / R8 no-change save, including the breeding sheets (out/r6-nochange.txt, r7-ckedit.txt), gear past
    three, Lights On / Off and the cultures.

**Junk through every box**
- Cases:
  - finding 5
  - finding 10 (reptilelogic.js:99, :143, :211-231)
  - finding 15 (rimport.js)
- Clean:
  - Every Corkbark and card form box (d9/c1-table.md 0 FAIL; d9/c4-card.txt).
  - Hand Over (out/r9-handover.txt): repeated gear names, gear and bulb kinds, a fifth bulb, long enclosure and For Sale
    text (none of these are carried, by design); text targets ["84°F", "88°F"] and "84-88" read as [84, 88];
    care "every 3 days"; Feeds Every "10-14"; long text cut and named.

**New refusals of valid values (from R8's checks)**
- Cases:
  - finding 6 (rbreedui.js:418)
  - finding 7 (rimport.js:475)
  - finding 8 (rapp.js:1649)
  - the spaces part of finding 10

Release blockers: 1, on the Reptiles dashboard card only: renaming a gear piece drops a ✓ logged since its stored Last, so
a job just done reads overdue again (finding 1; finding 2 is the kind part of the same blocker). None in Corkbark.

Closed-test ready (Corkbark): yes with caveats.
- Both R8 blockers are fixed in Corkbark, and every R6-R8 Corkbark finding I re-ran is fixed. No ordinary Corkbark action
  loses data.
- Before the store build I'd fix the new refusals from R8's text limits: Make Animals adds 0 hatchlings when the mother has
  an old species over 80 characters (finding 6), and Edit Animal can't save an animal with an older long name (finding 8).
- Not checked: nothing was rendered (no Chromium), the live Home Assistant scripts weren't run, and the owner link wasn't
  booted.
