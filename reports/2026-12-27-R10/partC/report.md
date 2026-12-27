Report for R10 part C
Commit tested: 594b96e

Part C covers Corkbark (apps/reptile) and the Reptiles dashboard card (cards/reptile-room-card.js). It has four parts:
the two R10 blockers first, then (1) every R9 part C and confirm/ repro run again, with the R9 report's findings, (2) the
Due First colors and size by the CSS cascade, and (3) a new hunt for the four classes.

**How I tested**
- Corkbark ran in jsdom with the D9-R9 boot (`repro/lib.js`). The card ran on the card rig (`repro/card-rig.js`) in two
  modes: the rig's stand-in Home Assistant scripts (the dashboard default) and `use_logic` (the script copy,
  app/www/reptilelogic.js). Both read `REPO`, default `/root/w/r10wC`.
- The R9 part C repros were copied into `repro/` unchanged except for the default REPO path (lib.js, card-rig.js,
  d9/lib.js, d9/card-rig.js, d9/c10-halogic.js, r9/r9-script.js and two comments). R9's confirm/r9-blockers.js and
  confirm/r8-gearblank.js are byte-identical to r9/r9-blockers.js and r8/r8-gearblank.js, and their R9 outputs match too,
  so each ran once.
- New repros are in `repro/r10/`, output in `out/r10-*.txt`. `REPO=<checkout> sh repro/run-all-r10.sh` runs everything, one
  process at a time (about 12 minutes).
- `out/r9-vs-r10.diff` compares every R9 output file with this run.
- For "was it like this before?", I booted 558c103 (the R9 build) in a temporary worktree and ran r10-oldlong.js and
  r10-makeanimals.js there. The outputs are in `out/old/`, and the worktree is removed.
- 68 tests for this area pass on WT, each exit 0 (out/tests.txt). That is R9's 64 plus the new 3430-3433. test203 skips
  itself (no Chromium). `git status` in WT is clean.

**What I couldn't run**
- Playwright and Chromium aren't installed, so nothing was rendered. Colors, weight and size come from the cascade script
  (`repro/r8/r8-cascade.js`) and my own reading of the CSS. jsdom's getComputedStyle still ignores specificity
  (out/confirm-spec.txt).
- The live Home Assistant scripts weren't run (outside service). The card's default mode used the rig's stand-in scripts,
  so its length limits there are the rig's, not the live YAML's.
- Corkbark's owner link wasn't booted.

## Release blockers

### (a) A Reptiles card gear rename changes only its name
**Fixed**, in default and use_logic modes (out/r9-blockers.txt, out/r10-gear.txt).
- These renames on the card now change only `name`, with kind, Every, Last, note, brand and id kept:
  - "Thermostat" (kind heat, note, brand, id) to "Thermostat 2".
  - A row whose Last is stored "06/15/2026".
  - The no-kind Cork Hide. It stays with no kind, and Kind shows "Not Set".
  - Every stored as "2 weeks" or null.
  - Last stored as "Spring 2026".
- A ✓ logged since Last is kept: after a Dec 1 ✓ under the old name, the rename writes Last 2026-12-01 and the popup stays
  "Due In 160d". A lower-case ✓ ("thermostat") counts too. A ✓ older than the stored Last leaves Last alone.
- Swaps and taken names are handled like Corkbark:
  - Swapping two names, or rotating three, moves whole rows. Each piece keeps its own schedule on the page.
  - Renaming onto a name in the list is refused ("⚠️ Cork Hide Is Already In The Gear List"), also onto row 4's name
    (past the three shown) and onto another row's name in other capitals.
- The R9 script's six FAIL lines are its own strict check. It counted any Last or whole-row move as a FAIL, which AGENTS.md
  ("Corkbark R9", line 318) now asks for. The page rows before and after show nothing lost.
- Leftovers are findings 7, 11 and 12 (low).

