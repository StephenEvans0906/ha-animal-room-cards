Report for ZR2 part B
Commit tested: b233168

Part B covers three things:
- the ZR repros for release blocker 2 and findings 3, 4, 8, 9 and 10
- the merge rules changed on purpose (AGENTS.md "How the app syncs"), including the dashboard-through-scripts path
- regression: the A sync checker in all scenarios, and the Z3 chaos run (same seeds and fresh seeds)

All repros run from any folder as `REPO=<checkout> node OUT/repro/<file>.js` (REPO defaults to `/root/w/zr2wB`).
`OUT/repro/runall.sh` runs everything (`REPO=<checkout> ZR=<3d9f91f checkout> sh runall.sh`). The output is in `OUT/out/`.
Where I compare with ZR, I ran the same script against the ZR commit 3d9f91f (`/root/w/zrwB`, only read).

## Release blockers

1. **BLOCKER, DATA (worse than ZR): Z3 #2 is back for setting changes made through Home Assistant's own scripts on a tank
   that has no `fat` stamps.** Details are in finding 1 below. It passes on 3d9f91f and fails on b233168.
   - It needs no fault. Two devices in ordinary use are enough, as long as the setting is changed through one of:
     the dashboard with `use_scripts: true`, the Ask box, voice, or an automation.
   - Build 88 stamps no setting when a tank is added. So "no stamps" covers every tank from before build 87, and every
     tank added since, until its settings are edited once in the app or the card.
   - AGENTS.md documents it ("a tank never stamped keeps the newer record's settings"). I'm listing it as a blocker
     under Z1's rule (passed before, fails now). It's your call.

ZR blocker 2 is **FIXED** for the app and for the dashboard card's default path. It still happens through Home
Assistant's own scripts (finding 2), the same as on 3d9f91f.

## The ZR findings, one by one

| ZR finding | Status | What it does now |
|---|---|---|
| Blocker 2 DATA: a setting changed and changed back loses to an older change | **FIXED** (app and card), **STILL BROKEN** through HA scripts (finding 2) | `zr-stale-base.js` last two cases: `ok` (HA 7 / phone 7; "flakes" / "flakes"). Through the card's own save path (`zr2-ha-scripts.js` case 6), the change back wins: 7. That case fails on 3d9f91f (3). A sync checker: no "not-latest-edit" left (see Regression). |
| 3 DATA: a sync that wrote but didn't finish leaves an old last-sync copy | **FIXED** | `zr-stale-base.js` cases 1 and 3: `ok`, both with the sync cut off after its writes. The output says: "that sync: error (Couldn't read todo.fish_tanks … Connection lost); last sync: done; HA 7, phone 7". `zr-newtank-left.js`: all 6 cases `ok` ("Shelf in the phone's last-sync copy: true"). One gap is left: a sync that fails *during* its writes (finding 3, cutw seed 185). |
| 4 DATA (minor): gear shares one stamp | **FIXED** | `zr-gear-stamp.js`: Sponge 2026-12-09 on both sides, with and without the Canister clean. fat has `equipmentList:Sponge` and `equipmentList:Canister`. |
| 8 BROKEN: two rows named Guppy after a chain of renames | **FIXED** | `zr-duprow-replay.js`: the rows are Guppy 6 [r-p2-tank-neon], **Guppy 2** 7 [r-p2-tank-guppy], Platy 2. The output says "ok no two rows share a name", and the entries by row id match the counts. The toast's wording is odd (POLISH 6 below). |
| 9 DATA: tank id "constructor" not kept in sync memory | **FIXED**, repro **CHANGED** | The sync memory now keeps both "constructor" and "plain". The ZR repro now prints `LOST` for **both** tanks, including "plain". That is because it saves tanks with no `fat`, so by build 88's documented rule the newer record wins. Updated repro `zr2-constructor-id.js`: both ids keep both edits when stamped, and when HA's edit is unstamped on a stamped tank. With no stamps anywhere, both behave the same (the newer record wins, as documented). |
| 10 BROKEN: a row removed twice makes two phones undo each other | **FIXED** | `zr-loop-replay.js`: race 254 settles after 6 syncs (0 writes in the last 8), chaos 18 after 4, race 35 (the same-ms tie) after 2, and Z3's own fixture too. All devices agree, e.g. "Neon 3 [r-p2-tank-guppy]" everywhere. On 3d9f91f the same three still loop. |

