# R8 step 2: count stress tester on d1af1ae

Code under test: `a checkout of counts-from-log at d1af1ae` at d1af1ae (detached, read only). Tester: `reports/2026-12-18-R8/tester/lib13.js` (simulation + oracle),
`run13.js` (generator, shrinker, runner), `dbg13.js` (step tracer), `stats13.js` (what the new parts exercised),
`probe13.js` (hand-made sync cases for a row removed or renamed while apart). They were copied from R7's `lib12.js` /
`run12.js` / `dbg12.js` / `stats12.js` (also in this folder), so `diff lib12.js lib13.js` shows every change.
Batch: `batch17.sh` (batch16.sh's env, seeds and steps; outputs `r17_<name>.txt`, times in `r17_times.txt`).
`a checkout of counts-from-log at d1af1ae`, `/root/w/h`, `/root/w/h5`, `/root/w/h6`, `/root/w/h7` and git were not touched. R7's report that was in
this folder is now `report_r7_copy.md`.

All quotes are from AGENTS.md at d1af1ae.

## 1. What changed in the tester

### 1.1 "lots" rows judged by place in the history (lib13.js `inText`, used by `judge` and the Edit Entry check)
AGENTS.md: "A row has no number to refuse by where it showed text: an entry placed in the history on or after the day the
text began and before the first Count logged after it (that Count's place in date order) is saved, whether logged, edited
or backdated, and the text stays until that Count; placed before the text began, or after that Count, the number there
counts."

R7's oracle asked "does the row show text now, and is the entry dated on or after the text day". The oracle now asks, for
the entry's place (date, then time logged): the row has text (`base.text`), the date is on or after the text day, and no
Count logged after the text began (ts > textAt) sits before that place in date order. Then the Loss / Sale / Move must be
saved (`refused-text`, `edit-refused-text`), even when the text no longer shows; otherwise it is judged by the number at that
place (`refused-but-enough`, `accepted-not-enough` and the edit forms), as for any row. For Edit Entry the entry is left
out while it is judged, as before (the code does the same: `o !== e`). Nothing else changed in judging; the "text stays"
check (`text-lost`) is unchanged.

Before the change, the R7 tester on d1af1ae gave leg2 385/400 (`pre_leg2.txt`; the brief says 385) and syncL 284/300
(`pre_syncL.txt`; the brief says 285). Every extra failure was a `~lots0?` / plain `accepted-not-enough` (or edit form)
on a text row, placed in the text period before the Count that ended it. All are gone with the new oracle.

What it exercised (`stats13_*.txt`; stats stop at a seed's first failure): leg2 447 Loss/Sale/Move judged in a text period,
206 of them placed before the Count that ended it (the new part), 28 that the number would have refused; 1000 judged by
number on a text row (before the text day or after its Count). syncL: 205 / 102 / 20 / 691.

### 1.2 Renames and removals while apart (lib13.js `fork`, `loadView`, `mergeViews`, `act`)
R7's sync runs had rename and remove at weight 0, and the tester refused both while the two devices were apart. Now:
- Each side has its own view of the harness rows (name, alive, former names). A rename or a removal in Edit Tank on one side
  shows only there until the sync; the other side still logs on the row under its old name.
- One rename or removal per row between two syncs (either side); a second one on the same row is skipped. Logging, Edit
  Tank counts, deletes and Edit Entry count/date/type stay as in R7. New rows are still not made while apart (not modelled).
- At the sync, the oracle applies AGENTS.md:
  - Rename: "rows are matched by id (a row without a base by the id it would get, so a rename made on either side is
    kept)... a rename made on the other side only stays": the row keeps the new name (whichever side won), with the old
    name kept as a former name.
  - Removal: "a removed row still in the tank is removed, unless an Added or a Count was logged on it after `goneAt` (then
    it stays, counted from the entries since alone)" and "A removed row comes back only for an Added or a Count logged
    after its removal": the row is gone; if the other side logged an Added or a Count on it after the removal, a new harness
    row of that name holds only the entries logged after the removal, starting from 0. Failures from this are tagged
    `~rmapart`.
- What it exercised (syncR, `stats13_syncR.txt`): 3,375 syncs, 983 conflicts, 481 rows renamed while apart, 491 removed
  while apart, 44 of them kept by an Added or Count logged after the removal. syncRL: 3,269 syncs, 1,030 conflicts, 493 renamed, 567 removed, 38 kept (and 122 / 31 text-period judgments).

### 1.3 joinGone by id, rows the losing side added
"rows are matched by id (a row without a base by the id it would get...)": nothing to model in the oracle; the tester's
rows are its own ids (hid), so a rename on either side keeps the row, which 1.2 now generates.
"a row the other side added that the winner doesn't know, didn't remove and whose name is free is added": the tester still
doesn't add rows while apart (1.2), so this half is not exercised by the stress runs; covered by test38/test71 and the R8
scripts only. Said plainly so it isn't read as tested here.

### 1.4 Labels only (no pass/fail change)
- `~onerow?` now also marks a tank that has one row because a row was removed, with an old no-name or unmatched voice
  entry logged when it had two (the code reads "one-row tank" at a later recount).
- `~samename?` marks a row whose former name is another live row's name (see kind S).
- `run13.js describe` prints [phone]/[HA] only between "start apart" and "sync" (a step kept a stale side label after
  shrinking). leg2, full, rmrow_dead, syncL and sync were run before these two label changes; their counts can't change.

No check was removed or loosened.

## 2. Clean seeds

| run | env / seeds | R2 (r11, acabbcd) | R7 (r16, bcb6573, run12) | **R8 (r17, d1af1ae, run13)** |
|---|---|---|---|---|
| base1 | Phoenix, 300 from 1000 | 300/300 | 300/300 | **300/300** |
| tokyo | DASH, Tokyo, 300 from 5000 | 300/300 | 300/300 | **300/300** |
| base2 | 150 from 9000 | 150/150 | 150/150 | **150/150** |
| leg1 | LEGACY=1, 300 from 6000 | 300/300 | 300/300 | **300/300** |
| rmrow | 300 from 4000 | 300/300 | 300/300 | **300/300** |
| sync | SYNC, 400 from 3000 | 398/400 | 398/400 | **398/400** (same 3177, 3390: E) |
| leg2 | LEGACY=2, 400 from 2000 | 400/400 | 398/400 | **398/400** (same 2108, 2312: C) |
| syncL | SYNC LEGACY=2, 300 from 7000 | 299/300 | 293/300 | **294/300** (5 C, 1 E) |
| full | rename+rmrow, no SKIPDEAD, 200 from 8000 | 74/200 | 200/200 | **200/200** |
| rmrow_dead | rmrow, no SKIPDEAD, 150 from 8500 | 87/150 | 150/150 | **150/150** |
| syncR (new) | SYNC, Phoenix, 300 from 3000, rename:1 rmrow:1 | – | – | **287/300** (12 K1, 1 K2) |
| syncRL (new) | SYNC LEGACY=2, 300 from 7000, rename:1 rmrow:1 | – | – | **278/300** (11 K1, 3 K2, 1 K3, 1 K4, 4 C, 1 S, 1 E) |

The R7 tester on d1af1ae (before 1.1): leg2 385/400, syncL 284/300. syncL R7 → R8: 7209 (E in R7) is clean now; the other
six are R7's seeds. leg2/syncL old data differs from R2's (R5–R7 changed it), so the R2 column is not the same scenarios.

syncR / syncRL mix: `MR="log:10,move:2,etank:2,rename:1,rmrow:1,del:3,eentry:3"`, i.e. sync's / syncL's mix (`M0`) with
rename:1 and rmrow:1 (the same mix as full). syncR = sync's env (SYNC=1 SKIPDEAD=1 TZ=America/Phoenix, seeds 3000–3299),
syncRL = syncL's env (SYNC=1 SKIPDEAD=1 LEGACY=2, seeds 7000–7299). Times 34–235 s, at most 2 runs at once
(`r17_times.txt`; syncR and syncRL were run twice, the second time after the label changes, same counts; first runs in
`r17_first/`). The brief's "300/300 here" for its rename run is not reproduced: every syncR failure is a row removed on
one side while the other side logged on it (1.2), which that run may not generate.

## 3. Remaining failure kinds

Repros: `cd reports/2026-12-18-R8/tester && REPO=a checkout of counts-from-log at d1af1ae <env> node run13.js 1 300 <seed>`; trace with `node dbg13.js <seed>` (same env;
`SHOW=1` prints the rows and entries). `M0="log:10,move:2,etank:2,rename:0,rmrow:0,del:3,eentry:3"`,
`MR="log:10,move:2,etank:2,rename:1,rmrow:1,del:3,eentry:3"`. Hand-made cases: `cd reports/2026-12-18-R8/tester && REPO=a checkout of counts-from-log at d1af1ae
SKIPDEAD=1 node probe13.js` (cases A–E).

### K1. Real app problem (or a gap in AGENTS.md): a row removed on one side stays removed although an Added or a Count was logged on it on the other side after the removal, when the removing side's tank record wins
syncR 12 seeds (3025, 3226, 3271, 3274, 3068, 3063, 3189, 3086 …), syncRL 11 (7005, 7010, 7019, 7128, 7143, 7152, 7182,
7195, 7222, 7237 …). Kind `row-missing~rmapart`.
- 3025: B Otocinclus 0 (typed). Apart: HA removes Otocinclus; the phone logs Added Otocinclus 1 dated 15 days back (a
  Count after it sets the number, so the phone's tank record doesn't change). Sync: HA's record is the only changed one,
  Otocinclus is gone, and the Added counts on no row. 3226: the phone's Count 0 on a row already at 0, same result.
- probe13 A vs B (`node probe13.js A B`): HA removes Otocinclus, the phone logs Added Otocinclus 1 today. Alone (A), the
  phone's record is newer: "Kept Otocinclus", Otocinclus 1. Add one HA Edit Tank of Guppy = 7 afterwards (B): HA's record
  is newer and Otocinclus is gone. Case D is the same with the sides swapped (phone removes, HA logs): also gone.
- Where: `sync.js:116` (joinGone doesn't add a loser's row whose id is in `gone`) and `fishlogic.js:952` (fish_recount
  brings back rows whose entries arrived without them only `!gone.has(rid)`); the "stays" check at `fishlogic.js:914–925`
  runs only for a row still in the tank.
- Verdict: AGENTS.md's rule is worded for "a removed row **still in the tank**", and "comes back only for an Added or a
  Count" is only-if, so the letter doesn't cover a row the winning record already dropped. But the same steps on
  Otocinclus give a kept row or a lost Added depending on an unrelated edit to another row (A vs B), which is what "unless
  an Added or a Count was logged on it after goneAt (then it stays…)" is there to prevent. Not covered by the accepted
  "only an Added or a Count keeps a removed row" (r7-join 4d is a Loss). Needs a decision: fix, or write the limit into
  AGENTS.md.
- Repro: `cd reports/2026-12-18-R8/tester && REPO=a checkout of counts-from-log at d1af1ae SYNC=1 SKIPDEAD=1 MIX="$MR" TZ=America/Phoenix node run13.js 1 300 3025`

### K2. Real app problem: a kept removed row also counts the other side's entries from before the removal
syncR 3002; syncRL 7106, 7186, 7267. Kinds `accepted-not-enough~rmapart`, `count~rmapart`.
- 7106: B Guppy 3. Apart: HA Added Guppy 1; the phone removes Guppy; HA Added Guppy 1 again. Sync: Guppy kept (an Added
  after the removal), shown 2; AGENTS.md: "counted from the entries since alone" → 1. probe13 C: the phone Counts 9, HA
  removes, the phone Adds 1: kept as 10 (rule: 1). 3002: the kept row's earlier HA Count 1 (logged before the removal,
  dated 24 days back) makes a later Loss 1 dated 5 days back accepted where the entries since give 0.
