# R5 step 3: count stress tester taught the documented rules

Code under test: `a checkout of counts-from-log at 44f7754` at 44f7754 (read only). Tester: `reports/2026-12-18-R5/tester/lib10.js` (simulation + oracle) and
`reports/2026-12-18-R5/tester/run10.js` (generator, shrinker, runner), copied from `lib9.js` / `run9.js` so `diff lib9.js lib10.js` shows every
change. Batch: `reports/2026-12-18-R5/tester/batch14.sh` (same seeds, steps and env as `batch10.sh`, outputs `r14_<name>.txt`). Step-by-step
tracer: `reports/2026-12-18-R5/tester/dbg10.js` (`<env> node dbg10.js <seed>`; `SHOW=1` dumps tanks and log, `FULL=1` skips shrinking).
`/root/w/h` was not touched.

## 1. What changed in the tester, rule by rule

All quotes are from AGENTS.md, "Livestock counts come from the log".

### Old data (LEGACY=2) is now written as the old builds wrote it (run10.js `gen`)
The draws run9 made from the seed's generator are kept in the same order (rows, entry count, type, count, days back, style,
final number), so a seed's later random steps are drawn the same way. Everything new comes from a second generator `R2`.
- **Real `fx.from`.** Each row's hidden number is played forward in the order the entries were logged, and an `fx`-era entry
  records what the old `tankEffect` recorded: `{tank, row, to, from}` with `from` = the number just before it, or `{tank}`
  alone when the number didn't change (a Loss on 0, a Count that matched). run9's fake `to: 1, from: 0` is gone.
- **Order logged.** 85% of rows were logged in date order; 15% were backdated later ("logged late": logged in the hour
  before setup, in generation order, with random dates), so their `from` values follow the order logged, not date order.
- **Numbers typed by hand in between** (12% before each entry, nothing logged) and, as before, 30% of rows end on a number
  typed by hand, and 12% on "lots".
- **Entry styles:** `oldfx` (real fx), `plural` (what "Neons", real fx with `row`), `nofx` (pre-fx, exact name), `case`
  (pre-fx, "neon"), `voice` (pre-fx, `source: "ha"`, `ha-` id, a spoken word), `fxtank` (`fx {tank}`, changed nothing),
  `hand` (Count with note "Changed in Edit Tank (was N)", 70% with `fx {tank}`: the old Edit Tank set the row first so the
  logged Count changed nothing), `match` (a Count equal to the number, `fx {tank}`).
- **Voice words** (`voice` style): per row a list the voice rule matches ("neon", "NEON", "neons", "shrimp", "cherry",
  "cherry shrimps", "guppy") and a list it doesn't ("tetra", "fish", "shrimps", "guppies"). The hidden number follows the
  voice script (`tankEffect`: exact name ignoring case, then first row containing the word or inside it, then the only row
  except for an Added). Unmatched words that would have made a new row in the old build (an Added anywhere, a Count on a
  tank with more rows) are not generated.

### Oracle (lib10.js)
- **"a livestock row's number = its baseline + its log entries on that tank in date order (same date: order logged):
  Count sets, Added / Birth add, Loss / Sale subtract, never below 0".** Kept; nothing is ever frozen any more
  (`unfreezeH`, `frozen`, `uncounted` removed): "rows are no longer frozen". So a later Count sets the number and entries
  before it don't change the number after it, whether they are old or new, deleted or edited.
- **Which row an old entry counts on** (`effHid`, evaluated on the entry as it is now):
  "An entry that recorded `fx {tank}` with no row (and isn't a Count) changed no row" → `rule: "fxtank"`: no row unless its
  type is now Count, then the row its name matches. "A voice entry (`source: "ha"`) that rule doesn't match changed no row
  (on a one-row tank, that row, except an Added)" → `rule: "voice-none"`: the only row of the tank *when it was logged*
  (see gap C below), never for an Added. Other old entries: the row the old build changed.
