Report for R6 part U
Commit tested: 9061e60

Part U covers three things:

1. Re-running every D9 part U repro: first-release upgrades, and two phones on different versions, in all three apps.
2. With the D9 fixes in, checking that data from each app's first release and from the previous release (8546da2) still opens, upgrades and syncs with nothing lost, and that a no-change save writes nothing on carried-over records.
3. Hunting the "two readers for one value" class across the three apps and the dashboard cards.

Everything ran on a clean detached checkout of 9061e60 (`/root/w/r6wU`). The old builds were extra worktrees under this folder, all removed at the end. WT is clean.

## Release blockers

None from this part.

The worst new case is finding 1: the Reptiles dashboard card's Edit Supply zeroes an old "2 bags" supply on a save with no change. It is the same class as D9 finding 16 (Corkbark's Feeder and Supply edits), which was not ranked a blocker. It touches only the dashboard card, and only on older-shaped data.

## 1. D9 part U findings re-run

All 14 runs of `repro/run-all.sh` finished (exit 0, about 5 minutes). The outputs match D9's line for line apart from paths, except where noted below.

| D9 part U finding | Now | Evidence |
|---|---|---|
| 1. DATA: an older phone's sync wipes main's change to the same record when main syncs first (Siphon 1.0.8 / 194, Leaflitter 3541799 / 29) | **Still broken.** It comes from the old builds' own sync engine (`app/www/sync.js:450` at e2ac8b8, `:466` at 3541799), which main can't reach. The fix is still to update every syncing phone. | Same 2 FAILs: `out/sip-twophones-old-sp.txt`, `out/sip-twophones-old-27.txt`. Same 1 FAIL: `out/leaf-twophones-old-room.txt`, `out/leaf-twophones-old-27.txt`. Control with main on both phones is clean (`out/leaf-twophones-r6wU.txt`). |
| 2. DATA: Corkbark 3541799's Edit Animal wipes Prey (`""` / `"[object Object]"`), and the sync carries that to main | **Changed on purpose, partly.** Main's model now reads `"[object Object]"` as empty (`apps/reptile/www/rmodel.js:472`), so Corkbark never shows or reuses it. The typed text that was lost can't come back (expected). **The dashboard card doesn't have this guard** and copies the junk into new feed entries: see new finding 2. | Same FAIL as D9 (it checks the old phone's loss): `out/cork-twophones-old-room.txt:45`. Main's Edit box is empty (`:48`). Build 27 is clean (`out/cork-twophones-old-27.txt`). |
| 3. CONFUSING: an older Leaflitter phone has no line checks, and main gave no sign after the sync | **Fixed.** 2.5 s after the sync, main names both mixes once in a ⚠️ toast (`IsoApp.syncLineCheck`, `apps/isopod/src/isoapp.js:230`; test3230). The two mixes are the Rubber Ducky split into Dairy Cow #2 and the "Orange Dairy Cow" purchase into Dairy Cow. The split into the Mixed Bin is rightly not named. The bins themselves carry no lasting mark: the toast and the Restore count are the whole fix, as documented. | New check added to `repro/leaf-twophones.js` ("R6: main names the old phone's line mixing"): ok with 3541799 (`out/leaf-twophones-old-room.txt:25-26`) and with 29 (`out/leaf-twophones-old-27.txt:25-26`). |
| 4. POLISH: a Siphon 1.0.8 phone shows Room Equipment / Shopping List as Supplies, and writes raw words into Home Assistant summaries | **Still as written.** This is old-build code, and nothing is lost. | `out/sip-twophones-old-sp.txt`, part A, unchanged. |
| 5. POLISH: Corkbark data from b728435 (no `careSet`) shows never-logged care as due today | **Still, by design** (`rmodel.js:418-421`). The dashboard card now reads the same record the other way (never due): see new finding 5. | Same 2 FAILs: `out/cork-upgrade-old-c0.txt`. |

The D9 summary items 27 and 33 are part U's findings 1 and 3.

Two other things from the re-run:

- **Siphon control run.** `out/sip-twophones-r6wU.txt` (main on both phones) has the same single FAIL as D9's control: "the old phone made its data", because the harness finds no `#supadd` in main's Supplies. That is a harness limit, not a finding. Every other control check passes.
- **Repro changes:**
  - `sip-upgrade.js` takes `TAG=` so a third build can be run;
  - `leaf-twophones.js` has the R6 line-check;
  - `run-all.sh` keeps the worktrees with `KEEP=1` and runs the new scripts.
  - No button or message had changed.

## 2. Old data on main: opens, upgrades, syncs, no-change saves

| Check | Builds | Result |
|---|---|---|
| Upgrade: first release → main (data made through the old build's own forms) | Siphon Play 1.0.8 e2ac8b8 and iPhone 1.0 096de95; Corkbark 3541799 and b728435; Leaflitter 3541799 and a56859d | **Clean**, as in D9: 53 + 55 / 49 + 45 / 44 + 44 checks. The only FAILs are the 2 by-design b728435 care rows above. |
| Upgrade: previous release 8546da2 → main (new in R6) | Siphon 194, Corkbark 27, Leaflitter 29 | **Clean:** 53, 49 and 44 checks, 0 FAIL (`out/sip-upgrade-old-27.txt`, `out/cork-upgrade-old-27.txt`, `out/leaf-upgrade-old-27.txt`). Nothing is rewritten on start, due dates, Today rows and money totals are the same, the photo is kept, the old backup restores unchanged, and Maintenance Days and line checks work on the old data. |
| Two phones taking turns (part A) | Old phone 3541799 / 1.0.8 / 8546da2, plus main | **Clean:** every main field survives the old phones' edits, and both phones end identical. |
| No-change saves in the app, every carried-over record (new in R6) | Siphon: 3 old phones × 30 log entries + 5 tanks (`repro/nochange-sip.js`) | **Clean:** 105 saves, all "No Changes" with the files byte for byte the same. |
| | Corkbark: 3 old phones, every animal, entry and feeder (`repro/nochange-cork.js`). The old builds made no supplies. | **Clean:** 54 saves. |
| | Leaflitter: 3 old phones × 11 entries through the real ✏️ (`repro/nochange-leaf.js`) | Edit Entry **clean** (33 saves); Edit Bin is clean in `leaf-upgrade`. **Edit Supply writes on every phone** (finding 9). |
| No-change saves in the dashboard cards on carried-over records (new in R6) | Reptiles card on Corkbark 3541799's records (`repro/cards-nochange.js`) | Edit Animal ×3 and Edit Entry ×9 (the 4 General / Freezer lines have no ✏️ on an animal or Money page in the rig): **clean**. **Edit Supply writes, and zeroes old text** (finding 1). The Siphon and Leaflitter apps are their cards, so the rows above cover those cards. |

## 3. Findings: "two readers for one value" and no-change saves, worst first

### 1. DATA: the Reptiles card's Edit Supply, saved with no change, turns "2 bags" into 0 and deletes Expires "06/2027", and its list already reads that supply as 0 / Low / no expiry while Corkbark reads it right
- **Repros:**
  - `REPO=<checkout> node repro/cards-nochange.js` (`out/cards-nochange.txt`);
  - `REPO=<checkout> node repro/cork-supply-two-readers.js` (`out/cork-supply-two-readers.txt`).
- **Steps:**
  1. A supply is stored as older data or the HA chat wrote it: `{qty: "2 bags", low: 1, expires: "06/2027"}`.
  2. Open Reptiles card → Supplies → ✏️ on it.
  3. Change nothing and tap Save.
- **Expected:** "No Changes", nothing written, and the list shows what Corkbark shows.
- **Actual:**
  - The form shows On Hand 0 and Expires blank.
  - The save writes `{"qty":0,"updated":…}`: "2 bags" and the expiry are gone, and the toast is "✅ Saved Calcium".
  - Before any save, the card's list already reads `qty 0, isLow true, expires ""`.
  - Corkbark reads the same item as `qty "2 bags"`, "Expires Jun 30, 2027".
- **Plain supplies too:** a supply the card or Corkbark saved normally (`{qty: 2, unit: "bags"}`) is also rewritten (`updated` bumped) and says "✅ Saved".
- **Where:**
  - `cards/reptile-room-card.js:915` (`rNum(x.qty)` → 0, `realDate(x.expires)` only);
  - `:935-951` (`_supSave`: no no-change check; it always writes `qty`, `updated`, `v`).
- **Corkbark's own readers:** `apps/reptile/www/rmodel.js` `readNum` / `readExpiry`, fixed in D9.

### 2. DATA: the Reptiles card copies Prey "[object Object]" into every feed it logs
- **Repro:** `REPO=<checkout> node repro/cork-two-readers.js`, last lines (`out/cork-two-readers.txt`).
- **Background:** an animal whose Prey is `"[object Object]"`, left by Corkbark 3541799's Edit Animal (D9 part U finding 2).
- **Steps:** on the dashboard card, tap the quick Fed on it.
- **Expected:** what Corkbark does: treat it as no Prey.
- **Actual:** the new feed entry is saved with `prey: "[object Object]"`. The card also shows it as Prey in Details and as "Fed Logs: [object Object]".
- **Where:**
  - the card keeps it as text (`cards/reptile-room-card.js:80`, `:86`);
  - it copies it into feeds at `:1699` (Fed list) and `:1731` (quick buttons);
  - it shows it at `:1351` and `:1368`.
- **Corkbark's own reader:** `rmodel.js:472`.
- **Scope:** only animals already hit by the 3541799 bug (the owner's test phones).

### 3. BROKEN: the Reptiles card reads only YYYY-MM-DD log dates, while Corkbark reads the older shapes
- **Repro:** `REPO=<checkout> node repro/cork-two-readers.js` (`out/cork-two-readers.txt`).
- **Data:** the same Home Assistant items, opened in Corkbark and in the card. The feeds are dated "12/18/2026", "Dec 18, 2026" and "2026-12-18T10:00:00".
- **Expected:** the app and its card agree.
- **Actual (Corkbark → card):**

  | Value | Corkbark | Card |
  |---|---|---|
  | Feed status | "Next Feed Dec 28" / "Next Feed Jan 1, 2027" | **"No Feeds Logged"** |
  | Weight "52g" on "12/19/2026" | dated | undated (`"52 g "`) |
  | UVB Replace By (gear entry "12/02/2026") | from that entry: May 31 | from the gear's own Jul 1: **Dec 28** |
  | Money ("$120" sale, "1,250.50" purchase dated "12/20/2026" / "Dec 20, 2026") | In $120, Spent $1,250.50 | year $0 / $0, not even under Need A Look |

- **Where:**
  - the card: `cards/reptile-room-card.js:98` (`cleanRLog`: `d.date = realDate(d.date) ? d.date : ""`), feeding into `:147-150`, `:195` and `:238` / `:254-255`;
  - Corkbark: `apps/reptile/www/rmodel.js:277` (`readDate`).
- **Possible fix:** the card could read dates with the same rule (`ARC.oldDate` is in `cards/shared.js`).

### 4. BROKEN: the Reptiles card doesn't read text schedules that Corkbark reads
- **Repro:** the same.
- **Feeds Every:**
  - "every 10 days" or "10-14": Corkbark feeds every 10.
  - The card stores `feedDays ""` and uses its default 7.
- **Care:**
  - water every "every 3 days": Corkbark has a Water Change every 3 days, due Dec 22.
  - The card has no water schedule at all.
- **Where:**
  - the card: `cards/reptile-room-card.js:88` (`rNum` takes "10 days", not "every 10 days" or "10-14") and `:187` (`rNum(care[k])`);
  - Corkbark: `rmodel.js:289` (`readDays`) and `:416`.

### 5. CONFUSING: a care schedule saved without a start date (`careSet`) is read in opposite ways
- **Repro:** the same, row `mo.care`.
- **Who saves such schedules:** older cards, the HA chat and Corkbark b728435.
- **Actual:**
  - Corkbark counts it as due today, every day until it is done (`rmodel.js:418-421`).
  - The card counts it from today, so it is "Due In 7d" every day and never comes due (`cards/reptile-room-card.js:189`).
- **Expected:** one rule for both.

### 6. CONFUSING: temperature and humidity targets stored as text ("84°F", "88°F") are read three ways
- **Repro:** the same, rows `ada.targets` and the sensor line.
- **Actual:**
  - The card's sensor chip compares the text and calls 86°F **out of range**. That chip is shared `readSensor`, used by the card and the Enclosure Chart: `cards/shared.js:247-248`.
  - The card's Targets row shows nothing (`tgtRows`, `cards/reptile-room-card.js:78`).
  - The card's Edit boxes show the raw "84°F" (`:1497`).
  - Corkbark has no target at all (`rangeOf`, `rmodel.js:253`; `:301` turns text into ranges only when the value isn't already a two-item array).

### 7. BROKEN: Leaflitter's Pet Sitter Sheet works out care days with its own copy of the schedule rule, and it reads less than the card
- **Repro:** `REPO=<checkout> node repro/leaf-two-readers.js` (`out/leaf-two-readers.txt`).
- **What disagrees:** the card's `dueOf` (used by Colonies, Today, reminders and the widget) against the Sitter Sheet (`IsoSitter.sched`), over the same bins.
- **Expected:** the sitter gets the days the app shows.
- **Actual (Sitter Sheet vs card):**
  - Misting "every 3 days" → the sheet uses every 7 (next Dec 29); the card uses every 3 (Dec 25).
  - Protein "10 days" → 14 (Dec 28) vs 10 (due today).
  - Top-Up "14 days" on a springtail bin → no Top-Up vs due today.
  - Added "12/01/2026" → counted from today (Protein Jan 3, Calcium Jan 23) vs from Dec 1 (Protein due today, Calcium Dec 31).
- **Where:**
  - the sheet: `apps/isopod/src/isositter.js:25-29` (`addedIso`: only YYYY-MM-DD or "Dec 1, 2026") and `:34-39` (`every`: `isFinite(+v)` only);
  - the card: `cards/isopod-room-card.js:106-114` (`schedEvery`) and `:134` (`iAddedIso` = `careIso`).
- **Why it slipped:** the comment at `isositter.js:32` says "the same rule as the card's dueOf (test1455 checks they agree)", but the test only uses plain shapes.

### 8. BROKEN: Leaflitter's Monday reset reads Added only as YYYY-MM-DD or "Dec 1, 2026"
- **Repro:** `REPO=<checkout> node repro/leaf-monday-reset.js` (`out/leaf-monday-reset.txt`).
- **Steps:** a bin checked off ("Tended") with no misting date and an older Added: "12/01/2026", or the first card's "Dec 7".
- **Expected:** it is unchecked like any bin added before this week's Monday, so Misting comes due.
- **Actual:**
  - It stays Tended, and the card never shows Misting due ("Misting due today on the card: no").
  - With Added "2026-12-01" or "Dec 1, 2026" the same bin comes due ("yes").
- **Where:** `apps/isopod/src/isoapp.js:657-660` (`isoAdded`) and `:664-671` (`weeklyReset`). The card reads these with `careIso` (`app/www/isopodlogic.js:47`).

### 9. BROKEN: Leaflitter's (and the Isopods card's) Edit Supply, saved with no change, writes the supply and says "✅ Saved"
- **Repros:**
  - `REPO=<checkout> node repro/nochange-leaf.js` (`out/nochange-leaf.txt`: 3 FAILs, one per old phone);
  - `REPO=<checkout> node repro/leaf-supply-nochange.js` (`out/leaf-supply-nochange.txt`).
- **Actual:** on the carried-over "Leaf Litter, 2" from 3541799, a56859d and 8546da2, opening ✏️ and saving with nothing changed rewrites the record with only `updated` changed. The toast says "✅ Saved: Leaf Litter".
- **Expected:** "No Changes" and nothing written, as Edit Bin and Edit Entry do.
- **Why it matters:** a needless newer copy is exactly what lets an older phone's sync keep "the newer record whole" (part U finding 1).
- **Where:** `cards/isopod-room-card.js:1602-1626`. There is no no-change check, and `:1617` sets `d.updated = Date.now()` always. The values themselves are kept, thanks to the D9 `asWas` fix.

### 10. POLISH: Leaflitter's Colony Size chart leaves out entries that the card reads
- **Repro:** `repro/leaf-two-readers.js`, the Zebra line.
- **Actual:**
  - A Count Update dated "12/20/2026" is in the card's log model as Dec 20.
  - The chart has no mark or point for it: it reads raw entries and keeps only YYYY-MM-DD (`apps/isopod/src/isocharts.js:58`).
- **Read in code, not run:**
  - The chart's mark quantity (`isocharts.js:68-69`) and the count engine's `subQty` (`app/www/isopodlogic.js:75`) take only bare digits.
  - `qtyOf` (`isopodlogic.js:236`) reads "1,000" as 1000.
  - So a recount after an edit wouldn't subtract an old "1,000" Sold that Money counts.

### Different on purpose, not counted
- The card puts feeds on Saturdays (`nextSat`, Home Assistant's rule: Cy "Sat, Dec 26"). Corkbark keeps the exact day unless a Feeding Day is set (Dec 25).
- The card uses Home Assistant's `sensor.reptile_feeding_schedule` when it is current. That sensor is a third reader, and its YAML isn't in the repo.

### Clean (two readers)
- **Siphon:** the app and the fish dashboard card are one model (`cards/animal-room-cards.js`). The app's own files (planner, arrival, share, journal, widget feed) read the model's cleaned tank (`cleanTank` fills dims from the size text: `animal-room-cards.js:239-244`), not raw records. Nothing found there that reads a value its own way. (Part S owns the in-card sweep.)
- **Leaflitter:** the widget, reminders, Today and the Room screen all use the card's `dueSchedule` and `_model().parsed`.
- **Corkbark vs the card:** weights "1,450", care with a `careSet`, and numeric targets read the same.

## Not checked, and why
- **No real WebView, layout or canvas:** Playwright and Chromium aren't installed. Everything ran in jsdom, and "draws" means no `undefined`, `NaN` or `[object …]` and no page error.
- **Home Assistant's side** (the YAML scripts, the feeding-schedule sensor, the weekly Monday automation) isn't in the repo.
- **Real store upgrades:** the first releases were booted from their commits.
- **Siphon Supplies no-change save:** not driven. The code has the check (`animal-room-cards.js:4575`), and the old phones had one supply.

## Files
- **Repros:** `/root/w/r6U/repro/`. Run any of them as `REPO=<checkout> node /root/w/r6U/repro/<file>.js`. For the old-build repros, also give `OLD=<old checkout>`. `REPO=<checkout> sh /root/w/r6U/repro/run-all.sh` adds the old worktrees, runs everything, and removes them.
- **Outputs:** `/root/w/r6U/out/`. Each file is under 1 MB.
- **Housekeeping:** I ran `git worktree prune` on the shared repo after removing my worktrees. It only drops entries whose folders are already gone.

Release blockers: none
