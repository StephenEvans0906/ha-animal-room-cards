# R7 re-check of the R6 blockers: commit bcb6573 (counts-from-log)

Code: a checkout of counts-from-log at bcb6573 and a checkout of counts-from-log at bcb6573 (both bcb6573). Old build: a checkout of main at 52c4488 (52c4488). For comparison, the R6 code
(ae2d884) is in reports/2026-12-18-R7/J-K/cae2d884/ (fishlogic, sync, store) and reports/2026-12-18-R7/J-K/cae2d884app/ (app/www and cards from
`git archive ae2d884`, node_modules linked to c2-J's). Run any script on it with `REPO=reports/2026-12-18-R7/J-K/cae2d884` (new/,
new4-7/) or `REPO_NEW=reports/2026-12-18-R7/J-K/cae2d884app` (repro/).

Everything is in /root/w/r7-J: a copy of /root/w/r6-J without files over 1 MB and without c44f7754/. The R6 report is
now report-r6.md. R6 outputs are kept as `out-r6/` beside the new `out/` in repro/, K/repro/, new/, new4/, new5/ and
new6/. `J_OUT=reports/2026-12-18-R7/J-K/repro/out`. build-old.js ran first: old-numbers.json and old-meta.json are byte-identical to
R6. New R7 scripts are in `new7/` (outputs in `new7/out/`, plus `*-ae2d884.*` from the same scripts on the R6 code) and
`repro/r7-b2-app.js`, `repro/r7-jlots-app.js` (the real phone app in jsdom plus the dashboard card on a fake Home
Assistant). `run.sh <dir> <scripts…>` runs scripts the way I did. Every script runs in under 40 s.
Not run: npm test / test38 / test71, the count stress tester (leg2, syncL, full, rmrow_dead) and probe11. They weren't
part of my brief.

**Release blocker: yes, one.** R6 blocker 1 is fixed as it was specified, but the hidden number still refuses once a
Count has ended the text (new finding 1). On J's own Cherry Shrimp row, in the real app, a Sale logged while the row
showed "lots" can't be corrected afterwards, not even to a smaller number. R6 blocker 2 is fixed.

## R6 blockers and items

| Item | Status | Evidence |
|---|---|---|
| Blocker 1: a "lots" row refused Sale / Loss / Move above a hidden number | **Fixed as specified; the same refusal remains after a Count (new finding 1)** | new6/r6-jlots: J Cherry Shrimp Sale 5…100 today all "saved, shows lots"; Move 50 to Shrimp Rack 2 "saved, shows lots" (R6: "Only 42"). r6-text: "old 'lots' row … Sale 50: lots", "no old Count (hidden 17): Sale 20: lots". The boundary is tested both ways. new7/r7-text A1–A3: Sale / Loss / Move 50 dated today on a row typed "lots" today are saved, and it stays "lots". A4 / A6: Sale 50 and Move 50 dated yesterday are refused "Only 30 Neon On 2026-12-17". A5: Sale 20 dated yesterday is saved and the text stays. B1: Sale 30 on the history-text day (2025-02-01) is saved; B2: dated 2025-01-15 → "Only 20". B10: after a Count and new text, a Sale dated between them → "Only 40". A12–A14: Edit Entry while the text shows (count 90, type Loss) keeps "lots"; date moved to before the text day → "Only 30". |
| Blocker 2: the sync loses a Home Assistant delete when the phone's tank record wins | **Fixed** | Through the real app (repro/r7-b2-app.js: app.js runSync + after-sync recount + dashboard card). A: the dashboard deletes the old Added 5 (Neon's first touch), then the phone logs Added 2 Otto; after Sync: **"Neon 5 \| 5 · Otto 5 \| 5"**, toast "↩️ After Sync: Recounted Neon In T: 10 → 5"; a second sync keeps 5. B (the reverse): 5 \| 5. On ae2d884, A gives "Neon 10 \| 10", toasts []. Through planSync + fishRecount (new7/r7-b2.js): 9 of 9 OK. On ae2d884, 5 of 9 are wrong (A, A second sync, C (phone Edit Tank instead of a log), D (dashboard edits the old entry), G, H (two rounds)). |
| Item 3: Edit Tank text lost when the other device logs on that row before a sync | **Fixed** for an existing row | r6-agents: "number row: phone Edit Tank 'lots', dashboard Sale 1 (later), sync: lots \| lots" and made row "lots \| lots" (R6: 29 \| 29, 4 \| 4). r7-join 5c, 5e, 5g, 6: text typed on the losing side after the winner's number, text or Count stays (all 4 wrong on ae2d884). Leftover, not new: a *new* row typed as text in Edit Tank is still dropped (finding 2). |
| Item 4: a made row given text disappears when its last entry goes | **Fixed on one device** | r6-agents: delete the Added 5 → "lots"; move it to Platy → "lots" / Platy 5. r7-text D3: Count, delete the Count, delete the Added → "lots"; D6: then Count 4 → 4; D7: Edit Tank can still remove the row; D10 (two devices, the phone deleted it, the dashboard logged on another row) → "lots" \| "lots". Leftover, not new: D8 / D9 (finding 3). |
| Item 5: an old voice entry edited to an animal the tank doesn't have | **Fixed** | r6-noname last line: Edit Entry → What "Otto" is now **REFUSED "No Otto In T"** and Blue Dream stays 28 (R6: saved, 28). The script's own verdict still prints WRONG because its "want" is 30; R6 and the brief both accept a refusal. |
| Item 1: AGENTS.md "except an Added" | **Fixed** | AGENTS.md:91 "…counted on the only row of a one-row tank (except an Added, which made a row)". |
| Item 8: AGENTS.md / comment freezing wording | **Fixed** | AGENTS.md:91 "A row from before these rules gets its baseline lazily (see above)" and "Rows are no longer frozen (bases from earlier test builds with `ids` still work)". The comment at fishlogic.js:625-627 says the same. The sentences about "frozen entries" that remain describe those test-build bases. |
| Everything else re-run | **Unchanged** | new/ (R3) and new4/ (R4): every output byte-identical to R6. new5/: identical except r5-lots, which gains the note "Recounted Cherry Shrimp In T: lots → 40" on "phone Edit Tank 'lots', then dashboard Count 40 (later)" (the result is still 40 \| 40). K: check-model 22/22; f1–f7 identical. case-diff still fails for want of the Python output, as in R6. repro/: sweep, repro-old-entries, repro-rebase, voice-after, hist, display-compare identical; upgrade-start, upgrade-ops, mixed and j7-cleaned identical apart from clock times and ids. Accepted, still there: r5-off "delete the old Count 8" (26), and the negative-start lines in r6-agents and r6-text. |

