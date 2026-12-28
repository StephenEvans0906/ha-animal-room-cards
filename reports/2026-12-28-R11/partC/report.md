Report for R11 part C
Commit tested: c1ebc77

Part C covers Corkbark (apps/reptile) and the Reptiles dashboard card (cards/reptile-room-card.js) on the new shared look.
It has four parts:
- the R10 blocker;
- (1) every D9-R10 part C and confirm/ repro run again, with the R10 report's Corkbark findings;
- (2) a new hunt for the four classes in what changed since 594b96e;
- (3) a walk through every Corkbark flow on the new look, on this build and on 594b96e side by side.

**How I tested**
- Corkbark ran in jsdom with the D9-R10 boot (`repro/lib.js`). The card ran on the card rig (`repro/card-rig.js`) in both
  modes: the rig's stand-in scripts and `use_logic`.
- The R10 part C repros were copied into `repro/` unchanged, except that the default REPO is now `/root/w/r11wC`.
- The D5 Corkbark walks (`repro/d5/`, last run in R5) were run too. The only change is that output goes to `OUTD`.
- New repros are in `repro/r11/`. `REPO=<checkout> OLD=<594b96e checkout> sh repro/run-all-r11.sh` runs everything, one
  process at a time (about 12 minutes).
- `out/r10-vs-r11.diff` compares every R10 part C output with this run.
- 594b96e (R10) was checked out at `OUT/old` for the side-by-side runs. It was removed at the end.
- I ran 103 repo tests for this area (R10's 68, plus the kit, look-audit and R10-fix tests that touch Corkbark;
  `out/tests.txt`):
  - 84 exit 0.
  - The other 19 (test3410-3414, 3480-3482, 3540, 3542-3548, 3552-3554) stop at "npx playwright install". They need
    Chromium, so they are covered by the build session.
  - test203 skips itself (no Chromium).
- I didn't change any file in WT.

**Covered by the build session, not run here**
- Rendering, screen pictures, tap targets, 2× text and overlap with the tab bar, + Log and the toast. This includes
  test3410-3414, 3480-3482, 3540-3548 and 3552-3554.
- Colors and sizes came from the cascade, read by script (`repro/r11/r11-cascade.js`) and by hand. jsdom's
  getComputedStyle ignores specificity.

**What I couldn't run**
- The live Home Assistant scripts. The card's default mode uses the rig's stand-in scripts.
- An iPhone WebView. Finding 3's effect on iOS 16.0-16.4 comes from reading the CSS syntax rules, not from a run.
- Timings are jsdom's on a shared 4-CPU box, not a phone's.

## Release blockers

### R10 blocker 1: Make Animals with a long father's name: **fixed**
Evidence: out/r10-makeanimals.txt, out/r10-oldlong.txt and the walk's "breeding/long father" lines.
- A father typed at 82 or 99 characters in Pairing, then carried into Clutch, then Hatched 2, then Make All: 2
  hatchlings are added. The toast says "✅ Added 2 Hatchlings From Luna's Clutch · Father's Name Is Longer Than 80
  Characters: Cut To Fit", and sireName is stored cut to 80.
- A father of 100 or 81 characters: 2 added, cut and named.
- A 120-character father with an 80-character mother's name: 2 added. The toast adds "Lineage Is Longer Than 200
  Characters: Cut To Fit", and lineage is stored at 200.
- A mother's guide id over 80: 2 added, with "The Mother's Care Guide Link Isn't One Corkbark Knows: Not Copied".
- The Pairing and Clutch Father boxes now take up to 80 (rbreedui.js:173, :203). The cut is at rbreedui.js:416-419.

### New: finding 1 (CONFUSING, a regression from 594b96e under R11's rule)
On a Pet Sitter trip, the animal page's new tiles say "7d Late", "5d Late" and "4d Late". Everything else on that page,
and Today, says "With The Sitter" or nothing late. On 594b96e that page showed nothing late during a trip. It is
display only: no step fails and nothing is lost. The fix is small (see finding 1).

