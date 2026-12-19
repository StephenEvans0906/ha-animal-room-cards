# R7 step 2: count stress tester synced through the real sync.js

Code under test: `a checkout of counts-from-log at bcb6573` at bcb6573 (detached, read only). Tester: `reports/2026-12-18-R7/tester/lib12.js` (simulation + oracle),
`run12.js` (generator, shrinker, runner), `dbg12.js` (step tracer), `probe12.js` (R6 blocker 2), copied from the R6
`lib11.js` / `run11.js` / `dbg11.js` / `probe11.js`, so `diff lib11.js lib12.js` and `diff run11.js run12.js` show every
change. Batch: `reports/2026-12-18-R7/tester/batch16.sh` (batch15.sh's env, seeds and steps; outputs `r16_<name>.txt`, times in
`r16_times.txt`). Extra: `stats12.js` (what the new parts exercised), `probe12b.js` (R6's probe11b on lib12).
`a checkout of counts-from-log at bcb6573`, `/root/w/h`, `/root/w/h5`, `/root/w/h6` and git were not touched. For one comparison, ae2d884's
`fishlogic.js`, `sync.js` and `store.js` were copied with `git show` into `reports/2026-12-18-R7/tester/repoae/`. The R6 report that was in
this folder is now `report_r6_copy.md`.

All quotes are from AGENTS.md at bcb6573.

## 1. What changed in the tester

### 1.1 The sync goes through sync.js (lib12.js `fork`, `syncOnce`, `merge`)
R6's tester merged the two devices itself (newest tank record, logs by id, gone/goneAt joined by hand). It now runs what
the app runs, with no home-made merge:
- **Fork:** both sides hold the same lists, as right after a sync, so the last sync's base is `SY.baseOf(lists)` (what
  runSync stores: `baseOf(store.lists)` after a sync that left nothing different). `sides[0]` is the phone, `sides[1]`
  Home Assistant.
- **One sync (`syncOnce`) = runSync without its I/O:** Home Assistant's records cleaned with `SY.cleanHA`, then
  `SY.planSync({phone, ha, base, now, skipIds, uncleaned})`; `haOps` applied to Home Assistant as `applyHA` does (adds and
  updates in order, then removes), `phoneOps` to the phone as `Store.applyOps` does; the base becomes `baseOf(phone)` when
  `SY.differences` finds nothing left (a leftover is flagged `sync-left`; never seen). Deletion markers now come from the
  real `fish_log_remove` records, so R6's `delIds` is gone.
- **After the sync, as app.js `haSync` / `recountAfterSync`:** `rowsBefore = rowsNow()` of the phone before the sync;
  when the plan changed anything, `FL.fishRecount(phone, rowsBefore)`; if it changed numbers, the follow-up sync (and its
  own recount, which starts no other). If that last recount still changed something, one more plain sync stands for "the
  next sync" (counted as `third`; it never happened). Finally the two sides must hold the same records (`sync-apart`
  otherwise; never seen) and the tester goes on with the phone's lists.
- The oracle is unchanged by this and stays independent of the code: a row's number is still its harness start plus every
  entry either side kept (union of both sides' entries, minus deletes; an entry edited on one side takes that edit).

What it exercised (`stats12.js`, `stats_syncL.txt`): syncL (300 seeds) ran 3,349 syncs through planSync, 985 records
changed on both sides (conflicts), 687 merges where `fish_recount` recounted something, no leftover, no third sync.

### 1.2 Oracle updates for the rule changes
- **Text rows don't refuse** (`judge`, the Edit Entry check). "A row showing text has no number to refuse by: a Sale,
  Loss or Move dated on or after the day the text began is saved and the text stays (dated before it, the number then
  still counts)." R6 skipped every judgment while a row showed text. Now: text shown and the date on or after the day the
  text began (`textDay`: `base.textAt` as a date, in the zone dates are written in) → it must be saved (new checks
  `refused-text`, `edit-refused-text`) and the text must stay (existing `text-lost` check); dated before that day → judged
  by the number then, as for any row (newly checked). For Edit Entry, "text shown" is worked out without the edited entry
  (as the code does). Exercised: leg2 234 text-row Loss/Sale/Move on or after the text day (10 of them the number would
  have refused) and 41 before it; syncL 104 and 18. None failed.
- **Old no-name Added** (`effHid`, `specRow`, generator). "an old entry with no animal named was counted on the only row
  of a one-row tank (except an Added, which made a row)". The oracle counts an old no-name Added on no row (on the entry's
  current type, as R5/R6 do for the voice rule); a no-name entry moved by Edit Entry to a one-row tank counts on its row,
  except an Added (then the edit must be refused: no name to start a row with; check `edit-noname-accepted`). The
  generator's hidden old number no longer adds a no-name Added to the only row (the row it "made" is not modelled: taken
  as removed by hand in an older build). Draws are unchanged, so seeds are R6's scenarios apart from that number. The
  `~nonameadded?` label is gone with the gap it marked.
