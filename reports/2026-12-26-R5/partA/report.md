Report for R5 part A
Commit tested: b9e0733

Part A of R5: every repro from reports/2026-12-26-D1 and 2026-12-26-D2, re-run on b9e0733, and the three D2 fuzzers re-run on D2's own seeds plus fresh seeds. Maintenance Days is not part A.

## Release blockers

1. **DATA (lines mixed), Leaflitter: a Split Into A New Bin can give the new bin another species' name, and that bin then takes a Split from a real bin of that species** (finding N1). The owner's rule says any way to mix two species is a blocker. It needs a source bin the guide doesn't know (a name of your own, or a bin made from a purchase) and a new-bin name that is another species. It is not a regression: 17b4bc7 does the same.

None of the D1 or D2 findings is still a blocker. All four D1/D2 blockers are fixed: D1 #1, D1 #2, D2 C1 and D2 L0.

## Table: D1 and D2 findings on b9e0733

The repro outputs are in out/ (D1) and out/repro-runs/ (D2). A repro that needed changing has a `-r5` copy or an "R5 update" comment, and the reason is in the Notes column.

| Finding | Label (D) | Status on b9e0733 | Evidence / notes |
|---|---|---|---|
| D1 #1 Siphon Restore drops Health case photos | DATA, blocker | **Fixed** | `siphon-case-photo.log`: "parseBackup passes on: 1", restore says "1 photo restored", the case has its photo. test2500 passes. |
| D1 #2 Restore → Undo → Restore → Undo loses the phone's data | DATA, blocker | **Fixed** | `siphon-undo-twice.log`: after the second Undo the phone shows "My Own Tank". `siphon-rt` "restore twice then Undo" ok. test2501 passes. |
| D1 #3 Siphon sync keeps one side's `away` / `autoDoses` (also the Health case and Room Equipment note) | DATA | **Fixed** | `siphon-sync.log`: both trips, A's 4 mL change plus B's Iron, Recovered plus B's note, and B's Every plus A's note are all kept. test2502 passes. |
| D1 #4 Leaflitter sync keeps the newer bin or entry whole | DATA | **Fixed** | `leaf-sync-edit-r5.txt`: Line, Gen and Selected For plus the note are kept on both phones and in HA. `leaf-rt-r5.log` §2: the DOA (3 dead, $18) plus the tracking number are kept. **Repro changed:** D1's `keep()` dropped each phone's `sync-state.json` between syncs, so no sync ever had the last-sync base that the new 3-way join needs. The `-r5` copies keep it, as a real phone does. Checked fair: the `-r5` copy still FAILs on 17b4bc7 (`leaf-sync-edit-r5-at-17b4bc7.txt`). The unchanged D1 script still FAILs on b9e0733 for that harness reason only. |
| D1 #5 Corkbark previous release's Edit Animal drops own-care intervals | DATA | **Fixed** (in this build) | `cork-rt-r5.log`: after the 8546da2 Edit Animal, "Outdoor Time still due every 3 days". The old build still rewrites `care` (the one remaining FAIL line), but `careOwn[].every` now covers it (rmodel.js:55-57). **Repro changed:** Kyle's `careOwn` now carries `every: 3`, which is how this build's Edit Animal saves it (rapp.js:1475). See note A below. |
| D1 #6 Hand Over leaves out own care items | DATA | **Fixed** | `cork-rt-r5.log` §3: the buyer's Kyle has Outdoor Time every 3 days, and `careOwn` arrives with `every`. |
| D1 #7 Leaflitter old release drops sitter `away`; this build's `norm` would drop the next new field | DATA | **Partly fixed** | The old release still drops it, as expected (`leaf-rt-r5.log` §3). This build's `SitterSheet.norm` keeps unknown keys (`r5-sitter-unknown.js`), and `room.json` / `buyers.json` keep them through save (`r5-leaf-extras.txt`). **But** the sheet's own Save Details and ✕ still drop them. That is new finding N2. |
| D1 #8 A backup through the old Leaflitter release loses the Buyer Book, room readings and Away Dates | DATA (can't fix here) | **Unchanged** | As expected (`leaf-rt-r5.log` §3). D1 suggested a release-notes line. None was added: apps/isopod/store/listing.md What's New is unchanged. Owner's call. |
| D1 #9 Siphon's own Full Log CSV imports back as notes | CONFUSING | **Changed on purpose** | The import still brings the other types back as notes (`siphon-csv.log`, the same as D1). Check And Import now says so and points to Full Backup (app.js:2877 `si_fulllog`). test2505 passes. |
| D1 #10 The old Siphon release lists Room Equipment / Shopping items as supplies | POLISH | **Unchanged, harmless** | `siphon-rt.log` §2: every field is kept, and the Shopping List and Room Equipment read the same after the old release's + tap. |
| D1 #11 Hand Over leaves out the Yearly Checkup | POLISH | **Fixed** | `cork-rt-r5.log` §3: the hand-over fields include `checkup`. |
| D2 L0 A Leaflitter restore cuts bin names to 200 characters | DATA, blocker | **Fixed** | `repro-long-name-restore.txt` and `r5-long-name.txt`: Edit Bin's Name has maxlength 200. A second name equal in its first 200 characters is refused ("There Is Already A Bin Named …"). A phone that already holds two 245-character names keeps both whole through Backup → Restore, with 2 of 2 entries on their bins. |
| D2 C1 Corkbark: saving the Pet Sitter Sheet's dates doesn't redraw Today or reschedule reminders | BROKEN, blocker | **Fixed** | `repro-sitter-stale-today.txt`: Today shows Away at once. The scheduled reminders equal the plan (May 14, 15, 16), and ending the trip shows Late at once. **Repro changed:** since edc5657 (AGENTS.md: a new animal is first due one schedule after the day it was added) the repro's Bo was no longer late, so the repro back-dates Bo's `added`. Checked fair: the updated repro still shows STALE on 17b4bc7. Fuzz counter C1: 0 hits. |
| D2 S1 Deleting the Loss that closed a Health case leaves it "Lost" | DATA | **Fixed** | `repro-health-lost-delete.txt`: "Health Case Open Again", the case is open, 1 open case. Seed 31002 now runs its 300 steps. Fuzz counter S1: 0 hits. test2503 passes. |
| D2 L1 A colony named `__proto__` breaks the widget | BROKEN | **Fixed** | `repro-proto-bin.txt`: "errors: none". |
| D2 C2 Corkbark "Tap Again" stays after the delete was disarmed | CONFUSING | **Fixed** | `repro-stale-tap-again.txt`: after the other sheet the row reads "✕" again, and nothing is armed. Fuzz counter C2: 0 hits. |
| D2 L2 Buyer Reports DOA on a trade isn't checked | CONFUSING | **Changed on purpose** | `probe-trade-range.txt`: the toast now says "$18 Refund Counts As Spent In Money: No Price Was Logged", which matches AGENTS.md:273 ("a DOA refund on a sale with no price is kept and the toast says it counts as Spent"). The dead number is still not checked when there's no How Many (7 dead accepted), as D2 described. |
| D2 L3 "Count Now 25" for a bin counted "20-30" after a Sale / Trade with no How Many | POLISH | **Partly fixed** | The toast no longer says Count Now (AGENTS.md:273). The bin still changes from "20-30" to 25, and D2's "the range is kept in countNote" was wrong: it isn't, on 17b4bc7 either. That is new finding N3. |
| D2 L4 Pet Sitter Sheet ‹ Back / Next › do nothing at the ends | POLISH | **Fixed** | The buttons are disabled at the first and last page (sitter.js:603). The fuzz counter, changed to count only an *enabled* end button, had 0 hits. |
| D2 L5 A What Was Fed chip is out of step with its box after a redraw | POLISH | **Fixed** | isopod-room-card.js:2136 marks the chips from the box. Fuzz counter L5: 0 hits. |
| D2 S2 Spreadsheet import Undo leaves `fat.waterParams` | POLISH | **Fixed** | `probe-import-undo.txt` lists no tank field that differs after Undo. No fuzz run printed the D2 "fat.waterParams" note. test2504 passes. |

