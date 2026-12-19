# R5 re-check of the R4 blockers: commit 44f7754 (counts-from-log)

Code: a checkout of counts-from-log at 44f7754 and a checkout of counts-from-log at 44f7754 (both 44f7754). Old build: a checkout of main at 52c4488 (52c4488). To check whether something
is new, I put the previous commit's fishlogic, sync and store in reports/2026-12-18-R5/J-K/cdac78be/app/www/ (from
`git show dac78be`). To run any script on that commit, use `REPO=reports/2026-12-18-R5/J-K/cdac78be`.

Everything is in /root/w/r5-J, a copy of /root/w/r4-J without files over 1 MB. The R4 report is now report-r4.md. R4
outputs are kept as `out-r4/` beside the new `out/` in repro/, new/, new4/ and K/repro/. `J_OUT=reports/2026-12-18-R5/J-K/repro/out`.
I re-ran build-old.js first, because its output over 1 MB was not copied. old-numbers.json and old-meta.json came out
the same as R4.
New R5 scripts: `new5/r5-*.js`, outputs in `new5/out/`. Every script runs in under 40 s.
Not run: test35 / test71 (no npm test), the stress tester, the A model checker, rounds 6–9 and P–Q repair. They are
not part of this item.

## R4 blockers and items

| Item | Status | Evidence |
|---|---|---|
| Blocker 1: a "lots" count lost when touched | **Fixed** on one device. **New break across two devices** (finding 2) | new4/r4-lots-old: 11 of 11 OK (Sale, Loss, Added, deletes, edits, sync, Count then delete, Edit Tank "lots" then Sale). Sweep: no delete turns Cherry Shrimp "lots" into null (R4: 30). upgrade-ops: the phone Sale 5 and the dashboard Sale 5 leave "lots" on both sides. Final phone: "lots". |
| Blocker 2: deleting a voice entry that voice matched to no row added animals | **Fixed** | new4/r4-voice-nomatch: 8 of 8 OK ([Neon Tetra 20, Otto 3]: deleting "Loss neons 2" → 20, editing it → 20; "guppies" → Guppy 10; "guppies" on a one-row tank → 30). r4-voice-nomatch-sync: 2 of 2 OK, no note. J: the 2026-05-22 "neons" delete now matches the old build (Neon Tetra stays 28). upgrade-ops shows "Deleted: Loss" and no number moves. reg-loose, with corrected expectations: 24 of 24 OK. |
| Blocker 3: frozen rows ignored their later Counts | **Fixed** | reg-backdate-upgraded: 3 of 3 OK (Loss → 28, Count 40 → 28, Blue Dream Loss → 31, each with a "Count Left As Is" or "Count Of …" note). reg-backdate-sweep: 1 of 20 moves (R4: 4). That one is the accepted renamed-row case (Cardinal Tetra and the voice Count "Cardinals" 8). r4-start case 8 OK (start 5, off +7; Loss → 19, Count 30 → 19, move → 14). In J, only the "lots" row still has frozen entries (repro-old-entries; R4: 4 rows). |
| K1/K2: voice changes that the recount takes back were silent | **Fixed** | K f2 case a: "Recounted Neon In Tank: 7 → 10". Case b: "18 → 20". f1 B: "25 → 29". |
| "Count Kept" toast vs AGENTS.md | **Fixed** (docs) | AGENTS.md:91 now says a delete that a later Count makes no difference to says "Neon Count Kept: A Later Count Sets It". That matches cards/animal-room-cards.js:1336. |
| Recount note number | **Fixed** | reg-notes: 4 of 4 OK (case 4: "14 → 13"). f2 a: "7 → 10" (the phone already had 10). f2 a2: "10 → 8" and c: "23 → 18" (both start from the phone's number). |
| K3: old voice entries without fx | **Partly fixed** | A word voice didn't match, on a one-row tank: fixed (r4-voice-nomatch, new5/r5-fx). **No word at all** on a one-row tank: still wrong (f4 gives 27, want 29; r5-fx gives 28, want 30). Finding 5. |
| Everything else re-run | Unchanged | check-model 22/22. f3, f4, f5, f6 and f7 are byte-identical to R4. reg-dates, reg-edit-orphan (7/7), reg-edit-orphan-j, reg-frozen, reg-lots and reg-notes are identical. r4-edit 8/8. mixed (wrong []), repro-rebase, voice-after (4/4), j7-cleaned and display-compare are identical apart from clock times. |

## Script changes

- **new/reg-loose.js** (R4 copy: new/out-r4/reg-loose.r4.js). The row numbers now come from what the old voice script
  really did (`OL.tankEffect` from main, the recorded voice rule), not from an assumed match.
  - "guppies" on [Guppy, Otto] and "neons" on [Neon Tetra, Otto] changed nothing. So delete, edit, and delete after an
    app touch must change nothing too.
  - The same goes for the accented and emoji cases. "néons" and "cherry shrimp" (on "Cherry 🦐") matched no row either,
    so they now expect no change.
  - "неон", "ネオン", "cherry" (on "🦐 Cherry") and "🐟" did match, so deleting them still gives back 2.
  - I added the plain "neons" / Neon Tetra case.
- **repro/sweep.js** (R4 copy: repro/out-r4/sweep.r4.js). On a text row, the first-touch Added 1 now expects the text to
  stay, as AGENTS.md says (text until a Count). R4 expected 1.
- No other script changed. reg-backdate-* and the K scripts needed no change.

## Upgrade run (J)

- **Numbers moved at the upgrade:** none. upgrade-start: phoneMoved [], haMoved [], no toasts, plan null. Sweep
  firstTouch: [] (after the sweep.js fix). Edit Tank with no change: nothing moves.
- **Sweep, deletes vs the old build:** 18 of 239 differ (R4: 44). All 18 follow AGENTS.md:
  - 4 clamp at 0 (never below 0): Quarantine Neon Added 10 (no change) and Added 6 (7 → 5); Betta Nerite Added 2 (no
    change) and Added 3 (5 → 3). The old build gave 0, 1, 3 and 2.
  - 1 where a later Count sets the number: Corydoras Added 6 (no change; the old build gave 4 → 0).
  - 9 are a replay of a live row (deleting an old Count or entry recounts the row):
    - Neon Tetra voice Count 31: 28 → 29.
    - Nerites Count: 4 → 6.
    - Platy Count: 4 → 5.
    - Harlequin Rasbora Count: 6 → 7. The voice Loss "harlequins" matched nothing.
    - Ricefish Count 46: 50 → 42.
    - Guppy "(was 27)" Count: 30 → 27.
    - apisto Loss: 43 → 44.
    - apisto Birth: 43 → 36.
    - Blue Dream Count 47: 31 → 30 (off −1).
  - 1 is a replay with the kept difference: Blue Dream voice Sale 7, 31 → 38 (off −1).
  - 3 come from the accepted renamed-row limit: Cardinal Tetra Count 9 (6 → 8), Loss 03-15 (6 → 7) and Loss 05-01
    (6 → 7). The voice Count "Cardinals" 8 on 2025-07-04 no longer matches the renamed row, so the row keeps +1 as its
    off instead. The same cause makes the repro-old-entries step "Edit Entry: Cardinals Loss count +1" move Cardinal
    Tetra 6 → 5.
  - Gone since R4: the 30 "lots" → null cases and the "neons" 28 → 30 case.
- **Count-edit refusals:** 4 "Only N", the same 4 as R4, all right. 0 "No <what>".
- **Date-edit refusals:** 0 of 239.
- upgrade-ops: the same as R4, except that Cherry Shrimp stays "lots" and the "neons" delete changes nothing.
  dashboardVsHA and phoneCardVsPhone list Cherry Shrimp "lots" → null. That is because the cards show text as
  "Not Counted", the same as R3.

## New findings (worst first)

### 1. DATA (new in this commit): a row with a kept difference can't reach 0, so animals stay after you sell all of them

Run: `node new5/r5-off-clamp.js`. On dac78be every case is OK.

- J's Cardinal Tetra (shows 6, off +1): Sale 6 → **1** (want 0). Each further Sale 1 still leaves **1**.
- J's Corydoras (shows 4, off +2): Loss 4 → **2** (want 0). Each further Loss 1 still leaves **2**.
- Neon 20, old log Added 10, Count 8, Added 5 (the log explains 13, so off +7): Loss 20 → **7** (want 0). Loss 15 →
  **7** (want 5). new5/r5-off.js "Sale 19 today" also gives 7 (want 0).
- The "Only N" check uses the number the row shows (Sale 20 is refused with "Only 19"). So the app accepts the sale and
  then shows animals that were sold. Only a Count fixes it. A negative off (Blue Dream −1) works.
- Cause: the replay clamps each Loss / Sale at 0 first and adds `base.off` afterwards. fishlogic.js:614 (clamp), 616
  (off).

### 2. DATA (new in this commit): a Count on a "lots" row is lost when the other device first touches the row before a sync

Run: `node new5/r5-lots.js` (the "two devices" lines). On dac78be both cases give 35.

- Start with an old "lots" row that has no base on either side. The phone logs Count 40 and shows 40. Then the dashboard
  logs Sale 5 (still "lots"). After the sync both sides show **"lots"** (want 35). The phone gets no note: 40 turns into
  "lots" silently.
- A "lots" row with no Count in its history fails the same way.
- It works when the dashboard's Sale came first (40). It also works when both devices already had the base from an
  earlier sync (35, with a note).
- Cause: each device sets `base.textAt` to its own time when it first makes the base. The dashboard's base, made after
  the phone's Count, wins the sync, so the phone's Count counts as older than the text. fishlogic.js:636 (textAt),
  590-591 (keepCount). The commit dates the text before entries the other device logged, but only for entries already
  in the log when the base is made.

### 3. DATA (new in this commit): deleting the old Count on a row with a kept difference counts the gap twice

Run: `node new5/r5-off.js` (the line "delete the old Count 8").

- Neon 20, old log Added 10, Count 8, Added 5. The base is start 5 with off +7. After an app Loss 1 (19), delete the
  old Count 8 → **26**.
- Without that Count, the log and the row's number give either start 5 with no gap (19) or start 0 with the +7 gap (21).
  26 counts both. dac78be (frozen) left it at 19.
- In J no row has both a start above 0 and an off (new5/out/r5-jbases.txt), so J's data doesn't hit this.
- Cause: the start falls back to "n − all entries", which assumes there is no Count, while the off is measured with the
  Count. fishlogic.js:656, 660-661.

### 4. DATA: a Count backdated on an old "lots" row ignores the entries after its date

Run: `node new5/r5-lots.js` (the "old row: Count 40 dated …" lines). Same on dac78be.

- Take an old "lots" row with Counts in its history, like J's Shrimp Rack 1. App Count 40 dated 2026-03-01 (before an
  old Sale 5 on 06-01) → **40** (want 35). Dated 2024-12-01 → **40** (want 23, because the old Count 21 then sets the
  number). There is no "Count Of …" note.
