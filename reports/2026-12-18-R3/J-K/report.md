# R3 re-check of J and K: commit 634cdd0 (counts-from-log)

Code: a checkout of counts-from-log at 634cdd0 and a checkout of counts-from-log at 634cdd0 (634cdd0). Old build: a checkout of main at 52c4488 (52c4488). For comparisons with the
previous commit, acabbcd's fishlogic.js / sync.js / store.js were copied (git show) to reports/2026-12-18-R3/J-K/acabbcd/app/www/.

Scripts and outputs (old outputs kept beside them in `out-old/`):
- J repros: reports/2026-12-18-R3/J-K/repro/ (run `node build-old.js` first), outputs in repro/out/. New: `j7-cleaned.js`, `hist.js`.
- K repros: reports/2026-12-18-R3/J-K/K/repro/, outputs in K/repro/out/.
- New regression scripts: reports/2026-12-18-R3/J-K/new/ (`rlib.js` + `reg-*.js`), outputs in new/out/. They read REPO (default
  a checkout of counts-from-log at 634cdd0), REPO_OLD (default a checkout of main at 52c4488) and, for J's data, J_OUT (default reports/2026-12-18-R3/J-K/repro/out).
  Every run takes a few seconds; the jsdom ones under 20 s.

## Upgrade run (J): the numbers asked for

- **Number moved at the upgrade:** none. Shrimp Rack 1 / Cherry Shrimp stays "lots" on the phone and in HA (A and B).
  No toast, no HA writes, no recount needed ("scripts": []). Scenario B now has no first-sync plan: nothing differs, so
  the sync just completes.
- **Sweep vs the old build:** deletes 6 of 239 differ (was 34). All 6 are right by the replay rule:
  4 are old histories that don't add up (Betta 5g Nerite Snail, Quarantine 10g Neon) where the replay stops at 0;
  2 are voice entries with loose names ("neons", "blue dream") that the old build ignored and the new one now puts back
  correctly (Neon Tetra 28 → 30, Blue Dream 31 → 38).
- **Count-edit refusals:** 0 "No <what>" (was 21). 3 "Only N" refusals remain, all correct (not enough animals then).
- **Date-edit refusals:** 0 (was 20). (3 of 239 skipped: dated today.)

## J findings

| Finding | Status | Evidence |
|---|---|---|
| J1 "lots" → 0 at first sync, later erased in HA | **Fixed** | upgrade-start.txt: phoneMoved [], haMoved []. upgrade-ops.txt: phone and dashboard Sale 5 on "lots" both saved; final Cherry Shrimp "lots" on both sides. reg-lots.js: "lots", "50+" kept by sync cleaning and import; "-3", "1e9", -2 → 0. |
| J2 row edited by an old phone counted twice | **Fixed** | repro-rebase.txt: "after the recount: 10 … OK". mixed.txt: expect Neon 33 / Blue Dream 32 / Otocinclus 4, wrong: []. |
| J3 deleting the old Edit Tank Count gives 20 | **Partly fixed** | repro-old-entries.txt: no invented 20 any more; Guppy stays 30, toast just "🗑️ Deleted: Count". AGENTS says a history ending in a Count starts from "(was 27)", so 27 is expected. Guppy is frozen instead because its *first* Count has no "from" (fishlogic.js:611). Same root as new finding 1. |
| J4 frozen rows ignore later Counts on delete | **Fixed** | repro-old-entries.txt: delete 2025-01-07 Added Blue Dream → no change, "Count Kept: A Later Count Sets It". reg-frozen.js: delete/edit before a later Count keeps the number; after the last Count changes it; same after a sync. |
| J5 voice Loss "neon" ignored by the recount | **Fixed** | voice-after.txt: all 4 variants (with/without fx, "neon"/"Neon Tetra") → 30 OK. |
| J6 Edit Entry refuses renamed/voice-named entries | **Fixed** | repro-old-entries.txt: "Cardinals" count and date edits and "guppies" date edit saved. Sweep: 0 "No <what>". (Phantom row "cory": new finding 3.) |
| J7 first-sync plan wrong; Cleaned note never shown | **Fixed** | j7-cleaned.js: normal upgrade shows "Cleaned: 1 tank from Home Assistant (Betta 5g) had values …" in the sync detail; grammar right; a record differing only by cleaning no longer counts as "changed on both sides". |
| J8 delete toast names a row that doesn't exist | **Fixed** | upgrade-ops.txt: "Deleted: Sale · Guppy Count Kept…" (current name); "Deleted: Added · Count Kept…" for "Cardinals" (no name). |