**Note A (not a finding):** a `careOwn` item saved by the Dec 25 test builds before this fix has no `every`. It gets one only when it is next saved through this build's Edit Animal. Until then, the previous release's Edit Animal can still drop its interval. This only affects test builds: 8546da2 has no `careOwn` at all.

## New findings, worst first

### N1. DATA (blocker under the owner's rule): Leaflitter: a new bin from a Split can be named after another species, and then that species is split into it
- **Repro:** `REPO=<checkout> node repro/d2/leaflitter/r5-split-new-species-name2.js`. Output: `out/repro-runs/r5-split-new-species-name2.txt`, and `…-at-17b4bc7.txt`, which shows the same on 17b4bc7.
- **Found by** the fuzzer at seed 52006, shrunk to 2 steps (`out/fuzz/leaflitter-shrink-52006.txt`):
  1. Money → Purchase "Kim": this makes a bin "Kim" with no guide species.
  2. Log Something → Split → Into: New Bin, named "Zebra", 20.
  
  The step is accepted ("✅ Split 20 From Kim Into Zebra (New Bin)"), although Keep Lines Pure refuses Kim → Zebra ("Kim Can't Go Into Zebra").
- **Steps:**
  1. Add Species "Kim" (any name the guide doesn't know), 40.
  2. On Kim: Log Something → Split, Into ➕ New Bin, name "Zebra", How Many 10 → "✅ Split 10 From Kim Into Zebra (New Bin)". The new bin "Zebra" has no guide and holds Kim's animals.
  3. Add Species "Zebra #2", 25 → "Care card and targets from the guide (Zebra)".
  4. On Zebra #2: Split 5 Into "Zebra" → "✅ Split 5 From Zebra #2 Into Zebra".
- **Expected:** step 2 or step 4 is refused, as any other cross-species split is ("⚠️ Lines Stay Separate: …").
- **Actual:** step 4 puts real Zebras (Armadillidium maculatum) into the bin of Kim's animals. The reverse split (Zebra → Zebra #2) is allowed too.
- **When the source has a guide, it holds:** with "Dairy Cow" as the source, the new bin "Zebra" gets the Dairy Cow guide, and step 4 is refused. Only a source with no guide leaks. Still, a Dairy Cow bin named "Zebra" is misleading in itself.
- **Where:**
  - cards/isopod-room-card.js:407-411 (`_split`, new-bin branch): the new name is checked only for two names and for being taken. It is never compared with the source (no `_lineCmp` / `_whatCheck` on `target`).
  - :322-326 (`_lineCmp`): with a guide on one side only and no scientific name on the other, it falls back to `a.sp === b.sp`. That compares the bins' names ("zebra" = "zebra").
- **Possible fix:** refuse a new-bin name that `_whatCheck`-style matching gives another species, morph or line. Or let a bin made by a Split carry its source's species identity (for example `parent`'s guide, or a flag), so the name is never used to judge it.
- The fuzzer now counts the new-bin naming as `R5-split-new-bin-named-apart` (5 hits). I also added a "stock" oracle that follows each bin's species through Splits. It never fired, because the mixing step needs this exact order; the targeted repro shows it.