- Cause: a text row whose history has a Count still freezes its old entries (`base.ids`; 29 entries in J), although
  AGENTS.md now says rows are no longer frozen. fishlogic.js:643, 663.

### 5. DATA (K3 leftover): an old voice entry with no animal word on a one-row tank isn't counted on that row

Run: `node new5/r5-fx.js` (the "no word" lines), `node K/repro/f4-old-voice.js`, `node K/repro/f1-loose-name.js`
(case B).

- [Blue Dream Shrimp 28] with an old voice "Sale 2" that has no word and no fx (voice took the 2 from the only row).
  Deleting it → **28** (want 30). After an app Loss 1, deleting it → 27 (want 29). f4 gives the same (27, want 29). In
  f1 B, the phone's recount undoes a voice Count 25 from the old script (25 → 29, now with a note).
- The brief's rule ("on a one-row tank, it used that row") doesn't reach these entries: `rowOf` returns before the voice
  check when there is no word. fishlogic.js:570 (before 577).

### 6. CONFUSING: the backdated-Count note doesn't add up on a row with a kept difference

Run: `node new5/r5-off.js` (the line "Count 30 dated 2026-02-15").

- Same row as finding 3. Count 30 dated 2026-02-15 → 41, with the note "Count Of 30 On 2026-02-15, Plus 2 Later
  Entries: 41". The 2 later entries are Added 5 and Loss 1, which give 34.