## Part 1: earlier repros

### Every D9-R10 part C repro (out/r10-vs-r11.diff)
**Same output as R10** (byte-identical, except the clock stamp in c2-old's widget line):
- c1-fields and c1-table (0 FAIL, 83 pass).
- c2-startcrash, c3-save, c4-card, c6-sitter, c9-misc and c10-halogic.
- r6-card, r6-confirm, r6-readers.
- r7-card, r7-ckedit, r7-duefirst, r7-sitter.
- confirm/css.
- r8-duefirst, r8-gearblank, r8-rows, r8-celsius, r8-cultures, r8-clutch.
- every r9-*.
- r10-temps, r10-misc, r10-samples.

Every finding those repros showed fixed in R10 is still fixed.

**Changed on purpose, by the new look only:**
- c2-handover-date, c2-old, c5-import, c7-comma, c8-gear, r6-junk, r6-nochange, r7-corkbark, r7-import, r7-script and
  r8-lights differ only in screen text:
  - The sheets' ✕ is now a line icon with no text.
  - The detail page has the hero, tiles and pills.
  - Log rows lost their ✏️ and ✕ text to kit icons.
  - Today's "Coming Up" rows show the animal's emoji.
- Every stored value, toast and count in them is the same as on R10.

**Changed by the R10 fixes:** r10-makeanimals, r10-oldlong, r10-gear and r10-script (see the table).

**r8-cascade no longer runs.** styles.css doesn't parse as one sheet in jsdom any more (finding 3). Its replacement,
`repro/r11/r11-cascade.js`, parses each rule on its own and adds the kit's CSS after it, as a phone adopts it.

Due First, by the cascade (out/r11-cascade.txt, window widths 1024 and 400):

| Where | State | Result |
|---|---|---|
| Corkbark animal page | Overdue | `.late`, #dc664d, 700, 19.2px |
| Corkbark animal page | Due Today / ≤3 days | `.warn`, #e8a640 |
| Corkbark animal page | Later, Never Logged, With The Sitter | ink #f6eadb |
| Today's kit rows (new) | Overdue | `.k-row-sub.late` (0,2,0, adopted after styles.css), #dc664d, 14.7px under a 16px bold name |
| Today's kit rows (new) | Due | `.k-row-sub.warn`, #e8a640 |
| Today's kit rows (new) | Otherwise | `.k-row .k-row-sub`, muted |
| The card | every state | unchanged from R10 |

The animal page is unchanged from R10. Today's rows now color their due line.

### The R10 report's Corkbark findings, and the rest of R10 part C

| R10 finding | Now | Evidence |
|---|---|---|
| Blocker 1 (C 1): Make Animals, long father or lineage | **Fixed** | above |
| 4 (C 7): a chain rename (row 1 to a new name, row 3 to row 1's old name) copies row 1 | **Fixed** in Corkbark, card default and use_logic. Row 3 keeps its own piece (Every 0, Last Nov 1) under the new name; swaps still move whole rows | out/r10-gear.txt lines 5, 48, 91 |
| 5 (C 2): ✓ Fed or the Feed form refused for a stored Prey over 80 | **Fixed** in Corkbark ("✅ Logged: Rex Fed") and card use_logic (prey kept at 100). A new HA log with a long prey is still refused, as intended | out/r10-oldlong.txt lines 18, 20, 33 |
| 6 (C 3): Hand Over fails for sireName over 80 or own care name 41-80 | **Fixed**: "✅ Added Kyle With 1 Entry" | out/r10-oldlong.txt lines 13-14 |
| 7 (C 4): Bulb Changed refused for a numeric bulb id | **Fixed** in Corkbark and reptile_log | out/r10-oldlong.txt line 25, out/r10-script.txt line 4 |
| 11 (C 6): "24-27 (75-80°F)" reads as °F; unmarked "30-36", "32-38" read as °F | **Still open**, unchanged (24-27°F, 30-36°F) | out/r10-temps.txt |
| 12 (C 5): Every-only change refused for a gear name over 60 | **Still open**: Corkbark and use_logic refuse; card default saves | out/r10-misc.txt (2) |
| 14 (U): Corkbark trip rows say "Due In Nd" where the other apps say "With The Sitter" | **Still open**: on Dec 27 of a Dec 26-Jan 1 trip, Thermostat (due Dec 31) shows "Due In 4d"; it becomes "With The Sitter" on Dec 31. AGENTS.md :180 and :317 still disagree | out/r11-sitter-new.txt (same on 594b96e) |
| 15 (C 8): the script copy takes unknown keys, gear brand and keys, bulb strength, damName, archivedWhy, arrival and big non-text `extra` | **Still open**, unchanged | out/r10-script.txt |
| 16 (C 9-12, U): POLISH leftovers | **All still open**, unchanged (list below the table) | out/r10-misc.txt (1), r10-oldlong.txt lines 22-24, r10-gear.txt lines 35, 41, 54, 84 |
| C 8 (R9 #13), C 9-12 | Same as 15 and 16 | |

Finding 16's leftovers, all still open:
- An own care name over 40 is cut and recapitalized on an Every-only change.
- Gear ✓ and Bulb Changed are refused for names over 120.
- "Thermostat  2" (two spaces) is kept as typed, while the card collapses the spaces.
- The card says "Uvb Tube" where Corkbark says "UVB Tube".
- A text gear row shows as an empty row in Edit.
- The care names differ: Corkbark has "Substrate Change" and "Calcium / Vitamins" (rmodel.js:124); the card has "Full
  Substrate Change" and "Calcium / Vitamin Dusting" (card :25).

### D5's Corkbark walks (repro/d5, last run in R5)
- Run on this build and on 594b96e (out/d5-new, out/d5-r10). Every ok and FAIL line is the same on both. Only the screen
  text differs, from the look.
- The 4 FAIL lines are old D5 findings and are identical on R10. None of them is new:
  - d5-feed: a backdated feed takes nothing from the freezer when it had none that day.
  - d5-limit: Make Animals' room with sample animals seeded.
  - d5-dupid: feed shown on one card.

## Part 2: the walk on the new look (out/r11-walk-new.txt, r11-walk-r10.txt, r11-walk-r10-vs-new.diff)

`repro/r11/r11-walk.js` walks 223 steps on 14 fresh starts, on this build and on 594b96e. For each step it records the
toasts, the sheet's error, whether the sheet is still open, anything thrown, and every stored record and setting it
changed. Taps go to the real button on screen when there is one (365 real taps). Otherwise a synthetic tap is used, and
that is noted in the `-how` file.

**Result: the same toasts, errors and stored changes on both builds, step for step.** Only these differ:
- the R10 blocker (now fixed);
- a new "✅ Showing Animals As Photo Cards" toast;
- the new ⋮ More Options rows.

**Every button the walk tapped for real on 594b96e is on screen on this build** (`r11-walk-how-newonly.txt` is empty). No
step threw, and all 14 boots logged 0 errors.

What the walk covered:
- **Empty states:** the welcome; Today ("Nothing To Do Yet", "All Caught Up"); Log; Money (the month switcher on
  December, $0 tiles, "No Money Logged Yet"); More; Freezer & Feeders; Supplies; Breeding; Archived; Photos ("No Photos
  Yet"); Search ("Nothing Matches “rex”").
- **Samples:** add and remove.
- **Animals:** each of these says what it should:
  - Add: Cancel; Cancel after typing; tap outside ("Tap Cancel To Throw Away What You Typed"); no name; Feeds Every
    "abc" and "0"; Save; Add And Start Another.
  - Edit: "No Changes"; Cancel; Save; blank name; a taken name.
  - Archive (two taps), Undo, Bring Back; Delete (two taps) and Undo.
- **Every log kind:**
  - ✓ Fed and Undo.
  - Fed with prey and weight; prey weight "abc".
  - Refused.
  - Weight: blank, "abc", -5, "1,5", 350.
  - Shed.
  - Temp / RH: 150%, nothing, 85°F 60%.
  - Care, Note, Medication with a course, Vet with fecal, In Blue.
  - Today: Dose Given, Done, Undo, Fed.
  - Edit Entry: "No Changes", prey, Fed → Refused, Cancel, a weight of "abc" then 360.
  - Delete (two taps) and Undo, on the animal page and on the Log tab with a filter.
- **Gear, bulbs, own care:**
  - A gear Every of "abc"; two pieces; a rename; renaming onto a taken name.
  - An own care item; Today's gear ✓ and Undo; own care Done.
  - A bulb: add, Bulb Changed, Undo, edit, "No Changes", remove.
- **Freezer:** a size with no name; "lots"; added with Warn At; Bought; Bought 0 (refused); Recount; a feeder on the
  animal; ✓ Fed pulls one and Undo puts it back; rename; No Longer Used; Use Again.
- **Supplies:** no name; add; Low and Out; Undo; "No Changes"; rename; delete (two taps) and Undo.
- **Cultures:** add, cared for, Low, "No Changes", delete.
- **Breeding:** pairing (one of mine, a typed name, an 82-character name), clutch, candle, egg loss, Hatched 9 refused
  ("Only 5 Eggs Are Still Incubating"), Hatched 2, Make All, Edit "No Changes".
- **Money:**
  - Purchase: empty, "abc", -4, $24.99, Cancel.
  - Sale of Rex with Archive As Sold ("✅ Sale Logged: Rex $150 · Rex Archived As Sold").
  - Month ← and →, with → disabled on the current month.
  - Tiles: In $150, Spent $24.99, Net +$125.01. The chart and Breakdown are there.
  - See All Money; Edit $30; Edit "No Changes"; Delete and Undo.
  - Text prices ("$1,250.50", "40") count in the tiles, Latest, Breakdown and All Money as on R10 (out/r11-hunt-new.txt).
- **Search:** a morph, a prey, no match, then open the animal; a log result opens its Edit Entry.
- **Views and pages:**
  - List / Photo Cards, kept after a restart ("corkbark/pref.view").
  - Every detail tab; + Log on the page opens "Log For Rex".
  - ⋮ More Options: all 8 rows open their sheet or screen.
  - Every More row (12) opens; Feedback says "✉️ Opening Your Email App".
- **Free limit:** 5 animals. The 6th opens Pro ("You have 5 active animals, and Corkbark Free keeps 5…"); archiving one
  makes room; bringing it back over the limit opens Pro ("…to bring this one back"); samples are refused with 5 animals;
  the test Pro switch lets a 6th in. d5-limit and d5-pro (closed test: every tester Pro) are the same as on R10.
- **Backup:**
  - Save Backup File.
  - Restore ("Restore This Backup? 1 Animal, 1 Log Entries…" → "✅ Restored 1 Animal And 1 Log Entry") and Undo Restore.
  - Hand Over Records and opening the file again ("Already Added: Tap Again To Add A Second Copy").
  - Import A Spreadsheet of animals and of a log.
- **Sitter and trips:** the Pet Sitter Sheet (out/r11-sitter-*.txt):
  - Save untouched ("Already Saved").
  - Dates picked → "✅ Sitter Details Saved", and the trip is stored.
  - Today during the trip: "✈️ Away Until Dec 31".
  - After the trip: "👋 Welcome Back: 2 things came due…".
  - All the same on 594b96e.

## Part 3: findings, worst first

### 1. CONFUSING (regression from 594b96e, the new look; a blocker under R11's rule): on a Pet Sitter trip, the animal page's tiles say "Nd Late"
- **Repro:** `REPO=<checkout> node repro/r11/r11-tiles.js` (out/r11-tiles.txt).
- **Steps:**
  1. Rex was fed Dec 10 (every 7 days). Water Change and Thermostat are overdue.
  2. Pet Sitter Sheet: a trip from Dec 22 to Dec 30. Today is Dec 24.
  3. Open Rex.
- **Expected:** nothing shows as late while away. Today says "✈️ Away Until … Nothing shows as late while you're away".
  The hero says "With The Sitter (Back Dec 30)", and the rows below say "With The Sitter". 594b96e's page had no late
  words during a trip.
- **Actual:**
  - The Feeding tile says "7d Late". Its class is `k-tile ok`, so it isn't red.
  - On a frog (no feeding or weights), the Misting tile says "5d Late" and the Gear tile "4d Late".
- **Where:** apps/reptile/www/rapp.js:686-702 (`kitTiles`):
  - :691: `a.status === "ok" && a.due ? inD(a.due)`. On a trip the status is ok, but the due date is past.
  - :699 and :701: care and gear use `inD(c.due)` / `inD(g.due)` and never look at `c.away` / `g.away`, which the rows
    use (rapp.js:754, :757).
- **Fix idea:** "With The Sitter" when `c.away` / `g.away` (and for feeding during a trip), as the rows do.

### 2. POLISH (the new look): the tiles say "7d Late" where every other Corkbark line says "Overdue 7d"
- **Repro:** out/r11-tiles.txt, the "no trip" lines.
- **Actual:** the Feeding tile says "7d Late"; the hero says "Feed Overdue Since Dec 17"; the rows and Today say
  "Overdue 11d" and "Overdue 4d".
- **Rule:** AGENTS.md (Corkbark R8) says Today says "Overdue 5d", never "Days Late".
- **Where:** rapp.js:688 (`inD`), :691.

### 3. POLISH (CSS): a rule pasted inside `.fab { … }`, so Corkbark's `--k-bandz: 24` never applies
- **Where:** apps/reptile/www/styles.css:47-49. `.k-fabband { --k-bandz: 24; }` sits between two lines of the `.fab`
  declaration block.
- **Effects:**
  - A browser with CSS nesting reads it as `.fab .k-fabband`, which matches nothing: the band sits beside + Log, not
    inside it. + Log's band keeps the kit's default `z-index: var(--k-bandz, 1)` (appkit.js:110) instead of 24.
  - A WebView without nesting would drop the bad part up to the next `;`. That is `.fab`'s `min-height: 56px`, which the
    kit's `.k-fab` sets anyway. This applies to iOS 16.0-16.4; the deployment target is 16.0 (project.pbxproj:349). It
    comes from the syntax rules; I didn't run it.
  - jsdom can't parse styles.css as one sheet, which is why r8-cascade stopped working (parse check in
    `scratch/parsecheck.js`).
- **Visual effect:** probably none. The kit default (1) is what the build session's Chromium tests ran with. It isn't
  what the commit (87ac2aa3) meant.
- **Fix:** move the line out of the `.fab` block.

### 4. CONFUSING (low; the new look): a refusal in a collapsed section of Add / Edit Animal leaves that section closed
- **Repro:** `REPO=<checkout> node repro/r11/r11-fsect.js` (out/r11-fsect-new.txt).
- **Steps:**
  1. Edit Rex.
  2. Collapse Feeding.
  3. Type "abc" in Feeds Every (or collapse Basics and blank the Name).
  4. Tap Save.
- **Actual:** "⚠️ Feeds Every: Enter A Whole Number" shows at the top. The box's section stays closed, and `sheetErr`
  only calls focus() on a box the keeper can't see. jsdom reports the focus as taken; a browser doesn't focus inside a
  closed `<details>`.
- **Where:** rapp.js:1514 (`sheetErr`), :1262-1278 (`kitFormSections`).
- **Reach:** the sections start open; the keeper has to collapse one first. More Details behaved the same on 594b96e,
  but Basics and Feeding are new.

### 5. CONFUSING (low; two readers, new since R10): the In Blue safety net differs between Corkbark and the card for a "Logged, No Schedule" animal
- **Repro:** `REPO=<checkout> node repro/r11/r11-blue.js` (out/r11-blue.txt).
- **Agrees in the main cases:**
  - 13 days in blue: In Blue in both.
  - 14 or 20 days: both bring the snake back with "In Blue N Days: Log The Shed".
  - A shed or offer after the blue ends it in both.
- **Differs for feedMode "log":**
  - Corkbark: "Last Fed 4 Weeks Ago", no alert.
  - The card: "Feed Overdue Since Sat, Dec 19" and the alert.
- **Where:** card :251 (`!a.noFeedTracking`) vs rmodel.js:401 (`a.feedMode === "schedule"`). The card has never read
  feedMode; the alert is new.
- **Not new:** the card's due dates follow its Saturday rule ("Sat, Dec 26" where Corkbark says Dec 21). That was so
  before R11.

### 6. POLISH (speed, estimated): the new look's work after every draw roughly doubles jsdom draw times on a big collection
- **Repro:** `REPO=<checkout> TAG=<name> node repro/r11/r11-perf.js` (out/r11-perf-new.txt, -r10.txt). 150 animals and
  3,000 entries.

| | This build | 594b96e |
|---|---|---|
| Boot | 806 ms | 508 ms |
| Today | 738 ms | 342 ms |
| Animals | 249 ms | 87 ms |
| ✓ Fed | 315 ms | 185 ms |

- jsdom times aren't phone times. The build session's phone checks are the real measure.

### Still open from R10 (see the table)
- 11, 12, 14, 15 and 16, unchanged.

## The four classes, new code since 594b96e

**Competing inputs**
- Case: finding 4.
- Clean:
  - The kit's List / Photo Cards switch and the month switcher (→ disabled on the current month).
  - The Feeding section's chips with Feeds Every.

**Two readers for one value**
- Case: finding 5.
- Clean:
  - The In Blue safety net in the main cases.
  - Money's new tiles, Latest, chart and Breakdown, which read the same entries as the model's totals, text prices
    included.
  - The Due First colors.
  - Both reptilelogic.js copies are still identical (r10-samples).

**Saves that change what wasn't touched**
- Clean on every walk step. Each Edit with nothing changed says "No Changes" and writes nothing: animal, entry, bulb,
  supply, culture, clutch, sale.
- The R10 chain-rename case is fixed.

**Junk through every box, and refusals of valid values**
- Clean: c1-table 0 FAIL, and every walk refusal names the box.
- Long fathers, stored prey, numeric bulb ids and Hand Over cuts are fixed.
- Finding 15 (the script copy) is still open.

Release blockers: 1. On a Pet Sitter trip, Corkbark's new detail-page tiles say "7d Late" / "5d Late", where 594b96e
showed nothing late (finding 1: display only, a regression from R10 under R11's rule). R10 blocker 1 (Make Animals with a
long father's name or lineage) is fixed.

Corkbark to Google Play (closed test): NO-GO. Under R11's rule, finding 1 is a regression from 594b96e. It is display only,
on trips, and the fix is small (rapp.js:691, :699, :701). With it fixed, or if the owner accepts it for the first
update, my part says GO: R10's blocker and findings 4-7 are fixed, and the whole walk matches 594b96e step for step.

Corkbark to Apple (TestFlight / App Review): NO-GO for the same reason, and GO once it's fixed. Not checked by me: an
iPhone WebView (finding 3 on iOS 16.0-16.4) and StoreKit purchases. The iPhone wording in rbilling.js passes through
`iosText` on the iPhone build; part K reviews that.
