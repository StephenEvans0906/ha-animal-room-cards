Report for R9 part U
Commit tested: 558c103

Part U covers three things:

1. Re-running every R8 part U repro (first-release, previous-release and two-phone upgrades, app-versus-card readers, Due First agreement, the CSS cascade check) and saying, for each finding, fixed / still broken / changed on purpose.
2. With the R8 fixes in, checking that data from each app's first release and from the previous release (e743c5c, new here) still opens, upgrades and syncs with nothing lost, with Corkbark gear at Every 0 / blank and renamed gear especially, and that no-change saves on carried-over records write nothing.
3. Hunting the "two readers for one value" class again across the three apps and the dashboard cards, including the Due First status and colours of the same records in each app and its card.

Everything ran on the detached checkout of 558c103 (`/root/w/r9wU`), which was left clean. The old builds were extra worktrees under this folder: e2ac8b8, 096de95, 3541799, b728435, a56859d, 8546da2, 9061e60, 9839512 and e743c5c. All were removed at the end.

## Release blockers

None from this part.

- **The two R9 Corkbark blockers are fixed in the Corkbark app.** I re-ran the main session's R8 confirm repro (`repro/c8/confirm/r8-gearblank.js` → `out/r8-gearblank.txt`):
  - Every blank or spaces saves `every: 0`.
  - A rename keeps kind, Every, Last and note.
  - My own old-data runs agree (section 2).
- **The Reptiles dashboard card still breaks the same rule in two ways** (findings 1 and 3):
  - a rename there drops a ✓ done since the stored Last;
  - it turns a piece with no kind into Other.
- **Why I haven't counted them as blockers:**
  - the card isn't in the Play builds;
  - AGENTS.md:316 says that only Corkbark keeps the newest ✓ under the old name.
- **The owner may want to rank finding 1 as a blocker.** The R9 spec words the rule without naming an app, and the card's rename syncs into Corkbark.

## 1. R8 part U findings, re-run

`repro/run-r9.sh` runs every R8 runner in order:
- `run-all.sh`, `run-r6.sh` and `run-r7old.sh`;
- the new `run-r8old.sh`, which runs e743c5c as OLD (`old-r8`);
- `run-r7.sh` and `run-r8.sh`.

That is 63 steps on 558c103, and every step exited 0. Apart from ids, paths and one sync-timing line, the upgrade, two-phone and no-change outputs are the same as R8's line for line. The changes are the ones below, plus the Corkbark Today wording, which is now "Overdue 7d", on purpose (AGENTS.md "Corkbark R8").

| R8 part U finding | Now | Evidence |
|---|---|---|
| 1. DATA: Siphon's sync cleaner drops text schedules, old dates and text amounts the card reads; a phone write then removes them from HA | **Fixed** | `out/sip-sync-clean.txt`: 1 FAIL (R8: 11). After the first sync and after a ✓ Cleaned + sync, the phone and Home Assistant both keep:<br>• Sponge "2 weeks" / "12/01/2026";<br>• HOB "monthly" / "Dec 5, 2026";<br>• Water Change Every "every 7 days";<br>• the "12/19/2026" water change;<br>• "$12.50" with its note;<br>• "30%".<br>The one FAIL left is the harness: the dashboard rig runs on the real date (Dec 27) and the phone on Dec 22, so every row is 5 days apart. FX6 is too, and its every and last were plain numbers in both, as in R8. `out/sip-clean-table.txt`: every shape the card reads is kept. |
| 2. POLISH: Siphon app's plain Due First line is the muted label grey | **Fixed** | `out/css-cascade.txt`, 0 FAIL. In the Siphon app, "Due In 36d" and "Checked Yesterday" are now #e8eef0 (text colour), at 16.37px and weight 700. The new rule at cards/applayout.js:144, `.kv span.duebig { color: inherit }` (0,2,1), comes after :143's `.kv span:first-child` and wins on order. Red and amber still win at (0,3,1). |
| 3. POLISH: Corkbark due lines moved onto a Maintenance Day don't say so | **Fixed** | `out/maint-duefirst.txt`: Corkbark shows "Due In 7d (Maintenance Day)". The card's "Due In 6d" is phone-only on purpose, the owner's accepted rule, so it isn't reported. |
| 4. POLISH: Corkbark and the card word the same row differently | **Mostly fixed** | Gear verbs: `out/cork-duefirst.txt` and `out/cork-duefirst-r8shapes.txt` now have "0 rows agree on the status but word it differently" (R8: 1). Today: "Fresh Water: Overdue 17d" and "Mister Filter: Replace (Overdue 6d)", with no "Days Late". **Still there:** the care names ("Fresh Water" / "Water Change", etc.); see finding 5. |

