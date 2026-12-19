# R6 step 2: count stress tester taught the R6 rules

Code under test: `a checkout of counts-from-log at ae2d884` at ae2d884 (read only). Tester: `reports/2026-12-18-R6/tester/lib11.js` (simulation + oracle),
`reports/2026-12-18-R6/tester/run11.js` (generator, shrinker, runner), `reports/2026-12-18-R6/tester/dbg11.js` (step tracer), copied from the R5 `lib10.js` /
`run10.js` / `dbg10.js`, so `diff lib10.js lib11.js` and `diff run10.js run11.js` show every change. Batch:
`reports/2026-12-18-R6/tester/batch15.sh` (batch14.sh's env, seeds and steps; outputs `r15_<name>.txt`, times in `r15_times.txt`).
`/root/w/h`, `/root/w/h5` and the repo were not touched (a read-only copy of 44f7754's fishlogic.js, taken with `git show`,
is in `reports/2026-12-18-R6/tester/repo44/` for one comparison).

All quotes are from AGENTS.md at ae2d884, "Livestock counts come from the log".

## 1. What changed in the tester, rule by rule

### 1.1 The kept difference is applied at its point in the history (lib11.js `oracleRow`)
> "when no start fits (an old entry changed nothing, a number typed by hand), the row stays live with the difference kept
> (`base.off`, as of its last entry then, `base.at`): the replay adds it at that point in the history (after the entries it
> covers, before anything later), so later entries work on the corrected number and a Count after it sets the number
> outright (a Sale of every animal reaches 0)."

R5 added `off` at the end of the replay unless a Count dated after `base.at` came. Now the replay adds `off` once, just
before the first entry dated after `base.at` (date order; same date: order logged); if nothing later comes, at the end;
when judging "enough animals" at a point, only if that point is after `base.at`. Later Losses/Sales work on the corrected
number; a later Count simply sets it. `off` is never added to an unknown number. How `off` and `at` are worked out at setup
is unchanged (today's number minus the replay from the start, as of the row's last old entry).
The brief's examples now pass (the app is right): seeds 2002 and 2016 with the leg2 env are clean (R5's tester: Neon 9 vs
10, Cherry Shrimp 0 vs 1). R5's tester run on ae2d884 for comparison: leg2 354/400, syncL 264/300 (`r15y_leg2_run10.txt`,
`r15y_syncL_run10.txt`), nearly all plain `count` failures from the old end-of-replay rule.

### 1.2 Text start time from the old history (setupOld)
> "A count written as text ("lots") stays text (kept in `base.text`, from `base.textAt`: just after the row's old history,
> the same on every device; typed in Edit Tank, the time it was typed) until a Count logged after it gives the row a number"

An old "lots" row's `textAt` is now the newest `ts` of its own old entries + 1 (1 when it has none); R5 used the setup time.
Text typed in Edit Tank keeps `textAt` = the time typed. "Logged after" is still by `ts`.

### 1.3 "lots" rows with old numbers get a live start (setupOld, oracleRow)
> "A row not counted ("lots") with numbers in its history gets a live start the same way; its text shows until a newer
> Count."

"With numbers in its history" read as: replaying the history from no number gives a number (it has a Count or an Added).
Such a row now gets the same start as a numbered row with a Count (1.4); R5 left it unknown and labelled failures
`~oldtext`. Without a Count there is no today's number to fit and AGENTS.md gives no start: the tester uses 0 (what the app
does) and labels the row `~lots0?`. A "lots" row with no numbers in its history keeps an unknown start, as in R5. Text typed
in Edit Tank still starts unknown (`textTyped`), as in R5.

### 1.4 The negative start (setupOld `countStart`)
> "with a Count in its history, the number before its first Count (`fx.from`, or "(was N)" in the note), else as if that
> Count matched ... When the number before the first Count could only be reached from a negative start, the Count is taken
> as having matched."

