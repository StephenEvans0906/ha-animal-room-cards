# R9 step 1–2: count stress tester on 35dad39

Code under test: `a checkout of counts-from-log at 35dad39` at 35dad39 (detached, read only; `git status` clean). Tester: `reports/2026-12-18-R9/tester/lib14.js`
(simulation + oracle), `run14.js` (generator, shrinker, runner), `dbg14.js` (step tracer), `stats14.js` (what the new
parts exercised), `probe14.js` (hand-made cases A–I). Copied from R8's `lib13.js` / `run13.js` / `dbg13.js` /
`stats13.js` / `probe13.js` (still in this folder, identical to `/root/w/h8`), so `diff lib13.js lib14.js` shows every
change. Batches: `batch18.sh` (batch17.sh's env, seeds and steps, outputs `r18_<name>.txt`, times `r18_times.txt`) and
`batch18b.sh` (same, outputs `r18b_<name>.txt` with one more check, see 1.4). R8's report that was in this folder is now
`report_r8_copy.md`. `a checkout of counts-from-log at 35dad39`, `/root/w/h` … `/root/w/h8` and git were not touched; no build, test, install or network.

All quotes are from AGENTS.md at 35dad39.

## 1. What changed in the tester

### 1.1 Every text period counts (lib14.js `inText`, `act1` Edit Tank "lots")
AGENTS.md: "an entry placed in the history on or after the day a text began and before the earliest-dated Count logged
after that (every time the text was set counts: `base.textHist` keeps the earlier starts) is saved, whether logged, edited
or backdated, and the text stays until that Count; placed before the text began, or after that Count, the number there
counts."

R8's oracle had one text start per row (`r.textAt`). Now typing "lots" in Edit Tank on a row that had text before pushes
the earlier start into `r.textHist`, and `inText` asks whether the entry's place (date, then time logged) is in the
period of any start: date on or after that start's day (no day for an old row's start ≤ 1) and no Count logged after that
start placed before the entry. Judging (`refused-text`, `edit-refused-text`, and by number outside every period) is
otherwise as R8. `textShown` (the "text stays" check) still uses the latest start only, as AGENTS.md says the text shows
from `base.textAt` until a Count logged after it.

The batch17 mixes never type "lots" in Edit Tank (MIX key `text` has weight 0 in every line since R5), so 1.1 only
matters for old "lots" rows there. To exercise it, `batch18.sh` has three extra runs with `text:1` (textP, textL,
syncRLT, section 2). `stats14_textP.txt` / `stats14_textL.txt`: 1,335 / 1,434 retyped "lots", 2,434 / 2,808 Loss/Sale
judged in a text period, 111 / 174 of them in an earlier period only (the new part; R8's oracle would have judged them by
number). probe14 F and G are test71 check 20's shape (G: a Sale backdated into the first period after "lots" was typed
again; saved, clean).

Side effect seen: R8's K3 (syncRL 7274, an old "lots" row renamed in Edit Tank restarted its text at the rename) is
clean now: the rename still sets `base.textAt` to the rename time, but the old start (1, "just after the row's old
history") is kept in `base.textHist`, so the Sale in the old period is saved.

### 1.2 Removed row comes back when the removing side's record won (no oracle change needed)
AGENTS.md: "a row removed on this side also comes back when the other side logged an Added or a Count on it after the
removal, counted from those entries alone, even when this side's tank record won" (fish_recount step 4), and "A removed
row comes back only for an Added or a Count logged after its removal".

R8's oracle (`mergeViews`) already did this whichever side's record won: the row is gone; if an Added or a Count was
logged on it after the removal, a new harness row of that name holds only the entries logged after the removal, from 0
(tag `~rmapart`). That was R8's K1. Kept unchanged. probe14 A, B and D (R8's K1 cases) are clean now. stats14_syncR /
syncRL: 507 / 577 rows removed while apart, 44 / 38 kept by an Added or Count since; all clean.