- Where: `fishlogic.js:924`: the kept row's `base.not` holds only the entries listed in `gone` (those the removing side
  had); entries the other side logged before `goneAt` aren't there, so they still count. The keep test on :920 does use
  `ts > at`.
- Repro: `cd reports/2026-12-18-R8/tester && REPO=a checkout of counts-from-log at d1af1ae SYNC=1 SKIPDEAD=1 LEGACY=2 MIX="$MR" node run13.js 1 300 7106`

### K3. Real app problem (older data, minor): renaming an old "lots" row in Edit Tank restarts its text at the rename
syncRL 7274 (no sync involved). Kind `refused-text`.
- Older data: A Neon "lots" (no base, no row entries). Edit Tank renames Neon → Neon Prime (Nov 3); Added Neon Prime 1
  dated 15 days back; Sale 2 dated 10 days back is refused "Only 1 Neon Prime On 2026-10-28". The row's `base.textAt` is
  the rename's time, so the Sale counts as before the text began.
- AGENTS.md: `base.textAt` is "just after the row's old history, the same on every device; typed in Edit Tank, the time it
  was typed". Nothing was typed; the text began with the old history, so the Sale is in the text period and must be saved.
- Where: `fishlogic.js:356–358`: the "count typed as text here" pass finds the previous row by id or by the same name, not
  by `renamedFrom`; an old row without a base renamed in the form matches neither, so its text gets `textAt: now`.