**Repro changes:**
- `zr-loop-replay.js` used to say "STILL LOOPS" whenever the 14 syncs wrote more than 2 records in total, which counts
  the first settle. It now judges by the last 4 syncs and prints each device's end state. On 3d9f91f it still says
  STILL LOOPS ("writes in the last 4 syncs: 3; devices agree: false").
- `zr-constructor-id.js` is kept as it was. `zr2-constructor-id.js` is the version for build 88's rules.

## Findings, worst first

### 1. DATA (BLOCKER, worse than ZR): an HA-script setting change on an unstamped tank is lost when the other device later writes the tank

Repro: `REPO=… node OUT/repro/zr2-ha-scripts.js`, cases 1, 1b, 1c and 7.
- Output on b233168: `out/zr2-ha-scripts-output.txt`
- Output on 3d9f91f: `out/zr2-ha-scripts-on-3d9f91f.txt`, where all four print `ok`

The YAML scripts aren't in the repo. I modelled their edit as test98 does: `dict(old, **changes)` with a new `updated`
and `fat` untouched.

Steps (case 7):
1. Add a tank on the phone in build 88 (Add Tank, water change 7 days). Sync.
2. The phone goes offline.
3. On the dashboard with `use_scripts: true` (or via the Ask box or voice), set the water change to 5 days.
4. On the offline phone, log Added Neon 3 on that tank.
5. The phone syncs.

- **Expected:** 5 days. It is the only settings change. This is Z3 #2's case.
- **Actual:** `HA 7, phone 7 … HA fat null`.
- The same happens to:
  - a filter clean by voice (case 1b: the Sponge stays 2026-11-10; the clean entry is in the log)
  - Archive (case 1c: the tank comes back unarchived)
  - an older tank (case 1)

**What is not affected:**
- The dashboard card's default path stamps its change, so it is kept (case 6b `ok`).
- If either side ever stamped a setting of that tank, the change is kept (cases 1d and 2 `ok`).

**Cause:**
- `app/www/sync.js:157`: `byValue` is true only when `fat` exists on one side or at the last sync. Without it, `when()`
  (`:164`) sees no change on either side, and the newer record's settings win (`pickSide` returns "w").
- `app/www/fishlogic.js:348`: Add Tank writes the record without `fat` (`fieldStamp`, `:137`, runs only on edits).
- test94's Z3 #2a case was changed in f22d55b to use stamped records, so the suite no longer covers an unstamped tank.

**A possible fix:**
- Compare by value against the last sync for unstamped tanks too, as 3d9f91f did. A change back can't be seen without
  stamps either way.
- Stamp every setting when a tank is added.
- Have the YAML scripts write `fat` for what they change (that also fixes finding 2).

### 2. DATA: ZR blocker 2 still happens through Home Assistant's own scripts (a change back can't be seen)

Repro: `zr2-ha-scripts.js` case 3. It behaves the same on 3d9f91f.

Steps:
1. The tank is stamped and synced. Water change is every 7 days.
2. The offline phone sets 3 days.
3. Later, HA's script sets 5, then 7 again.
4. The phone syncs.

- **Expected:** 7 (the latest change).
- **Actual:** 3 on both sides.
- For booleans the result happens to be right (case 3b: archived and unarchived, then false wins).

**Cause:** HA's scripts keep the old `fat`, so `sync.js:164` sees HA's side as changed only by value. A value equal to
the last sync's counts as "not changed". This is inherent to unstamped edits, as AGENTS.md describes.

**Fix:** the YAML `script.fish_tank_update` and `script.fish_log` stamp `fat[k] = now` for each setting they change.

### 3. DATA (minor): a piece of gear changed back loses to the other side's change of that piece