AGENTS.md is silent on the name the returning row gets when the removing side reused the name meanwhile (the code
names it from the first entry since, adding " 2" if taken; the oracle keeps the name). Not seen in any run.

### 1.3 Kept removed row counts only entries since the removal (no oracle change needed)
AGENTS.md: "(then it stays, counted from the entries since alone: entries from before the removal, on either side, count
on no row)". R8's oracle already left every entry from before the removal on the dead row (counting on no row), from
either side. That was R8's K2. Kept. probe14 C (R8's K2 case) is clean: kept as 1.

### 1.4 New checks (stricter, nothing loosened)
- `dup-row` / `dup-rid` (in every r18 / r18b run): a tank with two rows of one name or one `base.rid`. AGENTS.md: "a row's
  `base.rid` is permanent (... a new row, even with an old name, gets a new one)"; "when that id is gone or taken on the
  tank, a row an entry makes gets an id of its own". Added after probe H (problem P1 below); no stress seed hits it.
- `edit-refused-norow` (r18b only): Edit Entry that keeps the entry's animal and tank (count, date or type) refused with
  "No X In <tank>". AGENTS.md: "Edit Entry on an old entry no row matches only saves the entry (a row is started only when
  the edit gives it a new animal or tank)"; "For removed rows: editing or deleting their old entries changes no row".
  R8's oracle ignored such a refusal (no row to judge on).

No check was removed or loosened. r18 = 1.1–1.3 + dup checks; the r18 counts are identical to the first run with 1.1–1.3
alone (`r18_first/`), so the dup checks changed nothing. r18b = r18 + `edit-refused-norow`.

## 2. Clean seeds

| run | env / seeds | R2 (r11, acabbcd) | R8 (r17, d1af1ae) | **R9 (r18, 35dad39)** | R9 + 1.4 (r18b) |
|---|---|---|---|---|---|
| base1 | Phoenix, 300 from 1000 | 300/300 | 300/300 | **300/300** | 300/300 |
| tokyo | DASH, Tokyo, 300 from 5000 | 300/300 | 300/300 | **300/300** | 300/300 |
| base2 | 150 from 9000 | 150/150 | 150/150 | **150/150** | 150/150 |
| leg1 | LEGACY=1, 300 from 6000 | 300/300 | 300/300 | **300/300** | 300/300 |
| rmrow | 300 from 4000 | 300/300 | 300/300 | **300/300** | 300/300 |
| sync | SYNC, 400 from 3000 | 398/400 | 398/400 | **398/400** (same 3177, 3390: E) | 398/400 |
| leg2 | LEGACY=2, 400 from 2000 | 400/400 | 398/400 | **398/400** (2108, 2312: C) | 397/400 (+2261: P2) |
| syncL | SYNC LEGACY=2, 300 from 7000 | 299/300 | 294/300 | **294/300** (5 C, 1 E) | 294/300 |
| full | rename+rmrow, no SKIPDEAD, 200 from 8000 | 74/200 | 200/200 | **200/200** | 200/200 |
| rmrow_dead | rmrow, no SKIPDEAD, 150 from 8500 | 87/150 | 150/150 | **150/150** | 150/150 |
| syncR | SYNC Phoenix rename:1 rmrow:1, 300 from 3000 | – | 287/300 | **300/300** | 300/300 |
| syncRL | SYNC LEGACY=2 rename:1 rmrow:1, 300 from 7000 | – | 278/300 | **293/300** (4 C, 1 S, 1 E, 1 K4) | 293/300 |
| textP (new) | Phoenix, M0 + text:1, 300 from 1000 | – | – | **300/300** | 300/300 |
| textL (new) | LEGACY=2 Phoenix, M0 + text:1, 300 from 2000 | – | – | **300/300** | 299/300 (2261: P2) |
| syncRLT (new) | syncRL's env + text:1, 300 from 7000 | – | – | **295/300** (3 C, 1 E, 1 P2) | 295/300 |

