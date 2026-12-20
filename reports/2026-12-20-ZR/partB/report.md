Report for ZR part B
Commit tested: 3d9f91f

Part B covers four things:
- the Z3 BLOCKER and DATA findings, 1 to 6, and their fixed-case repros
- a new count of the accepted race (Z3 finding 4) and of runs with equal timestamps
- a new run of the Z3 sync chaos test, with the same seeds and with fresh ones
- adding a tank with starting animals on the dashboard, then syncing the phone

## Release blockers

None. The three Z3 blockers (1, 2 and 3) are fixed.

The new findings are listed below. Each needs one of these to happen:
- a setting changed and then changed back on the other device (N1)
- a phone sync that was cut off after it wrote (N2)
- two devices cleaning filters on the same tank (N3)
- a chain of renames while a phone is offline (N4)
- a row removed twice (N5)

N1 is the closest to a blocker. It needs no failure at all, only two devices in ordinary use, and it is new in build 87. The fix is small. That call is yours.

## Z3 findings, one by one

The fixed cases were run from a copy, `REPO=<checkout> node OUT/repro/z3-repros.js`. The output is in `out/repros-output.txt`.

**One change to a repro.** Case 6 (`lateDuplicate`) used to pick its fault by call number (`at: 7`). Build 87 reads Home Assistant's lists again before it writes, so call 7 is now a read, and the case no longer tested what it was meant to. It now picks the first `add_item` on the log. The harness `z3lib.js` has a new `fault.match` for this.

| Z3 finding | Status | What it does now |
|---|---|---|
| 1 DATA (blocker): an edit made after a delete is deleted everywhere | **FIXED** | Both cases print `ok`: Prime stays at 5 bottles on HA, phone and phone2. In the random runs, "edit after delete lost" is 0 in 3,900 same-seed sessions (Z3: 25 to 45 per 300 with two phones) and 0 in 3,900 fresh ones. |
| 2 DATA (blocker): tank settings lost when the other device logs on the tank | **FIXED** for 2a and 2b, with exceptions N1 to N3 below | 2a now gives wcDays 3 / repashy / 26 shrimp. 2b gives last cleaned 2026-11-01. Random runs, same seeds: tank settings lost dropped from 2,037 cases in the 3,300 Z3-scenario sessions (rerun on 6c8ebce with the same harness) to 21 in 3,900 sessions. Fresh seeds: 31 in 3,900. Every case I traced is N1, N2, N3, the race window (finding 4), or a list emptied in HA (by design). |
| 3 DATA (blocker): Replace Everything stuck in "match this phone" | **FIXED** | `left=[]` after the approved sync; the next automatic sync is `done`; the dashboard's later feed entry is kept. The `imports` scenario has 0 syncs that never settle (Z3: 33). |
| 4 DATA: a save during a phone sync is overwritten | **FIXED** for the fixed case | The dashboard's newer wording wins, because a save during the phone's first read is now seen by the second read. The window between that second read and the writes is still there (accepted). The counts are under "Part 2" below. |
| 5 BROKEN: two phones sync and recount a tank for ever | **CHANGED** | The Z3 fixture now settles: 25 writes, 2 follow-ups, then 0 / 0. Syncs that never settle fell from 109 in the 3,300 Z3-scenario sessions to 3 in 3,900 same-seed sessions, and 2 in the fresh run. One new trigger is left (N5). |
| 6 BROKEN: a record held twice under one id | **FIXED** | 6b: notes "1 duplicate supply in Home Assistant (removed)"; Prime is held once. 6 (with the repro fixed as above): the late add is cleaned up on the next sync, and the dashboard and phone both say Neon 4. Duplicate ids: 0 in both runs (Z3: 3). |

Two other cases in `z3-repros.js` still print FAILS: 5 and 5b, the dashboard's supply save or delete with a lost reply. That is Z3 finding 7 (CONFUSING), which is not part B's. It is unchanged.

## Part 2: same-instant writes and equal timestamps

I ran the same seeds against the Z3 commit (6c8ebce, in `/root/w/zw3`) with the same harness, so the numbers are like for like. The output is `out/run-baseline-6c8ebce.txt`.

