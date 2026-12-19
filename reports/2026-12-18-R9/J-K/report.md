# R9 re-check of the R8 blockers: commit 35dad39 (counts-from-log)

Code: a checkout of counts-from-log at 35dad39 and a checkout of counts-from-log at 35dad39 (both 35dad39). Old build: a checkout of main at 52c4488 (52c4488). For "was it there in R8?"
checks, reports/2026-12-18-R9/J-K/code-r8/app/www is d1af1ae's app/www taken read-only with `git show` (run a script with
`REPO=reports/2026-12-18-R9/J-K/code-r8`).

Everything is in /root/w/r9-J, a copy of /root/w/r8-J without files over 1 MB. The R8 report is now report-r8.md, and R8
outputs are kept as `out-r8/` beside the new `out/` in repro/, K/repro/, new/, new4/–new8/. `J_OUT=reports/2026-12-18-R9/J-K/repro/out`.
`run.sh <dir> <scripts…>` runs scripts the way I did. New R9 scripts:
- `new9/` (fishlogic + the real sync.js; outputs in `new9/out/`): r9-gone.js, r9-gone2.js, r9-dupname.js, r9-texthist.js, and
  lib9.js (a sync exactly as app.js:518-545 runs it: planSync, both sides applied, `fish_recount` with rows / gone /
  **goneAt**, follow-up sync).
- `repro/r9-jlots-sync-app.js`, `repro/r9-gone-app.js` and `repro/r9-dupname-app.js`: the real phone app in jsdom plus the
  real dashboard card on a fake Home Assistant.
- `tester/`: a copy of the R8 tester's probe13.js with lib13/run13 (run with `REPO=a checkout of counts-from-log at 35dad39`); output in tester/out/.

Every script runs in under 50 s.
Not run: npm test, test71, the count stress tester (syncR / syncRL and the other runs) and the round files. They weren't in
my brief, so brief item 2 (what's left in syncRL) isn't answered here.

**Release blocker: yes, one, and maybe a second.**
- **R8 blocker 1 is fixed on one device, but not across a sync** (new finding 1, BROKEN). It's still a blocker by R8's
  standard: J's data, the real app, ordinary use. If "lots" is typed again on one device and the other device writes to
  that tank before the next sync, the other record wins and the earlier text period is lost. The R8 refusals come back on
  both sides: "⚠️ Only 42 Cherry Shrimp On Fri, Dec 11".
- **New finding 2 (DATA)** is a blocker if R8 blocker 2's standard is used. One device removes a row and adds a new row of
  the same name. The other device logs an Added on the old row. After the sync there are two rows with the same name, and
  each shows the total of both. It is not a regression: d1af1ae does the same.

R8 blocker 2 and R8 item 2 are fixed.

## R8 blockers and items

| Item | Status | Evidence |
|---|---|---|
| Blocker 1: "lots" typed again after a Count brings back the earlier period's hidden number | **Partly fixed**: fixed on one device and when the typing side's record wins; still broken when the other side's tank record wins (new finding 1) | repro/r8-jlots-retext-app (J's data, real app): Edit 50→46 "saved · shows lots" (R8: refused "Only 42 … Dec 11"); new Sale 50 dated Dec 12 "saved" (R8: "Only 2"). new8/r8-lots 9a–9c now OK (40 OK, 0 WRONG). new8/r8-lots2 lines 6–8: edit, delete + re-log and delete-the-Count all give "lots" (R8: "Only 17"). new9/r9-texthist A1–A25: all 25 OK. Covers 3 and 4 text periods (lots → Count → lots → Count → lots). It also covers entries logged, edited, backdated or moved into each period and between periods; "between" is still judged against the number (A7, A9, A10, A12, A15, A17). Deleting the middle Count joins two periods (A18), Move works (A19), and a 4th period keeps 3 earlier starts (A21). A rename keeps `textHist` (A22–A24), and so does a rename plus "lots" in one save (A25). Across a sync: r9-texthist B1 is OK when the typing side wins, and WRONG when the other side wins; B2 (both sides type text) is WRONG either way. |
| Blocker 2: a removed row hid the other side's Added when the remover's record won (Otocinclus) | **Fixed** | Real app (repro/r9-gone-app.js), 6 of 6 OK: the phone or the dashboard removes Otocinclus, the other side logs, and the remover's Edit Tank (Guppy = 7, save + Count) makes its record win. Added → "Guppy 7, Otocinclus 1" on both sides, toast "Kept Otocinclus In T (Logged Since It Was Removed)". Count 5 → Otocinclus 5. Loss only → stays removed, no toast. new9/r9-gone.js: 80 of 80 OK. It runs 9 cases × both removers × both winners through the real planSync, the app's recount with goneAt and the follow-up sync. Cases: Added, Count, Loss only and Sale only (both stay removed), an Added dated before the removal but logged after it (comes back, by logging time as AGENTS.md says), an Added logged before the removal (stays removed), and Loss then Added. A second sync changes nothing. Later logs on each side keep counting (Loss 1 + Added 2 → 2). The R8 tester's probe13 case D is now clean, as are A, B, C and E (tester/out/probe13.txt). r9-gone2 M1–M3, M5, M7, M11 and M12 are OK: removed on both sides (with an Added between), removed after a re-add (M5: the old row comes back alone), the row renamed on the other side before its Added ("Oto Cat 1"), and Added then Loss (back at 0). |
| Item 2: a kept removed row counted the other side's entries from before the removal | **Fixed** | r9-gone G7 (logger's Count 9 before the removal, Added 1 after → 1) and G8 (remover's own Added 4 before removing, logger's Added 1 after → 1). Both are OK in all 4 directions. probe13 case C: "Otocinclus 1", clean. |
| R3–R7 and R8 scripts | **Unchanged** apart from the fixes above | Every output in new/, new4/–new7/ and K/ is byte-identical to R8, except: K case-diff, which still lacks the Python output (only the path in its error changed); new8/r8-lots and r8-lots2, which are now fixed (above); and clock times and entry ids in repro/upgrade-start, upgrade-ops, mixed, j7-cleaned, r7-b2-app, r7-jlots-app and r8-rename-app. new7/r7-join is still 30 of 31 (4d accepted). new8/r8-join still has the same 14 WRONG lines (accepted R8 item 1). r8-stable gives 0 differences. r8-lotsync is 20 OK. |