syncR 300/300 and syncRL 293/300 are the brief's numbers. Times 33–171 s, at most 2 runs at once (`r18_times.txt`,
`r18b_times.txt`). leg2/syncL/syncRL failing seeds are R8's minus K1/K2/K3. R2's leg2/syncL data differ from now (R5–R7
changed the older-data generator), so that column is not the same scenarios.

## 3. Remaining failure kinds

Repros: `cd reports/2026-12-18-R9/tester && REPO=a checkout of counts-from-log at 35dad39 <env> node run14.js 1 300 <seed>`; trace with `node dbg14.js <seed>` (same
env; `SHOW=1` prints rows and entries). `M0="log:10,move:2,etank:2,rename:0,rmrow:0,del:3,eentry:3"`,
`MR="log:10,move:2,etank:2,rename:1,rmrow:1,del:3,eentry:3"`, `MRT="log:10,move:2,etank:2,rename:1,rmrow:1,text:1,del:3,eentry:3"`.
Hand-made: `cd reports/2026-12-18-R9/tester && REPO=a checkout of counts-from-log at 35dad39 SKIPDEAD=1 node probe14.js [A-I]`.

### What's left in syncRL (the brief's step 2)
| seed | kind | verdict |
|---|---|---|
| 7193, 7194 | `count~onerow?`, `refused-but-enough~onerow?` | Accepted: one-row tank at first touch (R7/R8 seeds) |
| 7068, 7183 | `count~onerow?` | Accepted: its cousin after a removal (named in the accepted list) |
| 7137 | `count~samename?` | Accepted: an old entry edited to a former name (R8's S) |
| 7221 | `entry-changed` + `count` | Accepted tester limit: one entry edited on both sides before a sync (E) |
| 7208 | `row-missing` + `extra-row` | Accepted item 1: remove + rename lost when the phone wins; counts stay right |

None of the seven is an app problem. Details:
- **row-missing + extra-row (7208, R8's K4).** Tank A has Guppy and Guppy Prime. Apart: HA removes Guppy Prime, then
  renames Guppy → Guppy Prime; the phone types Cherry Shrimp = 0 (its record wins). After the sync the renamed row is back
  under its old name "Guppy" with 1, the oracle's number for it (`oracle: 1`, code `"Guppy": 1`). This is the accepted
  "remove + rename lost when the phone wins (counts stay right)". Repro: `SYNC=1 SKIPDEAD=1 LEGACY=2 MIX="$MR" node run14.js 1 300 7208`.
- **count~samename? (7137).** Cherry Shrimp renamed → Cherry Shrimp Prime; a Count makes a new Cherry Shrimp; Edit Entry
  sets an old entry's What from "Cherry Shrimps" to "Cherry Shrimp". The code keeps it on Cherry Shrimp Prime (the new
  row's `base.not` skips it; the renamed row's old name matches); the oracle moved it to the new row. AGENTS.md has both
  rules ("a new row skips an old same-name row's entries (`base.not`)", "Edit Entry changing What or tank takes the claim
  back") and doesn't say which wins. Accepted ("an old entry edited to a former name"). Repro: same env, seed 7137.
- **count / refused-but-enough ~onerow? (7193, 7194, 7068, 7183).** Old no-name / unmatched voice entries whose "one-row
  tank" is read at a recount, not when logged. 7068 and 7183: a removal leaves one row and the old entry then counts on it
  (the accepted cousin). Repro: same env, seed 7068.
- **entry-changed + count (7221).** Phone edits a Move half's type, HA its count, before one sync. Tester limit, accepted.

### Other runs
- **leg2 2108, 2312; syncL 7131, 7183, 7193, 7194, 7281** — C, accepted (R7/R8 seeds, unchanged).
- **sync 3177, 3390; syncL 7272** — E, accepted (the brief's "same 2 limits" for sync).
- **full, rmrow_dead, syncR, base1, tokyo, base2, leg1, rmrow, textP** — clean.
- **syncRLT 7193, 7090, 7288** — C (7090 and 7288 are the cousin after a removal: an old no-name entry counted on no row
  while the tank had two rows, on the remaining row after one was removed; 7288 goes through a sync, the row's base was
  made while the tank had two rows: base.n 16 vs 15). **7114** — E. **7270** — P2 below.

### P1. Real app problem: Edit Entry changing only the type of an old `fx {tank}` Count to Added makes a second row with the same name and id
probe14 H (hand-made; no stress seed reaches it, because the generator's type edits of these Counts were Sale/Loss/Birth
or were refused first).
- Older data: B Guppy 12 (no base); old entry #1: Count Guppy 12, 4 days back, note "Changed in Edit Tank (was 4)",
  `fx {tank}` (the old Edit Tank set the row first). Edit Entry: type → Added. Result: `[["Guppy",16],["Guppy",null]]`;
  both rows have `base.rid` `r-tank-b-guppy`; the second is `made` with a blank count. Kinds `dup-row`, `dup-rid`, `count`.
- AGENTS.md broken: "a row is started only when the edit gives it a new animal or tank" (only the type changed);
  "a new row, even with an old name, gets a new one" / "when that id is gone or taken on the tank, a row an entry makes
  gets an id of its own". Whatever the reading of the fx {tank} rule (P2), two Guppy rows sharing one id is wrong.
- Where: `fishlogic.js:845–853` (fishEdit). Before the row has a base, the edited entry (fx {tank}, no longer a Count)
  matches no row by `rowOf`, but `names` already holds "Guppy" (the old Count matched it), so line 850's "just saved"
  exit isn't taken and lines 852–853 start a row named `e2.what` although the tank has a row of that name, with
  `madeRid` returning the stable id the existing row (no base yet) will also get. The original row also counts the edited
  entry (16 = start 4 + 12) through the claim `ensureBase` gave it in the same edit.
- Repro: `cd reports/2026-12-18-R9/tester && REPO=a checkout of counts-from-log at 35dad39 SKIPDEAD=1 node probe14.js H`.

### P2. Real app problem (the same lines): Edit Entry changing only the type of an old `fx {tank}` Count to a Sale or Loss is refused "No Guppy In Tank B" although Guppy is there; after the row's first touch the same edit is saved and counted on the row
leg2 2261 and textL 2261 (r18b only), syncRLT 7270 (`count` in r18, `edit-refused-norow` in r18b); probe14 I.
- 2261: B Guppy 0; old Count Guppy 0 (8 days back, `fx {tank}`, a Count that found the number already right). Edit Entry:
  type → Sale → refused "No Guppy In Tank B". probe I: the row was 20 before the old Count (note "(was 20)"), Edit Entry
  type → Sale 12: refused "No Guppy In Tank B".
- AGENTS.md broken: "Edit Entry on an old entry no row matches only saves the entry", and "Edit Entry to an animal / tank
  without that row refuses" is only for a new animal or tank. Read either way (the edited entry counts on no row, so just
  saved; or it stays on its claimed row, so judged on Guppy's number), "No Guppy In Tank B" is never the answer; the tank
  has Guppy.
- The same steps after the row has a base (7270: Guppy "lots"; Edit Tank renames Guppy first, which gives it a base whose
  `own` claims the old Count): the edit to Sale is saved and the Sale counts on the row (r18 shrunk 7270: code 0, oracle 2; `v7270.js` "full",
  the seed's own step values: code 5, oracle 17, the 12 of the edited Sale; with type → Added after a touch,
  `v3_7270.js num touch added`: code 17, oracle 4; before a touch, `v7270.js` "edit before touch": P1's duplicate row). Before the first touch the code reads the edited entry
  with the fx {tank} rule ("An entry that recorded `fx {tank}` with no row (and isn't a Count) changed no row"), after it
  by the claim ("Edit Entry changing What or tank takes the claim back", type isn't listed). The oracle uses the fx {tank}
  rule on the type as it is now (R5's reading). AGENTS.md doesn't say which of the two wins for a type edit, so the
  counted-vs-not part is "needs a decision"; the refusal and P1 are wrong under both.
- Where: `fishlogic.js:851` (the refusal; reached because `names.size` is 1, line 850). How often: 8 type edits of such
  Counts (to Sale, Loss or Birth) were drawn in leg2's 400 seeds; only 2261's reached the code before the row had a base
  (two others were judged "Only N" on a row that had one, the rest hit a deleted entry or were skipped).
- Repro: `cd reports/2026-12-18-R9/tester && REPO=a checkout of counts-from-log at 35dad39 SKIPDEAD=1 LEGACY=2 MIX="$M0" TZ=America/Phoenix node run14.js 1 300 2261`;
  `SYNC=1 SKIPDEAD=1 LEGACY=2 MIX="$MRT" node run14.js 1 300 7270`; `SKIPDEAD=1 node probe14.js I`.

### Not seen in any run
The renamed-row limit, deleting the old Count with start number and kept difference, the backdated-Count note, negative
start edges beyond the `~start?` tag (2312, 7183 carry it as well as `~onerow?`), the two-rows trade-off (no new rows
while apart), the text day's time zone, a dashboard swap / chain rename, an old entry edited to a former name outside
7137, R8's K1/K2/K3 (all fixed: probe14 A–D clean, 7274 / 3025 / 7106 clean).

## 4. Where AGENTS.md is silent
- A type edit (not What or tank) of an old `fx {tank}` Count: does the claim keep it on its row, or does "(and isn't a
  Count) changed no row" apply to the new type? (P2; the code does both, depending on whether the row had a base.)
- The name a removed row gets when it comes back for the other side's Added / Count and its name was taken meanwhile.
- An old entry edited to a renamed row's former name with a new row of that name (S, 7137, accepted).
- Whether "one-row tank" may change when a later removal leaves one row (C cousin, accepted).
- "the earliest-dated Count logged after that": read as logged after the start (ts > start); the code uses ts >= start.
  No case where the two differ was generated.
- Text typed in Edit Tank: R5's reading kept (no known number until a Count), so an entry placed before the first Count
  of a typed-text row is not judged by number (a wrong refusal in a text period is still caught).

## 5. Release blockers
Two real app problems are left, both in `fishEdit` (`fishlogic.js:845–853`), both on older data (an old Count logged
with `fx {tank}` by an old Edit Tank) and both reached by Edit Entry changing only the type before the row has a base:
- P1: type → Added makes a second row with the same name and id (blank count) and also counts the Added on the first.
- P2: type → Sale / Loss is refused "No <animal> In <tank>" although the row is there.
Everything the brief changed (text periods, removed rows coming back, kept rows counting only entries since) holds in
every run: syncR 300/300, syncRL 293/300 with only accepted kinds left. Whether P1/P2 block the release is the owner's
call; they are on older data only and need a type edit of a hand-set Count.

## Files
- `reports/2026-12-18-R9/tester/lib14.js`, `run14.js`, `dbg14.js`, `stats14.js`, `probe14.js` (cases A–I), `batch18.sh`, `batch18b.sh`,
  `v7270.js`, `v3_7270.js` (7270 variants; run with syncRLT's env: `SYNC=1 SKIPDEAD=1 LEGACY=2 MIX="$MRT" node v7270.js`,
  `... node v3_7270.js num|lots none|touch sale|added`)
- `reports/2026-12-18-R9/tester/r18_*.txt`, `r18_times.txt`, `r18b_*.txt`, `r18b_times.txt`, `r18_first/` (before the dup checks; same
  counts), `stats14_{syncR,syncRL,textP,textL}.txt`
