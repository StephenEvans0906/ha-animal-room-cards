Report for R7 part U
Commit tested: 9839512

Part U covers three things:

1. Re-running every R6 part U repro (first-release upgrades, previous-release upgrades, two phones on different versions, app-versus-card readers) and saying, for each finding, fixed / still broken / changed on purpose.
2. With the R6 fixes in, checking that data from each app's first release, from 8546da2 and from the previous release 9061e60 (new in R7) still opens, upgrades and syncs with nothing lost, and that a no-change save on a carried-over record writes nothing. Then hunting the "two readers for one value" class again across the three apps and the dashboard cards.
3. Checking that the new Due first schedule rows show the same due status in each app and its dashboard card, also on older-shaped dates and schedules, and that the Maintenance Days owner decision is not mistaken for a bug.

Everything ran on the detached checkout of 9839512 (`/root/w/r7wU`, left clean). The old builds were extra worktrees under this folder: e2ac8b8, 096de95, 3541799, b728435, a56859d, 8546da2 and 9061e60. All were removed at the end.

## Release blockers

None from this part.

All 10 R6 part U findings are fixed. The worst new case is finding 1: Corkbark (the app and its card) reads a gear Replace Every saved as text the wrong way, so "2 weeks" becomes every 2 days. It only touches text that older writers or Home Assistant's chat saved, and nothing is lost.

## 1. R6 part U findings, re-run

`repro/run-all.sh` ran all 25 steps on 9839512 (exit 0 each). The upgrade and two-phone outputs match R6 line for line, apart from paths, ids and one sync-status wording. The changes are in the two-readers and no-change outputs, as listed below.

| R6 part U finding | Now | Evidence |
|---|---|---|
| 1. DATA: the Reptiles card's Edit Supply, saved with no change, zeroed "2 bags" and dropped Expires "06/2027" | **Fixed** | `out/cards-nochange.txt`: Edit Supply on Repti Bark and Calcium says "No Changes", and there are 0 FAILs (R6 had 2). `out/cork-supply-two-readers.txt`: the card now reads qty 2, expires 2027-06-30, isLow false. R6 read 0 / "" / true. |
| 2. DATA: the card copied Prey "[object Object]" into feeds | **Fixed** | `out/cork-two-readers.txt`, last line: the quick Fed on Mo saves no prey, and Corkbark shows Prey "". |
| 3. BROKEN: the card read only YYYY-MM-DD log dates | **Fixed** | `out/cork-two-readers.txt`: lastFeed, weights, the UVB due date (2027-05-31) and money (In $120, Spent $1,250.50) are the same in both. |
| 4. BROKEN: the card didn't read text schedules | **Fixed** | Feeds Every "every 10 days" and "10-14" are 10 in both. Water "every 3 days" is due 2026-12-22 in both. |
| 5. CONFUSING: a care schedule with no `careSet` was read in opposite ways | **Fixed** | Mo's spot clean is due 2026-12-21 (today) in both. On b728435's data, the Due first rows match: `out/cork-duefirst-old-c0.txt`. |
| 6. CONFUSING: temperature targets stored as text were read three ways | **Fixed** | Ada's targets are 84-88 / 55-65 in both. The sensor chip at 86°F reads inT=true. |
| 7. BROKEN: Leaflitter's Pet Sitter Sheet used its own schedule reader | **Fixed** | `out/leaf-two-readers.txt`: 0 DIFF (R6: 6). |
| 8. BROKEN: Leaflitter's Monday reset read only two Added shapes | **Fixed** | `out/leaf-monday-reset.txt`: all four shapes ("2026-12-01", "12/01/2026", "Dec 7", "Dec 1, 2026") have Misting due. |
| 9. BROKEN: Leaflitter's Edit Supply wrote on a no-change save | **Fixed** | `out/nochange-leaf.txt`: 39 ok, 0 FAIL over the 3 old phones (R6: 3 FAIL). `out/leaf-supply-nochange.txt`: "No Changes", record unchanged. |
| 10. POLISH: Leaflitter's Colony Size chart left out entries the card reads | **Fixed** | The Zebra Count Update dated "12/20/2026" is now a point and a mark. Read in code: `subQty` uses `countParse` (`app/www/isopodlogic.js:118`), and the chart's marks use `qtyOf` (`apps/isopod/src/isocharts.js:71`). |

R6 also carried five D9 findings forward:

| D9 finding (R6 table) | Now | Evidence |
|---|---|---|
| 1. DATA: an older phone's sync wipes main's change when main syncs first | **Still broken with 1.0.8, 3541799 and 8546da2.** This is the old builds' own sync engine, which main can't reach. **Clean with 9061e60 as the older phone** (new check). | The same FAILs as before: `out/sip-twophones-old-sp.txt`, `-old-27.txt`, `out/leaf-twophones-old-room.txt`, `-old-27.txt`. With 9061e60, `out/sip-twophones-old-r6.txt` and `out/leaf-twophones-old-r6.txt` have no "B" FAIL. The Siphon case stays Recovered with the old phone's note. |
| 2. DATA: Corkbark 3541799's Edit Animal wipes Prey | **Still** (an old-build loss). Main and now the card both read the junk as empty. | `out/cork-twophones-old-room.txt`, the same FAIL. |
| 3. CONFUSING: an older Leaflitter mixed lines with no sign | **Still fixed.** main names both mixes in a toast. | `out/leaf-twophones-old-room.txt` and `-old-27.txt`: ok. Main and 9061e60 refuse "Orange Dairy Cow" into Dairy Cow ("⚠️ Lines Stay Separate"), as the owner decided. |
| 4. POLISH: Siphon 1.0.8 shows Room Equipment as Supplies | **Still as written** (old-build code). | `out/sip-twophones-old-sp.txt` |
| 5. b728435 care with no `careSet` shows as due today | **By design** (`rmodel.js:418-421`). The card now agrees. | `out/cork-upgrade-old-c0.txt`: the same 2 FAILs. Due first rows are the same in the app and the card. |

**Harness limits, not findings:**
- Siphon on 9061e60 and on main: sip-make.js finds no `#supadd`, because the app keeps Supplies behind the Tanks filter chip "Supplies" (`cards/applayout.js:709-718`). That gives "the old build did every step" / "the old phone made its data" FAIL, and supplies aren't covered for 9061e60. The B cartridges check passes there only because the old phone couldn't open its Supplies. A patch that switched the chip broke the tank list, so I reverted it, and sip-make.js is unchanged.
- Leaflitter control and 9061e60: "main names the old phone's line mixing" FAILs because these builds refuse the mixing, so there is nothing to name.

**Repro changes:**
- default REPO is /root/w/r7wU;
- nochange-sip / -cork / -leaf take `TAGS=` and write `nochange-<app>-<tags>.txt` when it's set;
- new run-r6.sh (the 9061e60 runs) and run-r7.sh (the new checks);
- cork-duefirst.js and leaf-duefirst.js take `STATE=`.

No button or message had changed.

## 2. Old data on main

| Check | Builds | Result |
|---|---|---|
| Upgrade, first release → main | Siphon e2ac8b8 and 096de95; Corkbark 3541799 and b728435; Leaflitter 3541799 and a56859d | **Clean**, as in R6: 53 / 55, 49 / 45, 44 / 44 ok. The only FAILs are the 2 by-design b728435 care rows. |
| Upgrade, 8546da2 → main | Siphon 194, Corkbark 27, Leaflitter 29 | **Clean**: 53, 49, 44 ok, 0 FAIL. |
| **Upgrade, 9061e60 → main (new)** | Siphon, Corkbark and Leaflitter at 9061e60 | **Clean**:<br>• Siphon: `out/sip-upgrade-old-r6.txt`, 52 ok. The one FAIL is the supply harness limit.<br>• Corkbark: `out/cork-upgrade-old-r6.txt`, 49 ok.<br>• Leaflitter: `out/leaf-upgrade-old-r6.txt`, 44 ok.<br><br>In all three: nothing is rewritten on start, dates, Today and money are the same, the backup restores, and Maintenance Days and line checks work. |
| Two phones taking turns, part A | 1.0.8 / 3541799 / 8546da2 / **9061e60** + main | **Clean**: every main field survives, and both phones end identical. With 9061e60, part B is clean too (see D9 finding 1). |
| No-change saves in the app, every carried-over record | Siphon, 4 old phones (`out/nochange-sip.txt` + `-old-r6.txt`) | **Clean**: 108 + 36 ok, every file byte for byte the same. |
| | Corkbark, 4 old phones (`out/nochange-cork.txt` + `-old-r6.txt`) | **Clean**: 57 + 19 ok. |
| | Leaflitter, 4 old phones (`out/nochange-leaf.txt` + `-old-r6.txt`) | **Clean**: 39 + 13 ok. Edit Supply is now clean too. |
| No-change saves in the dashboard card | Reptiles card on 3541799's records (`out/cards-nochange.txt`) | **Clean**: Edit Supply ×2, Edit Animal ×3, Edit Entry ×9. |
| Due first on old phones' data, app vs card | Corkbark 3541799 / b728435 / 8546da2 / 9061e60 (`out/cork-duefirst-old-*.txt`); Leaflitter 3541799 / a56859d / 8546da2 / 9061e60 (`out/leaf-duefirst-old-*.txt`) | **0 DIFF** in all eight. Corkbark's wording differs (finding 6). |