### (b) Corkbark Make Animals and Edit Animal save with older long names
**The cases R9 named are fixed** (out/r9-oldnames.txt, out/r9-handover.txt, out/r10-oldlong.txt):
- Edit Animal, with only Notes typed, saves each of these:
  - A 70-character name.
  - A 68-character name with lower-case words. The card saves it too.
  - A stored "rex", which stays "rex".
  - A 100-character species.
  - Prey 100, morph and hets 150, Day Temps 80, sireName 100, lineage 250 and encType 100.
- Make Animals with a mother's 100-character species adds 2 hatchlings: "Species Is Longer Than 80 Characters: Cut To Fit".

**The same failure is still there in a case R9 didn't list, and R9's own fix caused it** (finding 1). Make Animals adds 0
hatchlings when the father's name typed in Corkbark's own Pairing or Clutch form is over 80 characters. This needs no old
data: it happens on this build from a fresh start. It worked on 558c103. I count it as a release blocker under (b).

## Part 1: R9 re-run

### The R9 report's findings for part C (reports/2026-12-27-R9.md)

| R9 report finding | Now | Evidence |
|---|---|---|
| Blocker 1. Card gear rename drops a ✓, rewrites kind, mixes swaps | **Fixed** (blocker (a) above) | r9-blockers.txt, r10-gear.txt |
| 3. Card first gear row defaults to UVB, so a blank Every is 182 | **Fixed**: new rows have no kind ("Not Set"); blank, spaces or 0 save `every: 0` in Edit and Add An Animal, both modes | r9-blockers.txt (a), d9/c4-card.txt |
| 6. Day Temps "84-88°F (29-31°C)" and °F hibernation temps read as °C | **Fixed**: "84-88°F (29-31°C)" is 84–88°F with no alert; "39-46" and "40-45" stay °F. **Changed on purpose** (AGENTS.md:318), with new edge cases: finding 6 | r9-temps.txt, r10-temps.txt |
| 8. Make Animals adds 0 when the mother's species is over 80 | **Fixed** for species (cut and named). **Still broken for the father's name and lineage**: finding 1 | r9-handover.txt, r10-makeanimals.txt |
| 9. Edit Animal can't save an older long name with lower-case words; "rex" became "Rex" | **Fixed** | r9-oldnames.txt |
| 10. Gear Every stored as text can't be renamed | **Fixed** in both apps (only the name changes; "2 weeks" stays) | r9-blockers.txt |
| 13 (Corkbark). Script copy takes unknown references, uncapped text, refuses an Every of spaces | **Mostly fixed**: mateId "nobody", bulb "nope", gear "No Such Gear", long care name, gear note, bulb brand and name, lineage, encType, sireName, prey, buyer, category and long `extra` text are refused, naming the field; spaces, " 0 " and "0" are stored 0. **Left**: finding 8; and the new bulb-id check refuses a numeric id the app sends as text (finding 4) | r9-script.txt, r7-script.txt, r8-script.txt, r10-script.txt |
| 17. Card gear added with Last blank never comes due | **Fixed**: the card stores Last today, as Corkbark does ("2026-12-21", due 2027-06-19) | r9-readers.txt line 3 |
| 18. Importer drops a Vet row with a long note; cuts text without naming it | **Fixed**: the Vet row imports (note 200, What "Vet Visit"); cuts are listed under "✂️ 3 Values Cut To Fit" (Morph, Species, Notes) | r9-import.txt, r7-corkbark.txt |
| 19. Card shows 3 of 5 gear pieces silently | **Fixed**: "2 more gear pieces are saved but not shown here." in the popup and in Edit | r9-readers.txt, r8-rows.txt |
| 20. Corkbark swap refused with a misleading message; card default saves a duplicate | **Fixed**: swaps move whole rows; a taken name is refused in both apps and both card modes | r9-blockers.txt |
| 22 (Corkbark items). Card no-change save drops a non-object gear row | **Fixed**: "No Changes", "heat mat" kept | r9-readers.txt line 4 |
| 22. "Fresh Water" vs "Water Change" | **Fixed**: "Water Change" in both (rmodel.js:124, card :24) | r8-duefirst.txt, c9-misc.txt |
| 22. Corkbark Today gear row says "Replace" | **Fixed**: "Thermostat: Overdue 26d", "… Due Today"; the button says the verb | r9-readers.txt line 2, r8-duefirst.txt |
| 22. Corkbark due line only 1.05× the name | **Fixed**: `.tdue` is 1.2em (≈19.2px under a 16px name) | r8-cascade.txt |
| 22. Card puts the small line beside the big one | **Fixed by CSS**: `.kv.care span.duebig { display: block; }` (card :1966). Not rendered | r8-cascade.txt |