- **Edit Entry matches a new animal by name** (`eentry` what/tank). Brief: "Edit Entry giving an old voice entry an animal
  the tank doesn't have is refused, as for any entry"; AGENTS.md: "a row is started only when the edit gives it a new
  animal or tank". The edited entry is matched with no voice source, so the voice rule's one-row fallback ("on a one-row
  tank, that row") no longer applies to an edit: a Loss/Sale/Birth to an animal the tank doesn't have must be refused
  (`edit-to-missing-row-accepted`); an Added/Count starts its row.
- **joinGone joins livestock rows.** "When a tank was changed on both sides, the sync keeps the newer record joined with
  the other side's livestock knowledge (sync.js `joinGone`: both sides' `gone` / `goneAt`; a row the winner has without a
  base gets the other side's base, so the recount after the sync counts it again; a text count typed there after the
  winner's stays)." Nothing to model in the oracle: it already expects every kept entry to count, which is what this
  gives. Typing text while apart is not generated (between syncs each side only logs, deletes, edits entries and types
  numbers in Edit Tank, as in R6), so the text half of the join is covered by test38 only, not by the tester.
- **A made row given text stays.** Brief: "A row an entry made, given text in Edit Tank, stays when its last entry goes".
  The tester already expected this (R5/R6 `row-missing`). AGENTS.md is silent, even contrary: it still says only "A row
  an entry made (`base.made`) starts at 0 and goes when its last entry is deleted or moved." The code now keeps it
  (`!base.text` at fishlogic.js:407, :868, :993). AGENTS.md should add the exception.

No check was removed or loosened. Added: `refused-text`, `edit-refused-text`, `sync-left`, `sync-apart`,
`recount-failed`, and judging text rows before their text day.

### 1.3 Tester mistake fixed
Edit Tank ops matched the row by the generated name exactly (`x.name === a.what`) while the harness found the row
ignoring case (`hrow`), so on a row named "neon" an Edit Tank of "Neon" changed nothing in the code but the harness
recorded it (leg2_text 2071, `text-lost`). The four Edit Tank ops (count, rename, text, remove) and the hand Count now use
the row's own name. Re-running all 10 runs after the fix gave the same counts and the same failures (first runs kept in
`r16_first/`).

## 2. probe12 (R6 blocker 2 through the real sync)
`cd reports/2026-12-18-R7/tester && REPO=a checkout of counts-from-log at bcb6573 node probe12.js after`: Neon 10 (old Count 5 "from 2", old Added 5); apart, HA
deletes the old Added (the row's first touch there; Neon 5 on HA); the phone logs Cherry Shrimp on the same tank (its
newer tank record wins); sync.
- **bcb6573: Neon 5**, "Recounted Tank A", base `{n: 2, own: [old-1, old-2]}`, no failure. **Fixed.**
- ae2d884 (same probe, `REPO=reports/2026-12-18-R7/tester/repoae`): Neon 10, "Nothing To Recount", flagged `count` (code 10, oracle 5), so
  the new tester does see the blocker through the real sync.
- R6's random repro 7167 (syncL): fails on ae2d884 with run12 (`edit-refused-but-enough`), clean on bcb6573.
- `probe12b.js` (R6's H: old "lots" row with a negative start before its first Count): unchanged (Loss 7 refused "Only 5
  Neon", rule 8); the brief now accepts it (item 7, negative-start edges).

## 3. Clean seeds, all 10 runs (same env, seeds and steps as batch14/15)

| run | env / seeds | R2 (r11, acabbcd) | R6 (r15, ae2d884, run11) | R7 (r16, bcb6573, run12) |
|---|---|---|---|---|
| base1 | Phoenix, 300 from 1000 | 300/300 | 300/300 | 300/300 |
| tokyo | DASH, Tokyo, 300 from 5000 | 300/300 | 300/300 | 300/300 |
| base2 | 150 from 9000 | 150/150 | 150/150 | 150/150 |
| leg1 | LEGACY=1, 300 from 6000 | 300/300 | 300/300 | 300/300 |
| rmrow | 300 from 4000 | 300/300 | 300/300 | 300/300 |
| sync | SYNC, 400 from 3000 | 398/400 | 398/400 | 398/400 (same 3177, 3390: E) |
| **leg2** | LEGACY=2, 400 from 2000 | 400/400 | 388/400 | **398/400** (2108, 2312: C) |
| **syncL** | SYNC LEGACY=2, 300 from 7000 | 299/300 | 285/300 | **293/300** (5 C, 2 E) |
| **full** | rename+rmrow, no SKIPDEAD, 200 from 8000 | 74/200 | 200/200 | **200/200** |
| **rmrow_dead** | rmrow, no SKIPDEAD, 150 from 8500 | 87/150 | 150/150 | **150/150** |

leg2/syncL old data differs from R2's (R5 rewrote it; R6 added no-name entries; R7 changed the no-name Added's hidden
number), so those columns are not the same scenarios. Times 34-172 s (sync runs went from ~85 s to ~170 s with the real
sync), at most 2 at a time. Extra text runs (text:1 in the mix): `r16x_base_text.txt` 200/200, `r16x_leg2_text.txt`
(NONAMEADDED=0) 200/200 (R6: 198/200, 199/200): R6's F (a made row typed "lots" going when its last entry goes) is gone.

