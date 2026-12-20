Report for ZR2 part A
Commit tested: b233168

Scope (part A): (1) re-run the repros of ZR release blocker 1 (plural twin rows share a row id) and ZR findings 5, 6, 7,
13 and 16; (2) check that a Move of "Guppy" into a tank with one "Guppies" row adds to that row (plurals ignored, only
when exactly one row fits), including when two rows could fit; (3) the Z2 logic and screen fuzzers with fresh seeds.
Everything ran in the app shell in jsdom (local mode, no Home Assistant), as in Z2 and ZR, from a detached checkout of
b233168 (`/root/w/zr2wA`).

## Release blockers

None in part A. ZR blocker 1 is FIXED (both its causes), and nothing new turned up.

## 1. ZR findings re-checked

| ZR finding | Status | Evidence |
|---|---|---|
| Blocker 1 BLOCKER, DATA: plural twin rows share a row id after a rename | **FIXED** (both causes) | below |
| 5 DATA: old entry of a renamed row, moved by Edit Entry onto a new row of its old name, counts on both | **FIXED** | `repro-edit-what-renamed.js`: Endler 14, Guppies 6; Loss Endler 1 → 13; `fish_recount` changes nothing (out/repro-edit-what-renamed.txt) |
| 6 DATA: a renamed row claims a Count that changed no row | **FIXED** | `repro-floating-count-rename.js`: Guppies 4 after Loss 1 (was 12) (out/repro-floating-count-rename.txt) |
| 7 CONFUSING: a stale Undo survives Replace Everything | **FIXED** | below |
| 13 CONFUSING: Added → Note removes the row without saying so | **FIXED** | `tryonce.js` (b) step 2: "✅ Saved: Fri, May 1 · N · Note · Otocinclus · 5 · Otocinclus Row Removed" (out/tryonce.txt) |
| 16 POLISH: refused Added → Note says "Check The Date" | **FIXED** for that case | `tryonce.js` (b) step 9: "⚠️ Can't Change: The Later Loss Of 3 Needs These Neon". The same wording family remains for an entry's own count (finding 1 below) |

The ZR repros were copied unchanged except their default `REPO` path (now `/root/w/zr2wA`).

### Blocker 1 in detail

`REPO=<checkout> node repro/repro-guppy-rid.js [add | count | tankname]` (out/repro-guppy-rid*.txt).

- **The Move no longer makes the twin.** Step 2 ("Move 1 Guppy B → A") now gives A `[["Guppies",6,"r-a-guppies"]]`: one
  row, same id. So the ZR steps can't reach a twin any more. All four modes print "RESULT: ok, row ids distinct".
- Mode `renameguppy` has no Guppy row to rename now, so it stops with a TypeError (out/repro-guppy-rid-renameguppy.txt).
  That mode no longer applies; it is not an app error.
- **The rename bug itself is fixed too.** Edit Tank now matches each row to its saved data by `data-rid`, else the
  exact original name (cards/animal-room-cards.js:1032, :2382). I made twins the only way I found that still works on
  this build: importing a backup that already holds them (the Log form and Edit Entry both join "Guppy" and "Guppys" to
  Guppies, out/move-plural.txt case `editwhat`). Then:
  - A: Guppies 5 + Guppy 3 (Move joined the exact Guppy). Renaming Guppies → Otocinclus gives Otocinclus 5
    `r-a-guppies` and Guppy 3 `r-a-guppy`. A Loss Guppy 1 gives Guppy 2, and `fish_recount` changes nothing.
  - Three twins (Guppies, Guppys, Guppy) renamed in one save: three ids, counts kept, recount clean.
  - The same result through the card's two-call fallback.
  - Cases `exact`, `two` and `fallback-*` of `move-plural.js`.

### Finding 7 in detail

- `probe-stale-undo.js` (both modes): after Replace Everything the Move's toast is hidden, with its Undo button
  (out/probe-stale-undo*.txt).