## Upgrade run (J)

- **Numbers moved at the upgrade:** none. upgrade-start: phoneMoved [], haMoved [], no toasts, plan null. Sweep:
  firstTouch []; Edit Tank with no change moves nothing.
- **Sweep, deletes vs the old build:** 18 of 239 differ, byte-identical to R6, all following AGENTS.md.
- **Count-edit refusals:** 4 "Only N", the same 4 as R5 and R6. **Date-edit refusals:** 0 of 239.
- upgrade-ops: phone and dashboard Sale 5 on Cherry Shrimp leave "lots" on both sides, as before. old-ha.json differs
  from R6 only in timestamps.

## New findings (worst first)

### 1. BROKEN (release blocker): after a Count ends a "lots" row's text, Sales from the text period can't be corrected

The hidden number comes back once the row shows a number again. Every Sale, Loss or Move saved while the text showed is
then checked against that hidden number.

**On J's own data, in the real phone app.** Run `node repro/r7-jlots-app.js`, then `node new7/r7-jlots-count.js`.
1. Shrimp Rack 1 / Cherry Shrimp shows "lots". Sale 50 ($100) today: saved, still shows "lots" (the R6 blocker 1 fix).
2. Count 60 today: saved, shows 60.
3. Edit Entry on that Sale:
   - count 50 → 45 (fewer): **refused "⚠️ Only 42 Cherry Shrimp On Fri, Dec 18: Check The Date"**;
   - date → Dec 17: refused "Only 42 … Thu, Dec 17";
   - a Sale of 50 dated last week (the row showed "lots" then): refused "Only 42 Cherry Shrimp On 2026-12-11".

A price-only edit is saved in the app, because the card doesn't send it through fish_edit.

Smaller cases, `node new7/r7-textedit.js` (fishlogic directly):
- Cherry Shrimp "lots" with history Added 20, Loss 3: Sale 30 dated 2026-03-01 is saved ("lots"), Move 25 dated
  2026-04-01 is saved, then Count 40 today.
  - Edit Entry Sale 30 → 31: refused "Only 17 … On 2026-03-01". So are 30 → 29, the date → 03-02, and the type → Loss.
  - The Move's Loss 25 → 24: refused "Only 0 … On 2026-04-01".
  - A new Sale 5 dated 2026-03-15: refused "Only 0".
- Neon 30 typed "lots" today, Sale 50 today, Count 40 today: Edit Entry Sale 50 → 49 refused "Only 30 Neon On 2026-12-18".
- A made Guppy row (Added 5) given "lots", Sale 9, then Count 20: editing the Sale is refused "Only 5".
- `new7/r7-text.js` B5 / B8 and A10 show the same.

How the user gets past it: delete the Count, edit, then log the Count again (r7-textedit line 6).

- **Expected:** a Sale / Loss / Move dated on or after the day the text began, and before the Count that ended it, had
  no number to be checked against, so editing or backdating it isn't refused. Only entries dated before the text began,
  or after the Count, are checked.
- **Actual:** the check asks whether the row shows text now (keepCount over all its entries), not whether it showed
  text at the entry's date.
- Where: fishlogic.js:208 (fishLog `showsText`) and fishlogic.js:863 (fishEdit `txt`).
- Why I call it a blocker: it is R6 blocker 1's hidden-number refusal, still reachable in normal use (sell from a "lots"
  colony, later count it, then fix a typo in the sale). It shows on J's upgraded data through the app UI. On main the
  same edit is saved.
