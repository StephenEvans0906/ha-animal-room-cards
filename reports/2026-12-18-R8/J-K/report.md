# R8 re-check of the R7 blockers: commit d1af1ae (counts-from-log)

Code: a checkout of counts-from-log at d1af1ae and a checkout of counts-from-log at d1af1ae (both d1af1ae). Old build: a checkout of main at 52c4488 (52c4488).

Everything is in /root/w/r8-J, a copy of /root/w/r7-J without files over 1 MB and without the cae2d884*/ code copies.
The R7 report is now report-r7.md, and R7 outputs are kept as `out-r7/` beside the new `out/` in repro/, K/repro/, new/,
new4/–new7/. `J_OUT=reports/2026-12-18-R8/J-K/repro/out`. `run.sh <dir> <scripts…>` runs scripts the way I did. New R8 scripts are
in `new8/` (outputs in `new8/out/`) and `repro/r8-jlots-retext-app.js`, `repro/r8-rename-app.js` (the real phone app in
jsdom plus the real dashboard card on a fake Home Assistant). Every script runs in under 40 s.
Not run: npm test, test38 / test71, the count stress tester and the round 7–9 files. They weren't in my brief.

**Release blocker: yes, one, narrower than R7's.** R7 blocker 2 is fixed for one text period. But when "lots" is
typed again after a Count, the row's earlier text period gets its hidden number back (new finding 1). On J's Cherry
Shrimp row in the real app, a Sale from that earlier period can't be corrected or logged again. I count it as a blocker
by R7's own standard: normal use, J's data, through the app UI. It needs one more step than R7 blocker 2. If you decide
that only the latest text period counts, it becomes an AGENTS.md wording point instead.
R7 blockers 1 and 3 are fixed. R7 item 1 is partly fixed (new finding 2, CONFUSING, counts stay right).

## R7 blockers and items