Gone since R6: G (the sync loses a delete; R6 blocker 2) and I (no-name Added; 10 leg2 + 7 syncL seeds).

## 4. Remaining failure kinds

Repros: `cd reports/2026-12-18-R7/tester && REPO=a checkout of counts-from-log at bcb6573 <env> node run12.js 1 300 <seed>`; trace with `node dbg12.js <seed>`
(same env). `M0="log:10,move:2,etank:2,rename:0,rmrow:0,del:3,eentry:3"`.

### C. Accepted (brief item 2): the one-row tank judged at first touch
leg2 2108, 2312; syncL 7131, 7183, 7193, 7194, 7281 (the same seeds as R6). Kinds `count~onerow?`,
`accepted-not-enough~onerow?`, `refused-but-enough~onerow?`. An old voice entry the voice rule doesn't match, or an old
no-name entry, on a tank that had one row when logged; another row joins before the old row is first touched, so the code
(`rowOf`, fishlogic.js:571 / :578, read at first touch) counts it on no row. 7194: a Loss 1 of Guppy dated 23 days back is
refused "Only 0 Guppy" (by the rule as logged: 5).
Repro: `cd reports/2026-12-18-R7/tester && REPO=a checkout of counts-from-log at bcb6573 SYNC=1 SKIPDEAD=1 LEGACY=2 MIX="$M0" node run12.js 1 300 7194`
(leg2: `cd reports/2026-12-18-R7/tester && REPO=a checkout of counts-from-log at bcb6573 SKIPDEAD=1 LEGACY=2 MIX="$M0" TZ=America/Phoenix node run12.js 1 300 2108`)

### E. Tester limit (accepted): one entry edited on both sides before a sync
sync 3177, 3390; syncL 7272, 7209 (`entry-changed`; 7272 also `count`). The sync rightly keeps the newer record whole;
the harness keeps both edits. 7272's `count` (code 11, oracle 1) comes from that: the same steps with only the phone's
edit, or with no sync, are clean.
Repro: `cd reports/2026-12-18-R7/tester && REPO=a checkout of counts-from-log at bcb6573 SYNC=1 SKIPDEAD=1 MIX="$M0" TZ=America/Phoenix node run12.js 1 300 3177`

**No real app problem found.** Not seen in any run: the accepted renamed-row limit, the accepted "deleting the old Count
on a row with start number and kept difference", the backdated-Count note.

## 5. Where AGENTS.md is silent
- A made row given text in Edit Tank: AGENTS.md still says such a row "goes when its last entry is deleted or moved"; the
  code (and the brief) keep it. A wording gap, not a code problem.
- "except an Added, which made a row": what became of that made row is not said; the tester takes it as gone and the
  entry as counting on no row (the code's reading).
- Text typed in Edit Tank: R5/R6's reading (no known number until a Count) is kept, so a Loss dated before the typed text
  began on such a row is not judged ("the number then still counts" would allow a check there). Text typing is weight 0
  in the 10 runs; this only affects the extra text runs.

## Files
- `reports/2026-12-18-R7/tester/lib12.js`, `run12.js`, `dbg12.js`, `probe12.js`, `probe12b.js`, `stats12.js`, `batch16.sh`
- `reports/2026-12-18-R7/tester/r16_{base1,tokyo,base2,leg1,rmrow,sync,leg2,syncL,full,rmrow_dead}.txt`, `r16_times.txt`,
  `r16x_base_text.txt`, `r16x_leg2_text.txt`, `stats_leg2.txt`, `stats_syncL.txt`
- `reports/2026-12-18-R7/tester/r16_first/`: the same runs before the Edit Tank name fix (same counts)
- `reports/2026-12-18-R7/tester/repoae/`: ae2d884's fishlogic.js / sync.js / store.js (git show), for the probe12 comparison
