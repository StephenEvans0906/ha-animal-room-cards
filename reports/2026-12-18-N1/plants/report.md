# Report for N1, part 1: Plants

Commit tested: 6df3647 (branch `counts-from-log`), worktree `a checkout of counts-from-log at 6df3647`, read only (no edits, no build, no npm test;
`node test/test82.js` passes at this commit). Specs: `docs/PLANTS_SPEC.md`, `docs/BATCH1_SPEC.md` §1, `docs/duet-batch1.md`
step 1 and the AGENTS rules from step 7. Known issues in `docs/KNOWN_ISSUES.md` are not repeated (none of them is about plants).

Repro scripts are in `reports/2026-12-18-N1/plants/repro/`, outputs in `reports/2026-12-18-N1/plants/repro/out/`. Each one reads the code from
`process.env.REPO || "a checkout of counts-from-log at 6df3647"`, and each run takes under 1 minute except `mig.js` and `perf.js` (about 1 to 2 minutes).
- `lib.js`: the real card in jsdom on LocalHass + FishLogic over a Store (the phone app's setup), with every write recorded
  (`store.applyOps`, `saveList`, `hass.callService`, script calls). `fakeHA(store)` is a Home Assistant websocket whose four
  fish lists *are* a second Store. A second card booted on that Store is the dashboard. The phone syncs with it through the
  real `app/www/sync.js` `runSync` (an OK is given when it asks), then runs the app's `fish_recount`.
- `mig.js`: 17 messy notes → `out/mig.txt`. `crud.js` → `out/crud.txt`. `sync.js`: 9 two-device scenarios → `out/sync.txt`.
  `noreview.js` → `out/noreview.txt`. `perf.js` → `out/perf.txt`.

Run any of them with `cd reports/2026-12-18-N1/plants/repro && node <file>`.

Counts: **DATA 1 · BROKEN 1 · CONFUSING 3 · POLISH 5**

---

## DATA

### D1. The same plant added on both devices before a sync ends up in the tank twice, and after that Edit Tank won't save anything until one copy is removed
Repro: `node sync.js`, scenarios S3 and S4 (`out/sync.txt`).
- **S3:** the tank has the old Plants note "Back: Rotala, Ludwigia. Front: Monte Carlo" and no `plants2`. The phone opens
  Edit Tank and taps Use These 3, then Save. The dashboard does the same while the two are out of sync. Then they sync.
- **S4:** both sides add a plant named "Moss" in Edit Tank, then sync.

Expected: no plant duplicated. The brief says "no plant lost, none duplicated". Plants with the same name (ignoring case),
which Edit Tank never allows on one device, are one plant.

Actual: each side gives its plants new random ids (`plantId()`, cards/animal-room-cards.js:1031). The sync joins plants by id
only (app/www/sync.js:129-134), so the tank ends up with every plant twice on both sides:
```
phone: pl-…7t:Rotala[blbcbr|] pl-…35:Ludwigia[blbcbr|] pl-…51:Monte Carlo[flfcfr|] pl-…tt:Rotala[blbcbr|] pl-…q1:Ludwigia[blbcbr|] pl-…wo:Monte Carlo[flfcfr|]
FAIL no active name twice: ["rotala","ludwigia","monte carlo"]
FAIL Edit Tank Save on the phone after the sync: ⚠️ "Rotala" is in the plant list twice. Give each a different name.
FAIL Edit Tank Save on the dashboard after the sync: ⚠️ "Rotala" is in the plant list twice. Give each a different name.
```
The Tank Map shows each plant twice. Edit Tank's Save (cards/animal-room-cards.js:2132) then refuses *every* change to that
tank on both devices, even one that has nothing to do with plants (the repro changes only Notes). That lasts until the
person finds and removes a copy of each plant. The migration case (S3) is likely in real use: the review is offered on
whichever device opens the tank first, so a phone and the dashboard can each accept it before a sync.

Possible direction: when joining, treat a plant from the losing side whose name is already active on the winner as the same
plant (keep one id, the other side's trims could be re-pointed or kept by name). Or make the migration ids deterministic
(tank id + the name's key), like `stableRid` does for livestock rows.

---

## BROKEN

### B1. Renaming a plant drops every trim logged before the plant list existed from its history
Spec: "Rename it later and it keeps its history." Repro: `node crud.js`, checks 1a to 1e (`out/crud.txt`).
1. Tank "Scape" has the Plants note "Back: Ludwigia, Rotala" and two older Trim entries (`what: "Ludwigia"` on Nov 1 and
   `what: "Ludwigia, Rotala"` on Nov 20). These are entries logged before Plants existed, with no `plantIds`.
2. Edit Tank → Use These 2 → Save. Tap Ludwigia on the Tank Map: "Trims 2 · Last Fri, Nov 20". Correct.
3. Rename Ludwigia to "Ludwigia Super Red" and Save. Tap it on the map: **"Trims None Logged Yet"**.
4. Log a Trim with the picker, then rename again to "Ludwigia 'Mini'": "Trims 1". The two older trims are gone from its
   history for good.

Expected: the two older trims stay in the plant's history after a rename.

Actual: the history (`_plHistHtml`, cards/animal-room-cards.js:1980) matches a trim without `plantIds` by the plant's
*current* name only, so any rename cuts those trims off. Every tank migrated from a note has only trims of this kind. The
entries are still in the log, but the plant's history no longer lists them.

Possible direction: keep the old names on the plant (like livestock `base.names`) and match by any of them. Or link the
name-matched trims (add `plantIds`) when the list is first saved.

---

## CONFUSING

### C1. A plant removed, restored, renamed or moved on one device is quietly undone when the other device saved any change to that tank later, even a change that wasn't about plants
Repro: `node sync.js`, scenarios S7, S8, S1 and S2.
- **S7:** the phone removes Ludwigia. The dashboard later changes only Water Change Every. After the sync, Ludwigia is
  **active again** on both sides.
- **S8:** the phone renames Rotala to "Rotala Blood Red". The dashboard later changes only Water Change Every. After the
  sync the name is back to "Rotala".
- **S1:** the dashboard is newer. The phone's popup Restore of Java fern ("✅ Restored Java fern") is undone, and so are
  its new cells for Rotala and its rename of Ludwigia.
- **S2:** the phone is newer. The dashboard's removal of Rotala and its Emersed tag on Ludwigia are undone.

No plant id is lost and none is duplicated in any of these, and both sides end up equal. This follows the spec's "newer
tank record wins, the same as other tank fields" (app/www/sync.js:129-134 adds only plants the winner doesn't have).

Why it's still confusing: every one of those steps showed a ✅ toast, and after the next sync it silently isn't so. The
other device didn't even look at the plants. Livestock rows removed on either side stay removed (`joinGone` keeps
`gone`), and a row renamed on the losing side keeps its new name. Plants do neither, so a removed plant coming back looks
like a bug to the person. Worth a line in KNOWN_ISSUES at least. Better: join per plant, preferring the side whose plant
changed (a `gone` set on either side stays, like rows).

### C2. Editing a Trim's What afterwards doesn't change which plants it counts for
Repro: `node crud.js`, checks 2a to 2d.
1. Log a Trim picking Rotala and Ludwigia (`plantIds: ["p1","p2"]`).
2. ✏️ Edit Entry, change What to "Rotala", Save ("✅ Saved: … Trim · Rotala").
3. Ludwigia's history still says "Trims 1 · Last Sat, Dec 19" and lists the entry "Rotala".

Expected: the plants a trim counts for follow its What after an edit.

Actual: the stored `plantIds` is never touched by Edit Entry (cards/shared.js:938 `_saveLogEdit` keeps unknown fields). The
history uses `plantIds` first (cards/animal-room-cards.js:1980). Typing a plant's name into an edited What doesn't link it
either.

### C3. The note reader turns common real-world writing into wrong plants
The review is shown before anything is saved and the note is kept, so nothing is lost. But the review list is often wrong,
and fixing it means editing or removing rows one by one. Repro: `node mig.js` (`out/mig.txt`, one block per note). The
splitter is at cards/animal-room-cards.js:1050-1093.

| note | review shows |
|---|---|
| `Ludwigia sp. 'Red', Hygrophila sp. 'Araguaia', Bucephalandra sp. Kedagang` | 8 plants: "Ludwigia sp", "'Red'", "Hygrophila sp", "'Araguaia'", … (every "sp." is cut at the period) |
| `Monte Carlo bought Oct. 31` | "Monte Carlo" (note "bought Oct") plus a plant named **"31"** |
| `1. Rotala 2. Ludwigia 3. Java fern` | "1", "Rotala 2", "Ludwigia 3", "Java fern" |
| `Back: Rotala (red, Ludwigia, Monte Carlo, Java fern` (unclosed parenthesis) | 1 plant, Rotala; the other 3 plants end up inside its note |
| `🌿 Back: Rotala; 🍀 Front: Monte Carlo 🌱` | "🌿 Back: Rotala", "🍀 Front: Monte Carlo 🌱", with no row (a leading emoji hides the section word) |
| `Background plants: Vallisneria … Back wall: Java moss. Front left: Monte Carlo` | "plants: Vallisneria", "wall: Java moss", "left: Monte Carlo" |
| `• Rotala` / `* Ludwigia` lines | "• Rotala", "* Ludwigia" (only "-" and "–" bullets are stripped) |
| a journal-style note (`perf.js`, 3.7 KB) | "🌱 Check 24 Plants From Your Notes": every sentence becomes a "plant" ("The rotala is growing fast and I trimmed it last week", "Week 0", …) |

Suggestions:
- Don't split at "sp." or at a period after a month abbreviation, or between digits and a space ("1. ").
- Strip leading emoji and bullets before looking for a section word.
- Let a section word be followed by "plants" or a side ("Front left:"); the side could set the cell.
- Close a parenthesis at the end of the piece.
- Skip pieces longer than about 6 words.

These notes read correctly (clean): the spec example, section words on their own lines ("Background" newline list),
duplicates in mixed case, empty pieces (`,,, ;; .`), "added 10/31" and "planted 31.10.2026" into the note, "Emersed:"
sections, "on the trunk", "Unknown: …" names, and a note with only section words (no offer).

---

## POLISH

### P1. An empty plant list made on purpose (Start Empty) is dropped by a sync when the other device's tank record wins
Repro: `node sync.js` S6.
1. The phone taps Start Empty and Saves (`plants2: []`).
2. The dashboard later changes Water Change Every.
3. After the sync, `plants2` is gone on both sides and the "Check N Plants From Your Notes" review is offered again.

app/www/sync.js:129 joins only when the losing side's list is non-empty (`l.plants2.length`). It could keep an empty
array when the winner has no `plants2` at all.

### P2. A migrated plant's "added Oct 31" goes into its note, and its history says "Added: Not Recorded"
`out/mig.txt` (spec note): Ludwigia repens gets `note="added Oct 31"` and no `added`. The history shows "Added Not
Recorded" right above "Note added Oct 31". Plants added in Edit Tank get `added: today`. The spec says to keep the remark
as typed, so this is fine for the data. Filling `added` too when the date is clear (and the year can be guessed) would read
better.

### P3. A plant name with a comma breaks the Trim's text matching
Repro: `node crud.js` 5a and 5c.
- A plant named "Ludwigia, Super Red" picked in a Trim gives the summary "Trim · Rotala 'Blood Red', Ludwigia, Super Red,
  Hornwort, Java moss". Its history is right, because it goes by id.
- Typing that exact name in What without the picker doesn't link it (`plantIds` undefined): the typed text is split on
  commas first (cards/animal-room-cards.js:3187).
- Refusing commas in plant names, or matching the whole typed text before splitting it, would fix both.

### P4. Big plant lists are slow, because every tap redraws the whole list
Repro: `node perf.js` (`out/perf.txt`) and `mig.js` "huge". jsdom timings on a shared CPU:

| plants | per tap in the Plants section | Save |
|---|---|---|
| 100 | about 0.07 s | 0.3 s |
| 500 | about 0.4 s | 1.2 s |
| 2,000 | 3.3 to 4.6 s | 4.8 s |

A 109 KB note that reads as 5,000 plants: the review takes 6.2 s and Save 22.7 s, with no error. The popup's Tank Map also
re-reads the whole note on every redraw while a tank has no list yet (cards/animal-room-cards.js:1964): 460 ms per redraw
for that note. Real tanks are far below 100 plants, so this is only for odd notes (a pasted journal).

### P5. One refusal is worded as a sentence while the others are Title Case
Edit Tank's duplicate-name refusal is `⚠️ "Moss" is in the plant list twice. Give each a different name.`
(cards/animal-room-cards.js:2132). The popup's refusal for the same situation is `⚠️ Moss Is Already In The Plant List`,
and the other plant toasts are Title Case. Minor.

---

## Clean (checked and found right)

- **Nothing saves before the review.** For 16 notes (`out/mig.txt`), these steps recorded 0 write calls (no `applyOps`,
  `saveList`, `callService` or script call):
  - opening the tank popup;
  - tapping "Check N Plants";
  - the review;
  - tapping Use These;
  - closing Edit Tank without Save.

  After all that, `plants2` was still absent. Saving *another* change in Edit Tank while the review is showing saves that
  change and writes no plant list; the offer is still there afterwards (`out/noreview.txt`). Only Save after Use These or
  Start Empty writes the list, and the old note is always kept.
- **Add, edit, grid, tags, remove, restore** (`out/crud.txt` checks 4a to 4i):
  - The tap grid and tag chips work; 9 cells read "Everywhere"; the Floating / On Wood / On Rock strips and "Not Placed
    Yet" show.
  - Removing a saved plant keeps it with `gone` and lists it under Removed; removing an unsaved one just goes.
  - Restore works in Edit Tank and in the popup.
  - A restore that would duplicate an active name is refused in the popup, and at Save in Edit Tank. A 201-character name
    is refused.
- **Rename keeps the history of trims logged with the picker** (by id): `out/crud.txt` 1d and 1e. Only trims from before
  the plant list are lost (B1).
- **Trim with several plants and free text:** "Trim · Rotala, Moss, Hornwort" with `plantIds` for the picked plants, the
  note "20 stems, 10 sold" kept, and the picker cleared after logging.
- **esc():** I put `<img src=x onerror=alert(1)>` in plant names, notes, tags, cells, a plant id (`"><img …>`), the old
  note, and a trim's what and note. These places render it as text, with 0 `<img>` or `<script>` elements, no alert and no
  page errors (`out/crud.txt` 3a to 3j, and `mig.js` "xss"):
  - the Tank Map, strips, Removed list and history;
  - the Edit Tank rows and editor;
  - the trim picker and the Recent log;
  - search results;
  - the photo key, kept as data.

  The app's toasts are set with `textContent` (app/www/app.js:107).
- **Toasts and Title Case.** Every button that saves or changes something toasts:
  - Use These and Start Empty;
  - Remove and Restore in Edit Tank ("… (Saved When You Tap Save)");
  - Save;
  - popup Restore ("✅ Restored …");
  - Trim;
  - the refusals "⚠️ Give The Plant A Name" and "⚠️ Plant Names Can Be Up To 200 Characters".

  In-form taps (grid cell, tag chip, Done, + Add Plant) change nothing until Save and don't toast. Labels are Title Case:
  Tank Map, On Wood, Not Placed Yet, Where It Grows, Use These N, Start Empty, Found N Plants In Your Notes: Check Them,
  None Logged Yet, Not Recorded.
- **Sync** (9 scenarios through the real `runSync`, both winners). These were right in every scenario:
  - no plant id lost and no id twice;
  - both sides equal after the sync, and a second sync changes nothing;
  - every Trim's `plantIds` found on the tank;
  - plants only one side added are joined on both sides, whichever side wins;
  - a plant added and trimmed on the losing side keeps its trim history on the other device (S9);
  - a list made on one side survives the other side winning with no list (S5).

  The only problems are D1 (same name added on both sides) and C1 / P1 (losing-side edits dropped).

Note on the harness: the "dashboard" is the same card on LocalHass over a Store that the fake Home Assistant reads and
writes. That is the same FishLogic code the dashboard runs, but not the real `todo.get_items` path.