### R9 part C findings not in the table
- **2 (card rename writes kind "other")**: fixed. The Cork Hide rename changes only `name`.
- **4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15**: these are R9 report findings 10, 6, 8, 18, 9, 20, 13, 17, 19, 22, 22 and 18,
  in that order, so their status is in the table above.
- **16 (sizes)**: see Part 2.

### Every other repro, and what changed on purpose
- **Byte-identical to R9:**
  - r6-card, r6-confirm, r6-junk, r6-nochange, r6-readers, r7-ckedit, r7-import, r7-sitter, r8-celsius, r8-clutch,
    r8-cultures, r8-lights and r9-supplies.
  - d9/c2-startcrash, c2-handover-date, c3-save, c5-import, c6-sitter, c7-comma, c8-gear and c10-halogic.
  - confirm/css.
- **d9/c1-table.md: 0 FAIL, 83 pass.** Two rows changed on purpose: the Feed prey and Sale Buyer boxes now have
  maxlength 80, and 3,000 characters typed there is refused by name.
- **Changed on purpose (AGENTS.md:318):**
  - The "Water Change" wording is in r7-duefirst, r8-duefirst, c2-old and c9-misc. Its four "Fresh Water" FAIL lines in
    r7-duefirst and r8-duefirst are the old harness looking for the old name.
  - r7-card and c4-card no longer show "ed_gkind_1: other" for empty rows, and a blank Every on a UVB-shown row is 0.
  - r8-gearblank: a new card row has no kind and Last today.
  - Hand Over leaves out "Lights On 24" and adds the animal (r9-handover).
  - The importer lists cuts on their own.

## Part 2: Due First colors and size, by the cascade (out/r8-cascade.txt)

Two style changes since R9:
- apps/reptile/www/styles.css:83 `.trow .tdue` went from 1.05em to 1.2em.
- The card added `.kv.care span.duebig { display: block; }` at :1966. It sets display only.

I re-ran the cascade script at window widths 1024 and 400 and read the rules myself:
- Corkbark: `.late`, `.warn` and `.ok` (styles.css:51), `.trow .tdue` (:83), `.trow .tn` (:81), `.trow .tx` (:82), and
  `button { font: inherit; color: inherit }` (:12).
- The card: `.kv span:first-child` (0,2,1) at :1964, `.kv span.duebig` (0,2,1) later at :1966, `.duebig.warnc` and
  `.duebig.late` (0,3,1), `.kv.care.due > span:first-child` (0,4,1), which matches only the label span, and the shared
  `.kv > span:first-child` and `.kv span:last-child` (shared.js:2050, :2053), which set no color on the due line.

| App | State | Winning rule (specificity) | Result |
|---|---|---|---|
| Corkbark | Overdue (also "… (Maintenance Day)") | `.late` (0,1,0); no competing color rule on `.tdue` | red #dc664d, 700, 1.2em ≈ 19.2px |
| Corkbark | Due Today / ≤3 days | `.warn` (0,1,0) | amber #e8a640, 700, 19.2px |
| Corkbark | 4+ days, Never Logged, "Replaced 53d Ago", With The Sitter | none, inherited from `body` (bulb rows through `button { color: inherit }`) | ink #f6eadb, 700, 19.2px |
| Corkbark | the name / the small line | `.trow .tn` 700 · `.trow .tx` .92rem | 16px bold / 14.7px soft |
| Card | Overdue | `.kv span.duebig.late` (0,3,1) beats `.kv span:first-child` (0,2,1) | red #dc664d, 700, 1.1em ≈ 16.4px, on its own line |
| Card | Due Today / ≤3 days | `.kv span.duebig.warnc` (0,3,1) | amber #e8a640 |
| Card | 4+ days, Never Logged, "Done …" / "Replaced …" | `.kv span.duebig` (0,2,1), later than `:first-child`: `color: inherit` | ink #efe6d6 from `.modal` |
| Card | the small line | `.muted.small` | 11.9px soft |