The D9 cases carried forward:

| D9 case | Now | Evidence |
|---|---|---|
| 1. DATA: an older phone's sync wipes main's change when main syncs first | **Still broken with 1.0.8, 3541799 and 8546da2.** These are the old builds' own sync engines. **Clean with 9061e60, 9839512 and e743c5c** as the older phone. | The same "B" FAILs as R8: `out/sip-twophones-old-sp.txt`, `-old-27.txt`, `out/leaf-twophones-old-room.txt`, `-old-27.txt`. `out/*-twophones-old-r6/r7/r8.txt` have no "B" FAIL. |
| 2. DATA: Corkbark 3541799's Edit Animal wipes Prey | **Still** (old-build code) | `out/cork-twophones-old-room.txt`, the same FAIL |
| 3. An older Leaflitter mixed lines | **Still fixed** | Main, 9061e60, 9839512 and e743c5c refuse "Rubber Ducky" into a lined bin ("⚠️ Lines Stay Separate"), as the owner decided (`out/leaf-twophones-old-r8.txt`). |
| 4. Siphon 1.0.8 shows Room Equipment as Supplies | **Still as written** (old-build code) | `out/sip-twophones-old-sp.txt` |
| 5. b728435 care with no `careSet` is due today | **By design** | `out/cork-upgrade-old-c0.txt`: the same 2 FAILs. `out/cork-duefirst-old-c0.txt`: 0 DIFF. |

**Harness limits, not findings (the same as R8):**
- sip-make.js can't reach Supplies behind the Tanks "Supplies" chip on 9061e60, 9839512, e743c5c and main. That gives the "did every step" / "made its data" FAIL.
- Leaflitter main and the newer builds refuse line mixing, so "main names the old phone's line mixing" has nothing to name.

**Repro changes:**
- The default REPO is `/root/w/r9wU`.
- New `run-r8old.sh` (e743c5c). `run-r7.sh` and the `nochange-*` defaults include `old-r8`.
- `cards-nochange.js` takes `TAG=<old build>`.

No button or message had changed.

## 2. Old data on main

| Check | Builds | Result |
|---|---|---|
| Upgrade, first release → main | Siphon e2ac8b8 and 096de95; Corkbark 3541799 and b728435; Leaflitter 3541799 and a56859d | **Clean**, as in R8:<br>• Siphon 53 / 55 ok;<br>• Corkbark 49 / 45 ok;<br>• Leaflitter 44 / 44 ok.<br>The only FAILs are b728435's 2 by-design care rows. |
| Upgrade, 8546da2, 9061e60 and 9839512 → main | all three apps | **Clean**: Siphon 53 / 52 / 52, Corkbark 49 each, Leaflitter 44 each. The 9061e60 / 9839512 Siphon FAIL is the supply harness limit. |
| **Upgrade, e743c5c → main (new)** | all three apps | **Clean**:<br>• `out/sip-upgrade-old-r8.txt`: 52 ok (the 1 FAIL is the supply harness limit);<br>• `out/cork-upgrade-old-r8.txt`: 49 ok;<br>• `out/leaf-upgrade-old-r8.txt`: 44 ok.<br>Nothing is rewritten on start. Dates, Today and money are the same. The backup restores, and Maintenance Days and line checks work. |
| Two phones taking turns | 1.0.8 / 3541799 / 8546da2 / 9061e60 / 9839512 / **e743c5c** + main | **Clean** for part A with every build. Part B is clean with 9061e60 and later (`out/*-twophones-old-r8.txt`: Siphon 27, Corkbark 22, Leaflitter 17 ok). |
| No-change saves in the app | Siphon, 6 old phones | **Clean**: 108 + 36 + 36 + 36 ok, every file byte for byte the same. |
| | Corkbark, 6 old phones + the R9 shapes | **Clean**: 57 + 19 + 19 + 19 + 6 ok. |
| | Leaflitter, 6 old phones | **Clean**: 39 + 13 + 13 + 13 ok. |
| No-change saves in the Reptiles card | Corkbark data from 3541799, b728435, 8546da2, 9061e60, 9839512 and e743c5c, plus `data/cork-r9-shapes.js` | **Clean**: 14 ok on each old build and 7 on the R9 shapes (`out/cards-nochange*.txt`). The shapes include gear Every 0, "0", "", null, a fourth gear piece, and Day Temps in °C. |
| Due First on old phones' data, app vs card | Corkbark × 6 builds and Leaflitter × 6 builds | **0 DIFF in all twelve**, and 0 rows worded differently (`out/cork-duefirst-old-*.txt`, `out/leaf-duefirst-old-*.txt`). |