## K findings

| Finding | Status | Evidence |
|---|---|---|
| K1 voice Sale/Loss dated before there were enough animals, quietly undone | **Partly fixed** | f2-backdated.json: the phone's recount now says "Recounted Neon In Tank: 7 → 10" / "5 → 8". Voice still takes it. On the dashboard alone nothing is said: f7 Loss 1 after it still goes 7 → 9. |
| K2 backdated voice entry, number jumps with no word | **Partly fixed** | f2: "Recounted Neon In Tank: 18 → 20" and "20 → 18" now shown after sync. f7: dashboard Added 1 still takes 20 → 19 with no word. |
| K3 old voice entries without fx can't be taken back | **Partly fixed** | f4-old-voice.json: loose name now 11 (was 9). "No name, one-row tank" old voice Sale still 27 (want 29). f1 without fx: loose names now right; voice Count with no name still 25 → 29 after sync, but now with a note. |
| K4 voice records a same-day Sale of more than there are | **Still broken** | f5 case c: voice Neon 0 and "$30 sale of 15" logged; app refuses "Only 12". (HA script side.) |
| K5 surprising row choices | **Partly fixed** | f5 case b: "neon" now takes Neon Tetra (11), not Black Neon Tetra. Case a unchanged: `Count guppies 5` on a one-row tank sets Blue Dream Shrimp to 5. See new finding 4 (voice parity). |
| K6 impossible dates taken | **Partly fixed** | f6 + reg-dates.js: fish_log and fish_move refuse 2026-02-30, 2026-02-29, 2026-04-31, 2026-13-01 ("⚠️ Not A Real Date"). Voice (modelled by the port) still takes them. fish_edit still takes any date (new finding 5). |

Also: check-model 22/22 match; f3-sync-voice 16/16 ok. test35/test71 were not re-run (no npm test).

## New findings (worst first)

### 1. DATA (new in this commit): rows frozen at the upgrade ignore their own Counts for any new or moved entry