**Writes in the same instant (finding 4).** These are saves made inside another device's sync, in the `race` scenario (300 sessions each):

| | 6c8ebce | 3d9f91f |
|---|---|---|
| saves made inside another device's sync | 9,558 | 12,414 |
| a newer change overwritten or brought back (tank settings included) | 95 | 17 |
| a record lost | 24 | 8 |
| a removed version not in `before-ha-change.json` | 7 | 6 |

The `chaos` scenario went the same way: 47 cases in 3,457 races before, 14 in 4,339 now. **Not worse.**

**Equal timestamps and settling.** "Ties" counts the sessions where, at the start of the settle, two devices held different versions of a record with the same `updated`. The rest counts sessions that needed 6 or more settle rounds, or never settled.

| | 6c8ebce | 3d9f91f |
|---|---|---|
| sessions with ties | 32 | 45 |
| 6 or more settle rounds | 316 | 200 |
| never settled | 109 | 3 |
| never settled because of a tie | — | 1 (race seed 35) |

These count the 11 Z3 scenarios only. I didn't split the sessions that needed 6 or more rounds by whether they had a tie, so I can't say exactly how many tie sessions needed more than one sync. The tie detector also counts any record held in two versions with one `updated`. Ties went up, but settling got faster overall, and only one tie case never settled.

The tie in race seed 35:
- An Added and a Count of Guppy have the same date and the same timestamp `ts` (both 1796163579920). One was logged by the phone and one by the dashboard, in the same millisecond.
- The two phones put them in different orders, so the phone says 11 and phone2 says 6, and they swap on every sync.
- Replay: `REPO=… node OUT/repro/zr-loop-replay.js OUT/out/loop-fixture-race-35.json p1-tank`. The output is in `out/loop-replay-35.txt`.

This is the accepted case. A tie-break on the entry id in the replay order would end it. **Not worse.**

## New findings, worst first

### N1. DATA (new in build 87): a setting changed and changed back on one device loses to an older change from another

Repro: `REPO=<checkout> node OUT/repro/zr-stale-base.js`, the last two cases. The output is in `out/stale-base-output.txt`.

Steps:
1. The phone and the dashboard are synced. Rack has water change every 7 days.
2. The phone goes offline and sets the water change to every 3 days (Edit Tank).
3. 10 minutes later the dashboard sets it to 5 days. 10 minutes after that, the dashboard sets it back to 7 days.
4. The phone comes online and syncs.

- **Expected:** 7 days. That is the latest change, and `fat.wcDays` on HA is newer than the phone's.
- **Actual:** 3 days on HA and on the phone.
- The same happens to food (pellets, then flakes again), and to any other setting.
- The random runs hit this without any fault: fresh seed 70185 in `two` (food).
- On the Z3 commit, every one of these cases passes, so this is new.

**Cause:** `mergeTankFields` (`app/www/sync.js:141-157`) uses `merge3` (`:113-115`).
- When one side's value equals the last-sync value, the other side's value is taken. The `fat` stamps are not looked at.
- The per-setting stamps are compared (`theirs`, `:145`) only after that point, when both sides changed the value.
- So a setting changed and changed back counts as unchanged.

**A possible fix:** when both sides have a `fat` stamp for the setting, take the side with the later stamp, even when one value equals the last-sync value.

### N2. DATA: after a phone sync that wrote but didn't finish, the next sync judges tank settings against an old copy

There are two repros:
- `REPO=… node OUT/repro/zr-stale-base.js`, cases 1 and 3 (out/stale-base-output.txt)
- `REPO=… node OUT/repro/zr-newtank-left.js` (out/newtank-left-output.txt)

A sync can write to both sides and then not finish:
- the connection drops on the read after the writes (`Couldn't read todo.fish_tanks … Connection lost`), or
- another device saves during the sync, so something is left over.

In both cases the phone's last-sync copy is not updated (`sync.js:560`, saved only when nothing is left). The next sync then joins tank settings against an older copy, or against no copy at all.

**(a) An old copy. Another device's newer change is lost** (new in build 87; the Z3 commit passes it):
1. The dashboard changes Rack's water change from 7 to 5 days.
2. The phone syncs and gets 5, but the connection drops after the writes.
3. The dashboard sets 7 again.
4. The phone syncs normally.