### Corkbark gear at Every 0 / blank and renamed gear, on old builds' data (new: `repro/cork-gear-old.js` → `out/cork-gear-old.txt`)

**The steps:**
1. Each old build adds "Gus" through its own Add An Animal with three gear rows: Cork Hide, Heat Mat and UVB Tube.
2. It ✓s the Heat Mat on Dec 12.
3. I then put on the stored rows the kind and note that the card or chat writes: Heat Mat heat with "Herpstat", Cork Hide's note, and UVB Tube kind uvb.

**What each old build can save:**
- 3541799, 8546da2, 9061e60 and 9839512 refuse a typed "0", but save Every blank as `every: 0`.
- e743c5c refuses blank too ("⚠️ Cork Hide Every Must Be 1 To 3,650", the R8 blocker), so its Gus has numbers.

| Check on main | Result |
|---|---|
| Main opens the old phone | **Clean** for all 5 builds. No rewrite at start, no page error. |
| How the gear rows read | Cork Hide and Heat Mat read "Replaced 11d Ago · No Schedule" / "Replaced 9d Ago · No Schedule" in Corkbark and on the card, word for word. |
| Edit Animal → Save with no change | "No Changes", nothing written. |
| Renaming each piece alone | Only its name changes. Every, kind, note and Last are kept, and the renamed Heat Pad keeps its Dec 12 ✓ as Last. |
| UVB Tube's Every cleared | Saves `every: 0`; the row shows "No Schedule". |
| Two phones (old phone + main, one Home Assistant) | Main renames Heat Mat → Heat Pad and clears UVB Tube's Every. The old phone then gets the rows exactly as main wrote them and shows them with no page error. With 9061e60, 9839512 and e743c5c, after the old phone's no-change save and a feed, main and Home Assistant still hold Heat Pad's Last, kind and note and every No Schedule row. |
| The same two-phone run with 3541799 and 8546da2 | **These old phones' Edit Animal "no change" save rewrites the animal** ("✅ Saved Gus") and **drops each gear piece's kind and note**. The sync carries that to Home Assistant and main. This is old-build code: those builds saved on every Save, and 9061e60 and later say "No Changes". Last and Every survive. The same class as D9 case 2. |
| The card renaming Cork Hide (no kind) | Adds `kind: "other"` with every build's data. This is finding 3. |

## 3. Two readers for one value, and the Due First rows

| App | Repro | Result |
|---|---|---|
| Siphon (the app is the card) | `repro/sip-duefirst.js` | **0 DIFF** |
| Corkbark app vs Reptiles card | `cork-duefirst.js` on its own data, the R8 shapes and the new **R9 shapes** (`data/cork-r9-shapes.js` → `out/cork-duefirst-r9shapes.txt`) | **0 DIFF and 0 wording differences** in 17 + 8 + 9 rows. The R9 shapes are:<br>• gear Every 0 / "0" / "" / null;<br>• kinds none / other / heat / uvb;<br>• a renamed piece with its ✓ under the old name;<br>• a 4th piece;<br>• °C Day Temps;<br>• care "0".<br>Same status, colour, days and verb in both. |
| Leaflitter (popup / tile / Tend All / Today / Pet Sitter Sheet) | `leaf-duefirst.js` on its own data and the new **R9 shapes** (`data/leaf-r9-shapes.js` → `out/leaf-duefirst-r9shapes.txt`) | **0 DIFF in 30 + 14 rows.** The R9 shapes cover R8's strict dates ("Feb 30", "Dec 99", "2026-02-30", "13/45/2026", "Jun 31", "Dec 0") and the capped schedules ("1 year" 365, "100000 days" → default, "0.4" → 1). The popup names each bad date ("Dec 99 Isn't A Real Date"). |
| CSS cascade (colours and size) | `css-cascade.js` | **0 FAIL**:<br>• every dashboard card, with and without accent and compact density;<br>• the Siphon, Leaflitter and Corkbark apps;<br>• phone and desktop widths.<br>Red and amber are the theme's late / warn colours, plain is the text colour, 1.1em (Corkbark `.tdue` 1.05em) and weight 700. No shared style overrides them. |

### New findings, worst first

#### 1. DATA: Reptiles card, renaming a gear piece in place drops the ✓ logged since its stored Last; the row jumps from "Due In 24d" to "Overdue 20d"