## 3. Due first: the same records in each app and its card

| App | Repro | Result |
|---|---|---|
| Siphon (the app is the card) | `repro/sip-duefirst.js` → `out/sip-duefirst.txt` | **Clean, 0 DIFF.** Gear "2 weeks" / "monthly" / "6 months", Last "12/01/2026", entries "12/10/2026" / "Dec 12, 2026" and doses "weekly" / "3d" give the same status on the tank page and in Today / the widget. CO2 names the button the schedule counts from first ("Refilled 10d Ago · Every 30 Days · Checked 21d Ago"). A piece with no schedule keeps its last date. |
| Corkbark app vs Reptiles card | `repro/cork-duefirst.js` → `out/cork-duefirst.txt` | **17 of 18 rows agree** on status and colour, over text schedules, old-shape careSet, old-shape care and gear entries, no careSet, a future careSet, "10-14" and junk. The one DIFF is the accent case (finding 5). The text gear schedules agree but are both wrong (finding 1). 12 rows agree but are worded differently (finding 6). |
| Leaflitter (popup vs tile vs Tend All vs Today / reminders vs Pet Sitter Sheet) | `repro/leaf-duefirst.js` → `out/leaf-duefirst.txt` | **27 of 31 rows agree.** The 4 DIFFs are bins with no readable Added (finding 2). |
| Maintenance Days (Mon, Closest) on a 10-day job | `repro/maint-duefirst.js` → `out/maint-duefirst.txt` | **Different on purpose (not reported).** In the Leaflitter app, Protein says "Due Mon (Maintenance Day)" with "Every 10 Days · Lands Every 7 Days On Your Days", while the dashboard card says "Due In 3d". The Corkbark app says "Due In 7 Days" with "Lands Every 7 Days", while the Reptiles card says "Due In 6d". AGENTS.md: Maintenance Days are "Phone only … the dashboard's dates don't move", and the card "ignores them". Each app's big line agrees with its own Today. |

## 4. New findings, worst first

### 1. BROKEN: Corkbark and the Reptiles card read a gear Replace Every saved as text as a bare number: "2 weeks" is every 2 days, "6 months" every 6, "monthly" no schedule. The same app reads "2 weeks" as 14 for care
- **Repros:**
  - `REPO=<checkout> node repro/cork-two-readers2.js`, part b (`out/cork-two-readers2.txt`);
  - `node repro/cork-duefirst.js` (rows Kai Mister Filter and Ada Heat Mat);
  - `node repro/sched-text.js` (`out/sched-text.txt`).
- **Steps:** an animal saved by an older writer or Home Assistant's chat with:
  - `gear: [{name: "Screen Clean", every: "2 weeks", last: "2026-12-01"}, {name: "UVB", every: "6 months", last: "2026-12-01"}]`;
  - `care: {substrate: "2 weeks", soak: "6 months"}`, from Dec 1.
- **Expected:** what Siphon reads (14 and 180), and the same number for gear as for care.
- **Actual (app and card alike):**
  - Screen Clean: every 2, due Dec 3, shown red "18 Days Late".
  - UVB: every 6, due Dec 7.
  - Heat Mat "monthly": no schedule at all ("Last Dec 1").
  - Substrate "2 weeks": every 14, due Dec 15.
  - Soak "6 months": every 6. `readDays` knows weeks but not months.
  - Edit Animal still shows "2 weeks" in the Replace Every box, while the row says "Every 2 Days".
- **Where:**
  - `apps/reptile/www/rmodel.js:466` (`num(g.every)`) and `:58-61` (`readDays`: no months, quarterly or "every other day");
  - `cards/reptile-room-card.js:262` (`RR.num(g.every)`) and `:113-118`;
  - the boxes: `apps/reptile/www/rapp.js:1222` (`a_gevery`) and `cards/reptile-room-card.js:1593` (`ed_gevery_`).
- **Siphon's reader for comparison:** `oldDays`, `cards/animal-room-cards.js:186-196`.