Repro: `REPO=… node OUT/repro/zr2-gear-pieces.js`, the last two cases (`out/zr2-gear-pieces-output.txt`). It behaves the
same on 3d9f91f.

Steps:
1. The phone, offline, sets the Sponge's interval to 7 days.
2. Later, the dashboard sets 10, then 14 again (or the other way round).
3. The phone syncs.

- **Expected:** 14 (the latest change).
- **Actual:** 7 on both sides.

**Cause:**
- The per-piece stamps pick the later side correctly.
- But when both sides changed the piece, `one()` (`app/www/sync.js:172-174`) joins the two piece objects key by key with
  `merge3`. `merge3` returns the other side's value whenever the later side's equals the last sync (`:118`). That is the
  blocker 2 pattern inside one piece.

**Where it matters:**
- Interval and kind edits.
- A last-cleaned date, after a sync that failed during its writes. Random cutw seed 185 (`out/trace-cutw-185.txt`):
  1. The phone logged a Canister clean.
  2. A sync failed with "Home Assistant returned an error" after writing the tank, so no last-sync copy was saved.
  3. The phone deleted the clean.
  4. The next sync kept 2026-12-01, although the clean is gone from the log.
- For ordinary cleans and deletes the by-value join gives the date that matches the log, so I'd call this minor.

**A possible fix:** when the per-piece stamps say both sides changed a piece, take the later side's whole piece.

### 4. DATA (minor): an unstamped script change is timed by the record's `updated`, so it can beat a later stamped change

Two repros. Both behave the same on 3d9f91f.

**a) `zr2-ha-scripts.js` case 4**

Steps:
1. HA's script sets water change 5.
2. Later, the offline phone sets 3 (stamped).
3. Later still, the dashboard card logs Added on the tank. This bumps HA's `updated`.
4. The phone syncs.

- **Expected:** 3 (the phone's change is later than the script's).
- **Actual:** 5.

**b) `zr2-script-stamp-3dev.js` (three devices)**

Steps:
1. The phone sets 3 at 10 min.
2. Phone2 sets 9 at 20 min.
3. HA's script sets 5 at 30 min.
4. The phone syncs: 5 wins, but the joined record keeps `fat.wcDays` = the phone's 10-min stamp. The output says
   "fat.wcDays 600000 ms after start".
5. Phone2 syncs: its 20-min stamp now beats the 10-min stamp.

- **Expected:** 5.
- **Actual:** 9 everywhere.

**Cause:** `app/www/sync.js:201` keeps the larger of the two stamps, not the time of the change that won.

**Fix:** stamp the winning change's time (`wt`/`lt`) in the joined `fat`. A stamped script (finding 2's fix) also ends
case 4.

### 5. POLISH: the recount's "Kept The Name" toast names the new name

`zr-duprow-replay.js` shows: "Kept The Name Guppy 2 In P2 Tank ~9: Platy Is Taken".
- The row was given a new name ("Guppy 2"); it didn't keep a name.
- Something like "Named It Guppy 2: Platy Is Taken" would be clearer.
- Source: `app/www/fishlogic.js:1136`.

### Not a finding: gear order

A gear reorder on one side is lost when the other side wins the piece join: the order follows the newer record.
Edit Tank has no way to reorder gear, so this can't be reached from the screen (`zr2-gear-pieces.js` case 5 on both
commits).

## The merge rules changed on purpose (AGENTS.md)