- **Live start number** (`setupOld`): "with a Count in its history, the number before its first Count (`fx.from`, or
  "(was N)" in the note), else as if that Count matched" → start = that number minus the entries dated before the first
  Count. Without a Count: "the start that replays its whole history to today's number" (n − sum of effects, else the
  smallest that fits).
- **`base.off`:** "when no start fits (an old entry changed nothing, a number typed by hand), the row stays live with the
  difference kept (`base.off`, as of its last entry then, `base.at`) until a newer Count" → `r.off = today − replay`,
  `r.at` = its last entry; added at the end of the replay unless a Count dated after `r.at` is in the row's entries, and
  only for a moment after `r.at` (judging a Loss dated before `r.at` uses no off). "Newer" is read as dated later.
- **Text counts:** "A count written as text ("lots") stays text (kept in `base.text`, from `base.textAt`) until a Count
  logged after it gives the row a number; deleting that Count brings the text back; typing text in Edit Tank sets it
  again." → an old "lots" row has `text` from setup time; the text shows until a Count with `ts` after it is on the row
  (by `ts`, i.e. logged after, whatever its date). New Edit Tank op `text` (MIX key `text`, weight 0 in all batch lines)
  types "lots" and sets `textAt = now`. A text row's number before its first Count is unknown (no start is documented), so
  Added/Birth/Loss before it leave it unknown; Loss/Sale are not judged while the text shows or the number is unknown.
- **Matching a name** (`specRow`, used when Edit Entry gives an entry a new animal or tank): "Edit Entry changing What or
  tank takes the claim back", and entries without a row id "are matched by name: exact, then ignoring case, then a renamed
  row's old names, then the voice script's rule ... other old entries then match loosely (plurals ignored, whole words)".
  run9 only took exact / ignoring case. `STRICTWHAT=1` keeps run9's expectation for comparison.
- **Removed rows:** "Rows removed in Edit Tank are remembered in the tank's `gone` (their id and every entry they had;
  those entries count on no row)" → an edited entry of a removed row is no longer judged for "enough animals".
- **New failure kinds:** `text-kept` (code shows text, rules give a number), `text-lost` (the reverse). Failures on a row
  where AGENTS.md left the expectation open get a label so they group apart: `~start?` (no start gives the documented
  number, gap B), `~onerow?` (a one-row voice entry whose tank later got more rows, gap C), `~oldtext` (an old "lots" row
  with an old Count or Added).

Checks not weakened beyond those named above. The checks that changed outcomes on their own are the removed-row one and
the Edit Entry name match (both from AGENTS.md text); `r14x_full_strictwhat.txt` shows the second: full is 95/200 with
run9's exact-name expectation, every failure an Edit Entry to a name that is a renamed row's old name or that the voice
rule matches (e.g. "Guppy Prime Prime" → Guppy), where the app follows the documented rule.

## 2. Clean seeds, all 10 runs

| run | env / seeds | R2 (r11, acabbcd) | R4 (r13, dac78be) | R5 (r14, 44f7754, run10) |
|---|---|---|---|---|
| base1 | Phoenix, 300 from 1000 | 300/300 | 300/300 | 300/300 |
| tokyo | DASH, Tokyo, 300 from 5000 | 300/300 | 300/300 | 300/300 |
| base2 | 150 from 9000 | 150/150 | 150/150 | 150/150 |
| leg1 | LEGACY=1, 300 from 6000 | 300/300 | 300/300 | 300/300 |
| rmrow | 300 from 4000 | 300/300 | 300/300 | 300/300 |
| sync | SYNC, 400 from 3000 | 398/400 | 398/400 | 398/400 |
| **leg2** | LEGACY=2, 400 from 2000 | 400/400 | 295/400 | **382/400** |
| **syncL** | SYNC LEGACY=2, 300 from 7000 | 299/300 | 221/300 | **284/300** |
| **full** | rename+rmrow, no SKIPDEAD, 200 from 8000 | 74/200 | 53/200 | **200/200** |
| **rmrow_dead** | rmrow, no SKIPDEAD, 150 from 8500 | 87/150 | 87/150 | **150/150** |