### N2. DATA (future fields; not a blocker): the Pet Sitter Sheet's own Save drops keys this build doesn't know (all three apps, shared code)
- **Repro:** `REPO=<checkout> node repro/r5-sitter-unknown-ui.js` (`out/r5-sitter-unknown-ui.txt`, Leaflitter).
- **Steps:**
  1. `sitter.json` holds a key from a later build (`zFuture`). This build loads it and keeps it (`norm` → `extras`).
  2. Pet Sitter Sheet: type a note, Save Details (or ✕ after an edit).
- **Expected:** `zFuture` is kept. This is D1 #7's point: a later build's sitter field must survive this build's save.
- **Actual:** the saved `sitter.json` has no `zFuture`.
- **Where:**
  - app/www/sitter.js:512 `read(st)`: builds the record from the form fields alone, with `itemNotes`, `trip` and `away` carried over, but none of `st.saved`'s extras.
  - :520 `save` passes that record to `host.save`.
  
  `norm`'s `extras` (:159, :178) only helps on load and restore.
- **Possible fix:** `read` starts from `st.saved`'s extras (`{ ...extras(st.saved, known), ... }`).
- **Scope:** checked in Leaflitter. Corkbark and Siphon use the same `read`, so they are expected to behave the same. Nothing is lost today: no such field exists yet.

