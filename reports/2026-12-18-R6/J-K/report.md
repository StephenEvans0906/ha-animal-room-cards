# R6 re-check of the R5 blockers: commit ae2d884 (counts-from-log)

Code: a checkout of counts-from-log at ae2d884 and a checkout of counts-from-log at ae2d884 (both ae2d884). Old build: a checkout of main at 52c4488 (52c4488). To tell new from old, the
previous commit's fishlogic, sync and store are in reports/2026-12-18-R6/J-K/c44f7754/app/www/ (from `git show 44f7754`). Run any
script on it with `REPO=reports/2026-12-18-R6/J-K/c44f7754`.

Everything is in /root/w/r6-J, a copy of /root/w/r5-J without files over 1 MB and without the code copies. The R5
report is now report-r5.md. R5 outputs are kept as `out-r5/` beside the new `out/` in repro/, new/, new4/, new5/ and
K/repro/. `J_OUT=reports/2026-12-18-R6/J-K/repro/out`. build-old.js ran first: old-numbers.json and old-meta.json are the same as R5.
New R6 scripts: `new6/r6-*.js`, outputs in `new6/out/` (plus `prev-44f7754-*.stdout`, the same scripts on 44f7754).
`run.sh <dir> <scripts…>` runs scripts the way I did. Every script runs in under 40 s.
Not run: test71 / npm test, the count stress tester (leg2, syncL, full, rmrow_dead), the A model checker, K case-diff
(needs a Python output that was never made). They are not part of this item.

## R5 blockers and items