leg2 / syncL: the seed numbers and the main draws are the same, but their old data is now different (real fx, voice,
"(was N)", logged-late rows), so they are not the same scenarios as R2/R4. R2's 400/400 was against the old fake-0 oracle.
full / rmrow_dead: every R2/R4 failure there was a tester expectation that AGENTS.md contradicts (removed rows' entries
judged; Edit Entry names not matched by the documented rule). Each run took 33–131 s.

Extra runs (not in batch10): `r14x_leg2_text.txt` (leg2 + Edit Tank text, 191/200), `r14x_base_text.txt` (base + rename +
Edit Tank text, 198/200), `r14x_full_strictwhat.txt` (95/200, above).

## 3. Remaining failure kinds

### A. REAL: an old "lots" row with an old Count or Added is still frozen
leg2: 14 seeds (examples 2102, 2220, 2251, 2368, 2010, 2258, 2321, 2085); syncL: 8 seeds (7103 ×5, 7015, 7125, 7239); also
leg2_text 2055, 2044, 2151, 2010. Kinds: `count~oldtext`, `accepted-not-enough~oldtext`, `refused-but-enough~oldtext`.
Rule broken: "rows are no longer frozen" and "a livestock row's number = its baseline + its log entries ... in date
order"; once a Count logged after the text gives the row a number, its old entries dated after that Count must count.
Code: `ensureBase` fishlogic.js:643 (`n === null` and the history replays to a number) falls through to the frozen base at
fishlogic.js:663 (`ids`, `eff`, `sig`), so `replayCount` skips every old entry. Example (2258): B Guppy "lots", old Count 15
dated Oct 30; Edit Tank Guppy = 0, Added 1 dated 30 days back, then Loss 2 dated Oct 30 is refused "Only 1 Guppy On
2026-10-30" though the old Count says 15 that day. Also: a backdated new Count before an old Count gives the new Count's
number (2102: code 1, rules 0), and too-big Losses are accepted (2251, 2368: no number at all, so no check).
Repro: `cd reports/2026-12-18-R5/tester && SKIPDEAD=1 LEGACY=2 MIX="log:10,move:2,etank:2,rename:0,rmrow:0,del:3,eentry:3" TZ=America/Phoenix node run10.js 1 300 2102`

### D. REAL: an old "lots" row's text start is the first touch on each device, so a Count logged after the text is ignored
syncL: 2 seeds (7167, 7120). Kind `text-kept~oldtext`.
Rule broken: "stays text ... until a Count logged after it gives the row a number". Code: fishlogic.js:636 sets
`textAt` to the time this device first gives the row a base (`now`, or just before entries already carrying its id).
7167: phone and Home Assistant apart; HA Edit Tank Neon = 2 (Count, HA gives the row `textAt` = then); phone logs Loss 1
later (phone gives it a later `textAt`); after the sync the phone's newer tank record wins with its later `textAt`, HA's
Count is "before" it, and the row shows "lots" (rules: 2 − 1 = 1; dbg shows `textAt` = the phone's Loss time). 7120 (no
sync involved): a Count logged on tank A, then Edit Entry moves it to tank B's old "lots" row; `fish_edit` gives the row
`textAt` = the edit time, so the Count doesn't end the text.
Repro: `cd reports/2026-12-18-R5/tester && SYNC=1 SKIPDEAD=1 LEGACY=2 MIX="log:10,move:2,etank:2,rename:0,rmrow:0,del:3,eentry:3" node run10.js 1 300 7167` (and 7120)

### B. AGENTS.md gap: the documented number before the first Count can't be reached
leg2: 3 seeds (2098 ×2, 2109); syncL: 2 (7219, 7259). Kinds `count~start?`, `accepted-not-enough~start?`.
"the number before its first Count (`fx.from`, or "(was N)"), else as if that Count matched" gives a negative start when
entries dated before that Count add more than that number (a number typed by hand in between, or entries logged out of
order). AGENTS.md doesn't say what then. The tester uses 0; the code (fishlogic.js:651-660) skips that candidate and takes
"as if the Count matched", then "today minus all effects", then 0. 2098: Guppy 2, old Added 5 / Count 4 / Loss 6, no fx
on the Count; deleting the Count gives 4 in the app, 2 with a start of 0 (both keep `base.off` 2). The app's choice is
reasonable; AGENTS.md should name it. Verdict: spec gap, not an app problem.
Repro: `cd reports/2026-12-18-R5/tester && SKIPDEAD=1 LEGACY=2 MIX="log:10,move:2,etank:2,rename:0,rmrow:0,del:3,eentry:3" TZ=America/Phoenix node run10.js 1 300 2098`