- **Expected:** 7. **Actual:** 5 on both sides.
- The same happens when the dashboard deletes a Filter Clean and logs it again. The Sponge then says last cleaned 2026-11-10, while the 2026-12-09 clean is in the log.

**(b) No copy. This is Z3 finding 2 again, for that tank:**
1. The dashboard adds a tank, Shelf.
2. The phone gets it in a sync that is cut off, or that has a dashboard save during it.
3. The phone, offline, archives Shelf, or sets its water change to 3 days and food to repashy.
4. The dashboard logs an Added on Shelf.
5. The phone syncs.

- **Expected:** archived (or 3 days / repashy). **Actual:** not archived (or 7 days / flakes) everywhere.
- With a plain first sync the change is kept.
- The random runs found this in `chaos`, `cutw` (cut-off syncs), `lists` and `race`, for example a tank archived on phone2 coming back unarchived.

**A possible fix:**
- After a sync that applied its writes, save the last-sync copy for every record that now matches on both sides, even when something else is left over.
- Where there is no copy, compare the `fat` stamps setting by setting, which N1's fix also gives.

### N3. DATA (minor): gear shares one "when changed" stamp, so a newer filter clean can lose

Repro: `REPO=… node OUT/repro/zr-gear-stamp.js`. The output is in `out/gear-stamp-output.txt`.

Steps:
1. The dashboard logs the Sponge cleaned on Dec 8.
2. The phone, offline, logs the Sponge cleaned on Dec 9.
3. The dashboard logs the Canister cleaned.
4. The phone syncs.

- **Expected:** Sponge last cleaned 2026-12-09, the newest Sponge clean in the log.
- **Actual:** 2026-12-08 on both sides, so the filter reminder is a day early.
- Without step 3 it is right.
- In the random runs this was the most common leftover tank case. Examples:
  - two-phone seeds `lists 24` and `chaos 118`
  - fresh seeds 70003 and 70191

**Cause:**
- Gear is joined per name and per field (`sync.js:147-149`).
- Only one stamp, `fat.equipmentList` (`app/www/fishlogic.js:137`), records when the gear changed. Any later change to any piece of gear makes that side's whole list "later".

**A possible fix:** stamp gear per name and field, for example `fat["equipmentList:Sponge:last"]`.

### N4. BROKEN (worse than KNOWN_ISSUES): two rows with the same name after a chain of renames while a phone was offline

Repro: `REPO=… node OUT/repro/zr-duprow-replay.js`. It replays the saved state of race seed 70038 just before the settle (`out/fixture-race-70038.json`), and the output is in `out/duprow-replay-output.txt`. I didn't shrink it further. The dashboard rename happened before the phone's second read, so this is not the accepted race window.

The state before the syncs:
```
before: HA     Guppy 5 [r-p2-tank-neon], Platy 9 [r-p2-tank-guppy]
        phone2 Neon 7 [r-p2-tank-neon], Guppy 2 [r-p2-tank-guppy], Platy 2 [r-p2-tank-platy]   (offline for hours; Platy is new)
```
Meanwhile, on the other devices:
- the old Guppy row was renamed Cherry Shrimp, then Platy
- Neon was renamed Guppy

The syncs:
```
  phone sync: toast "↩️ After Sync: … Renamed Neon To Guppy In P2 Tank ~9 · Kept The Name Guppy In P2 Tank ~9: Platy Is Taken"
after:  HA Guppy 7 [r-p2-tank-neon], Guppy 7 [r-p2-tank-guppy], Platy 2 [r-p2-tank-platy]   (the same on both phones)
FAILS two rows named guppy after the sync
```

- **Expected:** no two rows with one name. KNOWN_ISSUES says "the kept row becomes 'Name 2'".
- **Actual:**
  - two rows named Guppy on every device
  - Edit Tank refuses to save that tank ("is in the livestock list twice") until one is renamed
  - entries by name (voice) go to the first row
- **Counts:** they match the log; the recount after the settle changes nothing.
- **Cause:** the recount's "Kept The Name X: Y Is Taken" (`app/www/fishlogic.js:1096`) puts the old name back without checking that the old name is free.
- On the Z3 commit, this seed ends without duplicate rows.