### 2. BROKEN: Leaflitter, a bin with no readable Added and a Protein or Calcium never done: the tile and Tend All say it is due now, while the new Due first line, Today, reminders, the widget and the Pet Sitter Sheet say it is due in 14 / 30 days
- **Repro:** `REPO=<checkout> node repro/leaf-duefirst.js`, rows "No Added" and "Odd Added" (`out/leaf-duefirst.txt`).
- **Steps:**
  1. A bin with no `added`, or with added "last spring", and `every: {protein: 14, calcium: 30}`, never fed protein.
  2. Open Colonies, then the bin.
- **Expected:** one answer.
- **Actual:**
  - The tile shows "🍤 Protein Due" and "🦴 Calcium Due".
  - `_dueNow` (Tend All, the counts) lists it.
  - The popup's big line is a plain "Due In 14d" / "Due In 30d".
  - `dueSchedule` and the sitter put it on Jan 7 / Jan 23.
- **Cause:** `dueOf` returns `due: true` while it counts `next` from today (`late` −14).
- **Where:**
  - `cards/isopod-room-card.js:115-117` (`from = last || added || today`; `due: !last && !added ? true : late >= 0`);
  - the readers of `.due`: `:1709` (`_dueNow`), `:1951` (tile flags), `:1977` (`_mistDue`);
  - the readers of `.late` / `.next`: `:129-130` (`dueFirst`), `:1714-1729` (`dueSchedule`), `apps/isopod/src/isositter.js:32-42`.
- **Corkbark's rule for "never done, no start":** due today with late 0 (`rmodel.js:419-421`).

### 3. BROKEN: Leaflitter reads "2 weeks", "3 weeks", "weekly", "monthly" and "every other day" as no schedule of the bin's own, while Edit Bin shows the text in the box
- **Repro:** `REPO=<checkout> node repro/leaf-everytext.js` (`out/leaf-everytext.txt`), and `out/sched-text.txt`.
- **Actual:**
  - Springtails with Top-Up "2 weeks": the Edit Bin box says "2 weeks", but the bin has no Top-Up schedule anywhere (Status "Dec 1", no reminder, no sitter task).
  - "3 weeks" Protein runs every 14 (the default).
  - "weekly" Calcium runs every 30.
  - "every other day" Misting runs every 7.