| Item | Status | Evidence |
|---|---|---|
| Blocker 1: a row with a kept difference couldn't reach 0 | **Fixed** | new5/r5-off-clamp: 6 of 6 OK. J Cardinal Tetra Sale 6 → 0. J Corydoras Loss 4 → 0. Neon 20 (13 explained): Loss 20 → 0, Loss 15 → 5. r5-off "Sale 19 today" → 0. new6/r6-off: 33 of 33 OK (44f7754: 10 wrong). |
| Blocker 2: a Count on a "lots" row lost in a sync | **Fixed** | new5/r5-lots: both two-device cases give "35 \| 35", with the note "Recounted Cherry Shrimp In T: 40 → 35". new6/r6-text: phone and dashboard touching at different times get the same base; textAt = last old entry's ts + 1. |
| Blocker 3: an old "lots" row with an old Count was still frozen | **Fixed** (but see new finding 1) | r5-lots: Count 40 dated 2026-03-01 → 35, dated 2024-12-01 → 23, each with a "Count Of 40 … Plus N Later" note. r5-jbases: Cherry Shrimp "start 0, text lots", nothing frozen. repro-old-entries: frozenRows [] (R5: 29 frozen). r6-text: Count 30 dated 2026-01-01 → 25, then Loss 5 dated 2026-03-01 → 20 and Loss 25 today → 0 (44f7754: 25 and 5). |
| K3 leftover: old voice entry with no animal word on a one-row tank | **Fixed** | r5-fx: delete → 30, after Loss 1 → 29. K f4: afterDeleteOldVoice 29 (want 29). K f1 B: the old voice Count 25 is kept, no recount note (R5: 25 → 29). new6/r6-noname: 15 of 16 OK (44f7754: 9 wrong); the one left is new finding 5. |
| Note "Count Of 30 … Plus 2 Later Entries: 41" on a kept-difference row | **Still there** (unchanged) | r5-off line "Count 30 dated 2026-02-15": same note. r6-off: "Count Of 4 On 2026-02-15, Plus 1 Later Entry: 16" (the one later entry is Added 5; +7 is the kept difference). fishlogic.js:222. |
| AGENTS.md wording about frozen entries | **Still there** | AGENTS.md:91 still says "a starting number that replays its whole history to today's number, or else its entries frozen in (`base.ids`)". New rows are never frozen now (fishlogic.js:673 can't be reached for a new base). |
| Everything else re-run | Unchanged | new/ (R3) and new4/ (R4) outputs are byte-identical to R5. K check-model 22/22; f2, f3, f5, f6, f7 identical. r5-newrow 6/6. mixed (wrong []), repro-rebase, voice-after (4/4), j7-cleaned, display-compare and hist identical apart from clock times and ids. r5-off "delete the old Count 8" still 26 (accepted, not reported). |

## Upgrade run (J)

- **Numbers moved at the upgrade:** none. upgrade-start: phoneMoved [], haMoved [], no toasts, plan null. Sweep
  firstTouch []. Edit Tank with no change moves nothing.
- **Only change from R5:** repro-old-entries frozenRows is now [] (R5: "Shrimp Rack 1 / Cherry Shrimp: 29 old entries
  frozen"). Cherry Shrimp still shows "lots" everywhere; upgrade-ops Sale 5 on both sides leaves "lots" on both.
- **Sweep, deletes vs the old build:** 18 of 239 differ, the same 18 as R5 (sweep output identical). All follow AGENTS.md:
  - 4 clamp at 0: Quarantine Neon Added 10 and Added 6 (7 → 5); Betta Nerite Added 2 and Added 3 (5 → 3).
  - 1 later Count sets it: Corydoras Added 6 (no change).
  - 9 replay a live row: Neon voice Count 31 (28 → 29), Nerites Count (4 → 6), Platy Count (4 → 5), Harlequin Count
    (6 → 7), Ricefish Count 46 (50 → 42), Guppy Count 30 (30 → 27), apisto Loss (43 → 44), apisto Birth (43 → 36), Blue
    Dream Count 47 (31 → 30, off −1).
  - 1 replay with the kept difference: Blue Dream voice Sale 7 (31 → 38).
  - 3 from the accepted renamed-row limit (Cardinal Tetra).
- **Count-edit refusals:** 4 "Only N", the same 4 as R5, all right. **Date-edit refusals:** 0 of 239.
- dashboardVsHA / phoneCardVsPhone still list Cherry Shrimp "lots" → null (the cards show text as "Not Counted", as R3–R5).

## New findings (worst first)

### 1. BROKEN (new in this commit): a row that shows "lots" refuses a Sale, Loss or Move above a hidden number

Run: `node new6/r6-jlots.js`, `node new6/r6-text.js`, `node new6/r6-agents.js`.

- J's Shrimp Rack 1 / Cherry Shrimp shows "lots". Sale 50 today → **refused "Only 42 Cherry Shrimp On 2026-12-18"**.
  Sale 100 and Move 50 to Shrimp Rack 2 are refused the same way. Sale 30 is saved. On 44f7754 and on main all are
  saved and the row stays "lots".
- Small rows: old "lots" row (Added 20, Count 21, Birth 7, Sale 5) Sale 50 → "Only 23". A "lots" row with no old Count
  (Added 20, Loss 3) Sale 20 → "Only 17".
- The row shows "lots" / "Not Counted", so the number means nothing to the user, and the card adds "Check The Date" to
  an entry dated today. The only way past it is to log a Count first.
- A row an entry made, then given "lots" in Edit Tank, already did this on 44f7754 (Sale 9 → "Only 5 Guppy").
- Cause: text rows now get a numeric live start (fishlogic.js:648-653), and the "Only N" check replays that number
  (fishlogic.js:208-210) with no regard for the text.
- Expected: while the text shows, an entry dated after the text gets no "Only N" check. A backdated entry inside the old
  history can still be checked (Loss 30 dated 2025-03-01, after an old Count 21, → "Only 21" is fine).

### 2. DATA (not new; same on 44f7754): text typed in Edit Tank is lost when the other device logs on that row before a sync

Run: `node new6/r6-agents.js` (the "phone Edit Tank 'lots', dashboard Sale 1 (later)" lines).

- Neon 30. Phone types "lots" in Edit Tank; the dashboard then logs Sale 1 on Neon. After the sync both show **29**
  (want "lots"). No note. The same on a made row (4, want "lots").
- A number typed in Edit Tank survives the same race (25 then Sale 1 → 24), because the card logs it as a Count.
- When the dashboard logs on another row of that tank, the text survives (note "Recounted Neon In T: 30 → lots").
- Cause: text lives only in the tank record (`base.text`). The newer record wins, and the recount gives back the phone's
  base only when the row has none. It follows the "newer record wins" sync rule, but it is the one hand-typed value
  that isn't logged.

### 3. CONFUSING (not new): a made row given text vanishes when its entry is deleted or moved

Run: `node new6/r6-agents.js` (made row lines).

- Added 5 Guppy makes the row. Edit Tank "lots". Delete the Added 5 → **the Guppy row is gone** (want "lots"). Moving
  the Added 5 to Platy does the same.
- AGENTS.md:91 says a made row "goes when its last entry is deleted or moved", so it follows the letter. But a number
  typed in Edit Tank keeps the row (it is logged as a Count), and text doesn't.

### 4. CONFUSING (R5 #6, unchanged): the backdated-Count note doesn't add up on a kept-difference row

Run: `node new5/r5-off.js`, `node new6/r6-off.js`. "Count Of 30 On 2026-02-15, Plus 2 Later Entries: 41" (the 2
entries give 34) and "Count Of 4 On 2026-02-15, Plus 1 Later Entry: 16" (gives 9). The number is right by AGENTS.md; the
note leaves out the +7. fishlogic.js:222.

### 5. CONFUSING (not new): an old voice entry on a one-row tank edited to an animal the tank doesn't have still counts on that row

Run: `node new6/r6-noname.js` (last line).

- [Blue Dream Shrimp 28], old voice Sale 2 (no word, or "blue"). Edit Entry → What "Otto": saved, Blue Dream stays **28**
  (want 30, or a refusal). The entry now says Otto but still takes 2 from Blue Dream.
- The same edit on a non-voice entry is refused "No Otto In T".
- Cause: an entry with `source: "ha"` whose word matches no row falls to the one-row rule, even after the user renamed
  its animal (fishlogic.js:578). On 44f7754 the no-word case took 2 more (26); named voice entries were already 28.

### 6. POLISH: the negative-start rule

Run: `node new6/r6-agents.js`, `node new6/r6-text.js` (last line).

- AGENTS.md:91: "When the number before the first Count could only be reached from a negative start, the Count is taken
  as having matched." When that start is negative too (Neon 13; Added 10, Count 8 "(was 4)", Added 5), the code uses
  start 0. Deleting the old Count 8 then gives **15**, not 13 as "matched" reads. The sentence doesn't cover this.
- "lots" rows don't use the "matched" fallback: they take max(0, "(was N)" start) (fishlogic.js:651; number rows try it
  at 661-667). Added 10, Count 12 "(was 4)": a number row gets start 2, a "lots" row 0. With finding 1, a backdated Loss
  11 before the Count is refused on the "lots" row ("Only 10") and saved on the number row. AGENTS says "the same way".

### 7. POLISH: AGENTS.md and a comment still describe freezing

AGENTS.md:91 "or else its entries frozen in (`base.ids`)". The comment above ensureBase (fishlogic.js:~619-621) says the
same. New bases are never frozen now; old frozen bases still work.

## Clean

- Kept difference applied at base.at (new6/r6-off.js, 33 of 33): later entries work on the corrected number (Loss 15 → 5,
  then Sale 5 → 0, then "Only 0"); a Count after base.at sets the number (Count 30, Sale 30 → 0; Count 4 dated the same
  day as base.at → 4); backdated entries before base.at (Count 4 → 16, Sale 8 → 12, Sale 9 refused "Only 8") and after it
  (Added 3 → 23, Sale 20 → 0); Sale 20 / 21 dated the base.at day (0 / "Only 20"); delete, count edit, type edit, date
  edits and tank move of the last old entry (14, 17, 9, 19, 14, 14, U 2 → 7), then selling everything reaches 0; two
  devices (delete of the last old entry with a dashboard Sale, a backdated dashboard Count with a phone Sale, both selling
  out at once, the dashboard moving the last old entry: same base on both sides); a negative difference (−5).
- Text dated from history (new6/r6-text.js): same textAt and same base on both devices; Count ends the text, deleting it
  brings it back; Edit Tank text sets it again and a later Count ends it; two devices in both orders; the dashboard
  touching after the sync; the dashboard's newer tank record without a base (the phone's base comes back).
- "lots" rows with old numbers are live (Count dated before the history, backdated Losses, delete of a backdated Count
  brings the text back).
- Old entries with no animal named (new6/r6-noname.js): delete, edit, backdated Count, "Only N" before and after, an
  old no-name Count, a no-name Added counts nowhere, two rows count nowhere, one row then a second row (claimed before:
  counts on the first row; added first: on no row; no number moves when the row is added), two devices.
- Accepted, not reported: R5's list and r5-off "delete the old Count 8" (26).