- **Repro:** `REPO=<checkout> node repro/cork-card-rename-last.js` → `out/cork-card-rename-last.txt`.
- **Steps:**
  1. Rex has gear Thermostat (kind heat, every 30, stored Last Nov 1, note "Herpstat") and a ✓ "Thermostat" logged Dec 15.
  2. Both pages show "Due In 24d · Replaced 6d Ago".
  3. On the card, open Rex → Edit and change only the name to "Thermostat Probe" → Save.
- **Expected:** only the name changes and the row stays "Due In 24d". That is what Corkbark does for the same rename: it stores Last 2026-12-15.
- **Actual:**
  - The card stores `{"name":"Thermostat Probe","kind":"heat","every":30,"last":"2026-11-01","note":"Herpstat"}`.
  - The row is now "Overdue 20d · Replaced 50d Ago", on the card and, after a sync, in Corkbark.
  - This happens both with the card's own scripts and with `use_logic` (the script copy).
- **Also confusing before any rename:** the card's Edit Last box shows 2026-11-01 while the row above says "Replaced 6d Ago".
- **Where:**
  - cards/reptile-room-card.js:1602 (the Last box is the stored `last` only);
  - :1687-1688 (a Last box left as shown counts as typed);
  - :1693 (`keepLast = last || … wasLast.last`: the ✓ date is used only when the box is empty).
  - Corkbark's version: apps/reptile/www/rapp.js:1622-1626.
- **Rule:** AGENTS.md:316 says "Corkbark also keeps the newest ✓ logged under the old name as its Last", so the card's half is as documented. The effect still breaks R9's "a rename changes only its name (Last … kept)". It hits the ordinary flow: ✓ only logs an entry, so after any ✓ the stored Last is older.

#### 2. BROKEN: Renaming a gear piece whose Every is stored as text is refused in Corkbark and on the card

- **Repro:** `REPO=<checkout> node repro/cork-gear-text.js` → `out/cork-gear-text.txt`.
- **Steps:** Gus has gear Screen Clean every "2 weeks", Heat Mat every "monthly", UVB every "6 months" (also "10-14" and "every 3 weeks"), as Home Assistant's chat writes them. Both pages read them: "Overdue 6d · Every 14 Days", "Due In 14d · Every 30 Days" and so on. In Edit, change only a name → Save.
- **Expected:** the rename saves with the Every kept as stored, as a no-change save does ("No Changes") and as Siphon's Edit Tank does (it keeps an untouched Every box, `keepEv`, cards/animal-room-cards.js:3576).
- **Actual:**
  - **Corkbark** refuses with "⚠️ Replace Every: Enter A Whole Number" on the Every box, which still shows "2 weeks". The message doesn't say which piece.
  - **The card** refuses with "⚠️ Screen Clean 2 Every Must Be A Whole Number".
  - Nothing is saved until the person retypes the Every as a number.
  - A plain " 30 " renames fine.
- **Where:**
  - apps/reptile/www/rapp.js:1613-1614 (once the row's name changed, its Every box is read with `numIn`, even when the box wasn't touched);
  - cards/reptile-room-card.js:1685 (`keepEv` only when the name is unchanged, `asWas`).
  - The pages read the text with `readDays` (rmodel.js:478-483) and `RR.readDays`.

#### 3. CONFUSING: Reptiles card, renaming a gear piece with no kind saves it as Other, so its verb changes from "Replaced" to "Done" in both apps