- New probe `probe-stale-undo-wait.js` (out/probe-stale-undo-wait.txt) covers the two paths the toast no longer shows:
  - (a) The Move's Undo action, kept from before Replace Everything and run after it, says "⚠️ That Undo Is Out Of Date:
    The Data Was Replaced. Nothing Changed." Nothing changes (A Neon 10).
  - (b) An Undo already waiting for its missing entries (6 × 700 ms). Replace Everything brings the Move back with a
    backup taken after it, 1 s into the wait. The wait stops with "⚠️ Couldn't Undo: The Data Was Replaced, So Nothing
    More Was Undone" and the Move stays (A 6, B 4). The same probe on 3d9f91f deletes the restored Move ("↩️ Undone: 2
    entries · Tanks Put Back"), and (a) waits 4 s, then says "Couldn't find that entry" (out/probe-stale-undo-wait-3d9f91f.txt).
  - Code: cards/shared.js:366-371, :391, :403; app/www/app.js:103 (`dropUndo`).
  - (b) calls the card's `_undo` directly. With the toast hidden, a tap can no longer start that wait after a replace,
    so this is the closest reachable equivalent.

## 2. A Move joins the one row that fits ignoring plurals

`REPO=<checkout> node repro/move-plural.js [case ...]` (out/move-plural.txt). All 11 cases pass. Each case runs once
through the app's `fish_move`, and once through the card's two-call fallback (`fish_log` out + in, used when the setup has
no `fish_move`) with `window.FishLogic` loaded, as in the dashboard bundle.

| Case | Destination before | Moved | Result |
|---|---|---|---|
| one | Guppies 5 | 1 Guppy | Guppies 6, same row id `r-a-guppies`. Undo: A 5 / B 8 ("↩️ Undone: 2 entries · Tanks Put Back"); Move again; Loss Guppies 6 → 0; recount clean |
| reverse | Guppy 5 | 1 Guppies | Guppy 6 |
| exact (two could fit, one exact) | Guppies 5, Guppy 2 | 1 Guppy | Guppy 3, Guppies 5 untouched |
| two (two fit, none exact) | Guppies 5, Guppys 2 | 1 Guppy | a new row Guppy 1 (`moveIndex` returns -1 for two candidates, as AGENTS.md says) |
| similar | Neon Tetra 5 | 1 Neon | a new row Neon 1 (never a merely similar name) |

- `moveIndex` is at app/www/fishlogic.js:322-328, and the card fallback at cards/animal-room-cards.js:2671.
- The Move's Added half from `fish_move` keeps `what: "Guppy"` with `row: "Guppies"` and the row's id. The fallback
  writes `what: "Guppies"`. Both count on the same row, and both halves still pair (Undo and delete took both).
- In the `two` case the tank ends with three near-twin rows. It already couldn't be saved in Edit Tank before the Move
  ("Guppys is in the livestock list twice"). That matches the spec ("only when exactly one row fits"), so it is not
  reported.
- Not checked: dashboards with `use_scripts: true` call Home Assistant's own YAML `fish_move`, which isn't in this repo.
  If that script still matches only exact or case-blind names, such dashboards can still make a "Guppy" next to
  "Guppies".

## 3. Fuzzers, fresh seeds (Z2's fuzzers, ZR part A's copies)

- **Logic fuzzer: 120,000 steps, 0 failures.** Seeds 8201-8240, 40 sessions × 3,000, single process, 611 s
  (out/logic-8201.txt). The names include Guppy, Guppies and neon/Neon/Neon Tetra, so plural Moves were exercised.
  - ZR's failing seeds 7012 and 7122 re-run clean for 3,000 steps each (out/logic-zr-seeds-rerun.txt).
  - ZR's and Z2's shrunk logic plans replay clean (out/replay-logic-min-zr.txt).