### N5. BROKEN (Z3 finding 5, a third trigger): a row removed twice makes two phones undo each other for ever

Repros: `REPO=… node OUT/repro/zr-loop-replay.js`. It replays race seed 254 (`out/loop-fixture-race-254.json`, output in `out/loop-replay-254.txt`). Chaos seed 18 is the same: `… zr-loop-replay.js OUT/out/loop-fixture-chaos-18.json p1-tank`. I couldn't shrink it to a short script: `zr-gone-twice.js` follows the plain path and settles (`ok`).

What happens:
1. Phone2 removed Neon early (`goneAt` 148569120).
2. Entries kept the row ("logged since it was removed").
3. The phone removed Neon again much later (`goneAt` 206321160).

Phone2's tank still carries the first removal time (`goneAt` is kept although the row is no longer in `gone`), and its recount judges the second removal by it. The output:
```
11 phone  toHA=1  HA: Guppy 3 | gone [...,"r-p2-tank-neon"] goneAt {"r-p2-tank-neon":1796206321160}
12 phone2 toPhone=1 toast "Kept Neon In P2 Tank ~9 (Logged Since It Was Removed)"
14 phone2 toHA=1  HA: Guppy 3, Neon 5 | gone [...] goneAt {"r-p2-tank-neon":1796148569120}
56 HA writes in 14 syncs; STILL LOOPS
```

- **Cause:**
  - The recount gets the phone's own `goneAt` (`app/www/app.js:569`, `:590`).
  - `joinGone` keeps the winning record's `goneAt` (`sync.js:171`).
- **A possible fix:** take the later `goneAt` per row id, and drop a row's `goneAt` when it leaves `gone`.
- In the runs: 2 sessions of 3,900, plus the tie case in Part 2.

## Part 4: adding a tank with starting animals on the dashboard — clean

Repro: `REPO=… node OUT/repro/zr-dash-addtank.js`. The output is in `out/dash-addtank-output.txt`.

