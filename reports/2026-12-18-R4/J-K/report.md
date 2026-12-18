# R4 re-check of J and K: commit dac78be (counts-from-log)

Code: a checkout of counts-from-log at dac78be and a checkout of counts-from-log at dac78be (both dac78be). Old build: a checkout of main at 52c4488 (52c4488).
Comparison copies: reports/2026-12-18-R3/J-K/acabbcd holds **acabbcd**, not 634cdd0 (checked with `git show`: all three files match
acabbcd). For the previous commit I made reports/2026-12-18-R4/J-K/c634cdd0/app/www/ (fishlogic, sync, store from `git show 634cdd0`).

Everything is in /root/w/r4-J (a copy of /root/w/r3-J without files over 1 MB; the R3 report copy is report-r3.md).
R3 outputs are kept beside the new ones as `out-r3/`. Run with `J_OUT=reports/2026-12-18-R4/J-K/repro/out`.
- J: `repro/` (run `node build-old.js` first, then the others). Outputs in `repro/out/`.
- K: `K/repro/`, outputs in `K/repro/out/`. `case-diff.js` not re-run: its input `py-case.json` (56 MB) was not copied,
  and it compares Python with the JS runtime, not app code.
- R3 regression scripts: `new/reg-*.js`, outputs in `new/out/`.
- New R4 scripts: `new4/r4-*.js`, outputs in `new4/out/`. Each runs in under 2 s. `REPO=reports/2026-12-18-R4/J-K/c634cdd0` runs
  them on the previous commit.
test35 / test71 not run (no npm test).

## R3 blockers and items

