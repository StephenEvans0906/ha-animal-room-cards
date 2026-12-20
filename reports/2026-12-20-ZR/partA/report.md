Report for ZR part A
Commit tested: 3d9f91f

Scope (part A): (1) every BLOCKER and DATA finding of Z1 and Z2 (Z1 blockers 1-2; Z2 K1-K6 and K9); (3) the Z2 logic and
screen fuzzers with fresh seeds; (4) the new behaviour, tried once through the real screens: a countless Loss given a count,
an Added edited into a Note and deleted, Delete and Undo of a Move with a failed or cut-off save. K7 and K8 are accepted and
not re-reported. Everything ran in the app shell in jsdom (local mode, no Home Assistant), as in Z2.

## Release blockers

1. **DATA (new to this campaign, but also on 6c8ebce): a Move can put "Guppy" next to "Guppies"; renaming the older row
   in Edit Tank then gives both rows the same row id, and the other row's animals count on no row.** 3 ordinary steps,
   ✅ each time. Finding 1 below. My call for blocker: the app forces the rename (Edit Tank refuses every save until one
   of the two rows is renamed), and the natural rename breaks the other row. Yours to confirm.

Everything Z1 and Z2 listed as a blocker (Z1 #1, Z1 #2, K1, K2, K5) is FIXED.

## Z1 and Z2 findings re-checked

| Finding | Status | Evidence |
|---|---|---|
| Z1 #1 DATA: a countless Loss given a count in Edit Entry isn't counted | **FIXED** | `edit-countless-loss.js` PASS: "Neon Tetra Now 10", row 10, `fish_recount` changes nothing (out/edit-countless-loss.txt). Also tried with a Sale and an over-large count (below) |
| Z1 #2 BROKEN: every Search keystroke formats the whole log | **FIXED** (re-run only; part C owns speed) | `search-keystroke-cost.js` PASS: slowest keystroke 125 ms at 50 tanks / 20,000 entries (was 3 s); 52 ms at 5,000 entries (was 0.75 s) (out/search-keystroke-cost.txt) |
| K1 DATA: a new tank's starting livestock logged on an older tank | **FIXED** | `repro-addtank-wrongtank.js`: Old QT keeps Guppy 3, the new QT (id qt-2) gets Neon 5, Amano 10; `fish_tank_update` add returns the id (also checked in the logic fuzzer every add) |
| K2 DATA: deleting an entry whose type was changed removes or changes a row | **FIXED** | `repro-note-delete-row.js`: Amano 2 after the delete; `repro-note-delete-count.js`: Neon 12 |
| K3 DATA (rare): a removed row's entry edited onto the new row is claimed but not counted | **FIXED** for the repro (neon 18). The same family in a renamed row is still wrong: finding 2 | out/repro-gone-edit-count.txt |
| K4 DATA (rare): a floating Count claimed by a near-named NEW row | **FIXED** (both the Added and the Move variant: D has no Guppy after the delete, Q has 6). A RENAMED row still claims it: finding 3 | out/repro-floating-count*.txt |
| K5 DATA: Added → Note → Added leaves the animals off the tank | **FIXED** (→ Added and → Count both bring Otocinclus 5 back) | out/repro-type-back*.txt |
| K6 DATA: Delete / Undo of a Move is two saves | **FIXED**: the card sends `fish_log_remove {pair: true}`, one save (cards/animal-room-cards.js:1712, app/www/fishlogic.js:408-421) | see below |
| K9 POLISH: a new tank's starting entries share one ts | **FIXED** | logic: three Added in the same ms get ts …000, …001, …002; screens: the same through Add Tank (out/replay-logic-min.txt, out/k9-screen.txt) |

K6 in detail. Z2's `repro-move-delete-kill.js` no longer tests anything in its `fail` / `undo-fail` modes: it breaks the
*second* `fish_log_remove` call, and there is only one now (all four modes print "RESULT: ok"). I replaced it with
`repro-move-pair-fail.js`, which breaks the one save at the file level instead: `Filesystem.writeFile` throws (storage full)
or never returns (the app is stopped there, then started again from the files), at each of the 8 writes of that save
(journal, log, deleted, tanks, each `.new` first, journal cleared), for Delete and for Undo: 32 runs plus 4 clean ones.
- Every run ends with both halves or neither, with matching counts (A 6 / B 4, or A 10 / no B), before and after a restart.
- A failed save says "⚠️ Couldn't Delete: Couldn't save on this phone: No space left on device" (or "Couldn't Undo"), and
  both halves are still there. A cut-off save is undone by the journal on the next start.
- A failure only when clearing the journal (the last write) still deletes the Move, which is right: it was saved.
- Dashboards with `use_scripts: true` (Home Assistant's YAML scripts) still delete the other half in a second call; AGENTS.md
  says so. Not tested here.

The fuzzers' old skip rules for K1-K5 are now switched off (they only apply with `KNOWN=1`), so a recurrence counts as a
failure. Over 206,000 logic steps and 11,700 screen steps none of K1-K6 came back.

## New findings (worst first)

### 1. DATA (release blocker, my call): plural twins from a Move share a row id after a rename
Repro: `REPO=<checkout> node repro/repro-guppy-rid.js` (out/repro-guppy-rid.txt). Found by the screen fuzzer (seed 12011,
step 179), then cut to 3 steps by hand. Same result on 6c8ebce (out/repro-guppy-rid-6c8ebce.txt), so not a regression.
1. Tank A with Guppies 5; tank B with Guppy 8.
2. Move 1 Guppy B → A. A now shows **Guppies 5 and Guppy 1**, two rows.
3. Edit Tank A. Any save is refused with "⚠️ "Guppy" is in the livestock list twice. Put them on one row." (even just a
   new tank name or count: modes `tankname`, `count`). Rename Guppies → Otocinclus and Save: "✅ Saved A".

- Expected: Otocinclus 5 and Guppy 1, each with its own row id.
- Actual: **both rows get row id `r-a-guppies`.** The Guppy row's own entries (id `r-a-guppy`) now belong to no row:
  - Log Loss Guppy 1 is refused: "⚠️ Only 0 Guppy On Fri, May 1: Check The Date", though Guppy shows 1.
  - The recount after a sync says "Brought Back Guppy 2 In A", which adds a second Guppy row.
- Renaming the Guppy row instead (mode `renameguppy`) works.
- Why: Edit Tank finds each row's saved fields by the name it had when the form opened, but takes the **first** row whose
  name equals it **or has the same name key** (`x.name === was || nameKey(x.name) === nameKey(was)`), so for "Guppy" it
  finds the Guppies row first and sends its `base` (cards/animal-room-cards.js:2379). `fish_tank_update` keeps a sent
  `base` for a row that wasn't renamed (app/www/fishlogic.js:358).
- How the twins appear: a Move's Added half matches the destination row by name only exactly or ignoring case
  (`fishLog` from fishlogic.js:849), with no Did You Mean, while Edit Tank and the Log form treat Guppy and Guppies as one
  (cards/animal-room-cards.js:2364). So after an ordinary Move, the tank can't be edited until one row is renamed.

### 2. DATA (rare path): an old entry of a renamed row, moved by Edit Entry onto the new row of its old name, counts on both rows
Repro: `REPO=<checkout> node repro/repro-edit-what-renamed.js` (out/repro-edit-what-renamed.txt). Found by the logic fuzzer
(seed 7012, step 826; shrunk to 26 steps in out/shrink-logic-7012.txt), then reproduced through the screens.
1. Tank P with Guppies 14. Log Birth Guppies 4 (18).
2. Edit Tank: rename the row Guppies → Endler.
3. Log Added "Guppies" 2: a new row, Guppies 2.
4. Edit Entry on the old Birth (it still reads "Guppies"): What → "Guppy". Save: "✅ Saved: … · Birth · Guppy · 4 · Guppies Now 6".

- Expected: Endler 14, Guppies 6.
- Actual: **Endler 18, Guppies 6**: the 4 births count on both rows, 4 animals that don't exist.
- The next save that recounts Endler fixes it without saying so. A Loss Endler 1 then shows Endler 13 (18 → 13 for one
  loss, toast "✅ Logged … Loss · Endler · 1"). The recount after a sync says "Recounted Endler In P: 18 → 14".
- On 6c8ebce the same steps gave Endler 18, Guppies 2 (the K3 symptom: counted on the old row only). The K3 fix made the
  new row count it, but the old row still does too.
- Why: `editOne` recounts the entry's old row (Endler) before the new one (app/www/fishlogic.js:965). The entry's row id is
  set, and its id taken out of the new row's `base.not`, only in the new row's own pass (:1002, :1004). So during Endler's
  recount, `rowOf` drops the Guppies row (its `base.not` still lists the entry, :609) and falls back to Endler's old names
  (`base.names` has "Guppies", :612): the entry is counted on Endler again.

### 3. DATA (rare path): K4 is fixed for new rows, but a renamed row still claims a Count that changed no row
Repro: `REPO=<checkout> node repro/repro-floating-count-rename.js` (out/repro-floating-count-rename.txt). Found by the logic
fuzzer (seed 7122, step 1636: a row renamed Betta → Amano claimed a floating "Count Amano 9" when a Move was deleted).
Same on 6c8ebce.
1. Tank D with Betta 5.
2. Log Birth "Guppies" 13: Did You Mean → No, "No Livestock Count Changed".
3. Edit Entry: that Birth → Count. Saved; still on no row.
4. Edit Tank: rename Betta → Guppies. "✅ Saved D", Guppies 5.
5. Log Loss Guppies 1.

- Expected: Guppies 4.
- Actual: **Guppies 12**: the Count of 13 that changed nothing is taken as this row's Count. The toast only says
  "✅ Logged … Loss · Guppies · 1".
- The number again depends on which save recounts: the rename showed 5; the next entry gives 12.
- Why: an entry with `fx {tank}` and no row changes no row, except a Count (app/www/fishlogic.js:620). A Count then matches
  any row by name (:621). The K4 fix adds such entries to `base.not` only for rows made by an entry or typed new
  (`newNot`, :754), not for a row renamed onto that name.

### 4. CONFUSING: the Undo on a toast from before Replace Everything is still offered, and acts seconds later
Probe: `REPO=<checkout> node repro/probe-stale-undo.js [undoimport]` (out/probe-stale-undo*.txt). Found by the screen fuzzer
(seed 14000, step 172: a Move vanished during an unrelated Add Tank). Same on 6c8ebce.
1. Export a backup. Move 4 Neon A → B: "✅ Moved 4 Neon To B" with Undo.
2. Within 20 s, Phone Data → Replace Everything with that backup. The Move's toast and its **Undo button stay up**.
3. Tap Undo.

- Nothing happens for about 4 s. Then: "⚠️ Couldn't find that entry to undo. Delete it from Recent instead."
  Recent doesn't have it either: the import removed it.
- With Undo Last Import tapped in those 4 s (mode `undoimport`), the Move comes back, and then the waiting Undo deletes
  it: "↩️ Undone: 2 entries · Tanks Put Back", during whatever the user is doing then.
- Code: `_undoQuiet` retries missing ids 6 × 700 ms (cards/shared.js:377-396). The app's toast is only replaced by another
  toast (app/www/app.js:113), and Replace Everything shows none.
- Suggest: drop the toast's Undo when the lists are replaced.

### 5. CONFUSING: Edit Entry Added → Note removes the row without saying so
From `tryonce.js` (b) steps 1-2:
- Tank N with Otocinclus 5. Edit Entry on its Added → Note: "✅ Saved: Fri, May 1 · N · Note · Otocinclus · 5".
- The Otocinclus row is gone from the tank, but the toast doesn't mention it.
- When the row stays, the toast does give the number ("· Neon Now 10", step 6).
- Z2 noted this under K5. It is unchanged.

### 6. POLISH: an Added made into a Note that a later Loss needs gets "Check The Date"
`tryonce.js` (b) step 9: Added Neon 10, Loss Neon 3, then Edit Entry on the Added → Note.
- The toast says "⚠️ Only 0 Neon On Fri, May 1 For The Later Loss Of 3: Check The Date".
- The refusal is right, but the date isn't the problem: the type change is.

## Item 4: the new behaviour, tried once through the screens (`tryonce.js`, out/tryonce.txt)

- **A Loss with no count, edited to give it a count: works.** Loss Neon (blank, "Count Not Changed") → Edit Entry How
  Many 2: "Neon Tetra Now 10" / "Neon Now 10".
  - The same for a Sale with no count (needs a price): How Many 3 → "Neon Now 7".
  - Editing that Loss to 20 is refused: "⚠️ Only 12 Neon On Fri, May 1: Check The Date".
  - Deleting the edited Loss gives "Neon Now 9".
  - A restart keeps every number.
  - Deletes have no Undo on their toast (button hidden), so there was nothing to undo.
- **An Added edited into a Note and then deleted: works.**
  - The Added that started the row → Note: the row goes (finding 5). Deleting the Note changes nothing.
  - On a row with other entries (Added 10 + Added 4 → Note: "Neon Now 10"), a later Loss 3 gives 7. Deleting the Note
    keeps 7.
  - Making the remaining Added into a Note is refused (finding 6).
- **Delete and Undo of a Move: both halves in one save; a failed save keeps both.** Done for every write of the save
  (`repro-move-pair-fail.js`, above). Clean.

## Item 3: fuzzers, fresh seeds

Changes to Z2's fuzzers (Z2's copies kept as `fuzz.z2.js`, `logicfuzz.z2.js`):
- The K1-K5 skip rules are off unless `KNOWN=1`.
- The logic fuzzer's Delete of a Move half sends `pair: true`, one save, as the card now does, and checks the result names
  the same other half as `FishLogic.movePartner`.
- The screen fuzzer accepts the app refusing to restore a backup of an empty phone ("That backup has nothing in it …
  Nothing changed.", seed 11006, a fuzzer expectation, not an app bug). Seed 11006 was then re-run for its full 300 steps:
  clean (out/batch-11006-rerun.txt).
- `selftest.js` still catches a wrong count, a lost entry, half a Move, a network call, a thrown error and an unhandled
  rejection on this build (out/selftest.txt; half a Move with SEED=6, out/selftest-6.txt, as seed 5 has no Move to damage now).

**Logic fuzzer: 206,464 steps** in 70 sessions of 3,000 (seeds 7001-7040 and 7101-7130), single process, 11 and 8 minutes.
Output: out/logic-7001.txt, out/logic-7101.txt.
- 2 stops. Seed 7012 is finding 2: shrunk to 26 steps, out/shrink-logic-7012.txt and out/logic-7012-min.json.
- Seed 7122 is finding 3. Its shrink didn't finish within the 18-minute limit (a 1,636-step history), so finding 3 was
  reproduced by hand through the screens instead. The state before and after the failing step is in out/dump-7122.txt.
- Z2's own shrunk plans (K2-K5, K9) all replay clean (out/replay-logic-min.txt).

**Screen fuzzer: 11,753 steps** in 41 sessions of up to 300: seeds 11000-11011, 12000-12011, 13000-13011, 14000-14003
(sh repro/bigrun-zr.sh, out/batch-*.txt).
- 3 stops: 11006 is the fuzzer expectation above, 12011 is finding 1, 14000 is finding 4.
- Neither 12011 nor 14000 was shrunk with the fuzzer's shrinker: a 180-step session takes about 25 s a replay, too long for
  the 20-minute limit. Both were cut by hand to the 3-step repros above instead.
- Their traces are in out/fail-12011.json and out/fail-14000.json (replay: `REPO=… node repro/fuzz.js replay out/fail-12011.json`).
- The state before and after step 179 of 12011 is in out/dump-12011-*.txt.
- Z2's shrunk screen traces (fail-2, 22, 26) replay clean.

Clean, over all of this, besides findings 1-4:
- No count went negative, NaN or fractional.
- Every row equaled the replay of its log, and both halves of every Move were there.
- Nothing was written to Home Assistant or sent anywhere.
- No thrown errors and no unhandled rejections. Every tap showed a toast or changed the screen.
- What the card shows equaled what was saved.
- Every export → Replace Everything round trip and every restart gave identical lists.
- The newer build's unknown fields survived every edit.

## Not checked, and how I estimated

- jsdom has no layout or canvas: nothing about screen size, scrolling or photos' real resizing. Clicks are untrusted, so the
  double-tap guards never fire; the fuzzer moves the clock past the 1.5 s guard.
- "App stopped inside a save" is simulated by a `writeFile` that never returns, then a new boot from the files. A real
  Android kill could land inside one file write. The store's `.new` copies cover that, and it is not tested here.
- Sync, a second device, the dashboard and Home Assistant's scripts are not in part A.

## Files (all under /root/w/zrA)

- repro/: Z1 and Z2 repros as copied, with only the default REPO path (`/root/w/zw2`) unchanged. Run each as
  `REPO=<checkout> NODE_PATH=<checkout>/node_modules TZ=America/Phoenix node repro/<file>.js`.
- New repros and probes:
  - repro-move-pair-fail.js, tryonce.js, k9-screen.js, replay-logic-min.js
  - repro-guppy-rid.js (finding 1), repro-edit-what-renamed.js (2), repro-floating-count-rename.js (3), probe-stale-undo.js (4)
  - dump-logic.js
- Updated fuzzers: fuzz.js, logicfuzz.js, bigrun-zr.sh.
- run/: the F walk and N1R search harness the Z1 repros load.
- out/: every output named above, and the same repros run on 6c8ebce (`*-6c8ebce.txt`).

Release blockers: 1 (finding 1: a Move's plural twin rows share a row id after a rename in Edit Tank; the other row's animals count on no row).