Start = `from`/`was` minus the effects dated before the first Count; if that is negative (or there is no `from`/`was`):
the Count's own number minus those effects. Two sub-cases AGENTS.md still doesn't cover, labelled `~start?`:
- even "as if that Count matched" needs a negative start (leg2 2098, 2109; syncL 7259): the tester now uses the general rule
  "a starting number that replays its whole history to today's number", read as today minus every entry's effect, else 0
  (also the app's choice). R5 used 0, which made 2098/2109/7259 fail (`r15_first/` has those runs); now clean.
- a non-negative start that reaches the `from` number only through the floor at 0 (Loss 5 then Added 5 before a Count
  "from 2"): kept as computed (the app's choice), labelled.

### 1.5 Old entries with no animal named (generator run11.js `gen`; oracle `effHid`, `specRow`)
> "an old entry with no animal named was counted on the only row of a one-row tank"

New old-data style `noname`: 15% of pre-fx entries (`nofx`, `case`, `voice`) are written with no `what` (half left out,
half `""`). The old build's hidden number counts it on the only row when the tank had one row when logged, and on no row
when it had more (an Added or Count with no name on a tank with more rows is not generated: it would have made a row). The
draws come from a third generator `R3`, so every R5 draw from `R` and `R2` is unchanged; seeds differ from R5 only where an
entry became `noname`. Oracle rule `noname`: counted on that row. AGENTS.md names no exception for an Added (the voice
sentence before it says "except an Added"), so an Added with no name is generated and counted (literal reading) and the row
is labelled `~nonameadded?`; `NONAMEADDED=0` generates none, for comparison runs. Edit Entry moving a no-name entry to the
other tank: counted on that tank's only row; with no row to count on, the edit must be refused (new check
`edit-noname-accepted`; it never fired). As with the voice rule, "one-row" is taken as when it was logged; a row whose
no-name entry was one-row then but whose tank got more rows later is labelled `~onerow?` (gap C).

### 1.6 A made row given text in Edit Tank
The brief says AGENTS.md now covers it. I found no wording on it at ae2d884: the only Edit Tank text wording is the
`textAt` part ("typed in Edit Tank, the time it was typed") and "typing text in Edit Tank sets it again"; "A row an entry
made (`base.made`) starts at 0 and goes when its last entry is deleted or moved" is unchanged. The tester keeps R5's
expectation (the row stays and shows its text); the batch runs keep `text` at weight 0, as in R5 (see F).

No check was removed or loosened. One check was added (`edit-noname-accepted`) and three labels (`~lots0?`,
`~nonameadded?`, and `~onerow?` now also for no-name entries); `~oldtext` is gone with the rule it marked.

## 2. Clean seeds, all 10 runs (same env, seeds and steps as batch14.sh)

| run | env / seeds | R2 (r11, acabbcd) | R5 (r14, 44f7754, run10) | R6 (r15, ae2d884, run11) |
|---|---|---|---|---|
| base1 | Phoenix, 300 from 1000 | 300/300 | 300/300 | 300/300 |
| tokyo | DASH, Tokyo, 300 from 5000 | 300/300 | 300/300 | 300/300 |
| base2 | 150 from 9000 | 150/150 | 150/150 | 150/150 |
| leg1 | LEGACY=1, 300 from 6000 | 300/300 | 300/300 | 300/300 |
| rmrow | 300 from 4000 | 300/300 | 300/300 | 300/300 |
| sync | SYNC, 400 from 3000 | 398/400 | 398/400 | 398/400 (3177, 3390: tester limit E) |
| **leg2** | LEGACY=2, 400 from 2000 | 400/400 | 382/400 | **388/400** (398/400 without no-name Addeds) |
| **syncL** | SYNC LEGACY=2, 300 from 7000 | 299/300 | 284/300 | **285/300** (292/300 without no-name Addeds) |
| **full** | rename+rmrow, no SKIPDEAD, 200 from 8000 | 74/200 | 200/200 | **200/200** |
| **rmrow_dead** | rmrow, no SKIPDEAD, 150 from 8500 | 87/150 | 150/150 | **150/150** |

"Without no-name Addeds": the same runs with `NONAMEADDED=0` (`r15x_leg2_noadded.txt`, `r15x_syncL_noadded.txt`).
leg2/syncL old data differs from R2's (R5 rewrote it) and now also has no-name entries, so R2/R5/R6 there are not the same
scenarios. Each run took 32-114 s, at most 2 at a time. Extra text runs: `r15x_base_text.txt` 198/200,
`r15x_leg2_text.txt` (NONAMEADDED=0) 199/200 (R5: 198/200, 191/200). R5's A (`~oldtext`) and D (`text-kept`) are gone from
every run.

leg2's 12 failing seeds: 10 I, 2 C. syncL's 15: 7 I, 5 C, 2 E, 1 G.

## 3. Remaining failure kinds

All repros: `cd reports/2026-12-18-R6/tester && REPO=a checkout of counts-from-log at ae2d884 <env> node run11.js 1 300 <seed>`.

### G. REAL (sync): a delete made on Home Assistant on an old row only Home Assistant had touched is lost when the phone's tank record wins
syncL: 1 seed (7167, `edit-refused-but-enough`). D used to hide 7167; the same thing happens on 44f7754.
Rules broken: "Add, edit, delete or backdate any entry and the row is recounted"; the recount after a sync is meant to carry
the other side's changes ("a row without a base whose id other entries carry gets its baseline"; "frozen entries deleted
... on the other side are unfrozen").
What happens: HA deletes an old entry of an old row with no base, which gives the row its base on HA only. The phone
changes the same tank later (any row), so the phone's tank record wins and the row comes back with no base and its old
number. The deleted entry is gone, so no surviving entry carries the row id and `fish_recount` step 3
(fishlogic.js:931-937, `!tl.some(... str(o.rid) === r)`) skips the row; step 2 restores only the phone's bases. At the next
touch `ensureBase` (fishlogic.js:628, candidates at :666) re-derives a start from today's stale number, so the delete's
effect is absorbed.
- Visible count: `cd reports/2026-12-18-R6/tester && REPO=a checkout of counts-from-log at ae2d884 node probe11.js after`: Neon 10 with old Count 5 (from 2) and old
  Added 5; HA deletes the Added (Neon 5 there); the phone logs Cherry Shrimp on the same tank; after the sync Neon shows 10
  ("Nothing To Recount"); the rules give 5.
- Random run (backdated check only), 7167: HA deletes old Sale 2 of Cherry Shrimp (before its old Count "from 3"); the phone
  deletes an unrelated entry on tank A; after the sync, Edit Entry of that old Count to a Loss 4 is refused "Only 3 Cherry
  Shrimp" (rules: 5).
  Repro: `cd reports/2026-12-18-R6/tester && REPO=a checkout of counts-from-log at ae2d884 SYNC=1 SKIPDEAD=1 LEGACY=2 MIX="log:10,move:2,etank:2,rename:0,rmrow:0,del:3,eentry:3" node run11.js 1 300 7167`
Needs both devices to change the same tank between syncs, with HA's change being a delete that is the first touch of an
old row. Rare, but a wrong number with no warning.

### H. REAL (minor): an old "lots" row doesn't get the new negative-start rule
No random seed hit it; shown by a probe. Rule broken: "A row not counted ("lots") with numbers in its history gets a live
start the same way" with "When the number before the first Count could only be reached from a negative start, the Count is
taken as having matched." Code: fishlogic.js:650-651 (`b = Math.max(0, v - before)`; the numbered-row path at :658-666 does
try the Count's own number next). Only checks dated before the first old Count are affected.
Repro: `cd reports/2026-12-18-R6/tester && REPO=a checkout of counts-from-log at ae2d884 node probe11b.js`: "lots" Neon, old Added 5 dated before an old Count 8 with
`fx.from` 3 (logged out of order); after a new Count, a Loss 7 dated between them is refused "Only 5 Neon"; by the rule the
number then was 8 (app base.n 0, rule 3).

### I. AGENTS.md unclear: an old Added with no animal named on a one-row tank
leg2: 10 seeds (2023 ×2, 2030, 2223, 2266, 2273, 2004, 2054, 2117, 2330); syncL: 7 (7202 ×3, 7015, 7176, 7188, 7142).
Kinds `count~nonameadded?`, `refused-but-enough~nonameadded?`, `accepted-not-enough~nonameadded?`,
`edit-accepted-not-enough~nonameadded?` (some also carry `~lots0?`/`~start?`; all go away with `NONAMEADDED=0`).
"an old entry with no animal named was counted on the only row of a one-row tank" names no exception; the code counts an
Added with no name on no row (fishlogic.js:571, `o.type !== "added"`, its comment says "except for an Added", as for voice).
2023: B Guppy 5 with one old Added (no name) 5; deleting it: app 5, literal rule 0. Which is right depends on what older
builds did with an Added with no name; if the code is right, AGENTS.md should add "except an Added".
Repro: `cd reports/2026-12-18-R6/tester && REPO=a checkout of counts-from-log at ae2d884 SKIPDEAD=1 LEGACY=2 MIX="log:10,move:2,etank:2,rename:0,rmrow:0,del:3,eentry:3" TZ=America/Phoenix node run11.js 1 300 2023`

### C. AGENTS.md unclear (leaning app problem), from R5: "one-row tank" is judged when the row first gets its base
leg2: 2 seeds (2108, 2312); syncL: 5 (7131, 7183, 7193, 7194, 7281). Kinds `count~onerow?`, `accepted-not-enough~onerow?`,
`refused-but-enough~onerow?`. Now also hit through the new no-name rule (2312, 7193, 7194), which has the same question.
An old voice entry the voice rule doesn't match, or an old entry with no name, on a tank that had one row when logged: if
another row joins the tank (Move, new animal, Edit Tank) before the old row is first touched, `rowOf` sees two rows
(fishlogic.js:571 no name, :578 voice; read at the first touch through `claim()`, :631/:640) and the entry counts on no
row. AGENTS.md says "was counted on the only row" and "so an old entry is counted and taken back on the row it changed",
which read as the tank when logged. 7194: B Guppy with an old voice Loss "fish" 2 and an old Loss with no name 5; Move Neon
A→B; a Loss 1 of Guppy dated 23 days back is refused "Only 0 Guppy" (rules: 5).
Repro: `cd reports/2026-12-18-R6/tester && REPO=a checkout of counts-from-log at ae2d884 SYNC=1 SKIPDEAD=1 LEGACY=2 MIX="log:10,move:2,etank:2,rename:0,rmrow:0,del:3,eentry:3" node run11.js 1 300 7194` (voice only: 7131)

### E. Tester limit (accepted): one entry edited on both sides before a sync
sync: 3177, 3390; syncL: 7272, 7209 (`entry-changed`). The sync rightly keeps the newer record whole; the harness keeps both
edits. Same as R2/R4/R5.
Repro: `cd reports/2026-12-18-R6/tester && REPO=a checkout of counts-from-log at ae2d884 SYNC=1 SKIPDEAD=1 MIX="log:10,move:2,etank:2,rename:0,rmrow:0,del:3,eentry:3" TZ=America/Phoenix node run11.js 1 300 3177`

### F. Extra text runs only, from R5: a made row typed "lots" in Edit Tank goes when its last entry is deleted
base_text 1062, 1155; leg2_text 2155 (`row-missing`). Unchanged since R5 (fishlogic.js:406, `base.made && !live.length`).
I found no new AGENTS.md wording for it (1.6). Leaning app problem; AGENTS.md should say which wins.
Repro: `cd reports/2026-12-18-R6/tester && REPO=a checkout of counts-from-log at ae2d884 SKIPDEAD=1 MIX="log:10,move:2,etank:2,text:1,rename:1,rmrow:0,del:3,eentry:3" TZ=America/Phoenix node run11.js 1 300 1062`

Not seen in any run: the accepted renamed-row limit (no legacy data in the rename runs) and the accepted "deleting the old
Count on a row with both a start number and a kept difference" (leg2 2098 was that; clean under 1.4's reading).

## Files
- `reports/2026-12-18-R6/tester/lib11.js`, `reports/2026-12-18-R6/tester/run11.js`, `reports/2026-12-18-R6/tester/dbg11.js`, `reports/2026-12-18-R6/tester/batch15.sh`, `reports/2026-12-18-R6/tester/batch15x.sh`
- `reports/2026-12-18-R6/tester/r15_{base1,tokyo,base2,leg1,rmrow,sync,leg2,syncL,full,rmrow_dead}.txt`, `reports/2026-12-18-R6/tester/r15_times.txt`
- `reports/2026-12-18-R6/tester/r15x_leg2_noadded.txt`, `r15x_syncL_noadded.txt`, `r15x_base_text.txt`, `r15x_leg2_text.txt`
- `reports/2026-12-18-R6/tester/r15y_leg2_run10.txt`, `r15y_syncL_run10.txt` (R5's tester on ae2d884)
- `reports/2026-12-18-R6/tester/probe11.js` (G), `reports/2026-12-18-R6/tester/probe11b.js` (H)
- `reports/2026-12-18-R6/tester/r15_first/`: leg2 385/400 and syncL 284/300 from before 1.4's second sub-case was settled (2098, 2109, 7259
  failed there)
