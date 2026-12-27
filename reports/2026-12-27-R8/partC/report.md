Report for R8 part C
Commit tested: e743c5c

Part C covers Corkbark (apps/reptile) and the Reptiles dashboard card (cards/reptile-room-card.js). It has three parts:
(1) every R7 part C repro and the R7 confirm/ repros run again on e743c5c, plus the R7 report's findings 1, 2, 28 and 30
for Corkbark; (2) the Due First rows' colors and size, worked out from the CSS cascade; (3) a new hunt for the four classes.

**How I tested**
- Corkbark ran in jsdom with the D9/R6/R7 boot (`repro/lib.js`). The card ran on the card rig (`repro/card-rig.js`).
  Both read `REPO`, with a default of `/root/w/r8wC`.
- The R7 part C repros were copied into `repro/` unchanged. The only edit is the default REPO path in lib.js,
  card-rig.js, d9/lib.js, d9/card-rig.js and d9/c10-halogic.js. R7's confirm/ files are in `repro/confirm/`.
  confirm/r6-nochange.js is byte-identical to r6-nochange.js, so one run covers both.
- `repro/r8/r8-duefirst.js` is r7-duefirst.js with its checks updated to the wording AGENTS.md rule 10 now asks for
  ("Due In 1d" instead of "Due In 1 Day", "Never Logged" instead of "No Date Yet"). It also has new R8 checks.
  r7-duefirst.js itself is unchanged, so its four Corkbark FAIL lines and one card FAIL line now come from the old
  wording only.
- The new repros are in `repro/r8/`. Their output is in `out/r8-*.txt`.
- `REPO=<checkout> sh repro/run-all-r8.sh` runs everything, one process at a time (about 7 minutes).
- The 27 tests for this area pass on WT: test3233, 3270-3277, 3290-3294, 3340-3343 and 3360-3368 (out/tests.txt).
  `git status` in WT is clean. I made no extra worktree.

**What I couldn't run**
- Playwright and Chromium aren't installed. Nothing here was rendered.
- Colors, weight and size were worked out by `repro/r8/r8-cascade.js`. For each real due line it collects every rule
  whose selector matches (el.matches), computes specificity, and applies order, inheritance and em/rem sizes by hand.
  jsdom's getComputedStyle still ignores specificity (out/confirm-spec.txt paints the span red).
- Wrapping and layout are estimates from character widths (finding 12d).
- The live Home Assistant scripts weren't run, because that would mean contacting an outside service. Their JS copy,
  app/www/reptilelogic.js, was run, and the R7 HA prompt (docs/playbook/ha-prompt-2026-12-27-r7-corkbark.md) asks
  the live scripts for the same checks.
- Corkbark's owner link wasn't booted.

## Release blockers

None from part C. Findings 1 and 2 are new refusals that came with R7's script-copy checks. Findings 3 and 4 are DATA,
but each needs an unusual record or a rename. I'd fix all four before the next store build.

## Part 1: R7 re-run

### R7 part C findings (out/r7-*.txt and out/r8-duefirst.txt)