## Upgrade run (J)

- build-old.js ran first. old-numbers.json and old-meta.json are byte-identical to R8.
- **Numbers moved at the upgrade:** none. upgrade-start shows phoneMoved [], haMoved [], no toasts and plan null. The
  sweep's firstTouch is []. An Edit Tank save with no change moves nothing.
- **Sweep, deletes vs the old build:** the same 18 of 239 differ (sweep.stdout is byte-identical to R8).
- **Refusals:** the same 4 "Only N" count-edit refusals (none on the "lots" row) and 0 of 239 date-edit refusals.
- upgrade-ops: a Sale of 5 on Cherry Shrimp, on the phone and on the dashboard, leaves "lots" on both sides, as before.

## New findings (worst first)

### 1. BROKEN (release blocker): typing "lots" again is undone by a sync when the other side's tank record wins

`base.textHist` stays on the device that typed the text. When the sync joins two records, it takes the newer text and
`textAt` from the losing side but not its `textHist`. Then R8 blocker 1 happens again, on both devices.

**J's data, real app:** run `node repro/r9-jlots-sync-app.js` (after build-old.js). Output: repro/out/r9-jlots-sync-app.stdout.
1. Shrimp Rack 1 / Cherry Shrimp "lots". The phone logs a Sale of 50 dated Dec 11 and a Count of 60, then syncs. Both sides show 60.
2. On the phone, Edit Tank: "lots" again. The phone shows "lots", with textHist [1793583189001].
3. Before the next sync, the dashboard logs Loss 1 Cherry Shrimp, so the dashboard's tank record is the newer one.
4. Sync. Both sides show "lots", and **textHist is undefined on both sides**.
5. Edit Entry on the Dec 11 Sale, 50 → 46: **refused "⚠️ Only 42 Cherry Shrimp On Fri, Dec 11: Check The Date" on the
   phone and on the dashboard**. A new Sale of 50 dated Dec 12 on the phone: **refused "Only 0 Cherry Shrimp On 2026-12-12"**.
6. Control: the same steps without the dashboard's Loss (the phone's record wins) are all "saved".

**Smaller cases:** `node new9/r9-texthist.js` (B1, B2).
- **B1:** one side types "lots" again, and the other side logs a Loss on another row (Neon), so its record wins. Editing the
  first period's Sale of 30 (2026-03-01) to 31 is refused "Only 17 Cherry Shrimp On 2026-03-01" on both sides. This
  happens in both directions (phone types and dashboard wins, dashboard types and phone wins).
- **B2:** both sides type text, days apart:
  - the phone types "lots" on Dec 3 and logs a Sale of 45 dated Dec 4;
  - the dashboard logs Count 12 dated Dec 6, types "lots" on Dec 8 and logs a Sale of 70 dated Dec 9.
  - Whichever side wins, the phone's period (Dec 3) is lost, because the winner keeps only its own textHist. Editing the
    Sale of 45 to 46 is refused "Only 40 Cherry Shrimp On 2026-12-04" on both sides. The first period and the dashboard's
    period still work.