- **Screen fuzzer: 13,903 steps in 48 sessions of up to 300.** Seeds 15000-15011, 16000-16011, 17000-17011 and
  18000-18011 (`SEEDS="…" sh repro/bigrun-zr.sh`, out/batch-*.txt), plus 600 steps re-running the two stopped seeds.
  - Two stops, both wrong expectations in the fuzzer, not app bugs. Both seeds then ran their full 300 steps clean.
  - **Seed 15000, step 58:** it imported a backup exported on an empty phone onto a phone with 4 tanks. The app refuses:
    "⚠️ That backup has nothing in it, so there's nothing to restore. Nothing changed." (app/www/app.js:215). ZR's
    copy accepted that refusal only when the phone was empty too (seed 11006). Fixed in the fuzzer
    (out/batch-15000-rerun.txt).
  - **Seed 18003, step 43:** Undo of a Purchase ("↩️ Undone: … Filter Floss · 2 · $30 · Supplies −2") rightly put Filter
    Floss back from 2 to 0 (`dump-supply.js`: qty 0 → 2 → 0). The fuzzer counted that as a side effect. Fixed in the
    fuzzer (out/batch-18003-rerun.txt).
  - ZR's stopped screen traces (fail-12011, fail-14000) replay clean (out/replay-zr-fail-*.txt).
  - `selftest.js` still catches a wrong count, a lost entry, half a Move (seeds 6 and 8; seeds 5 and 7 have no Move to
    damage), a network call, a thrown error and an unhandled rejection (out/selftest*.txt).
- Nothing new to shrink. Over all of this:
  - No count went negative, NaN or fractional.
  - Every row equalled the replay of its log, and both halves of every Move stayed together.
  - Ids were unique, nothing was lost, and there were no thrown errors or unhandled rejections.
  - Nothing was sent over the network.
  - What the card showed matched what was saved, and every export → import round trip and restart was identical.
  - None of K1-K6 or ZR 1/5/6/7 came back.
- **Nothing is worse than ZR:** ZR had 4 stops (2 real), this run had 0 real.

## New findings, worst first

### 1. POLISH: an Edit Entry that asks for more animals than there were still says "Check The Date"
`tryonce.js` (a) step 6 (out/tryonce.txt):
1. Tank L with Neon 12.
2. Loss Neon 2.
3. Edit Entry on that Loss: How Many 20. The date is not touched.

- Expected: a message about the count. Since ZR 16, a later entry's refusal reads "⚠️ Can't Change: The Later Loss Of 3
  Needs These Neon".
- Actual: "⚠️ Only 12 Neon On Fri, May 1: Check The Date". The refusal is right; the date isn't the problem.
- Cause: `_failTxt` uses the "Can't Change" wording only for the "For The Later …" form
  (cards/animal-room-cards.js:1812-1813).
- Same on 3d9f91f (ZR part A item 4). ZR 16's fix didn't cover this case.

## Not checked, and how I estimated

- jsdom has no layout or canvas: nothing about screen size, scrolling or real photo resizing. Clicks are untrusted, so the
  fuzzer moves the clock past the tap guards.
- Sync, a second device, the dashboard and Home Assistant's YAML scripts are not in part A. The Move fallback was run with
  the bundled FishLogic, as the dashboard has it.
- Twin rows were set up by importing a hand-made backup, because this build's screens no longer make them.

## Files (all under /root/w/zr2A)

- Run each repro as `REPO=<checkout> NODE_PATH=<checkout>/node_modules TZ=America/Phoenix node repro/<file>.js`.
- Copied from ZR part A with only the default REPO changed:
  - repro-guppy-rid.js, repro-edit-what-renamed.js, repro-floating-count-rename.js, probe-stale-undo.js, tryonce.js
  - logicfuzz.js, replay-logic-min.js, selftest.js, lib.js
  - run/
- New:
  - move-plural.js (item 2)
  - probe-stale-undo-wait.js (finding 7's waiting and kept-action paths)
  - dump-supply.js (seed 18003)
- Changed: fuzz.js has two fuzzer-expectation fixes, noted in its header: the refused empty backup, and Undo of a
  Purchase. bigrun-zr.sh only has its comment changed.
- Output for everything above is in out/.

Release blockers: none