### N3. CONFUSING: Leaflitter: a Sale, Trade or Loss with no How Many turns a "20-30" count into 25 (the rest of D2 L3)
- **Repro:** `REPO=<checkout> node repro/d2/leaflitter/r5-trade-range-tile.js` (`out/repro-runs/r5-trade-range-tile.txt`; the output shows 17b4bc7 first, then b9e0733).
- **Steps:**
  1. Add Species "Dairy Cow", count "20-30".
  2. Money → Sale: Traded, from Dairy Cow, How Many blank. Save.
- **Expected:** nothing left the bin, so it still reads 20-30. The toast is right now: no Count Now.
- **Actual:**
  - The bin's page shows "Count 25".
  - The record has `count: 25` with no `countNote` (`countBase.text` is "").
  - "20-30" survives only in the Added entry ("~20-30").
- **Where:**
  - app/www/isopodlogic.js:168: the first baseline drops a range's text (`text: c.n == null ? c.text : ""`).
  - :186: writes the number back as the count, even though `step` (:74) changed nothing for an entry with no How Many.
- **Same on 17b4bc7**, so not a regression. D2 thought the range was kept in `countNote`. It isn't.

## Fuzz runs (D2's three fuzzers)

The repro copies are under repro/d2/. Each batch is one process of 6 sessions × 300 steps, each well under 20 minutes. Run with `REPO=<checkout> sh repro/run-fuzz.sh siphon|corkbark|leaflitter`. `node repro/sum-fuzz.js [folder]` adds the outputs up.