| Rule | Result |
|---|---|
| Per-setting stamps; a change back counts | OK in the app and the card: `zr-stale-base.js` cases 5 and 6, and `zr2-ha-scripts.js` case 6. Not through HA scripts (finding 2), and not inside one piece of gear (finding 3). |
| HA script edits with no stamp, on a tank with stamps anywhere, count as changes timed by `updated` | OK as described. Checked: one setting each side (2, 2b, 8), archive (3b), a voice filter clean against a phone clean of the other filter (5), and a tank stamped only on the phone (1d). Limits: findings 2 and 4. With a script that *drops* `fat` instead of keeping it (`DROPFAT=1`), the same cases give the same results. I couldn't check what the real YAML does, because it isn't in the repo. |
| A never-stamped tank keeps the newer record's settings | Behaves as described, and that is release blocker 1 for the scripts path. The A checker (raw records, no stamps) is back to 6c8ebce's numbers because of this rule. |
| Gear merges piece by piece | OK: `zr-gear-stamp.js`, and `zr2-gear-pieces.js` cases 1–4 and 6 (a rename against the other side's clean, a removal against a later clean, a clean against a later removal, a Heater added on both sides, an interval change against a clean). Exception: finding 3. |
| Dashboard through scripts | Tried with the HA script modelled from test98 (`dict(old, **changes)`), in `zr2-ha-scripts.js` (14 cases) and `zr2-script-stamp-3dev.js`. I didn't run the real card with `use_scripts: true` in jsdom: with that config the card only calls `script.fish_tank_update` (`cards/animal-room-cards.js:1337`), so what lands in the list is whatever the YAML does. |

## Regression

### A sync checker (`/root/w/r2/duet-A.js 1000`, all scenarios)

Output: `out/A-run.txt`. The copy `repro/duet-A-seeds.js` lists every failing seed with `SEEDS=1`.

| Scenario | 6c8ebce (Z1) | 3d9f91f (ZR) | b233168 |
|---|---|---|---|
| basic | 1000 | 904 | **1000** |
| skew | 751 | 698 | 751 |
| cutoff | 1000 | 896 | **1000** |
| kill | 976 | 871 | 974 |
| review | 989 | 902 | 989 |
| combined | 760 | 688 | 756 |

- "not-latest-edit" with no cause: 0 in every scenario. ZR had 64 to 107 per scenario.
- Every remaining failure is in a category that 6c8ebce also had: `:skew` (clocks, KNOWN_ISSUES), `lost-marker`
  (Z3 #8), `silent-wipe`, and `phone-wipe`.
- I diffed the failing seeds against 6c8ebce for kill and combined (`out/A-seeds-*.txt`). The differences are only
  within those categories: kill 26 against 24 lost-marker, and a few skew seeds moved. The call counts differ
  slightly, so the random streams drift.
- The A checker's HA writer saves raw records with no `fat`. Under build 88 such a tank is "never stamped", so the
  newer record wins, which is what A's oracle expects. That is consistent with the documented rule, but it means A
  doesn't test the stamp logic.

### Z3 chaos (13 scenarios × 300 sessions × 150 steps)

Output: `out/run-final.txt` (same seeds as Z3 and ZR) and `out/run-fresh.txt` (seeds from 70001). Each took about
11 minutes.

The harness is ZR part B's, unchanged except for an env-gated debug print (`DBGP`) in `devices.js`.

| Same seeds | ZR (3d9f91f) clean | b233168 clean | What's left on b233168 |
|---|---|---|---|
| pair, two, three, skew, imports | 300 each | 300 each | — |
| cut | 292 | 292 | 8 Z3 #7 (not B's), 1 came-back (#7), as ZR |
| kill | 298 | 298 | 2 Z3 #8, as ZR |
| lists | 292 / 298 | **300** | — |
| race | 269 | **277** | 12 race-overwrite (ZR 17), 8 race-lost, 6 no-ha-copy (race window, accepted, as ZR), 3 tank settings (35, 132: also ZR; 171: see below) |
| late | 296 | 296 | 4 Z3 #7 |
| chaos | 274 | **286** | 5 race-overwrite (ZR 11), 3 tank settings (9: also ZR; 205, 264 not traced), 2 Z3 #7, 1 Z3 #8, 2 came-back (list emptied in HA, by design), 2 no-ha-copy + 1 race-lost (race window) |
| cutw | 287 | **290** | 8 Z3 #7, 2 tank settings (151 and 185, both also ZR) |
| latew | 294 | **296** | 4 Z3 #7 |

Across all 13 scenarios on the same seeds:
- **Never settled: 0** (ZR: 3).
- **Devices differ at the end: 0** (ZR: 3).
- **Tank settings lost: 8** (ZR: 21).

**Fresh seeds** (ZR's own fresh run in brackets):
- 3,900 sessions; 3,849 clean [3,809].
- Tank settings lost: 7 [about 37].
- No never-settle [2], duplicate row [3], devices-differ [2] or counts-off [1].
- The rest is Z3 #7 (23), the race window and Z3 #8.

**The tank-setting cases I traced:**
- **race 171 (new on these seeds):** phone2's sync ran inside the phone's sync, after the phone's second read. The
  phone then wrote its older tank over phone2's merged one. That is the accepted race window, counted as
  "tank-edit-lost" only because the harness classes *saves* inside a sync as races, not nested *syncs*.
  - Because the overwrite carried no stamps for phone2's settings, the next sync takes the missing stamp as a change
    timed by `updated` (`sync.js:164`), so the loss stays.
  - Trace: `out/trace-race-171.txt`.
- **cutw 185:** finding 3. Trace: `out/trace-cutw-185.txt`.
- **cutw 151 (also on ZR):** after a restart and a cut sync, the phone and HA held the tank with the same `updated` and
  the same `fat`, but different Canister dates. I didn't find how they got there.
  - Trace: `out/trace-cutw-151.txt`.
  - Not new.

**Nothing in the chaos runs is worse than ZR.** The only thing worse than ZR is release blocker 1. The harness can't see
it, because its dashboard saves through fishlogic, which stamps.

### Other part B repros (older set)

| Repro | Result |
|---|---|
| `z3-repros.js` | Z3 1, 2a, 2b, 3, 4, 6, 6b, 7: `ok`. 5 and 5b still FAIL (Z3 #7, CONFUSING, not B's, unchanged). |
| `zr-gone-twice.js` | ok |
| `zr-lostfiles-tank.js` | ok |
| `zr-dash-addtank.js` | A–D ok. In D the rows are now in the form's order ("Neon 5, Amano 10"), so ZR 19 looks fixed. |

## Clean areas

- ZR 3, 4, 8, 9 and 10 in their repros.
- A change back made in the app or through the card's default path.
- Gear per piece, apart from a piece changed back (finding 3).
- `agreedBase` after a sync cut off reading back.
- The A checker is back to Z1's numbers.
- In the chaos runs: no endless syncs, no duplicate rows, no devices left disagreeing, no duplicate ids.

## Not covered

- **The real Home Assistant YAML scripts.** They aren't in the repo. Findings 1, 2 and 4 use test98's model of them,
  and if the real scripts drop `fat` the results could differ (I tried that model too; the cases tested came out the
  same).
- **The card with `use_scripts: true` in jsdom.** The card only forwards to the script there.
- **Untraced cases.** Six of the eight same-seed tank-setting cases and most fresh ones weren't traced one by one.

## Final summary

- BLOCKER (DATA, worse than ZR): 1. A setting changed through Home Assistant's own scripts (`use_scripts: true`, Ask box,
  voice, automations) on a tank with no `fat` stamps (every older tank, and every tank added in build 88 until its
  settings are edited once) is lost when the other device later writes the tank. Z3 #2 is back for that path.
- DATA: 2. ZR blocker 2 still happens through HA's own scripts: a change back made there can't be seen (same on ZR).
- DATA (minor): 3. A piece of gear changed back loses to the other side's change of that piece (`merge3` inside the
  piece).
- DATA (minor): 4. An unstamped script change is timed by the record's `updated`, and the joined stamp keeps the older
  time, so the wrong change can win.
- POLISH: 5. "Kept The Name Guppy 2 … : Platy Is Taken" names the new name.
- ZR blocker 2: FIXED (app and card), STILL BROKEN through HA scripts (finding 2). ZR 3: FIXED. ZR 4: FIXED.
  ZR 8: FIXED. ZR 9: FIXED (repro changed). ZR 10: FIXED.
- Regression: the A checker is back to 6c8ebce's numbers. Z3 chaos is better than ZR on both seed sets.

Release blockers: 1 (an HA-script setting change on an unstamped tank is lost when the other device later writes the tank)
