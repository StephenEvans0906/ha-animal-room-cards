# N1R re-check, part 1: Plants

Commit tested: 7d3005c (branch `counts-from-log`), worktree `a checkout of counts-from-log at 7d3005c`. I only read it: no edits, no build, no npm test.
I judged against `docs/batch1-fixes.md` (the supervisor's decisions) where it differs from `docs/PLANTS_SPEC.md`. The main
differences are that plants now join per plant by `upd` and same-name plants merge. Clock skew is already in
`docs/KNOWN_ISSUES.md` ("Clocks that disagree"), so I don't report it again.

Where things are:
- `reports/2026-12-19-N1R/plants/repro/`: the N1 scripts, unchanged. Their new outputs are in `repro/out/`; the N1 outputs and report are kept
  in `reports/2026-12-19-N1R/plants/out-n1/`.
- `reports/2026-12-19-N1R/plants/repro2/`: the new scripts, with outputs in `repro2/out/`.
  - `lib.js` is the N1 harness. The only change is that, in memory, it exposes the card's `parsePlantNote` / `mergePlants`
    as `window.__T`; the worktree file is not touched.
  - The old parser, for comparison, is read with `git show 6df3647:cards/…` into `reports/2026-12-19-N1R/plants/old6df/`.
- Run any script with `cd <dir> && node <file>`. Each run takes under 2 minutes, except `perf.js` (about 3).

**Release blocker: none for a single phone plus the dashboard.** The one BROKEN item (M4 below) needs two phones syncing
with the same Home Assistant. If Stephen or other users sync more than one phone, I would fix M4 before shipping. The fix is
small.

## N1 items

| N1 item | Status | Evidence (re-run) |
|---|---|---|
| D1: same plant added on both devices is duplicated | **fixed** | `repro/sync.js` S3 (both read the note) and S4 (both add Moss): one copy of each, both sides equal, and Edit Tank saves on both. Three devices: `repro2/sync3.js` M1 gives one Moss with cells from all 3 copies, and the 3 trims show once each on every device. |
| B1: rename drops old by-name trims from the history | **fixed** | `repro/crud.js` 1c "Trims 2" after the rename, 1e "Trims 3" after the second rename. `repro2/more.js` H1: by-name trims survive a merge and then a rename on the other device. |
| C1: remove/restore/rename undone by an unrelated later save | **changed as decided** ("each plant gets `upd`… The join takes, per plant id, the newer `upd`, whichever side won the tank") | S7: the removal stays. S8: the rename stays. S1: the phone's popup Restore of Java fern stays. S1 also shows the decided trade-off: the phone renamed Ludwigia, the dashboard later tagged the same Ludwigia, and the dashboard's version (old name) wins. |
| C2: editing a Trim's What keeps the old plantIds | **fixed** | crud 2c: `plantIds=["p1"]`. 2d: Ludwigia shows "None Logged Yet". |
| C3: note reader mistakes | **fixed as decided** | `repro/mig.js`: all the N1 cases read correctly now. "sp." stays in the name. "Oct. 31" becomes a note, not a plant "31". "1. 2. 3." are dropped. An unclosed "(" ends at the item. "Background plants:" and "Back wall:" are section words, and "Front left:" gives one cell. Leading emoji, "•" and "*" are stripped. The journal-style note still offers 24 "plants" (`repro/out/perf.txt`); the decision didn't take up the "skip long pieces" idea. There is one new regression (N2 below). |
| P1: Start Empty dropped by a sync | **fixed** | S6: `plants2: []` kept on both sides, and the review is not offered again. |
| P2: "added Oct 31" goes into the note but `added` stays empty | **fixed** | `added=2026-10-31` is set from "added Oct 31", "10/31", "31.10.2026", "Oct. 31", "2026-10-31", "Sept. 12" and "3 Nov"; the remark is kept as typed (`repro2/out/out-parse.txt`). |
| P3: plant name with a comma | **fixed** | New or renamed names with commas are refused ("⚠️ Plant Names Can't Have Commas: Ludwigia, Red"). Typing an existing comma name exactly now links it (crud 5c `plantIds=["b"]`). |
| P4: big lists slow | **still slow (partly fixed)** | Per tap at 2,000 plants is now 0.27 s (was 4.6 s). Use These takes 4.9 to 5.3 s and Save 8.4 s (N1: 4.8 s), measured twice. A profile (`repro2/perfsave.js`) puts the Save time in jsdom's shadow-DOM slot/`getElementById` work, probably the new per-row thumbnail wrappers. A real browser is likely faster. Real tanks are far below 100 plants (Save 0.3 s there). |
| P5: refusal worded as a sentence | **fixed** | "⚠️ Moss Is In The Plant List Twice: Give Each A Different Name". crud line 4g prints FAIL only because my old check looks for lowercase "twice". The Save is still refused correctly. |

**Status counts: fixed 8 (D1, B1, C2, C3, P1, P2, P3, P5) · changed as decided 1 (C1) · still slow in part 1 (P4) · still broken 0.**

## New findings

Counts: **DATA 0 · BROKEN 1 · CONFUSING 3 · POLISH 1**

### BROKEN

#### M4. After a merge, a stale copy of the kept plant on a second phone wins by `upd`, and the merged-in copy's trims and cells are lost on every device
Repro: `cd reports/2026-12-19-N1R/plants/repro2 && node sync3.js`, block "M4" (`out/out-sync3.txt`). There are three devices: phone A, phone B, and the dashboard (which is HA's copy).
1. The dashboard has Moss (`dm`, added Dec 1). Phone B syncs and gets `dm`.
2. Phone A, offline, adds "moss" in the Front Left cell and logs a Trim on it.
3. A syncs. They merge correctly: HA has `dm:Moss[fc fl] ids=[A's id] names=["moss"]`.
4. Phone B, which hasn't synced since step 1, adds a cell to Moss in Edit Tank ("✅ Saved A"), then syncs. A syncs again.

Expected: B's new cell is kept and the merge stays intact: `ids`, `names`, A's cell `fl`, and A's trim in Moss's history.

Actual, on all three devices: `dm:Moss[mc fc]` with no `ids`, no `names`, and no `fl`. Moss's history says **"Trims None Logged
Yet"**. A's trim points at a plant id that is no longer on the tank:
```
FAIL A: Moss still shows A's trim (logged on the copy merged into it) :: … TrimsNone Logged Yet
FAIL HA: no trim points at a plant id the tank no longer knows :: ["pl-…"]
FAIL A's copy's cell (fl) still in the merged plant :: ["mc","fc"]
```
Cause: app/www/sync.js:164 `return y && updOf(y) > updOf(x) ? y : x;` takes the newer version whole. A version that never
saw the merge has no `ids` or `names`, so the merge is undone and nothing can bring it back.

Possible direction: when the per-id pick keeps one version, add the other version's `ids` and `names` to it. Both lists only
grow, so a union is safe. The `alias` filter at sync.js:168 then keeps working.

Only a device that synced before the merge and edits that plant afterwards can do this, so it needs two phones. One phone
plus the dashboard can't: both of them get the merged record in the same sync.

### CONFUSING

#### M5. An edit to the copy that was merged away is dropped, even though it is newer
Repro: `node sync3.js`, block "M5" (rename, remove, cell). A and the dashboard merge two Mosses: A's is older, so it is kept
and the dashboard's `dm` is merged into it. Phone B still holds `dm` and edits it after the merge: it renames it "Java moss",
removes it, or adds a cell. Each edit toasts "✅ Saved A". When B syncs, HA and B show `am:Moss[fl fr]` unchanged, and B's
edit is gone (all three FAIL lines).

Cause: sync.js:168-169 drops any plant whose id is in another plant's `ids`, whatever its `upd`. Like M4, this needs a
second phone. It is the same kind of "✅ then silently undone" as N1's C1, for the merged-away copy.

#### N2. The new "no split after a month abbreviation" rule makes a sentence that ends in "Nov." swallow the next item (a regression)
Repro: `node parse-month.js` (`out/out-parse-month.txt`) runs the new parser and the one at 6df3647.

| note | 7d3005c | 6df3647 |
|---|---|---|
| `Front: Monte Carlo planted early Nov. Back: Rotala, Ludwigia` | Monte Carlo (note "planted early Nov. Back: Rotala"), **Ludwigia in the Front row**; Rotala is missing | Monte Carlo, Rotala (Back), Ludwigia (Back) |
| `Ludwigia added Oct. Rotala, Java fern` | Ludwigia (note "added Oct. Rotala"), Java fern; Rotala is missing | Ludwigia, Rotala, Java fern |
| `Bought in Oct. Rotala grows fast. Ludwigia` | Ludwigia only | "Rotala grows fast", Ludwigia |

cards/animal-room-cards.js:1105 (`PL_ABBR`) and :1125 apply the rule to every month followed by a period. Keeping the
no-split only when a day number follows ("Oct. 31") would keep the N1 fix and end this. The review is shown before anything
is saved, so nothing is lost.

#### N3. The note reader still misreads 11 of 20 new messy notes; all of them read the same at 6df3647, and none is a case in the decision
Repro: `node parse.js` (`out/out-parse.txt`); `node parse-old.js` runs the same notes through the old parser.
- The most common is an abbreviated genus. `R. rotundifolia, L. repens` becomes "R", "rotundifolia", "L", "repens"
  (`R. rotundifolia 'H'ra'` too).
- Counts stay in the name: "Anubias nana x3", "Java fern x 2", "Crypt wendtii ×4". "(2 pots)" is right: it goes into the note.
- "Rotala and Ludwigia" and "Monte Carlo & Dwarf sag" each become one plant; "Rotala/Ludwigia in back" is one plant too.
- "Floating:" isn't a section word, so the result is "Floating: Frogbit". Floating is one of the app's own tags.
- A bare date with no remark word stays in the name: "Monte Carlo 2026-11-15".
- HTML is read as text: `<ul><li>Rotala</li><li>Java fern</li></ul>` becomes one plant with that whole string as its name.
  It is escaped when shown.
- Nested parentheses: `Rotala (red (from Dave))` gives the name "Rotala )".
- A 160-character sentence becomes one plant name.

These read right: dash and nested-dash lists, "1)" lists, numbered lists from 1 to 12, numbered lists under sections,
"var." with cultivar quotes, smart quotes, "cf."/"aff."/"spp.", full month names, emoji bullets, tabs and CRLF, and "(2 pots)".

### POLISH

#### N4. An old by-name trim counts for two plants after a new plant takes a renamed plant's old name
Repro: `node more.js`, block H1 (`out/out-more.txt`).
1. Two old by-name trims say "Moss". The plant is renamed "Christmas moss" and then "Java moss".
2. A new plant named "Moss" is added. The new Moss shows "Trims 2" and Java moss shows "Trims 3", so the same two trims
   count for both plants.

Renaming to "Java moss" also picked up an older "Java moss" trim. Both behaviours follow the decision's rule: current name
OR any earlier name (cards/animal-room-cards.js:2102). Minor. Possible tweak: don't match an earlier name that another
active plant now uses.

## Clean (checked, found right)

- **Three devices** (M1): all three add Moss and trim it, and the syncs run A, B, A, B. All three devices end with one Moss
  and the same plants. Cells come from all copies. Each Moss history shows the 3 trims once. Every trim's `plantIds` is the
  plant or in its `ids`. Edit Tank saves afterwards on all three.
- **A merge, then a rename** (M2): `names=["Moss"]` and both trims are kept on all devices. A brand-new plant named Moss
  doesn't take the merged plant's picker-logged trims.
- **A merge where one copy was removed and the other edited** (M3): the dashboard's edited Moss is active, and A's removed
  copy is listed under Removed.
- **A merged plant removed on one side and edited on the other** (`m6.js`): the newer `upd` wins in both orders, and both
  sides end equal.
- **Edit Tank and saved duplicates** (`more.js` E1): with saved duplicates, a Save that changed only Notes merges them,
  toasting "✅ Saved A · Merged 2 Moss … Rows". The ids, names, notes and cells are unioned. A duplicate made in the same
  session is still refused (crud 4g; "MOSS"; "M o s s").
- **Clock skew** (K1): with A's clock an hour ahead, A's earlier edit of Rotala beats the dashboard's later one, as
  KNOWN_ISSUES says. A plant that only the other device changed keeps that change.
- **esc()**: N1's crud 3a to 3j pass again. E1 used `<img onerror>`, `<script>`, `<svg onload>` and `<b onmouseover>` in
  merged names, the `names` list and joined notes. In the popup map, the merged history and Edit Tank there were 0 elements
  or `on*` attributes from data, nothing ran and there were no page errors. Toasts are text (app.js `textContent`).
- **Nothing saves before the review**: `repro/out/mig.txt` (16 notes, 0 writes before Save) and `noreview.txt` pass again.
- **Toasts and Title Case**: every toast from N1 is unchanged. The new ones are Title Case: "Plant Names Can't Have Commas: …",
  "… Is In The Plant List Twice: Give Each A Different Name", "Merged 2 … Rows" (the decision's wording) and
  "A Plant Has No Name".