- AGENTS.md:91 only promises no refusal while the row *shows* text, so the code follows its letter. The sentence should
  say what happens after a Count.
- Related, not new: fishEdit applies the "Only N" check to any edit of a Sale, even price or note
  (`new7/r7-priceedit.js`: Neon 10, Sale 8, then a backdated Count 5 → a price edit is refused "Only 5"; the same on
  ae2d884). The card doesn't send price / note edits through fish_edit, so the user doesn't meet this.

### 2. DATA (not new; same on ae2d884): a row added in Edit Tank as text, or with no count, is dropped when the other device's tank record wins

Run `node new7/r7-join.js` (2b, 2d, 4h).
- Phone Edit Tank adds "Platy" "lots"; the dashboard then logs Loss 1 Otto; sync: no Platy row on either side
  (want Platy "lots"). The same happens the other way round (2d).
- 4h: the dashboard logged on the old Neon. The phone removed Neon and added a new Neon with no count, then the
  dashboard changed the tank last. Both Neon rows are gone (want the new Neon).
- A new row with a number survives (2a, 2c: "Brought Back Platy In T"), because the card logs it as a Count.
- This is the same gap as R6 item 3 (a hand-typed value that isn't logged). The fix covers rows the winner already has
  (sync.js:85-97 maps only the winner's rows); fish_recount restores only rows whose entries arrived.

### 3. CONFUSING (not new; same on ae2d884): item 4's fix holds on one device only

Run `node new7/r7-text.js` (D8, D9).
- D8: the phone types "lots" on a made Guppy row, then the dashboard deletes its Added 5. Sync: the Guppy row is gone on
  both sides.
- D9: the dashboard types "lots", then the phone deletes the Added 5. The same result.
- Each side alone keeps the row ("lots", D3, D10). The side whose record wins has no text, so its row went with its last
  entry, and the join has no row to add the text to.

### 4. CONFUSING (not new; same on ae2d884): a rename made on the dashboard is lost when the phone's tank record wins

Run `node new7/r7-join.js` (3b, 3c, 3d).
- The dashboard renames Otto → "Oto Cats", then the phone logs Loss 1 Neon. Sync: both sides show "Otto 3", with no note.
- The counts stay right (3c: an entry logged on "Oto Cats" still counts on the row).
- A phone rename lost the same way is put back by the after-sync recount (3a: "Renamed Otto To Oto Cats In T"). A
  dashboard rename isn't: joinGone matches the winner's base-less row only by name (sync.js:89), and the recount knows
  only the phone's rows.
- It follows "newer record wins", but the two directions differ.

### 5. POLISH: the day the text began depends on the device's time zone

Run `node new7/r7-text.js` (INFO C).
- "lots" typed at 22:30 Phoenix (05:30 UTC the next day). A Sale 50 dated 2026-12-18: the dashboard (Phoenix) saves it;
  a phone set to UTC refuses it with "Only 30".
- textFrom uses `opts.tz` (fishlogic.js:592), and the app uses the phone's own clock. Only near midnight, and only
  across time zones.

### 6. POLISH: AGENTS.md's two sentences on a removed row logged on after removal read differently

Run `node new7/r7-join.js` (4d; same on ae2d884).
- The dashboard removes Otto, then the phone logs Loss 1 Otto. Sync: Otto is removed.
- AGENTS.md:91 says "a removed row still in the tank is removed, unless something was logged on it after `goneAt` (then
  it stays…)". The code follows the later sentence, "comes back only for an Added or a Count logged after its removal".
  The first sentence could say "an Added or a Count".

## Clean

- **joinGone, through planSync and the app's recount** (`new7/r7-b2.js`, `r7-join.js`, `r7-join2.js`):
  - Different bases on the two sides: a Home Assistant voice +3 with each side's own first touch, either side newer,
    with a kept difference (+2): 11, 11, 13.
  - A row only on the losing side, when it has entries: a made row comes back ("Brought Back Guppy"); a numbered new
    row comes back.
  - A phone rename is re-applied.
  - Removed on one side and edited on the other: 4a, 4b, 4c.
  - The winner removed a row and re-added the name (as a number, as text, or blank): 4e–4g. The new row keeps its own
    id and doesn't take the old row's base.
  - Text on one side and a number on the other, in every order: 5a–5i, plus a history-text row with a number typed in
    Edit Tank on the other side.
  - Two and three sync rounds (H, 5i, 6). A second sync changes nothing.
- **Text rows** (`new7/r7-text.js` A, B, D):
  - Sale / Loss / Move on either side of the text day.
  - A later Count ends the text, and deleting it brings the text back.
  - Edit Entry while the text shows.
  - Text typed again after a Count.
  - A made row given text: Sale above its number today, refusal before the text day, delete or edit of its Added,
    Count then delete.
- **A row added as "lots" with no history** has no hidden number: after a Count, an edit of its Sale is saved
  (r7-textedit 10–12).
- Accepted, not reported: R6's list, plus items 2, 6 and 7 (one-row tank at first touch, the backdated-Count note, the
  negative-start edges).