**Verdict: correct in every state in both apps.** Corkbark's due line is now 1.2× the bold name above it, and the card's
big line is 1.38× its small line and sits above it. Trip rows are plain ink ("With The Sitter"). Nothing was rendered.

## Part 3: findings, worst first

### 1. BROKEN (release blocker, blocker (b) class; regression from R9): Make Animals adds 0 hatchlings when the father's name typed in Corkbark is over 80 characters
- **Repro:** `REPO=<checkout> node repro/r10/r10-makeanimals.js` (out/r10-makeanimals.txt). Also r10-oldlong.js, section 1b.
- **Steps, all in the app from a fresh start:**
  1. Breeding → 💞 Pairing for Luna. Male: "Not One Of Mine", typed "Pastel Enchi Clown Het Pied Proven Male From Bob
     Smith Reptiles Phoenix (2024) #12" (82 characters) → Save. It says "✅ Logged".
  2. 🥚 Clutch: the Father comes from the pairing → 4 eggs → Save. It says "✅ Logged".
  3. Hatched 2 → Save.
  4. Make All.
- **Expected:** 2 hatchlings, with the long father's name cut to fit and named, as R9 did for a long species.
- **Actual:** "⚠️ Sire Can Be Up To 80 Characters", and 0 hatchlings are added.
- **Other cases:**
  - Father 81 or 99 characters: the same.
  - A 120-character father with an 80-character mother name: "⚠️ Lineage Can Be Up To 200 Characters".
  - A mother's guide id over 80: "⚠️ Guide Can Be Up To 80 Characters". Only junk makes one.
- **Before R9:** on 558c103 all of these add 2 hatchlings (out/old/r10-makeanimals-558c103.txt,
  out/old/r10-oldlong-558c103.txt).
- **Where:**
  - apps/reptile/www/rbreedui.js:420 copies `sireName: c.sireName` and `lineage: pairName(c)` as they are. Only species is
    cut, at :415.
  - app/www/reptilelogic.js:148 has sireName 80 and lineage 200. Both caps are new in R9.
  - The Father / Male boxes have no maxlength (rbreedui.js:173, :203), and a pairing or clutch `what` is kept up to 120
    (reptilelogic.js:99).
- **Fix idea:** cut sireName to 80 and lineage to 200 and name them, as species is; or give the Father / Male boxes
  maxlength 80.

### 2. BROKEN (regression from R9; data from the dashboard): Fed is refused for an animal whose stored Prey is over 80 characters
- **Repro:** `REPO=<checkout> node repro/r10/r10-oldlong.js`, section 3 lines 1-3 and section 4.
- **Steps:**
  1. Rex's prey is "Frozen thawed small rat rrr…" (100 characters). The card's Prey box has no limit
     (reptile-room-card.js:1603), and its default mode saves it.
  2. In Corkbark, tap ✓ Fed on Today or on the animal page. Or use Log → Fed, where the Prey box is filled from the stored
     prey, and Save.
- **Expected:** the feed is logged, with the prey cut to 80 or kept, as on 558c103 ("✅ Logged: Rex Fed").
- **Actual:**
  - Corkbark: "⚠️ Prey Can Be Up To 80 Characters", and nothing is written. Every feed of that animal fails until Prey is edited.
  - The card in use_logic: "⚠️ Not Saved: Prey Can Be Up To 80 Characters".
  - The card's default mode logs it.
  - Once the R9 HA prompt (docs/playbook/ha-prompt-2026-12-27-r9-corkbark.md, line 39) is applied, the dashboard refuses it
    too.