How it was tested:
- The real card runs in jsdom in dashboard mode. FishLogic runs in the card, and saves go as todo actions to a fake Home Assistant (test61's).
- Then a phone with the real `sync.js`, Store and localhass syncs twice.

| Case | Result |
|---|---|
| A. New tank Nano 5 with Neon 5 ($12.50) and Amano Shrimp 10 | ok: "✅ Added Nano 5 · 2 Added Entries"; both entries on `nano-5`; the phone matches; the second sync plans nothing |
| B. Z2 K1: QT with Guppy 3, renamed Old QT, then a new QT with Neon 5 and Amano 10 | ok: QT is `qt-2` with Neon 5 and Amano 10; Old QT `qt` keeps Guppy 3; the phone matches |
| C. New tank "Shrimp-Rack" next to Shrimp Rack (id `shrimp-rack`) | ok: `shrimp-rack-2` gets Neon 4; Shrimp Rack is untouched |
| D. B, with the first Added failing to save | ok: "⚠️ QT Saved. Not Logged (Added To The Tank Only): Neon × 5"; both rows are on the new QT only; the phone matches |

On the Z3 commit, B and C put the animals on the old tank, which confirms the harness catches K1.

One POLISH point: in case D the rows show as "Amano 10, Neon 5", not in the form's order. `_lsOrder` runs only when every Added saved (`cards/animal-room-cards.js:2541`).

## Part 3: the Z3 chaos run again

`out/run-final.txt` uses the same seeds as Z3. `out/run-fresh.txt` uses fresh seeds from 70001. Each has 300 sessions × 150 steps for each scenario:
- the Z3 scenarios: pair, two, three, skew, cut, kill, lists, race, late, chaos, imports
- two new ones, cutw and latew

The two new scenarios exist because build 87 reads the four lists again before it writes. Z3's fault index (`at: 1-14`) now lands on that read more often than on a write. cutw and latew move faults 4 calls later, so writes are hit as often as in Z3.

The `lists` and `chaos` rows were run again with the final harness, in `out/run-*-lists-chaos.txt`.

| Same seeds, 300 sessions each | clean | what's left |
|---|---|---|
| pair, two, three, skew, imports | 300 | — (skew: 13 cases on the accepted clock list) |
| cut | 292 | 8 Z3 #7 (CONFUSING, not B's), 1 came-back after the dashboard's lost-reply delete (#7) |
| kill | 298 | 2 Z3 #8 (marker lost on a kill, as before) |
| lists | 298 | 2 tank settings (N2/N3) |
| race | 269 | 31 race window (accepted, Part 2), 5 tank settings (race window, N2, N3), 2 never settle (N5, tie) |
| late | 296 | 4 Z3 #7 |
| chaos | 274 | 14 race window, 7 tank settings (N2, N3), 1 never settles (N5), 3 Z3 #7, 1 Z3 #8, 2 came-back after the deletion list was emptied in HA (by design) |
| cutw / latew | 287 / 294 | 8 / 4 Z3 #7, 5 / 2 tank settings (N2: cut-off syncs) |

The fresh seeds gave the same kinds of failure, plus a few cases I didn't trace one by one: 1 session with duplicate rows (N4, seed 70038), 1 count changed by a recount after the settle, and 2 records that never settled (one in race, one in late). Every other kind is in the table.

The 5,000-entry log run (`out/run-big.txt`, 25 sessions with all chaos, 378 s) came out 24 of 25 clean. The one failure is a tank setting overwritten inside the accepted race window. Z3 had 15 tank settings lost and 1 Z3 #7 case on the same seeds.

**Harness changes** (all in `OUT/repro`; the code under test is unchanged):
- **Tanks are judged setting by setting.** Build 87 joins tanks per setting, so the ledger now expects each setting as its own last change left it. Gear is checked per name and field, and the new `fat` field is ignored.
  - A gear's last-cleaned date that equals the newest Filter Clean left in the log counts as right.
  - A tank list emptied in HA after the change counts as by design.
  - I checked this on the Z3 commit: the same seeds give about the same counts as Z3 published (pair 187 / two 111 / three 107 clean, against Z3's 187 / 111 / 107).
- **Losses inside the accepted race window are counted on their own.** A loss where the last change or the kept change was made inside another device's sync is counted as race-overwrite or race-lost.
- **A dashboard delete hidden by a race is still recorded.** When another device's sync put the record back during the dashboard's delete, that delete is still recorded as the dashboard's own.
- **New outputs and scenarios:** settle-round histograms, tie detection, `fault.match`, and the cutw / latew scenarios.

## Clean areas

- Z3 findings 1, 3 and 6, in the fixed cases and in 7,800 random sessions.
- Phone killed mid-save or mid-sync: saves were all or nothing, and the `recount-owed` file was always cleared.
- `before-ha-change.json` and `before-last-sync.json`, with the race-window exceptions already in Z3.
- Lists emptied or deleted in Home Assistant, and phone files lost.
- Duplicate ids, unknown records and negative counts: none.
- Clock skew stays within KNOWN_ISSUES.
- Adding a tank with starting animals on the dashboard (Part 4).

## Not covered

- A real Home Assistant (`local_todo` timing, calls finished after the socket closes).
- The phone app shell in jsdom: the sync flow is the Z3 mirror of `app.js`.
- N4 and N5 are given as saved-state replays, not as short scripts.

## Final summary

- DATA: N1 — a setting changed and changed back on one device loses to an older change from another (new in build 87)
- DATA: N2 — after a sync that wrote but didn't finish, tank settings are judged against an old last-sync copy or none (a newer change is lost, or Z3 #2 again for that tank)
- DATA: N3 — gear shares one change stamp, so a newer filter clean can lose to an older one (minor)
- BROKEN: N4 — two rows with the same name after a rename chain while a phone was offline (KNOWN_ISSUES promises "Name 2")
- BROKEN: N5 — Z3 #5 third trigger: a row removed twice loops for ever between two phones (3 of 3,900 sessions)
- POLISH: Part 4 D — after a failed starting Added, the new tank's rows aren't in the form's order
- Z3 #1 FIXED · #2 FIXED (except N1–N3) · #3 FIXED · #4 FIXED for the fixed case; race window counts fell (accepted) · #5 CHANGED (109 → 3 never settle) · #6 FIXED

Release blockers: none