- Repro: `cd reports/2026-12-18-R8/tester && REPO=a checkout of counts-from-log at d1af1ae SYNC=1 SKIPDEAD=1 LEGACY=2 MIX="$MR" node run13.js 1 300 7274`

### K4. Real app problem (minor): a rename on the losing side into the name of a row it removed is lost
syncRL 7208. Kinds `row-missing` + `extra-row`.
- Tank A has Guppy and Guppy Prime. Apart: HA removes Guppy Prime, then renames Guppy → Guppy Prime; the phone types
  Cherry Shrimp = 0 later (its record wins). Sync: Guppy Prime (old) is removed, but the renamed row comes back as "Guppy",
  1. AGENTS.md: "a rename made on the other side only stays".
- Where: `sync.js:103`: the rename is kept only if no winner's row has the new name, and the winner's old Guppy Prime
  (removed, its id now in `gone`) still counts as holding it. The added-row branch (`sync.js:113–116`) already treats a
  removed winner's row as not holding its name. fish_recount re-applies only the phone's lost renames.
- Repro: `cd reports/2026-12-18-R8/tester && REPO=a checkout of counts-from-log at d1af1ae SYNC=1 SKIPDEAD=1 LEGACY=2 MIX="$MR" node run13.js 1 300 7208`

### C. Accepted (one-row tank at first touch), plus a variant from removals
leg2 2108, 2312; syncL 7131, 7183, 7193, 7194, 7281 (all R7's); syncRL 7193, 7194 and two new: 7068, 7183
(`count~onerow?`).
- New variant: 7068: A has Neon "lots" and Cherry Shrimp; old no-name Sale 5 logged when A had both rows (so it counts on
  no row). Cherry Shrimp is touched while A still has two rows (number right, 9). Neon is removed; the next Sale 1 on
  Cherry Shrimp recounts and now takes the no-name Sale 5 as the only row's: 3 where the rule as logged gives 8. 7183 is
  the same with an unmatched voice Count after a Move made a second row and the first was removed. The code reads
  "one-row tank" at each recount (`rowOf`, fishlogic.js:571/578), not at logging time.
- Verdict: the accepted item's family (one-row-ness read later than logging). It is not strictly "at first touch" (the row
  had been touched), so say if it should be a separate item.