| R7 part C finding | Result on e743c5c | Evidence |
|---|---|---|
| 1. Import (log) fails as a whole on one out-of-range Temp / Prey Weight | **Fixed.** The preview names the row ("Row 3: Temp 999 Out Of Range (-40 To 150°F): Not Used"), the rest imports, and the toast says "✅ Imported 1 Entry" | out/r7-import.txt |
| 2. On a trip, overdue gear shows red "26 Days Late" | **Fixed.** It now says "With The Sitter", with no color, like care | out/r7-duefirst.txt (last check `ok`) |
| 3. The script copy lets junk through | **Fixed** for every R7 case: archived "no" → false, price checked, careSet 2099, gear -5 / 2099, bulbs, careOwn, forSale, feedMode, Acquired 2099, tgt foo, the 0-egg clutch, Good+Slugs > eggs, empty reading, care "bogus", expect 2099-99-99, minutes -30, shed `<img>`. Hatch 400, egg loss 300, candle Good 50 and an unknown clutchId are refused **when `todo.reptile_log` is passed** (Corkbark passes it). R7's repro didn't pass it, so it still prints "ok" for those four (out/r8-script.txt A). Gaps that are left: new finding 8 | out/r7-script.txt, out/r8-script.txt |
| 4. Hand Over Records lets junk through; two Left Out lines are wrong | **Fixed.** The order comes from the date ("Last Fed 2 Days Ago · Newest Feed"). careSet 2099, the 9,999-egg clutch, care "bogus", minutes -30, feedMode "bogus" and stage `<b>x</b>` are left out and named. The shed line now says "Kept As Typed", which matches what is stored. **New regression:** new finding 2 (Hand Over of an animal with Lights On / Off fails) | out/r7-corkbark.txt A, out/d9/c2-old.txt |
| 5. Restocked doesn't clear the count the card reads | **Fixed.** Plenty removes the count at Low At ("qty" gone), and the card reads "Plenty" | out/r7-corkbark.txt E |
| 6. Clutch Edit rewrites Slugs when only Eggs Laid changes | **Fixed.** Slugs stays 2, and only `count` is written. Lowering Eggs below Good + Slugs is refused, with a message that names the sum (out/r8-clutch.txt) | out/r7-corkbark.txt B1 |
| 7. UVB bulb rows don't lead with a due line | **Fixed.** "Overdue 237d" (red), "Due In 17d", and the heat bulb "Changed 53d Ago" | out/r7-duefirst.txt |
| 8. Wording differs between Corkbark, the card and the spec | **Mostly fixed.** Both now say "Overdue 5d", "Due In 3d", "Never Logged" and "206d Ago", and no-schedule gear leads with its last date. **Still different:** the card's verb is "Done" or "Bulb Changed" where Corkbark says "Replaced"; Today rows still say "Days Late" (finding 12) | out/r7-duefirst.txt, out/d9/c8-gear.txt |
| 9. Import drops or changes values without naming them | **Fixed.** Sex, Temp, Humidity, Prey Weight, Count, Length and dates before 1900 are all named ("Is Too Long Ago: Not Used") | out/r7-corkbark.txt D, out/r7-import.txt |
| 10. Feeder culture no-change save rewrites the culture | **Fixed.** "No Changes", and Started "12/01/2026" shows as 2026-12-01. Leftover shapes: finding 11 | out/r7-corkbark.txt C |

### The R6 and D9 rows R7 carried (re-run)

All still fixed. out/d9/c1-table.md has 0 FAIL rows. The no-change saves in out/r6-nochange.txt, out/r6-card.txt,
out/r7-card.txt and out/r7-ckedit.txt write nothing, and the only writes are the box that was changed. The confirm/ blocker
cases ("10/05/2026 · Luna · Paired", "12/06/2026 · Luna · Candled") still give "No Changes".

Each difference from R7's output, and what it is:
- **c1-fields.** "Add An Animal · gear Every `   `" now fails. This is new finding 1, not a change on purpose.
- **c2-old / c5-import, Hand Over Kyle.** It now fails as a whole with "Unknown Target dayStart". This is new
  finding 2.