- **Repro:** `repro/cork-gear-old.js` (every old build's data, the "card … rename Cork Hide" FAILs) and `repro/cork-gear-text.js` (Mister).
- **Steps:** a piece Corkbark added (Corkbark writes no kind) → on the card, Edit → change only its name → Save.
- **Expected:** no kind stays no kind, as an untouched row does (:1695).
- **Actual:**
  - Stored `kind: undefined → "other"`.
  - Both apps now say "Done 11d Ago" and "✓ Done" instead of "Replaced" (AGENTS.md:316 `gearAct`: heat or none "Replaced", Other "Done").
  - The Edit popup shows Kind "Other" for a no-kind piece that both pages treat as "Replaced".
- **Where:** cards/reptile-room-card.js:1602 (the Kind select defaults to "other" for a no-kind row), :1684, :1694-1695 (only a row left as it was gets its missing kind back).

#### 4. CONFUSING: a scheduled gear piece added on the card with Last left blank never comes due; the same piece added in Corkbark is due in 30 days

- **Repro:** `REPO=<checkout> node repro/cork-card-newgear.js` → `out/cork-card-newgear.txt`.
- **Actual:**
  - **The card** stores `{"name":"Water Filter","kind":"other","every":30}`, and the row is "Never Logged · Every 30 Days" with no due line. It never turns amber or red.
  - **Corkbark** stores `last: today`, and the row is "Due In 30d · Replaced Today".
  - Both apps read each record the same way, but the same add gives two schedules.
- **Where:** cards/reptile-room-card.js:1698 (`if (!keepLast) delete … last`); apps/reptile/www/rapp.js:1621 (`if (!old) row.last = today()`).

#### 5. POLISH (left from R8 #4): the same care has different names in Corkbark and on the card

- "Fresh Water" / "Water Change", "Substrate Change" / "Full Substrate Change", "Calcium / Vitamins" / "Calcium / Vitamin Dusting".
- Where: apps/reptile/www/rmodel.js:116 vs cards/reptile-room-card.js:24. Seen in `out/cork-duefirst.txt` (the repro maps the names).

#### 6. POLISH: the card hides gear past three rows without saying so

- `data/cork-r9-shapes.js`: Hal has a fourth piece, Spare Lamp every 30.
- Neither page shows it. That's by design, and the card keeps it on save, as R8 #4 asked.
- Corkbark says "1 more gear piece is saved but not shown here" (R8 #15). The card says nothing, so a fourth piece's due date is invisible on the dashboard.
- Where: cards/reptile-room-card.js:270 (`slice(0, R_GEAR_MAX)`), :1701.

### Different on purpose (not counted)
- Maintenance Days are phone only. This includes the owner's accepted 10-day job every 7 days.
- Corkbark reads "10-14" as 10.
- A Leaflitter Purchase like "Orange Dairy Cow" into a Dairy Cow bin is refused, as decided.

### Clean
- Leaflitter Edit Bin compares each schedule box with what it showed (cards/isopod-room-card.js:1385-1390), so a rename never touches a text schedule.
- Siphon's equipment rename keeps an untouched text Every and Last.
- Corkbark refuses a rename onto another piece's name ("⚠️ Water Dish Is Already In The Gear List").

## Not checked, and why
- **No real WebView or layout:** Playwright and Chromium aren't installed. Colours and sizes come from my own cascade resolver (`repro/cascade-lib.js`), because jsdom's getComputedStyle ignores specificity. It doesn't do layout, it treats `:hover` / `:focus` as off, and container queries ran both ways.
- **Siphon supplies** with 9061e60 / 9839512 / e743c5c as the older phone: the harness can't reach them.
- **Home Assistant's live scripts and data** aren't in the repo. The card's `use_logic` path is the repo's script copy, so I can't say how many real gear rows hold text Every values (finding 2) or no kind (finding 3).
- **Real store upgrades:** the old builds were booted from their commits. The kind / note on old builds' gear were put on by hand, as the card or chat writes them.

## Files
- **Report:** `/root/w/r9U/report.md`.
- **Repros:** `/root/w/r9U/repro/`. Run any of them as `REPO=<checkout> node /root/w/r9U/repro/<file>.js`; old-build repros take `OLD=<old checkout>`, and `cork-gear-old.js` takes `OLDS=a,b`. `sh repro/run-r9.sh` runs every R8 runner and keeps the old worktrees until you remove them (`git -C <checkout> worktree remove --force`).
- **New in R9:**
  - `run-r8old.sh`, `run-r9.sh`;
  - `cork-gear-old.js`, `cork-gear-text.js`, `cork-card-rename-last.js`, `cork-card-newgear.js`;
  - `data/cork-r9-shapes.js`, `data/leaf-r9-shapes.js`;
  - `c8/` (the R8 confirm repro with part C's lib, unchanged apart from paths).
- **Outputs:** `/root/w/r9U/out/` (`runlog.txt` is the whole run). Every file is under 1 MB, about 1.7 MB in all.

Release blockers: none

Closed-test ready (upgrade and sync side only):
- **Corkbark: yes with caveats.** Both R9 gear blockers are fixed in the app. Data from every earlier build (3541799 to e743c5c) opens, upgrades and syncs with nothing lost, including gear at Every 0 / blank and renamed gear, and no-change saves write nothing. The caveats:
  - Renaming a piece whose Every is text is refused (finding 2).
  - If the tester also uses the dashboard card, a card rename can roll a gear Last back, and that syncs into Corkbark (finding 1).
- **Leaflitter: yes.** Upgrades from every earlier build and two-phone syncs with 9061e60 and later are clean, as are no-change saves. Due First agrees in all five places on old data and on the R8 date shapes. What's left is old builds' own sync code (D9 case 1, 3541799 / 8546da2) and things I couldn't run: a real WebView and real store upgrades.