- Repro: `cd reports/2026-12-18-R8/tester && REPO=a checkout of counts-from-log at d1af1ae SYNC=1 SKIPDEAD=1 LEGACY=2 MIX="$MR" node run13.js 1 300 7068`

### S. AGENTS.md silent: an old entry edited to a new row's name when a renamed row had that name
syncRL 7137 (no sync). Kind `count~samename?`.
- Cherry Shrimp renamed → Cherry Shrimp Prime; a Count makes a new Cherry Shrimp row (its `base.not` lists the old row's
  entries); Edit Entry sets an old entry's What from "Cherry Shrimps" to "Cherry Shrimp". The code keeps it on Cherry Shrimp
  Prime (the new row skips it by `base.not`; the renamed row's old name matches); the oracle moved it to the new row (exact
  name first).
- AGENTS.md has both "a new row skips an old same-name row's entries (`base.not`)" and "Edit Entry changing What or tank
  takes the claim back", and doesn't say which wins after the edit. Not called a problem.
- Repro: `cd reports/2026-12-18-R8/tester && REPO=a checkout of counts-from-log at d1af1ae SYNC=1 SKIPDEAD=1 LEGACY=2 MIX="$MR" node run13.js 1 300 7137`

### E. Tester limit (accepted): one entry edited on both sides before a sync
sync 3177, 3390; syncL 7272; syncRL 7221. Kind `entry-changed` (+ `count` from it), as in R7.
Repro: `cd reports/2026-12-18-R8/tester && REPO=a checkout of counts-from-log at d1af1ae SYNC=1 SKIPDEAD=1 MIX="$M0" TZ=America/Phoenix node run13.js 1 300 3177`

Not seen in any run: the renamed-row limit, deleting the old Count with start number and kept difference, the
backdated-Count note, the two-rows trade-off (no new rows while apart), the text day's time zone (runs are in Phoenix,
Tokyo with DASH, and the machine's zone).

probe13 E (HA renames Guppy, the phone logs a Loss on "Guppy", the phone's record wins): Guppy Prime 2, clean, so R7 item 1
(rename on the losing side) is fixed in this shape; syncR/syncRL's 481 renames while apart show no rename failure except K4.

## 4. Where AGENTS.md is silent
- A row removed on one side when the removing side's record wins (K1): the rule is worded for a row still in the tank.
- An old entry edited to the name a renamed row used to have, with a new row of that name (S).
- Whether "one-row tank" for old no-name / voice entries may change when a later removal leaves one row (C variant).
- AGENTS.md's "the first Count logged after it" is read as "logged after the text began" (ts > textAt), the earliest in date
  order of those; the code uses ts >= textAt. No case where the two differ was generated.

## Files
- `reports/2026-12-18-R8/tester/lib13.js`, `run13.js`, `dbg13.js`, `stats13.js`, `probe13.js`, `batch17.sh`
- `reports/2026-12-18-R8/tester/r17_{base1,tokyo,base2,leg1,rmrow,sync,leg2,syncL,full,rmrow_dead,syncR,syncRL}.txt`, `r17_times.txt`,
  `r17_first/` (first syncR/syncRL runs), `pre_leg2.txt`, `pre_syncL.txt` (R7 tester on d1af1ae),
  `stats13_{leg2,syncL,syncR,syncRL}.txt`