### C. AGENTS.md unclear (leaning app problem): "on a one-row tank" is read when the row first gets its base, not when the voice entry was logged
leg2: 1 seed (2108); syncL: 3 (7131, 7183, 7281). Kinds `count~onerow?`, `accepted-not-enough~onerow?`.
An unmatched old voice word ("fish") on a tank that had one row changed that row in the old build. If another row joins
the tank (a Move, a new animal, an Edit Tank row) before the old row is first touched, `rowOf` (fishlogic.js:577, via
`claim()` at :637) sees two rows and the entry changes no row, so the row's start, deletes and backdated checks are off by
that entry. 7131: B Guppy 3 with old voice Sale "fish" 3 (one-row then); Edit Tank adds Cherry Shrimp to B; deleting the
voice entry leaves Guppy at 3 in the app, 6 by the entry's real effect. AGENTS.md says "so an old entry is counted and
taken back on the row it changed" but "on a one-row tank" doesn't say when. Same family as the accepted renamed-row limit.
Repro: `cd reports/2026-12-18-R5/tester && SYNC=1 SKIPDEAD=1 LEGACY=2 MIX="log:10,move:2,etank:2,rename:0,rmrow:0,del:3,eentry:3" node run10.js 1 300 7131`

### E. Tester limit: one entry edited on both sides before a sync
sync: 2 seeds (3177, 3390); syncL: 1 (7272) (`entry-changed`, and the count that follows from it). The harness keeps both sides' edits
of one entry; the sync rightly keeps the newer record whole ("both changed means newer `updated` wins"). Same as R2/R4.
Repro: `cd reports/2026-12-18-R5/tester && SYNC=1 SKIPDEAD=1 MIX="log:10,move:2,etank:2,rename:0,rmrow:0,del:3,eentry:3" TZ=America/Phoenix node run10.js 1 300 3177`

### F. AGENTS.md conflict (extra text runs only): a row its entries made, then typed "lots" in Edit Tank, goes when its last entry is deleted
base_text 1062, 1155; leg2_text 2155. Kind `row-missing`. "A row an entry made (`base.made`) ... goes when its last entry is
deleted or moved" and "typing text in Edit Tank sets it again" disagree: a typed number logs a Count (so the row stays),
typed text logs nothing, so deleting the Move-in or Added that made the row removes a row the user just typed "lots" into
(fishlogic.js:406). Leaning app problem; AGENTS.md should say which wins.
Repro: `cd reports/2026-12-18-R5/tester && SKIPDEAD=1 MIX="log:10,move:2,etank:2,text:1,rename:1,rmrow:0,del:3,eentry:3" TZ=America/Phoenix node run10.js 1 300 1062`

## Files
- `reports/2026-12-18-R5/tester/lib10.js`, `reports/2026-12-18-R5/tester/run10.js`, `reports/2026-12-18-R5/tester/dbg10.js`, `reports/2026-12-18-R5/tester/batch14.sh`
- `reports/2026-12-18-R5/tester/r14_{base1,tokyo,base2,leg1,rmrow,sync,leg2,syncL,full,rmrow_dead}.txt`, `reports/2026-12-18-R5/tester/r14_times.txt`
- `reports/2026-12-18-R5/tester/r14x_leg2_text.txt`, `reports/2026-12-18-R5/tester/r14x_base_text.txt`, `reports/2026-12-18-R5/tester/r14x_full_strictwhat.txt`
- `reports/2026-12-18-R5/tester/prev/`: earlier r14 runs from before the failure labels were added (same clean counts)