- The +7 is right by AGENTS.md (the difference stays until a Count newer than base.at), but the note doesn't say so.
  fishlogic.js:222.

### 7. POLISH: AGENTS.md still describes freezing

AGENTS.md:91 says "rows are no longer frozen". Later in the same paragraph it says "or else its entries frozen in
(`base.ids`)". Text rows with a Count in their history do still freeze (finding 4).

## Clean

- Kept difference (base.off): these all follow the rule (new5/r5-off.js: 23 OK, 2 wrong, which are findings 1 and 3):
  - later Counts, and Counts dated after base.at;
  - backdated Losses before and after base.at, and before the old Count;
  - deleting and moving old entries, and moving a new Count back before base.at;
  - two devices: phone Loss with dashboard Sale, then a dashboard Count with a phone backdated Loss, then deletes on each
    side, then the dashboard moving the old Count.
- Text counts (new5/r5-lots.js: 17 OK, 4 wrong, which are findings 2 and 4): Sale, Loss, Added, recount, Count then
  delete (the text comes back), Count edit, Edit Tank "lots" / "many" sets it again, Edit Tank with no change, a Count
  moved but logged before the text, two devices in the other order, and a Count logged after a newer Edit Tank text.
- fx {tank} with no row (new5/r5-fx.js):
  - An old app Loss with it changes nothing on delete or edit. Giving it a new animal starts that row.
  - A Count that found the number already right is still that row's Count (edits and backdated entries recount).
  - A Sale on "lots" and a Birth on a row with no number count once a Count logged after them is dated before them.
- Old voice entries: a word voice didn't match changes no row on a two-row tank, and uses the only row on a one-row
  tank (when there is a word). Edit Entry giving it a real animal makes it count there. Rows added later in Edit Tank
  don't take old entries that only loosely fit their name (new5/r5-newrow.js, 6 of 6).
- Recount notes appear when the phone already had the number (f2 a), and start from the phone's number otherwise.
- Accepted, not reported: the renamed-row voice limit (Cardinal Tetra: 3 sweep rows, 1 backdate-sweep row, 1
  repro-old-entries edit) and R4's accepted list.