- **Where:**
  - apps/reptile/www/rapp.js:2064 (`if (a.prey) x.prey = a.prey`).
  - :1220 fills the Feed form's box. Its maxlength 80 doesn't cut a value that is already there.
  - app/www/reptilelogic.js:99 adds the prey cap, new in R9.
- **Reach:** animals whose Prey was typed on the dashboard card, before R8, or in Home Assistant chat. Corkbark's own Prey
  box has been capped at 80 since R8, so a Play tester with no dashboard can't reach it.

### 3. BROKEN (low; regression from R9): Hand Over Records fails as a whole for an animal with a sireName over 80 or an own care name of 41-80 characters
- **Repro:** r10-oldlong.js, section 2.
- **Actual:**
  - "⚠️ Sire Can Be Up To 80 Characters" or "⚠️ Own Care Item Name Can Be Up To 40 Characters".
  - 0 animals and 0 entries are added.
  - On 558c103 both are added.
- **Expected:** cut and named, as Hand Over does for every other text since R8 ("one long note never stops the whole
  hand-over", rimport.js:143).
- **Where:**
  - rimport.js:33 (`TXT_MAX` has no sireName).
  - :71 keeps an own care name up to 80; :84 keeps other text up to 200.
  - reptilelogic.js:148 and :249 refuse them.
- **Reach:** a hatchling made on R8 from a typed father, or a hand-edited file.

### 4. BROKEN (low; two readers, regression from R9): Bulb Changed is refused when a bulb's stored id is a number
- **Repro:** r10-oldlong.js, section 3 "stored id is a number"; r10-script.js, lines 3-4.
- **Steps:** a bulb stored `{id: 7, …}` (Home Assistant chat or a hand edit) shows on the page. Tap Bulb Changed.
- **Expected:** the change is logged, as on 558c103.
- **Actual:** "⚠️ Rex Has No Bulb 7", and nothing is logged.
- **Where:** rmodel.js:215 reads the id as text (`txt(b.id)`, "7"), and that is what rapp.js:1913 sends.
  reptilelogic.js:300 compares it with the stored number using `===`.

### 5. CONFUSING (no-change; Corkbark and the card's use_logic): changing only the Every of a gear piece whose stored name is over 60 is refused
- **Repro:** `REPO=<checkout> node repro/r10/r10-misc.js`, part (2).
- **Actual:**
  - Corkbark: "⚠️ Gear: A Name Can Be Up To 60 Characters".
  - The card in use_logic: "⚠️ Not Saved: Gear: A Name …".
  - The card's default mode saves the change.
  - The name wasn't touched.
- **Where:** reptilelogic.js:229 checks the name length on every changed row, not only when the name changed. Every other
  field there is checked only when it differs (`diff(g, w, …)`).
- Same on 558c103. **Reach:** a gear name set on the card's default mode (finding 11) or before R8.

### 6. CONFUSING (two readers; side effects of the R9 readTemp change, which was on purpose): a few Day / Night Temps texts read wrong
- **Repro:** `REPO=<checkout> node repro/r10/r10-temps.js` (out/r10-temps.txt).
- **Cases:**
  - "24-27 (75-80°F)" reads as 24–27°F. A 77°F reading would then be "too warm".
  - The unmarked Celsius ranges "30-36" and "32-38" (basking spots) read as 30–36°F and 32–38°F.
- **Fixed as R9 asked:** "84-88°F (29-31°C)", "29-31°C (84-88°F)", "39-46" and "28-30 c".
- **Where:** rmodel.js:41-47. The card's copy (reptile-room-card.js:111) is the same text (checked with diff). The unit on
  the range wins; with none, °F written anywhere means °F; with no unit, up to 35 means °C.
- **Expected:** a range written next to its own unit in brackets reads as that unit. An unmarked 30-49 range is ambiguous,
  and the card already shows "(Read From Day Temps)" beside the target it read.

### 7. CONFUSING (low; renames, both apps alike): renaming a piece and giving its old name to another row in the same save copies the whole first row
- **Repro:** `REPO=<checkout> node repro/r10/r10-gear.js`, the line "row 1 → Thermostat 2 and row 3 (Cork Hide) → Thermostat"
  (Corkbark, card default and use_logic).
- **Actual:**
  - Row 3 becomes a copy of the Thermostat row: kind heat, every 180, Last Jun 1, its note, brand and id "g1". Two rows now
    have id g1.
  - Cork Hide's own Every 0 and Last Nov 1 are gone.
  - Thermostat 2 keeps the old row too.
- **Where:** rapp.js:1626 and reptile-room-card.js:1709. "A name typed onto another row's name brings that whole row"
  (AGENTS.md:318) also applies when that name is being given up in the same save.
- **Note:** nothing reads gear `id` today, so the duplicate id does no harm yet.

### 8. CONFUSING (script copy: voice / HA chat): what reptilelogic.js still takes
- **Repro:** `REPO=<checkout> node repro/r10/r10-script.js` (out/r10-script.txt). Each case returns ok.
- **reptile_update:**
  - An unknown top-level key (`foo`: 5,000 characters).
  - damName and archivedWhy of 5,000 characters.
  - `arrival.steps` of 50,000 characters.
  - A gear row's `brand` or any other key (`<img src=x>` × 500).
  - A bulb's `strength` of 5,000 characters.
  - An own care row's extra keys.
- **reptile_log:** `extra` values that aren't text (an array of 36 KB, an object of 50 KB, `ship.carrier` of 5,000
  characters).