| App | D2's seeds | Fresh seeds | Steps | Stops | Known counters (C1, C2, S1, L4, L5) |
|---|---|---|---|---|---|
| Siphon (round 2, Supplies fixed) | 31000-31011, 32000-32011, 33000-33011 | 64000-64011 | 14,400 (bottle 436 and supply 415 steps done) | none | 0 |
| Siphon (round 1, no supply steps) | the same 36 | 61000-61011, 62000-62011, 63000-63011 | 21,600 | none | 0 |
| Corkbark | 41000-41011, 42000-42011, 43000-43011 | 71000-71011, 72000-72011, 73000-73011 | 21,720 (with 71004 run again) | 1, a harness stop (below) | 0 |
| Leaflitter | 51000-51011 … 54000-54011 | 81000-81011, 82000-82011, 83000-83011 | 25,200 | 4 in the first pass: N1 twice (52005, 52006) and 2 harness stops. A re-run of those batches with the harness fixed was clean, apart from counting N1 | 0 (plus N1's own counter: 5) |

**Invariants checked after every step:** D2's own:
- no thrown errors;
- every tap answered;
- memory = storage;
- no negative or NaN counts;
- Money totals = entries;
- bottle mL Left = start − manual − automatic doses;
- export → import, restart and Undo Restore identical;
- Splits move exactly their number and never across lines;
- `zKeep` never dropped.

**Every one held** in all three apps for every step run, apart from N1.

**Covered on D2's seeds:** S1 (31002), L1 (52002) and L0 (54009) now run past the step where D2 stopped.

**Harness changes for b9e0733** (each one is a change in the app on purpose, or a false stop; none hides an app bug):
- **Siphon:** since 0cc597f (D8 #5), Supplies sit behind the Tanks filter row's Supplies chip, and an empty Supplies has only "➕ Add A Supply" (`data-onbfix="supply"`). D2's harness looked for `#supadd` on the Tanks page, so in round 1 every `supply` and `bottle` step was skipped: 626 and 676 tries. Round 1 is kept in `out/fuzz/siphon-round1-no-supplies/` for the rest of the actions. Round 2 taps the chip, uses the empty-state button, and goes back to All tanks in `home()`. That restores bottle and manual-dose coverage, and so the mL Left check on manual doses.
- **Corkbark 71004:** "tap gpt showed nothing". On the Growth tab, a weight chart with one weighing is only the hint "Weigh again to see a chart" inside the tappable chart box. jsdom also has no layout, so a chart tap always picks the last point. This is not a silent button. The fuzzer now treats `gpt` taps as answered, and 71004 runs its 300 steps clean (`out/fuzz/corkbark-71004-rerun.txt`). The batches from 72006 on ran with this rule.
- **Leaflitter:**
  - 52002 stopped on a tap on the Cull sheet's "Sold" radio, which was already picked. The fuzzer knew `aria-pressed` but not `aria-checked`.
  - 54010 stopped on an Undo Restore that brought back the phone's own older Split entries, which the fuzzer read as new Splits. `out/r5-leaf-undo-restore.txt` shows that the counts and entries after Undo are exactly as before the Restore. The fuzzer now checks only Splits it hasn't seen before.
  - L4's counter now counts only an enabled end button.
  - Batches 52000, 52006 and 54006 were run again with these changes (`*-rerun.txt`). Their first-pass outputs were overwritten by the re-run. The first-pass summary lines are in `out/fuzz-cl-progress.txt` and the stopping traces in `out/fuzz/leaflitter/fail-*.json`.

## Repo tests run directly (all pass)

- test2500-2505, 2550-2555, 2650, 2700-2704, 2750-2753.
- test2651 (Corkbark rig) was not run: it runs configure.js, which writes into the checkout.

## What I couldn't check

- **Playwright and Chromium** are not installed. Nothing in part A needed a real browser, but the fuzzers run in jsdom: no layout, no canvas. Chart taps, share images, PDFs and labels were not drawn. As in D2, the Android and iOS reminder delivery is read from the plan the app hands the phone (`window.__reminders`), not run.
- **The dashboard's HA YAML scripts** are not in the repo, as in D1.
- **`npm test`:** not run by part A.

## Files

- Report: /root/w/r5A/report.md.
- Repros: /root/w/r5A/repro/:
  - d1/ (D1's scripts; `*-r5.js` changed copies);
  - d2/ (D2's fuzzers and repros, R5 changes marked "R5");
  - r5-*.js (new checks);
  - run-fuzz.sh, sum-fuzz.js.
- Outputs: /root/w/r5A/out/.
- Older builds were checked out at repro/old (8546da2) and d17 (17b4bc7), then removed again. To run them again:
  - `REPO=<checkout> sh repro/d1/run-all.sh` checks out repro/old for the D1 scripts.
  - The `-r5` copies `leaf-rt-r5.js` and `cork-rt-r5.js` need the same `OLD=<8546da2 checkout>`, or repro/old in place.
  - The "at 17b4bc7" comparisons are the same scripts with `REPO=<17b4bc7 checkout>`.

Release blockers: N1 (Leaflitter: a Split Into A New Bin named after another species lets that species be split into it; cards/isopod-room-card.js:407-411, :322-326)