| Item | Status | Evidence |
|---|---|---|
| Blocker 1: a rename on one side plus a log on the other gives two rows one id | **Fixed** (my own cases; the round files weren't run) | new8/r8-join.js: 200 runs through the real `planSync` + after-sync `fish_recount` + follow-up sync. Each scenario runs both start states (rows untouched / already with bases), both devices editing, and both winners. Scenarios: rename, swap, remove + rename into the removed name in one save, chain renames, renames on both sides, the same new kind on both sides, re-add after remove, non-Latin and emoji names. **No two rows share an id, no two rows share a name, and both sides agree after every sync.** A second sync changes nothing. R7's failing directions now pass: the phone swaps, the dashboard logs later and wins → Guppy 10, Neon 4 (S2); the phone removes Guppy and renames Neon → Guppy, the dashboard wins → Guppy 9 (S3). The same holds in the real app (repro/r8-rename-app.js lines 2 and 4, toast "Renamed Neon To Guppy In T · Renamed Guppy To Neon In T"). |
| Blocker 2: Sales from a "lots" text period can't be edited or backdated after a Count | **Fixed for one text period**; still broken once text is typed again (new finding 1) | J's data in the real app (repro/r7-jlots-app.js): Edit Entry 50 → 45 "saved", date → Dec 17 "saved" (R7: "⚠️ Only 42 …"). new7/r7-jlots-count: price, count and a Sale dated Dec 11 are all "saved, shows 60". new7/r7-textedit 4, 5, 8, 9, 13 and r7-text A10, B5, B8 now pass. Both boundaries were tested both ways in new8/r8-lots.js (37 OK): before the text day → "Only 20 … On 2025-01-31", text day → saved (1a–1f, 2e, 2f, 3c, 3d); the day before the Count → saved, and the Count's day *logged after* it → "Only 40 … On 2026-06-01" (2a–2d); the Count's day logged *before* it → saved (3i, 3e: a date edit keeps its logging time); after the Count → "Only 40" (2d, 2h, 3f, 3g, 4a). Logging, Edit Entry (count, date, type, What from another row) and Move all behave the same. An entry edited across the Count either way is judged at its new place (3f, 4c, 4d). Deleting the Count gives the text back (6a, 6b). Across a sync, either side can edit or backdate (new8/r8-lotsync.js, 20 OK). |
| Blocker 3: a row added in Edit Tank as "lots" or with no count was lost when the other side won | **Fixed** | new7/r7-join 2b, 2d now give `Platy "lots"` on both sides. 4h keeps the new Neon. r8-join S6b keeps a row with no count. The row isn't added when its name is taken (S5b: the winner renamed Otto → Platy, so the loser's new Platy "lots" isn't added: one Platy) or when the winner removed it (S12, S12b: removed on one side, renamed and logged on the other → removed). Also fixed: R7 finding 3 (new7/r7-text D8, D9: "lots" \| "lots"). |
| Item 1: a dashboard rename lost when the phone's record wins | **Partly fixed** | new7/r7-join 3b, 3c, 3d pass ("Neon 9, Oto Cats 2"), and r8-join S1, S4, S9 and S13 pass in every direction. Still lost when the dashboard's new name is held in the phone's record by a row that is being renamed away or removed: a swap, remove + rename, or a chain of renames (new finding 2). |
| Item 3: AGENTS.md wording | **Fixed** | AGENTS.md:91 now says "unless an Added or a Count was logged on it after `goneAt`", "(unless it was given a text count in Edit Tank)" and "(except an Added, which made a new row of the name it gave, or none without one)". Two new wording points are below (findings 2 and 3). |
| Everything else re-run | **Unchanged** | new/ (R3), new4/, new5/, new6/: every output is byte-identical to R7. K: check-model 22/22; f1, f2 and f4–f7 identical. f3 case 2 no longer shows the toast "Renamed Neon To Neon Tetra", because the sync now keeps the phone's rename itself (both sides "Neon Tetra 7"). case-diff still fails for want of the Python output. repro/: sweep, repro-old-entries, repro-rebase, voice-after, hist and display-compare are identical. upgrade-start, upgrade-ops, mixed and j7-cleaned differ only in clock times and entry ids. new7/r7-b2 10 of 10 OK (identical to R7), r7-join2 identical, r7-b2-app A and B "Neon 5 \| 5". r7-priceedit is unchanged (R7's related note: a price-only edit after a backdated Count goes through the "Only N" check; the card doesn't send it there). |

## Upgrade run (J)

- build-old.js ran first. old-numbers.json and old-meta.json are byte-identical to R7.
- **Numbers moved at the upgrade:** none. upgrade-start: phoneMoved [], haMoved [], no toasts, plan null. Sweep:
  firstTouch []. Edit Tank with no change moves nothing.
- **Sweep, deletes vs the old build:** the same 18 of 239 differ (sweep.stdout byte-identical to R7).
- **Count-edit refusals:** the same 4 "Only N" (none on the "lots" row). **Date-edit refusals:** 0 of 239.
- upgrade-ops: a phone and a dashboard Sale of 5 on Cherry Shrimp leave "lots" on both sides, as before.

## New findings (worst first)

### 1. BROKEN (release blocker): typing "lots" again after a Count gives the earlier text period its hidden number back

The row keeps one `base.textAt`. Typing text again in Edit Tank moves it to today. Entries from the earlier text period
are then "before the text began" and are checked against the number the row never showed.

**On J's data, in the real app:** run `node repro/r8-jlots-retext-app.js`, after build-old.js.
1. Shrimp Rack 1 / Cherry Shrimp shows "lots". Sale 50 dated Dec 11: saved, still "lots".
2. Count 60 today: shows 60. Edit Entry on the Sale, 50 → 45: saved (R7 blocker 2 fixed).
3. Edit Tank: Cherry Shrimp "lots" again. Shows "lots".
4. Edit Entry on that Sale, 45 → 46: **refused "⚠️ Only 42 Cherry Shrimp On Fri, Dec 11: Check The Date"**, while
   the row shows "lots". 45 → 40 and a date edit to Dec 12 are saved.
5. A new Sale 50 dated Dec 12 (the row showed "lots" then): **refused "Only 2 Cherry Shrimp On 2026-12-12".**

Smaller cases (fishlogic directly): `node new8/r8-lots.js` (9a–9c) and `node new8/r8-lots2.js` (6–8).
- History-text Cherry Shrimp (Added 20, Loss 3, hidden 17). Sale 30 dated 2026-03-01 is saved; Count 40 on 2026-06-01;
  "lots" typed again today.
- Edit Entry Sale 30 → 31: refused "Only 17 … On 2026-03-01". The same for a date edit to 03-02.
- Deleting the Sale and logging it again is refused "Only 17" (r8-lots2 line 7).
- Deleting the Count doesn't help either (line 8). R7's workaround is gone, and I found no way left to correct that Sale.
- An Edit Tank save that leaves "lots" as it is doesn't move `textAt` (r8-lots2 lines 2–4). Only text typed after a
  Count does.
- **Expected:** "A row has no number to refuse by where it showed text" (AGENTS.md:91, and the brief's rule). The row
  showed "lots" on 2026-03-01 and on Dec 11.
- **Actual:** only the latest text period counts. The code follows the letter of AGENTS.md's "the day the text began".
- **Where:** fishlogic.js:595-599 (`textOn`, one `textAt`); fishlogic.js:208 and 870 use it. Edit Tank's text sets
  `textAt` anew; the earlier period isn't kept.
- **Not on main:** main has no Edit Entry check at all (no fishEdit; r8-lots2 line 9).

### 2. CONFUSING: a swap, remove + rename, or chain rename made on the dashboard is lost when the phone's record wins

Counts stay with the right rows, ids stay unique, and both sides agree. Only the names go back, with no toast.

- **Real app:** `node repro/r8-rename-app.js` lines 1 and 3.
  - The dashboard swaps Neon ↔ Guppy, then the phone logs Loss 1 Guppy. After Sync: "Guppy 4, Neon 10" on both sides
    (want Guppy 10, Neon 4). Toasts: none.
  - The dashboard removes Guppy and renames Neon → Guppy, then the phone logs Loss 1 Neon. After Sync: "Neon 9" (want
    Guppy 9). Toast: "Removed Guppy In T" only.
  - The same changes made on the phone, with the dashboard winning, are kept (lines 2 and 4).
- **More cases:** `node new8/r8-join.js`. All 14 WRONG lines are this pattern, and only in the "dashboard edits, phone
  record wins" direction: S2, S2b, S3, S3b, S9b (swap of ネオン ↔ Ελληνικός Σ), S9c (remove 🦐 + rename Неон → 🦐), S15
  (chain: Neon → Guppy2, then Guppy → Neon: Guppy2 is kept, Neon is lost).
- **Cause:** sync.js:103 keeps a losing-side rename only when the new name is free in the winner's *original* rows
  (`!w.livestock.some(v => v.name === y.name)`).
  - In a swap or a chain, the name is held by a row that the same join renames away.
  - In remove + rename, the name is held by the winner's copy of the removed row, which the recount then removes.
  - The added-rows loop (sync.js:116) already skips a removed row's name; the rename check doesn't.
  - The phone's after-sync recount re-applies only the phone's own renames, so a lost phone rename comes back and a
    lost dashboard rename doesn't.
- **AGENTS.md:91** says "rows are matched by id (…, so a rename made on either side is kept)" and "a rename made on the
  other side only stays". Both are true for simple renames only. It doesn't say "when the new name is free".
- **Why not DATA:** every count follows its row by id. But after a swap the user sees the old names on the old
  numbers, so the next Sale logged by name may land on the wrong animals.

### 3. POLISH: AGENTS.md "the first Count logged after it" when two Counts were logged after the text

- `node new8/r8-lots.js` case 7: Count 40 dated 06-01 is logged first, then Count 12 dated 03-15.
- The text period ends at the earliest of them by date (03-15). A Sale dated 04-02 is judged against Count 12.
- That is the sensible choice, and it matches "by that Count's place in date order". But "the first Count logged after
  it" reads as the first logged (06-01). "The earliest-dated Count logged after it" would be exact.

## Clean

- **joinGone by id** (new8/r8-join.js: 186 of 200 OK; the 14 others are finding 2; plus new7/r7-join, 30 of 31 OK, 4d
  accepted):
  - Rows without a base are matched by the id they would get. The losing side renamed the old row and added a new row
    of the old name (S10), or removed it and re-added the name (S11): the untouched winner gets both rows right.
  - sync.js's `stable` gives exactly fishlogic's `stableRid` for 60 tank and name pairs (new8/r8-stable.js, 0 differ).
    The names include Cyrillic, Japanese, Greek with final sigma, Turkish İ, combining accents, zero-width space,
    emoji, ZWJ emoji, emoji with a variation selector, Arabic digits, Roman numeral Ⅻ, and names of symbols only.
  - Renames on both sides: the winner's name, one row (S4, S4b, S13).
  - The same new kind on both sides: one row, by Added (Platy 10, S7) or in Edit Tank (the winner's value, S6, S6b).
  - Re-adding a removed name on both sides: two rows, one renamed "Otto 2" (S8; the accepted two-rows trade-off).
  - A row renamed into a removed row's name: S3 and S9c in the phone-edits direction; S3c.
- **Rows added on the losing side:**
  - Added when they are unknown to the winner, not removed there, and their name is free (2b, 2d, S6b, S10, S11).
  - Not added when the name is taken (S5, S5b) or the row was removed on the winner (S12, S12b).
- **"lots" rows by history position:** on both sides of both boundaries, for logging, Edit Entry, backdating and Move.
  Also: two Counts, a Count dated before the text day (8a, an empty text period), and after a sync in both directions
  (new8/r8-lots.js, r8-lotsync.js).
- **Not changed:** the J upgrade run, R3–R6 scripts, K and the R7 b2 / join2 scripts; see the tables above.
- **Accepted, not reported:** R7's list, plus r7-join 4d, the two-rows trade-off (S5 "Platy 2", S8 "Otto 2", S3c), round
  8 #5, and the text day's time zone.