- **Where:** reptilelogic.js:99-104 (only text extras are capped), :143-148 (the update list names fields; nothing refuses
  others), :211-250 (row checks cover only the named fields). The live YAML needs the same.

### 9. POLISH (no-change save, low): an own care item's older name over 40 is cut and re-capitalized when only its Every changes
- **Repro:** r10-misc.js, part (1).
- **Actual:** "Perch Check pppp…" (50 characters), Every 14 → 10, is stored as "Perch Check Pppp…" (40 characters). Its key is kept, so
  its history stays.
- **Where:** rapp.js:1576 (`M.titleCase(val(…)).slice(0, 40)` whenever the row isn't left exactly as shown).

### 10. POLISH (low): gear ✓ and Bulb Changed are refused when the gear name or bulb label is over 120 characters
- **Repro:** r10-oldlong.js, section 3.
- **Actual:** "⚠️ What Can Be Up To 120 Characters".
- **Where:** rapp.js:2142 and :1913 send the name or label as `what`; reptilelogic.js:99 caps it.
- Same on 558c103. **Reach:** only the card's default mode, HA chat or bulb brands from before R9.

### 11. POLISH (two writers): small differences between Corkbark and the card
- **Repro:** r10-gear.js.
- **Spaces:** "Thermostat  2" (two spaces) is stored with both spaces by Corkbark (rapp.js:1619 doesn't collapse them); the card
  stores "Thermostat 2".
- **Capitals in the refusal:** the card says "⚠️ Uvb Tube Is Already In The Gear List" (card :1729, `titleName`), where
  Corkbark says "UVB Tube".
- **Name length:** the card's default mode saves a 61-character gear name that Corkbark and use_logic refuse. The card has
  no length check of its own, so its limit is the live script's.

### 12. POLISH (low): a gear row stored as text shows as an empty row in Edit, and typing a name there replaces it
- **Repro:** r10-gear.js, the "stored row 1 is text" line (both apps).
- **Actual:** `["heat mat", {Thermostat}]`: row 1 looks empty; typing "Heat Mat" there stores a new row and drops "heat mat".
  A save with nothing typed keeps it, as R9 asked.
- **Where:** rapp.js:1236 (the box shows `g.name`) and reptile-room-card.js:1620 (`rGearShown` of a non-object is blank).
- **Reach:** Home Assistant chat or a hand edit only.

## The four classes: every case

**Competing inputs**
- Cases:
  - finding 7 (rapp.js:1626, card :1709)
  - finding 12 (rapp.js:1236, card :1620)
- Clean, all re-run unchanged from R9:
  - The card's Kind and Every boxes (r9-blockers (a)).
  - Card No Feed Tracking with Feeds Every typed.
  - Corkbark Clutch Edit, and Prey following the Feeder.
  - The bulb Type pick.
  - The clutch Father following the pairing.

**Two readers for one value**
- Cases:
  - finding 4 (rmodel.js:215 vs reptilelogic.js:300)
  - finding 6 (rmodel.js:41, card :111)
  - finding 11 (rapp.js:1619 vs card :1708, :1729)
  - finding 2's two writers (the card's default mode vs reptilelogic.js:99)
- Clean:
  - readTemp is the same text in both copies.
  - Gear verbs follow the kind.
  - "Water Change" in both.
  - Supplies at 0 and Expiring at 30 days.
  - Maintenance Day.
  - Cultures.
  - The old sitter trip.
  - 5 gear pieces named in both.
  - A new piece gets Last today in both.
  - The sample animals still load under the new log checks (out/r10-samples.txt).
  - Both reptilelogic.js copies (app/www and apps/reptile/www) are identical.

**Saves that change what wasn't touched (no-change saves, renames and swaps on old-shape records)**
- Cases:
  - finding 5 (reptilelogic.js:229)
  - finding 7
  - finding 9 (rapp.js:1576)
  - finding 12
- Clean, every stored field diffed:
  - Gear renames, in both apps and both card modes, on every old shape I tried (r9-blockers, r10-gear): text Every, null
    Every, "Spring 2026" or "06/15/2026" Last, no kind, kind "bogus" (kept, shown "bogus (As Saved)"), a no-name row, an
    accent, and a ✓ logged in other capitals.
  - Swaps and rotations.
  - Every R6-R9 no-change save: breeding sheets, cultures, bulbs, freezer, supplies, own care, Lights On / Off, gear past
    three, and the card's non-object row (r6-nochange, r6-card, r7-card, r7-ckedit, r9-renames, r9-readers).

**Junk through every box, and new refusals of valid values**
- Cases:
  - finding 1 (rbreedui.js:420, reptilelogic.js:148)
  - finding 2 (rapp.js:2064, reptilelogic.js:99)
  - finding 3 (rimport.js:33, :71)
  - finding 8 (reptilelogic.js:99-104, :143-148, :211-250)
  - finding 10 (rapp.js:2142, :1913)
- Clean:
  - Every Corkbark and card form box (d9/c1-table.md 0 FAIL; d9/c4-card.txt).
  - Import A Spreadsheet: Vet notes, every cut named, and a row the rules refuse is left out and named (r9-import,
    r7-corkbark).
  - Hand Over: Lights On 24 left out and named, and long species, hets, enclosure and notes cut and named.
  - Edit Animal with every old long field and only Notes typed.
  - A Sale with Archive As Sold on an animal with long fields.

Release blockers: 1. Corkbark Make Animals adds 0 hatchlings when the father's name typed in the app's own Pairing or Clutch
form is over 80 characters (finding 1; a regression from the R9 fix, in blocker (b)'s class). R10 blocker (a) is fixed. R10
blocker (b) is fixed for every case R9 named.

Closed test: NO-GO (Corkbark).
- Decides it: finding 1. An ordinary breeding flow, typed entirely in this build, ends with Make Animals refusing to add any
  hatchling. It worked on 558c103. The fix is small: cut sireName to 80 and lineage to 200 and name them, as species already
  is (rbreedui.js:415-420). With that fixed, I would call it GO. Everything else I ran is clean or low reach. Both R10
  blockers' named cases are fixed, no ordinary action loses data, and the Due First colors and sizes are right.
- Also before the store build, if Stephen uses the dashboard with Corkbark: finding 2 (Fed refused for prey over 80).
- Not checked: nothing was rendered (no Chromium), the live Home Assistant scripts weren't run, and the owner link wasn't
  booted.