- **Siphon and Corkbark:** they read all of these (Corkbark care: 14 / 21 / 7 / 14 / 30).
- **Where:**
  - `app/www/isopodlogic.js:64-68` (`everyOf`: strips only "every" and "d / days");
  - `:72-76` (`schedEvery`'s default);
  - the box: `cards/isopod-room-card.js:1315`.
- **No-change saves:** these bins keep their text (nothing is lost).

### 4. CONFUSING: Day Temps / Humidity typed in the card's own text boxes ("88-90°F", "30-40%") are targets in Corkbark but not in the Reptiles card
- **Repro:** `REPO=<checkout> node repro/cork-two-readers2.js`, part a.
- **Steps:**
  1. An animal with `tempDay: "88-90°F"`, `humidity: "30-40%"` and no `tgt`.
  2. A 95°F / 70% reading in Corkbark, and the same values on its sensors on the card.
- **Actual:**
  - Corkbark alerts "Too Warm: 95°F (Day Target 88–90°F)" and "Humidity High". Its reading of these boxes is deliberate: AGENTS.md "Read From …".
  - The card's sensor chip has no target (inT / inH null), its Off Target list says nothing, and Details shows the text only.
- **Where:**
  - `apps/reptile/www/rmodel.js:303` (`tgtFromText`);
  - `cards/reptile-room-card.js:152` (only `tgt`), `:531-535` (`_sensor`);
  - `cards/shared.js:244-257` (`readSensor`).

### 5. CONFUSING: a gear entry whose name differs only by an accent counts on the card but not in Corkbark
- **Repro:** `REPO=<checkout> node repro/cork-duefirst.js` (the one DIFF row) and `cork-two-readers2.js` part c.
- **Steps:** gear "Café Bulb" every 30, Last Nov 1, and a Gear entry "Cafe Bulb" on Dec 5.
- **Actual:**
  - Corkbark: red "20 Days Late", and "Replace (20 Days Late)" on Today.
  - The card: "Due In 14d".
- **Where:**
  - `apps/reptile/www/rmodel.js:467` (`toLowerCase` only);
  - `cards/reptile-room-card.js:262` (`rFold`: accents folded).

### 6. POLISH: Due first, Corkbark app and Reptiles card agree on the status but word it differently
- **Repro:** `out/cork-duefirst.txt` (12 of 18 rows) and `out/cork-duefirst-old-*.txt`.
- **Big line:**
  - The app says "17 Days Late" and "Due In 3 Days".
  - The card and the other apps say "Overdue 17d" and "Due In 3d". That is the spec's "Due In / Due Today / Overdue".
- **Small line:**
  - The app says "2 Days Ago" and "6 Months Ago".
  - The card says "2d Ago" and "173d Ago".
- **Gear word:**
  - The app always says "Replaced" (`rapp.js:640`, and the button at `:398`).
  - The card uses the kind ("Bulb Changed", "Done"; `cards/reptile-room-card.js:27`, `:904`). So the same UVB bulb is "Replaced 11 Days Ago" in the app and "Done 11d Ago" on the card.
- **Gear with no schedule:**
  - The app shows "Last Dec 15" as the small line.
  - The card shows a big "Done 6d Ago".
- **Where:** `apps/reptile/www/rapp.js:249` (`dueLine`), `cards/reptile-room-card.js:829` (`_lateTxt`) and `:903-904`.

### 7. POLISH: junk that gets through: a care schedule of 99999 days from Home Assistant is shown as "Every 99999 Days" in both Corkbark and the card
- **Repro:** `out/cork-duefirst.txt`, row zed Substrate Change.
- **Steps:** `care.substrate: "99999"` with careSet "[object Object]".
- **Actual:** "Due Today · Every 99999 Days" in both. Feeds Every is capped at 3650 days (`rmodel.js:290`, `cards/reptile-room-card.js:150`), and the forms cap at 3650, but care read from storage isn't.
- **Where:** `apps/reptile/www/rmodel.js:417`, `cards/reptile-room-card.js:253`.

### 8. POLISH (read in code, not run): Siphon's Room Equipment rows aren't Due first
- **Actual:** the line is "Every 90 Days · Overdue 3 Days" or "Next: Dec 30" in amber. It isn't a red big line, and the last date doesn't come after the schedule.
- **Where:** `cards/animal-room-cards.js:8843-8848` (`_rgHtml`).
- **Scope:** AGENTS.md's Due first list names only the tank page's Equipment and Regular Doses, so this may be out of scope. I mention it because it is a scheduled row in the same app. Part S may own it.

### Different on purpose (not counted)
- Maintenance Days and Your Own Care Items are phone only, and the Reptiles and Isopods dashboard cards ignore them (AGENTS.md). The same goes for the Corkbark sitter's "With The Sitter".
- The Reptiles card's feeds on Saturdays (`nextSat`): the remaining DIFF rows in `out/cork-two-readers.txt` (due / status) are this rule.
- Siphon's never-logged dose "Overdue 352d" counts from the tank's start, as documented.

### Clean
- **Siphon:** tank page rows, Today / the widget and tile alerts read one model, also on old shapes.
- **Leaflitter:** the Pet Sitter Sheet, Monday reset, Colony Size chart and Edit Supply now use the card's readers.
- **Corkbark vs the card:** dates, Feeds Every, care schedules and starts, text targets, supplies and Prey junk now read the same.

## Not checked, and why
- **No real WebView, layout or canvas:** Playwright and Chromium aren't installed. Everything ran in jsdom. "Colour" means the class on the big line (`neg` / `late` red, `warnc` / `warn` / `bad` amber), not a rendered colour.
- **Siphon supplies with 9061e60** as the older phone: the harness can't reach Supplies in the new app layout (see harness limits).
- **Home Assistant's own scripts and automations** aren't in the repo. Neither is the live data that writes text schedules.
- **Real store upgrades:** the old releases were booted from their commits.

## Files
- **Repros:** `/root/w/r7U/repro/`. Run any of them as `REPO=<checkout> node /root/w/r7U/repro/<file>.js`. Old-build repros also take `OLD=<old checkout>`.
- **Runners:**
  - `sh repro/run-all.sh`: the R6 set, adds and removes the old worktrees;
  - `sh repro/run-r6.sh`: 9061e60;
  - `sh repro/run-r7.sh`: the new Due first / two-reader checks.
- **New in R7:** cork-duefirst.js, leaf-duefirst.js, sip-duefirst.js, maint-duefirst.js, sched-text.js, cork-two-readers2.js, leaf-everytext.js, run-r6.sh, run-r7.sh.
- **Outputs:** `/root/w/r7U/out/`. Each file is under 1 MB, and the folder is about 1 MB in all.

Release blockers: none