| | |
|---|---|
| **Expected** | Every time a row's text was set counts, on both devices (AGENTS.md:91 "every time the text was set counts: `base.textHist` keeps the earlier starts"). |
| **Actual** | Only the starts in the winning record's `textHist`, plus the newer `textAt`, count. |
| **Where** | sync.js:106-107. `joinGone` copies `text` / `textAt` from the losing side when they are newer, but not its `textHist`. The winner's own `textAt`, which it overwrites, isn't kept as a start either. A fix would union both sides' `textHist` and both `textAt`s. The recount's step 2 (fishlogic.js:932-938) only restores a base the sync lost entirely, so the phone's copy doesn't repair it. |
| **Why a blocker** | The same user-facing failure as R8 blocker 1, on J's data in the real app. It needs only an ordinary write on the other device before the next sync. There's no workaround on either side (r8-lots2 showed delete + re-log is refused the same way). |

### 2. DATA (release blocker by R8 blocker 2's standard; not a regression, d1af1ae does the same): a removed row kept by the recount keeps its name when the other side re-added that name

**Steps:**
1. Device A removes Otocinclus (2) in Edit Tank.
2. Device A then adds a new Otocinclus 4 in Edit Tank. The card's save is `fresh` plus a Count "Set in Edit Tank".
3. Device B, apart, logs Added 1 Otocinclus on its old row. Doing this last makes B's tank record the newer one.

**Result after the sync:** two rows both named "Otocinclus", each showing **5** (10 animals shown for 5).
- The toast says only "Kept Otocinclus In T (Logged Since It Was Removed)".
- A later Sale of 1 Otocinclus lowers both rows, to 4 and 4.

**Commands:**
- Real app, both directions: `node repro/r9-dupname-app.js` (repro/out/r9-dupname-app.stdout). The phone and the
  dashboard both show "Otocinclus (2) 5, Otocinclus 5", and the saved rows are "Guppy 3, Otocinclus 5, Otocinclus 5".
- fishlogic + real sync: `node new9/r9-dupname.js` (and `REPO=reports/2026-12-18-R9/J-K/code-r8 node new9/r9-dupname.js` for R8).
  Also new9/r9-gone2 M4 and M9 (M9: B's Added comes before A's re-add, and B's record still wins).

| | |
|---|---|
| **Expected** | "Guppy 3, Otocinclus 4, Otocinclus 2 1". That is what the same steps give when A's record wins: the returned row is named "Otocinclus 2", and the Sale then lowers one row only. |
| **Cause** | fishlogic.js:921-929, the recount's step 1. When B's record wins, B's old row is still in the record, and `joinGone` adds A's new row, because the old row's id is in `gone` and so it "doesn't hold its name" (sync.js:116). Step 1 then keeps the old row under its own name without checking whether the name is taken. Step 4, which R9 added, does check (fishlogic.js:965, "Otocinclus 2"). With two rows of one name, the final recount reads each row's entries by name (fishlogic.js:1014 `rowLog(…, str(row.name))`), so both rows count both rows' entries. |
| **Breaks** | The "no two rows share a name" invariant R8 checked, and the counts. |

### 3. CONFUSING (the user's call; a cousin of accepted R8 item 1): a returned row can undo the phone's remove + rename when the dashboard wins

- **Script:** `node new9/r9-gone2.js`, M6.
  1. The phone removes Otocinclus and renames Guppy → Otocinclus in one save.
  2. The dashboard logs Added 1 Otocinclus on the old row, and its record wins.
- **Result:** "Guppy 7, Otocinclus 1", with the toast "Kept The Name Guppy In T: Otocinclus Is Taken".
- When the phone wins, the same steps give "Otocinclus 7, Otocinclus 2 1". Counts are right both ways; only the names
  depend on the winner.
- In R8, the phone's remove + rename was always kept in this direction. Now the returned row (R9's fix) takes the name
  first.
- M10, the dashboard's remove + rename lost when the phone wins, is the accepted R8 item 1.

## Clean

- **Removed rows through the recount** (new9/r9-gone, r9-gone2, repro/r9-gone-app, probe13):
  - both removers, both winners;
  - Added or Count brings the row back, counted from the entries since alone; a Loss or Sale alone does not;
  - an Added backdated before the removal (comes back, by logging time); an Added logged before the removal (stays removed);
  - removals on both sides; remove → re-add → remove again; two rows removed at once;
  - the removed row renamed on the other side; a second sync changes nothing; later logs on both sides count.
- **Kept removed rows** count no entry from before the removal, from either side (G7, G8, probe13 C).
- **Text periods on one device:** all 25 r9-texthist A checks, plus new8/r8-lots, r8-lots2 and r8-lotsync.
- **Not changed:** the J upgrade run, R3–R7, K, r7-b2, r7-join and r8-join (only accepted lines are WRONG), r8-stable and
  r8-rename-app.
- **Accepted, not reported:** R8's list, plus R8 items 1, 3, 5 and 6.
  - r8-join's 14 lines and r9-gone2 M10 are R8 item 1.
  - r9-gone2 M4 and M9 with A's record winning give "Otocinclus 4 / Otocinclus 2 1" (the two-rows trade-off).
  - r9-gone2 M8, phone wins: the phone's Count on a removed name makes a new row, and the old one returns as "Guppy 2".
    That's the two-rows trade-off too.