| Item | Status | Evidence |
|---|---|---|
| Blocker 1: rows frozen at the upgrade ignored their own later Counts | **Partly fixed** | Live rows fixed. reg-backdate-sweep: 4 of 20 change (R3 20, acabbcd 7); all 4 are on rows that still freeze (Neon Tetra, Corydoras, Blue Dream Shrimp). reg-backdate-upgraded: still 3 WRONG (Neon Tetra Loss → 27 want 28; Count 40 → 40 want 28; Blue Dream Loss 2 → 29 want 31). reg-frozen: all cases OK. J3: deleting the "(was 27)" Count gives **27**, toast "Guppy Now 27". new4/r4-start.js case 8 (frozen row): backdated Loss 3 → 16 (want 19), Count 30 → 29 (want 19), Added moved before the Count → 19 (want 14). Same on 634cdd0. Finding 4. |
| Blocker 2: deleting an old voice entry whose name fits two rows invented animals | **Fixed** for names that fit two rows; **still broken** for words voice matched to no row | reg-loose: Black Neon / Neon Tetra and Cherry Shrimp / Cherry Barb all OK. A voice word that voice matched to no row (plural "neons", "guppies") still invents animals: finding 1. |
| Blocker 3: Edit Entry on an old Added/Count matching no row made a new row | **Fixed** | reg-edit-orphan: 7/7 OK (Platy stays gone). reg-edit-orphan-j: 475 edits, 0 changed the rows ("cory 6" gone). r4-edit.js 8/8: a new animal or tank still starts a row; matching entries still recount. |
| Voice row choice parity (tankEffect back to the voice rule) | **Fixed** | reg-loose last 2 lines SAME as the old port; K f5 case b: app = voice (Black Neon Tetra 5). check-model 22/22. Still no recorded Jinja case with two rows containing the word. |
| fish_edit impossible dates | **Fixed** | reg-dates: fish_edit 2026-02-30 → "⚠️ Not A Real Date". An entry already dated 2026-02-30 can still be re-dated, edited, deleted. |
| After Sync note's first number | **Fixed** | reg-notes case 4: "14 → 13" (was 10 → 13). upgrade-ops: "31 → 30" (phone showed 31). But see finding 3. |
| "Count Kept" toast wording | **Still broken** | AGENTS.md:91 says there is no "Count Kept"; the card still toasts "Count Kept: A Later Count Sets It" (cards/animal-room-cards.js:1336; upgrade-ops "Deleted: Sale · Guppy Count Kept…"). |
| "lots" → not counted after Count then delete | **Fixed** for rows with no older Count; **new break** for rows with one | reg-lots: all OK ("lots" comes back). Finding 2. |
| K1 voice Sale/Loss dated too early, quietly undone | **Worse** (silent again) | f2 case a: HA 10 → 7 by voice → 10 after sync, notes [] (R3: "7 → 10"). f7 dashboard unchanged. Finding 3. |
| K2 backdated voice entry, number jumps silently | **Worse** (silent again) | f2 case b: 20 → 18 by voice → 20, notes [] (R3: "18 → 20"). Case c says "23 → 18" (the phone's number). |
| K3 old voice entries without fx | **Partly fixed** (unchanged) | f4 "no name, one-row tank" still 27 (want 29). f1 B without fx: voice Count 25 → 29 after sync, now with no note. r4-voice-nomatch: one-row tank "guppies" without fx: delete leaves 28 (want 30). |
| K4 voice same-day oversale | Still broken (HA script side, accepted) | f5 case c: voice Neon 0, app "Only 12". |
| K5 surprising row choices | Partly fixed (accepted) | Case a unchanged (Count guppies on a one-row tank sets Blue Dream 5), but app and voice agree. |
| K6 impossible dates | Partly fixed | App side done (fish_log, fish_move, fish_edit). Voice (port model) still takes them. |
| J1, J2, J4–J8 | Still fixed | upgrade-start, mixed (wrong: []), repro-rebase, voice-after (4/4 OK), j7-cleaned, display-compare: same as R3 apart from times, ids and the items in this table. |

## Upgrade run (J)

- **Numbers moved at the upgrade:** none. upgrade-start: phoneMoved [], haMoved [], no toasts, no scripts, no plan.
  sweep firstTouch: [] and Edit Tank with no change: nothing moves.
- **Sweep, deletes vs the old build:** 44 of 239 differ (R3: 6).
  - 30 are Shrimp Rack 1 / Cherry Shrimp: "lots" → null (finding 2).
  - 13 are right by the replay rule, because more rows are now live: Guppy "(was 27)" Count → 27 (J3), Ricefish Count 46
    → 42, Nerites Count → 6, Platy Count → 5, Cardinals Count → 5, apisto Loss → 44, apisto Birth → 36, Blue Dream voice
    Sale → 38, Corydoras Added (frozen, later Count) → no change, and 4 clamp-at-0 cases (Quarantine Neon, Betta Nerite).
  - 1 is wrong: the voice Loss "neons" 2 (voice changed nothing for it) → Neon Tetra 28 → **30**. R3 counted this one
    as right; it is not (build-old.js:134 logs it as "no count changed"). Finding 1.
- **Count-edit refusals:** 0 "No <what>". 4 "Only N" (R3 3); the new one (Betta Loss 1 on 2026-04-12 → 2) is right:
  only 1 Betta then.
- **Date-edit refusals:** 0 (236 tried; 3 dated today skipped).
- upgrade-ops: the phone Sale 5 and the dashboard Sale 5 on Cherry Shrimp "lots" now leave **null** on both sides
  (R3: "lots"). Final phone Cherry Shrimp: null.
- mixed.js: expect Neon 33 / Blue Dream 32 / Otocinclus 4, wrong: [] (same as R3).

## New findings (worst first)

### 1. DATA: deleting or editing a voice entry whose word voice matched to no row adds animals that were never taken

Run: `node new4/r4-voice-nomatch.js`, `node new4/r4-voice-nomatch-sync.js`. J's data: repro/out/sweep.txt and
upgrade-ops.txt step "phone Delete: the voice Loss 'neons'".

- Rows [Neon Tetra 20, Otto 3]. Voice "Loss neons 2": voice changes nothing (no row contains "neons"; main's and this
  commit's tankEffect agree) and writes `fx {tank}`, which AGENTS.md:88 says means "changed nothing". Delete it.
  Expected: Neon Tetra 20. Actual: **Neon Tetra 22**. Edit its count 2 → 3: 19 (want 20). Same without fx.
- "Sale guppies 3" on [Guppy 10, Otto 3]: delete → **Guppy 13** (want 10).
- J's data: deleting the 2026-05-22 voice Loss "neons" 2 takes Neon Tetra 28 → **30**.
- Side effect: these entries make J's Neon Tetra history not add up (replay 26, row 28), so the row freezes and is one
  of blocker 1's leftovers (reg-backdate-upgraded lines 1–2).
- After a sync, a row that already has a base gets the ignored "neons" Loss counted by the phone's recount
  (22 → 20, with a note), while voice changed nothing.
- Cause: `rowOf` ignores an `fx` that has no row, and after `voiceIndex` finds nothing it still falls back to
  `looseIndex` (plurals), which voice never uses. Then ensureBase's start `n − sum` absorbs the entry, so deleting it
  adds it back. Where: fishlogic.js:545-568 (rowOf; fallback at 566-567), 638 (start candidate). The loose fallback is
  needed for old *app* entries on renamed rows ("Cardinals"), so it should probably skip voice entries
  (`source: "ha"`) and entries whose fx has no row.
- Same on 634cdd0 (not new in this commit). R3's reg-loose case 1 ("guppies", want Guppy 10) assumed voice took the 3;
  it didn't, so that expectation was wrong.

### 2. DATA (new in this commit): a "lots" row with older Counts loses its text on any Sale, Loss, delete or edit

Run: `node new4/r4-lots-old.js` (compare `REPO=reports/2026-12-18-R4/J-K/c634cdd0 node new4/r4-lots-old.js`).

- Old row Cherry Shrimp "lots", history Added 20, Count 21, Birth 7 (the text was typed after that Count). App Sale 5,
  app Loss 1, deleting or editing any old entry: **null** (want "lots"). After a sync both sides are null.
  634cdd0 kept "lots" in all of these.
- App Added 5 on it: **5** (want "lots"; old builds did this too).
- Count 40, then Edit Tank sets "lots", then Sale 5: **35** (want "lots"; same on 634cdd0).
- Old row: Count 40, then delete that Count: **null** (want "lots"; same on 634cdd0).
- J's data: 30 of 239 deletes and the upgrade-ops Sales turn Shrimp Rack 1's "lots" into null on the phone and in HA.
- On screen: the card already shows a text count as "Not Counted" (cards/animal-room-cards.js:903, `numOrNull`), so
  null looks the same. The stored text is still lost, against AGENTS.md:91. The Added case shows a number.
- Cause: `keepCount` treats *any* Count in the row's entries as "a Count gave the row a number", including frozen ones
  and Counts older than the text. Where: fishlogic.js:576-582. On a frozen row with `base.n` null the replay then
  returns null (585-600).

### 3. CONFUSING (new in this commit): voice changes that the recount takes back are silent again

Run: `node K/repro/f2-backdated.js`, `node K/repro/f1-loose-name.js` (compare with `K/repro/out-r3/`).

The recount note now starts from the number the phone showed and is skipped when that number didn't change
(fishlogic.js:961-962). When voice changed a number the phone never showed, and the recount puts it back:
- f2 case a: voice Sale 3 dated before the fish: HA 10 → 7, after sync 10, notes [] (R3: "Recounted Neon In Tank: 7 → 10").
- f2 case b: voice Loss 2 dated before a later Count: 20 → 18 → 20, notes [] (R3 had a note).
- f1 B without fx: voice Count 25 (no name, one-row tank) → 29 after sync, notes [] (R3 had "25 → 29").
Expected: a word somewhere that the voice change was taken back (the dashboard has no After Sync toast). Actual:
nothing on the phone or the dashboard. This undoes the K1/K2 progress from R3. reg-notes (phone-side numbers) is right.

### 4. DATA (blocker 1 leftover): frozen rows still ignore their own later Counts

Run: `node new4/r4-start.js` (case 8), `node new/reg-backdate-upgraded.js`, `node new/reg-backdate-sweep.js`.

Row Neon 20, history Added 10, Count 8, Added 5 (doesn't add up after the Count, so it freezes):
- Loss 3 dated before the Count → 16 (want 19). Count 30 dated before it → 29 (want 19); the note says
  "Count Of 30 On 2026-01-15, Plus 3 Later Entries: 29", ignoring the Count 8.
- Moving the Added 5 to before the Count → 19 (want 14).
In J's data 3 of 21 rows still freeze (Neon Tetra, because of finding 1; Corydoras; Blue Dream Shrimp) plus the "lots"
row. Where: fishlogic.js:585-588 (replay skips frozen ids, Counts included), 218 (fishLog's later-Count check sees only
live entries), 641 (ensureBase freezes). Same on 634cdd0.

### 5. POLISH: "Count Kept" toast still there

cards/animal-room-cards.js:1336 vs AGENTS.md:91 ("There is no Recalculate and no 'Count Kept'"). Docs or toast.

## Clean

- Live start numbers (new4/r4-start.js, 8 of 9 cases OK; the 9th is the frozen case above): histories that add up,
  that have more animals than the log explains, Count with "(was N)", with fx.from, Count taken as matched, Count in
  the middle. Deletes, backdated Losses and Counts, and Count edits follow the replay rule; "Count Left As Is" notes
  appear where they should. On 634cdd0, 2 of these cases were wrong. An impossible "(was N)" falls back to "the Count
  matched" (design, not a bug).
- voiceIndex for entries without a row id: first row containing the word, renamed rows ("Cardinals"), Cyrillic,
  Japanese (now matched: "ネオン" inside "ネオンテトラ"; R3 said it wasn't), emoji, accented plurals, a word that fits
  nothing at all ("nylon tetra": no change). Only plurals that voice itself doesn't match are wrong (finding 1).
- Text counts through sync cleaning, import, Sale / Added / Loss, recount and Count-then-delete on rows with no older
  Count (reg-lots, reg-notes cases 1-4).
- Edit Entry never starts a row from an old entry; it still starts one for a new animal or tank and still recounts
  entries that match a row (r4-edit.js 8/8; sweep 235 of 239 count edits saved, the 4 refusals right).
- Recount notes start from the phone's number (reg-notes, upgrade-ops).
- Upgrade: no number moves at the upgrade or on first touch; J2, J5, J7 still right; check-model 22/22, f3 16/16.

Not covered here (outside this item): store.js saveList order, the sync `skip` change, the stress runs, test35/test71.