- **Changed on purpose (AGENTS.md rule 10):** the Due First wording in c4-card, c8-gear, c2-old and r6-readers ("Never
  Logged", "No Schedule").
- **Changed on purpose (AGENTS.md:314, Corkbark R7):**
  - The card shows "Day Target … (Read From Day Temps)".
  - Hand Over stores stage "Adult" as "adult" (stageOf), and leaves out an empty "Left Out" block.
  - The importer reads Sex "unknown" as "Unknown" and names "Row 10: Date Not Read".
  - Pet Sitter "Save Details" with the sheet's own dates untouched says "✅ Sitter Details Already Saved" and stores
    nothing (sitter.js). The old-shape trip in that repro is finding 13.

### R7 report findings 1, 2, 28 and 30 (Corkbark and the card)

| R7 finding | Result |
|---|---|
| 1. The card's due line never shows red or amber; there is no `.duebig` rule | **Fixed by the cascade** (Part 2): `.kv span.duebig` (0,2,1) comes after `.kv span:first-child` (0,2,1), and `.kv span.duebig.warnc` / `.late` (0,3,1) win |
| 2. Gear on a trip: red "26 Days Late" | **Fixed** (see above). A bulb due *after* the trip now says "With The Sitter" (new finding 5) |
| 28. UVB bulb rows have no due line | **Fixed** |
| 30. Wording across apps | **Mostly fixed.** The verb is still "Done" / "Bulb Changed" on the card and "Replaced" in Corkbark. Today, the widget and reminders still say "5 Days Late" / "Replace (26 Days Late)" (finding 12) |

## Part 2: Due First colors and size, by the cascade (out/r8-cascade.txt)

Each line lists the rules that match the element, lowest to highest. "#n" is the rule's place in the style text. The
result is the same at window widths 1024 and 400 px (no @media rule touches these elements).

**Corkbark** (apps/reptile/www/styles.css; `.trow .tdue` is at :83, the color classes at :51):

| State | Element | Rules that match (low → high) | Winner |
|---|---|---|---|
| Overdue ("Overdue 5d") | `div.tdue.late` | color: `.late` (0,1,0); size and weight: `.trow .tdue` (0,2,0) | red `--late` #dc664d, 700, 1.05em ≈ 16.8px |
| Due Today / within 3 days | `div.tdue.warn` | color: `.warn` (0,1,0) | amber `--warn` #e8a640, 700, 16.8px |
| 4+ days, Never Logged, "Changed 53d Ago", With The Sitter | `div.tdue` | no color rule: inherited (bulb rows sit in a `<button class="tt">`, and `button { color: inherit }` at :12 passes it on) | ink `--ink` #f6eadb from `body`, 700, 16.8px |
| (for scale) small line | `div.tx` | `.trow .tx` (0,2,0) | `--soft`, 400, .92rem ≈ 14.7px |
| (for scale) name | `div.tn` | `.trow .tn` (0,2,0) | ink, 700, 16px |

No other rule sets a color on `.tdue`, so there is no conflict: Corkbark's colors are right. The due line is 1.14×
the small line but only 1.05× the bold name above it, so it reads as about the same size as the name (POLISH, 12d).

**The card** (shadow style = ARC.STYLE + R_THEME; reptile-room-card.js:1928, :1930, :1988):

| State | Rules that match (low → high) | Winner |
|---|---|---|
| Overdue | `.late` (0,1,0) #387 < `.kv span:first-child` (0,2,1) #324 < `.kv span.duebig` (0,2,1) #325 (inherit) < **`.kv span.duebig.late` (0,3,1) #327** | red `--t-late` #dc664d |
| Due Today / ≤3 days | `.warnc` ×3 (0,1,0) < `.kv span:first-child` (0,2,1) < `.kv span.duebig` (0,2,1) < **`.kv span.duebig.warnc` (0,3,1)** | amber `--t-warn` #e8a640 |
| 4+ days, Never Logged, "Done 50d Ago" | `.kv span:first-child` (0,2,1) #324 < **`.kv span.duebig` (0,2,1) #325, later**: `color: inherit` | ink `--t-ink` #efe6d6 from `.modal` |
| size and weight (all states) | `.kv span.duebig` 1.1em, 700 | ≈ 16.4px bold. The small line is `.muted` .9em, overridden by the later `.small` .8em ≈ 11.9px; the label is ≈ 14.9px |
| a due row's label | `.kv.care.due > span:first-child` (0,4,1) #386 | amber (child combinator: never reaches the due span) |

`.kv.muted span` (0,2,1) at :1953 comes later than `.kv span.duebig` and would mute a plain due line. It applies only to
`.kv.muted` rows, and no care row has that class. **Verdict: every urgency state gets its color in both apps.** The card's
big line is 1.38× the small line and bold. The trip state ("With The Sitter") exists only in Corkbark, uncolored, as the
rule asks.

## Part 3: new cases, worst first

### 1. BROKEN (regression from R7): a gear piece with no schedule can't be added any more
- **Repro:** `REPO=<checkout> node repro/r8/r8-gearblank.js` (out/r8-gearblank.txt).
  - Corkbark Add An Animal with gear "Cork Hide" and Replace Every left blank (or spaces): toast "⚠️ Cork Hide Every
    Must Be 1 To 3,650", and nothing is saved.
  - Edit Animal, adding a second piece with a blank Every: the same.
  - The card with `use_logic` gives "⚠️ Not Saved: Cork Hide Every Must Be 1 To 3,650". The live script will refuse
    it too once the R7 prompt is applied; the rig's pre-R7 stand-in script saves `every: 0`.
- **History:** on 9839512 the same Corkbark case saved (R7 out/d9/c1-fields.txt: "stored 0").
- **Where:**
  - Both apps write "no schedule" as `every: 0`: apps/reptile/www/rapp.js:1610 (`every: e.v || 0`) and
    cards/reptile-room-card.js:1689 (`… kind === "uvb" ? 182 : 0`).
  - R7 added a check on new gear rows that reads `every` as `days1` (1 to 3,650): app/www/reptilelogic.js:187.
  - The prompt has the same rule: docs/playbook/ha-prompt-2026-12-27-r7-corkbark.md:34.
- **Expected:** a blank Every gives a "No Schedule" row, which is the Due First rule's own case (AGENTS.md rule 10)
  and test3341's "Cork Hide". `every: 0` (or no `every`) is allowed.
- **Actual:** refused. Renaming an existing piece with every 0 still saves, because only changed fields are checked.

### 2. BROKEN (regression from R7): Lights On / Lights Off (`tgt.dayStart` / `dayEnd`) are "Unknown Target"
- **Repro:** `REPO=<checkout> node repro/r8/r8-lights.js` (out/r8-lights.txt). The R7 repro d9/c2-old.js shows the
  same thing for its seeded "Kyle".
  - A. The card with `use_logic`: Edit Animal → Lights On 7, Off 19 → "⚠️ Not Saved: Unknown Target dayStart: Use tDay,
    tNight, bask, water, rhDay Or rhNight".
  - B. `ReptileLogic.update` with the card's own call `{tgt: {dayStart: 7, dayEnd: 19}}` is refused. Once the R7
    prompt is applied, the live script does the same.
  - C. If they are already stored, a change to the Day target saves, but changing Lights On 7 → 8 is refused.
  - D. Corkbark Hand Over Records of an animal with Lights On / Off: the preview shows nothing wrong. Add gives the
    toast "⚠️ Unknown Target dayStart …", and 0 animals and 0 entries arrive. The control without them adds fine.
  - F. Corkbark Make Animals from a clutch whose mother has them (and no guide targets): "⚠️ Unknown Target dayStart",
    and no hatchlings are added.
  - E. Corkbark Edit Animal keeps them (clean).
- **Where:**
  - app/www/reptilelogic.js:124 (TGT_LIM lists only the six ranges) and :156.
  - The card writes them at cards/reptile-room-card.js:1707-1716.
  - Hand Over: apps/reptile/www/rapp.js:929 (`add: true` with the whole `tgt`).
  - Make Animals: rbreedui.js:420 (copies `dam.tgt`).
  - The prompt: ha-prompt-2026-12-27-r7-corkbark.md:31.
- **Expected:** dayStart / dayEnd are known keys, checked as whole hours 0-23 (the card's own rule, :1711).
- **Actual:** refused everywhere the script copy sees them as changed. Corkbark gets such records only through the owner
  link, but the dashboard's own box breaks for everyone once the live scripts follow the prompt.

### 3. DATA: the card's Edit Animal deletes gear past the third piece, even when saved with nothing changed
- **Repro:** `REPO=<checkout> node repro/r8/r8-rows.js` (out/r8-rows.txt §2). Rex has 5 gear pieces. Opening Edit and
  saving gives "✅ Saved Rex" and writes `gear` with only Gear 1-3; Gear 4 and 5 are gone. The same happens with only
  Notes changed.
- **Where:** cards/reptile-room-card.js:1673-1695. The form rebuilds gear from its 3 rows (`R_GEAR_MAX`, :28) and
  compares the result with the whole stored list. Corkbark keeps the rows past three (rapp.js:1614
  `gear.concat(rawGear.slice(3))`; out/r8-rows.txt §1 writes only notes).
- **Reach:** the script copy (voice / HA chat) accepts any number of gear rows (reptilelogic.js:185, §0 "5 gear pieces
  → ok"), and so do a restore or a hand edit. The app's own forms never make more than 3.
- **Expected:** rows the form doesn't show are kept, as Corkbark does, and as R6 fixed for bulbs.

### 4. DATA: Corkbark Edit Animal: renaming a gear piece resets its Last to today and drops its kind and other fields
- **Repro:** `r8-gearblank.js`, last Corkbark lines. "Thermostat" is stored as `{kind: "heat", every: 180, last:
  "2026-06-01", note: "Herpstat"}` and is 26 days overdue. Rename it "Thermostat 2" and touch nothing else:
  - Corkbark stores `{name: "Thermostat 2", every: 180, last: "2026-12-24"}`.
  - The page goes from "Overdue 26d" to "Due In 180d".
- **Where:** apps/reptile/www/rapp.js:1609-1611. A new name matches no stored row, so `old` is null, the row is built
  fresh and `row.last = today()`. The comment at :1598 says "a changed row keeps its other fields". The card keeps the
  date on a rename in place (reptile-room-card.js:1686-1689, "a row renamed in place keeps its last date").
- **Expected:** a rename in place keeps `last`, `kind` and everything else. Only the name changes.
- **Actual:** an overdue job quietly restarts, and a card-made piece loses its kind (the card then says "Done" instead of
  "Replaced").

### 5. CONFUSING (Due First): on a Pet Sitter trip, a UVB bulb due after the trip says "With The Sitter"
- **Repro:** `repro/r8/r8-duefirst.js` (out/r8-duefirst.txt, FAIL "a UVB bulb due Jan 10 …"). The trip is Leave Dec 22,
  Back Dec 28, and today is Dec 24.
  - The T5 bulb is due Jan 10, 13 days after the trip, but its row says "With The Sitter".
  - Misting, due Dec 25 during the trip, says amber "Due In 1d".
- **Where:** apps/reptile/www/rmodel.js:502-505 counts "soon" bulbs (within 21 days, BULB_SOON) as away. Care and gear
  count only rows that are already due (:492, :498). The row is drawn at rapp.js:1801.
- **Expected:** "With The Sitter" only for what is due now (AGENTS.md rule 10). A bulb due after the trip shows "Due In
  17d".

### 6. CONFUSING (junk / two readers): Day Temps text in Celsius is read as a °F target
- **Repro:** `repro/r8/r8-celsius.js` (out/r8-celsius.txt). Day Temps "28-30°C" (or "28–30 C", or "26-32") with an 84°F
  reading:
  - Corkbark alerts "Too Warm: 84°F (Day Target 28–30°F)".
  - The card shows "Day Target 28–30°F (Read From Day Temps)".
  - The control "80-85°F" gives no alert.
- **Where:** both readers take a °C unit as part of the range: rmodel.js:30 `readRange` and the card's `RR.readRange`
  (reptile-room-card.js:93-96). Since R7 the card also turns that text into a target (:158). Corkbark did already
  (rmodel.js:310).
- **Expected:** a range with °C / C is converted or not used. The importer already treats an unlabeled column with all
  values under 50 as °C (rimport.js:295).
- **Actual:** a metric keeper's note becomes a constant "Too Warm".

### 7. CONFUSING: Corkbark shows only 3 gear pieces and 8 own care items and says nothing about the rest
- **Repro:** `r8-rows.js` §1. A record with 5 gear pieces and 10 own care items shows 3 gear rows and 8 own rows. Two own
  items with one key show once.
- **Where:** apps/reptile/www/rmodel.js:471 (`.slice(0, GEAR_MAX)`) and :117 (`cleanOwn`, OWN_MAX 8, duplicate keys
  dropped).
- **Expected:** like R6's bulb fix, every stored row shows, or there is a note "2 More Not Shown".
- **Reach:** the same as finding 3.

### 8. CONFUSING: the script copy still takes some junk R7 didn't list
- **Repro:** `repro/r8/r8-script.js` (out/r8-script.txt B, B2, C). Every call below returns ok and is stored.
- **reptile_update:**
  - **Text with no length limit:** a 3,000-character name (the form caps it at 60), a species with markup
    (3,026 characters), a 5,000-character morph, 50,000-character notes, enclosure `<img src=x>`, and a forSale
    platform of 568 characters with markup. All are shown escaped.
  - **Values the apps don't know:** stage `<b>x</b>`, which Details shows as "Life Stage <b>x</b>"; Hand Over leaves an
    unknown stage out, so the two paths disagree. Also group "bogus", guide "no-such-guide", gear kind "bogus", and a
    bulb with kind "bogus" and type "zzz", which shows as "UVB UVB".
  - **Repeated rows:** two gear pieces "Thermostat" / "thermostat", which share one set of entries because they match
    by `fold`. Also 9 bulbs (adds are held to 4).
- **reptile_log:**
  - **Unknown values:** feed dust "bogus", vet fecal "bogus", pair with mateId "nobody", brum phase "bogus".
  - **Empty entries:** a move with nothing, a dose with no product, a lock.
  - **Entries that point at nothing:** a bulb entry for bulb "nope", a gear entry for "No Such Gear".
  - **Length:** a 50,000-character note.
- **Breeding counts:** they are checked only when `todo.reptile_log` is in the lists. The card's `use_logic` call passes
  only animals and freezer (reptile-room-card.js:938), so through the card a hatch of 400 is ok. The card has no hatch
  form, so this only matters if one is added.
- **Where:** app/www/reptilelogic.js:126-215 (`checkChanges`: no length caps, no stage / group / kind / gear-name
  checks) and :72-120 (`checkLog`).
- **Expected:** the forms' limits: name 60, the Hand Over limits for text, and the known stages, kinds and dust values.
  The live scripts need the same change (Code HA session).

### 9. CONFUSING (two readers, low): Corkbark and the card disagree on "expiring" and on a counted 0 marked Low
- **Expiring:**
  - The card marks a supply Expiring 30 days ahead, in its badge and the "N Supplies Expiring" header
    (reptile-room-card.js:998).
  - Corkbark's Today lists it only 14 days ahead (rmodel.js:548).
  - So a supply expiring in 20 days is flagged on the dashboard and not in Corkbark.
- **A counted 0 marked Low:**
  - Corkbark's Low keeps the count (rapp.js:2123-2124), so a supply the card counted at 0 reads "Low" in Corkbark.
  - The card reads it as "Out" (`out: … || qty === 0`, :998).
- **How checked:** found by reading the code against R7's rule (AGENTS.md:314). The R7 repro r7-corkbark.js E covers
  only Plenty and Low with 5.

### 10. POLISH (Due First): Maintenance Days aren't said on the due line
- **Repro:** r8-duefirst.js, "Maintenance Days Mon + Thu" (out/r8-duefirst.txt, 4 FAIL lines).
  - Fresh Water, Spot Clean, Calcium and Thermostat moved onto a Maintenance Day (`c.moved` / `g.moved`,
    rmodel.js:429, :476).
  - Their due lines read only "Due In 4d" and "Overdue 3d".
  - The feeding line on the same page says "Next Dec 28 (Maintenance Day)".
- **Where:** apps/reptile/www/rapp.js:250 (`dueLine`) and :640 / :642 / :1801.
- **Expected:** "Due In 4d (Maintenance Day)" (AGENTS.md rule 10). The owner's every-7 rule itself isn't reported.

### 11. POLISH: feeder cultures in older shapes still read wrong (R7 #10 leftovers)
- **Repro:** `repro/r8/r8-cultures.js` (out/r8-cultures.txt).
  - lastCare "Dec 19, 2026" isn't read, so the culture counts from Started, and Today says "Springtails: Feed / Water
    (13 Days Late)".
  - restart "14 days" and care "every 3 days" give no schedule, and the Edit boxes are blank.
  - level "LOW" reads as Plenty.
  - No-change saves are clean ("No Changes").
- **Where:**
  - apps/reptile/www/rfeeders.js:20 (`days` is `+v`, not `readDays`).
  - :37 (`lastCare` is ISO only; R7 gave only `started` the readDate treatment).
  - :47.
- **Reach:** an older or hand-edited backup only.

### 12. POLISH: wording and layout left from R7 #30
- **a. Today rows.** Today, the widget and reminders still say "Fresh Water: 5 Days Late", "Thermostat: Replace (26 Days
  Late)" and "Restart (3 Days Late)", while the page says "Overdue 5d". AGENTS.md rule 10 says never "Days Late".
  rmodel.js:530, :534; rfeeders.js:53, :56 (out/r8-duefirst.txt FAIL "Today rows").
- **b. The verb.** The same piece says "Done 50d Ago" / "Bulb Changed 206d Ago" on the card (by kind) and "Replaced
  53d Ago" / "Replaced 206d Ago" in Corkbark. reptile-room-card.js:909 vs rapp.js:642 (out/d9/c8-gear.txt).
- **c. Corkbark's due line is about the size of the name.** It is 1.05em bold under a bold 1em name (styles.css:81, :83),
  so the "big line" is barely bigger than the line above it. The card uses 1.1em under a normal-weight label.
- **d. The card's care row puts the small line beside the big line.**
  - `.kv.care > span:last-child` is a wrapping flex row (reptile-room-card.js:2001), so the due span, the small-line
    `div` and the ✓ button are flex items on one line.
  - Estimated from character widths: in the 528px popup, "Overdue 5d" (~98px), "Water Changed 12d Ago · Every 7 Days"
    (~214px) and the button (~147px) fit on one right-aligned line. On a 360px phone the two text lines still fit side
    by side.
  - So the small line sits beside the big one, not under it as the rule says. Not rendered.

### 13. POLISH (shared sitter.js, low): an older saved trip in another date shape is read by nothing
- **Repro:** R7's d9/c6-sitter.js, part 3 (out/d9/c6-sitter.txt). The stored trip is "12/28/2026"–"01/03/2027".
  - The sheet shows Dec 25–31 instead.
  - Save as shown says "✅ Sitter Details Already Saved", although the boxes don't show what is saved.
  - The model's away is `null`, so reminders run all trip.
- **Where:** sitter.js:170 (`norm` reads ISO only) and rmodel.js:131.
- **Reach:** a hand-edited backup only. The file is shared by all three apps.

## The four classes: every case found

- **Competing inputs:**
  - Clean: Clutch Edit (Eggs alone keeps Good and Slugs; lowering it below their sum is refused, naming the sum), Fed's
    Prey following the Feeder, Candled Good / Slugs, the Kind redraw.
  - Cases: none new.
- **Two readers for one value:**
  - Cases: findings 5, 6, 9, 12a and 12b.
  - Clean: readDays, readDate, readRange and fold are now identical in rmodel.js and the card's `RR` (test3360). Supply
    level and count after Out, Plenty and Low with 5 agree.
- **Saves that change what wasn't touched:**
  - Cases: findings 3 and 4.
  - Clean: every R6 / R7 no-change save; Corkbark Edit Animal with 5 gear / 10 own items; Lights On / Off kept by
    Corkbark Edit; cultures.
- **Junk that gets through:**
  - Cases: findings 6, 8, 11 and 13.
  - Clean: every Corkbark and card form box (0 FAIL in out/d9/c1-table.md, out/d9/c4-card.txt), Import A Spreadsheet
    (Temp, Humidity, Prey, Count, Length, Sex and dates before 1900 named), Hand Over (R7 cases).
- **New refusals of valid values (from R7's checks):** findings 1 and 2.

Release blockers: none