Run: `node new/reg-backdate-sweep.js` (J's data), `node new/reg-backdate-upgraded.js`, `node new/reg-frozen.js`.
Compare: `REPO=reports/2026-12-18-R3/J-K/acabbcd node new/reg-backdate-sweep.js`.

The commit freezes every old row whose *first* Count has no "from" (fishlogic.js:611-623). In J's data that is 13 of 21
rows (was 3; repro-old-entries.txt "frozenRows"). Frozen entries, Counts included, are skipped by the replay
(fishlogic.js:568-570), so a later frozen Count no longer resets anything.

- Backdated Loss 1 dated the day before a later Count, on J's upgraded data: **20 of 20 change the number** (acabbcd: 7 of 20).
  Expected: number stays ("Count Left As Is (Counted …)"). Example: Community 75g / Neon Tetra, Loss 1 dated 2026-01-10
  (Count 31 on 2026-03-30 later): 28 → 27, no note. acabbcd: 28 with the note.
- Count 40 dated 2026-01-10 on the same row: Neon Tetra becomes **40**. Expected 28 (acabbcd: "Count Of 40 On 2026-01-10,
  Plus 4 Later Entries: 28").
- reg-frozen.js (Neon: Added 10, Count 12, Loss 1, Count 14, Added 2, Loss 1 = 15): move the last Loss to before the
  Count 14 → 15 (want 16); edit Count 14 → 20 gives 20 (want 21); delete Count 14 → 15 (want 12); new Loss dated before
  both Counts → 14 (want 15); new Count 30 between the Counts → 30 (want 15). acabbcd got all of these right.
- Same root as J3: deleting the old Edit Tank Count "(was 27)" leaves Guppy 30, toast only "🗑️ Deleted: Count".

Where: fishlogic.js:607-623 (ensureBase freezes on the first Count), 568-570 (replay skips frozen ids), 189-213 (fishLog's
later-Count check sees only live entries), 791-799 (fishEdit), 377-395 (delete).

### 2. DATA: an old voice entry whose name fits two rows is given to the shortest row, not the row voice changed

Run: `node new/reg-loose.js`.

- Rows [Black Neon Tetra 10, Neon Tetra 20]. Old voice "Loss neon 2" took it from Black Neon Tetra (the old script takes
  the first row containing the word). Delete that entry. Expected: Black Neon Tetra 12, Neon Tetra 20.
  Actual: Black Neon Tetra 10, **Neon Tetra 22** (only 20 were ever added). After an app Loss first: Neon Tetra 21.
- Rows [Cherry Shrimp 30, Cherry Barb 6], old voice "Loss cherry 2" (taken from Cherry Shrimp). Delete it:
  **Cherry Barb 8** (6 ever added), Cherry Shrimp stays 30.
- Old code: the delete changed nothing (no fx). Only entries without fx.row (voice before Dec 16, old app builds).
- With Neon Tetra listed first, it is right.

Where: fishlogic.js:90-103 (`looseIndex`: shortest row first), 555-558 (`rowOf`), 618-620 (ensureBase accepts a start
number `n − sum` that invents 2 animals).

### 3. DATA: Edit Entry on an old Added / Count that no row matches makes a new row

Run: `node new/reg-edit-orphan-j.js` (J's data), `node new/reg-edit-orphan.js`.

- J's data: Community 75g, old voice "2025-01-05 Count cory 6" (voice put it on Corydoras). Edit Entry, date +1 day or
  count +1. Expected: saved, rows unchanged. Actual: a new row **"cory 6"** appears beside Corydoras 4.
  "cory" is part of a word: voice matches it, the log's name matching doesn't.
- A row removed by an old build's Edit Tank (no `gone`): Platy Added 5 then Sale 5. Edit the old Added's date (or count):
  **Platy 5** comes back (the Sale isn't counted against it).
- acabbcd did the same for these (and for "Cardinals" / "Nerite Snail", now fixed). Price-only edits are safe (card
  saves them without fish_edit).

Where: fishlogic.js:779-786 (an Added / Count with no row starts one; the new skip at 782 covers only Loss / Sale / Birth).

### 4. CONFUSING (can't verify): the app's row choice for spoken names changed, the voice script may not have

Run: `node new/reg-loose.js` (last two lines).

`Loss neon 1` on [Black Neon Tetra, Neon Tetra]: new port takes Neon Tetra; the old port (the copy the recorded Jinja
fixtures proved) takes Black Neon Tetra. The commit doesn't say script.fish_log was changed, and the 22 fixtures have
no case with two rows containing the word, so test35 can't catch it. If the live script is unchanged, the same words
take animals from different rows by voice and in the app/dashboard (numbers stay consistent after a sync, since the
voice entry carries fx.row). Where: fishlogic.js:264 (tankEffect), AGENTS.md line 90 ("change both, then re-run a live check").

### 5. POLISH: fish_edit takes any date

Run: `node new/reg-dates.js`. fish_edit with date "2026-02-30", "2026-13-45" or "26-1-1" saves it. The card's form
blocks these, so only another caller can do it; such an entry is then skipped by the sync ("not a real date").
AGENTS says 2026-02-30 is refused. Where: fishlogic.js:751.

### 6. POLISH: the After Sync note's first number is Home Assistant's, not what the phone showed

Run: `node new/reg-notes.js` (case 4). Phone showed Neon 14, dashboard 10 (its tank record newer). Toast:
"↩️ After Sync: Recounted Neon In A: 10 → 13". Expected "14 → 13". Also in upgrade-ops.txt: phone showed 31, toast
"27 → 30". Where: fishlogic.js:940 (row.count after the sync wrote HA's record).

### 7. POLISH: small wording and text-count leftovers

- AGENTS.md line 91 says "There is no Recalculate and no 'Count Kept'", but the card's delete toast says
  "Count Kept: A Later Count Sets It" (cards/animal-room-cards.js:1336). Docs or toast.
- A "lots" row: Count 40, then delete that Count → null ("not counted"), not "lots" (reg-lots.js). Shown the same.
  (Added 5 on "lots" → 5 is the same as main.)

## Clean

- Upgrade: no number moves on the phone, in HA or on the dashboard; opening the dashboard writes nothing; "lots" survives
  sync, import, Sale on both sides and the recount.
- Loose names: plurals ("guppies"), renamed rows ("Cardinals"), Cyrillic ("неон"), accented plural ("néons"), emoji
  before/after the name, emoji-only names: delete and edit give the right number, with or without a first app log.
  (Japanese "ネオン" inside "ネオンテトラ" isn't matched, so deleting that old entry changes nothing: same as main.)
- Frozen rows: deleting or editing an old entry before a later Count keeps the number; after the last Count it counts;
  a dashboard delete or edit gives the same number on the phone after the sync.
- Recount notes: right format, one note per row even with a rename, "lots → 40" for a text count.
- Dates: fish_log and fish_move refuse impossible dates; a voice entry with one can be re-dated, edited or deleted.
- J2 mixed period, J5 voice after the upgrade, J7 Cleaned note: all right.
