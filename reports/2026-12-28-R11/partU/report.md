Report for R11 part U
Commit tested: c1ebc77

Part U is upgrades and sync for all three apps on the new shared look:
1. re-run every R10 part U repro and say, for each finding, fixed / still broken / changed on purpose;
2. upgrade from every earlier build to this one with nothing lost, view preferences included;
3. two phones syncing between this build and the earlier ones, and no-change saves on carried-over records writing nothing;
4. app and card readers agreeing on the same records, Due First status and colours included.

**How it ran.** Everything ran on the detached checkout of c1ebc77 (`/root/w/r11wU`), which is still clean. The earlier builds were extra worktrees under this folder, all removed at the end:

| Folder | Commit | What it is |
|---|---|---|
| old-sp | e2ac8b8 | Siphon Play 1.0.8 (the beta testers have it) |
| old-ios | 096de95 | Siphon iPhone 1.0 |
| **old-ios101** | **42ce1fd** | **Siphon iPhone 1.0.1, on the App Store since Dec 27 (docs/launch/releases.json). New here: the build iPhone 1.0.2 replaces** |
| old-room | 3541799 | first Corkbark / Leaflitter Play release build |
| old-c0 | b728435 | Corkbark's first build with screens |
| old-l0 | a56859d | Leaflitter's first version |
| old-27, old-r6, old-r7, old-r8, old-r9 | 8546da2, 9061e60, 9839512, e743c5c, 558c103 | the earlier releases |
| **old-r10** | **2dc9f773** | **the R10 build (594b96e is only docs on top of it). New here** |
| **old-fix** | **f0e16d0a** | **the R10 blocker-fix build: both fix merges, b3a89a72 and b9048123, before the new look came in at a12a20c9. New here** |

`REPO=/root/w/r11wU sh repro/run-r11.sh` ran everything in about 32 minutes (`out/runlog.txt`; every step exited 0).

**Before anything else: the R10 harnesses skipped the new look.** On c1ebc77, R10's repros, and the repo's own jsdom rigs, would have tested the old markup:
- R10's Siphon boot (`lib.js`) mapped `card/appkit.js` to `cards/appkit.js`, which doesn't exist, so it skipped the kit without a word.
- R10's Corkbark boot (`cork-lib.js`) had no source for `appkit.js` or `appupdate.js`.
- `test/iso-boot.js` (Leaflitter), `test/app-boot.js`, `test/reptile-app-rig.js` and `test/d9leaf.js` never load `apps/shared/appkit.js`.

So I fixed my copies:
- `lib.js` and `cork-lib.js` now load the kit;
- the new `repro/iso-kit.js` boots Leaflitter with `lib/appkit.js` in its index.html place;
- `repro/kit-smoke.js` checks that every boot has `window.APPKIT`, the kit's tab bar and no page error.

Every result below is on the new look. **Other helpers whose repros `require(REPO/test/iso-boot.js)` or use those rigs are testing the old look in jsdom** (worth passing on). Browser tests and screen pictures are covered by the build session.

## Release blockers

None from this part.

- **Upgrades:** nothing that worked on 594b96e (2dc9f773) breaks on c1ebc77. Every upgrade, two-phone and no-change count matches R10's, build for build, and the three new builds are clean.
- **R10 finding 4** (multi-row gear rename) is **fixed**.
- **R10 finding 14** (Corkbark trip wording) is **still there**. It is CONFUSING, not a blocker.

## 1. R10 part U findings, re-run

`run-r11.sh` re-runs every R10 runner and repro: run-all, run-r6, run-r7old, run-r8old, run-r9old, run-r7, run-r8, the R9 and R10 additions, and c8/confirm/r8-gearblank.js.

**What I changed in the repros:**
- the default REPO;
- the kit loading above;
- old-r10, old-fix and old-ios101 added to the build lists (`run-oldx.sh` is new);
- `nochange-sip.js` treats `ios101` as an iPhone.

No button or message had changed.

I compared every output with R10's file of the same name (ok / FAIL / DIFF counts). Every one is the same. The only exceptions are `cork-gear-old.txt`, which has more ok lines only because it covers 2 more builds (same 4 FAILs), and the new files.

| R10 finding (consolidated report number) | Now | Evidence |
|---|---|---|
| **4. DATA: moving gear names round in one save** (row 1 gets a new name, row 2 takes row 1's old name) duplicated row 1 and dropped row 2's piece. Corkbark, the card and the script copy all did it. | **Fixed** (e20c9c49, "chain renames") | `out/gear-rotate.txt` "move round". All three say "✅ Saved Rex" and store: Probe (g-th, heat, ✓ Dec 15 as Last); **Thermostat = the UVB row (g-uv, uvb, every 180, Last Aug 1, brand Arcadia)**; Heat Mat (g-hm). The ids are g-th, g-uv, g-hm, with no duplicate.<br>The other two cases are unchanged:<br>• a rename onto another row's name in another case is refused in all three;<br>• rename + Every in one save. |
| **14. CONFUSING: on a Pet Sitter trip, Corkbark shows a job due later in the trip as amber "Due In 1d"**, while Leaflitter and Siphon say "With The Sitter" | **Still there** | `out/cork-trip-later.txt` (trip Dec 21 → back Dec 27, today Dec 21):<br>• Water Change "Due In 1d" [tdue warn];<br>• Thermostat "Due In 2d" [tdue warn];<br>• only Spot Clean (due today) says "With The Sitter".<br>The Leaflitter control `out/leaf-trip-later.txt` still says "With The Sitter" for jobs due later in the trip.<br>Where:<br>• apps/reptile/www/rmodel.js:512 `if (!c.isDue) return;` and :518 `if (!g.isDue) return;`, drawn at apps/reptile/www/rapp.js:754 / :757;<br>• Leaflitter: cards/isopod-room-card.js:146 (`x.next <= away`);<br>• Siphon: cards/animal-room-cards.js:37 (`sitIn`).<br>The docs still disagree: AGENTS.md:180 says one rule for all three; AGENTS.md:318 (Corkbark R8) says "a UVB bulb due after today stays 'Due In 17d' on a trip". |
| 16 (part): POLISH, care names differ between Corkbark and the card | **Still there** | "Substrate Change" / "Full Substrate Change" and "Calcium / Vitamins" / "Calcium / Vitamin Dusting": apps/reptile/www/rmodel.js:124 vs cards/reptile-room-card.js:25. Water Change matches. |
| 16 (part): POLISH, Leaflitter share card "Bred Since" reads only YYYY-MM-DD Mancae Spotted dates | **Still there** (read in the code, not run) | apps/isopod/src/isocharts.js:270 still uses `realDate(x.date)` on the raw entries, where every other screen uses `careIso`. |
| R9 #1 remainder: CONFUSING, minor, the card's Edit Last box shows the stored Last while the row counts from the newer ✓ | **Still there** | cards/reptile-room-card.js:33 `rGearShown` uses `last: RR.readDate(g.last)`, drawn at :1631. `out/cork-card-rename-last.txt` is unchanged from R10. |

**The rest of R10 part U's table, unchanged:**
- R9 #2-#4 and #6 are still fixed (`cork-gear-text`, `cork-gear-old`, `cork-card-newgear`, `card-gear-sync`: 0 FAIL).
- **D9 #1** (an older phone's sync wipes main's change when main syncs first) is still in the old builds' own sync engines only: 1.0.8, 3541799 and 8546da2, with the same "B" FAILs as R10. It is clean with 9061e60 and every later build, including the new old-r10, old-fix and ios101.
- **D9 #2 class** (3541799 / 8546da2's Edit Animal rewrites gear) is old-build code: the same 4 FAIL lines in `cork-gear-old.txt`.
- **D9 #4 and #5** are as written.

**Harness limits, the same as R10, not findings:**
- `sip-make.js` can't reach Supplies on 9061e60 and later, now also on 42ce1fd, old-r10 and old-fix ("the old build did every step" / "made its data": 1 FAIL each).
- Leaflitter's "main names the old phone's line mixing" has nothing to name.
- `sip-sync-clean.txt` has 1 FAIL from the dashboard's real date.
- `cork-two-readers.txt` "8 DIFF rows" is the card's Saturday feeding rule, which is by design.

## 2. Upgrades to c1ebc77, nothing lost

| Check | Builds | Result |
|---|---|---|
| Upgrade, first release → main | Siphon e2ac8b8 / 096de95, Corkbark 3541799 / b728435, Leaflitter 3541799 / a56859d | **Clean**, the same as R10:<br>• Siphon 53 / 55 ok;<br>• Corkbark 49 / 45 ok (b728435's 2 rows are D9 #5, by design);<br>• Leaflitter 44 / 44 ok. |
| Upgrade, 8546da2 / 9061e60 / 9839512 / e743c5c / 558c103 → main | all three | **Clean**, the same counts as R10 (`out/*-upgrade-old-*.txt`) |
| **Upgrade, 2dc9f773 (R10) and f0e16d0a (R10 fix build) → main** (new) | all three | **Clean**:<br>• `sip-upgrade-old-r10` / `-old-fix`: 52 ok each (the 1 FAIL is the Supplies harness limit);<br>• `cork-upgrade-old-r10` / `-old-fix`: 49 ok, 0 FAIL;<br>• `leaf-upgrade-old-r10` / `-old-fix`: 44 ok, 0 FAIL.<br>Nothing is rewritten at start. Dates, Today and money are the same. Every screen draws, the old backup restores, Maintenance Days work, and the Leaflitter line checks hold ("Orange Dairy Cow" / "Cubaris" into Dairy Cow refused). |
| **Upgrade, Siphon iPhone 1.0.1 (42ce1fd) → main as an iPhone** (new) | Siphon | **Clean**: `out/sip-upgrade-ios101.txt`, 54 ok. ios.js is on in both builds; no record is rewritten; the same dates, Today, money and Top Off buttons; the backup restores. The 1 FAIL is the Supplies harness limit. |

### View preferences (new: `repro/prefs-upgrade.js` → `out/prefs-upgrade.txt`, 223 ok, 0 FAIL)

Each old phone (the one its upgrade repro made) is booted again on its own build, and that build's own code sets its choices:
- **Siphon:**
  - Tanks sort, Biggest First, through the old Sort Tanks sheet;
  - Money This Year + Group By Item, through the old card's `_setMoneyPer` / `_saveMoneyView`;
  - Money On The Main Page set to Always Small, through `_setMoneyPref`.
- **Leaflitter:**
  - `isopod/view` set to "list" or "tiles", or nothing;
  - the full Money popup's period, Last Year.
- **Corkbark:** the old builds have no view choice. A vet contact and hints are put on as rapp.js writes them.

Then main starts on that phone's files and localStorage.

| App | Builds | Result |
|---|---|---|
| Siphon | 1.0.8, iPhone 1.0, **iPhone 1.0.1**, 8546da2 → f0e16d0a (10 builds) | **Clean on every build**:<br>• main changes no stored choice at start, byte for byte;<br>• the Tanks order is the same in the sort picked;<br>• the Money tab draws "2026" with Group By Item;<br>• Money On The Main Page still reads Always Small.<br>The new List / Photo Cards switch is there and matches what is drawn: Photo Cards when the phone has a tank photo (1.0.8 and iPhone 1.0's phones), List otherwise (applayout.js:833). A List picked in main is kept over a restart, in the same order (`fishroom/pref.tankView`). |
| Corkbark | b728435, 3541799, 8546da2 → f0e16d0a (9 builds) | **Clean**:<br>• `corkbark/pref.vet` is kept byte for byte;<br>• main opens on List, the new look's default (rapp.js:401);<br>• Photo Cards picked in main is kept over a restart ("✅ Showing Animals As Photo Cards").<br>`corkbark/hints` gains `first: 1` at start on a phone with its own animals (rapp.js:2846). That is on purpose: an existing keeper isn't shown the first-animal hint.<br>b728435 (Dec 24, never shipped) listed animals in the order added. Every build since 3541799 orders them as main does, so this is not the new look. |
| Leaflitter | 3541799, a56859d, 8546da2 → f0e16d0a (9 builds) | **Clean**:<br>• a saved "list" shows a List and a saved "tiles" shows Photo Cards;<br>• See All Money opens on the old phone's Last Year;<br>• Photo Cards picked in main is kept over a restart.<br>**Changed on purpose:** an old phone that never touched the switch saw the tile grid and now opens on List (isolayout.js:334-335, "a list unless Photo Cards was picked"). Corkbark does the same; Siphon picks Photo Cards once a tank has a photo. |

Only the Tanks sort, the Money popup's period and tab, the Money tile and the List / Photo Cards switch are stored. Every other new-look choice is kept only while the app is open, as before:
- the Money month in Corkbark and Leaflitter (`ui.moneyYm`, `s.isoMoneyYm`);
- the filter chips;
- the form sections (`ui.fsec`, `s.isoFsec`);
- the detail tabs.

A static check of every storage key in the three apps (`tools/keys-*.txt`) finds only two new keys since 2dc9f773, `corkbark/pref.view` and `fishroom/pref.tankView`. No key is renamed or dropped.

## 3. Two phones, and no-change saves

| Check | Result |
|---|---|
| Two phones taking turns, an old phone and main, on one pretend Home Assistant | **Clean with 9061e60 and every later build**, the new ones included:<br>• `sip-twophones-old-r10` / `-old-fix` / `-old-ios101`: 27 ok;<br>• `cork-twophones-old-r10` / `-old-fix`: 22 ok, 0 FAIL;<br>• `leaf-twophones-old-r10` / `-old-fix`: 17 ok.<br>Every new field main writes survives the old phone's edits and syncs. The only FAILs are the harness limits above. The older builds are D9 #1 (old code). |
| A Reptiles card gear rename / swap synced into Corkbark | **Clean**: `card-gear-sync.txt` (main), `-old-r10.txt` and `-old-fix.txt`, each 58 ok, 0 FAIL. The card's renames and swaps reach an R10 or R10-fix Corkbark phone byte for byte. |
| No-change saves in each app on every old phone's data | **Clean**:<br>• Siphon 108 ok, plus 36 each for old-r6 to old-fix and ios101;<br>• Corkbark 57, plus 19 each;<br>• Leaflitter 39, plus 13 each.<br>Every file is byte for byte the same. Edit Animal / Edit Bin with nothing changed say "No Changes" on the new look's collapsible form sections (in `*-upgrade-*.txt`). |
| No-change saves on the Reptiles card | **Clean**: 14 ok on each old phone's data from 3541799 to f0e16d0a, and 7 on the R9 shapes. |

Corkbark and Leaflitter store builds (Play and iPhone) leave out the owner-only Home Assistant link (scripts/roomapp-ios/web.sh, scripts/roomapp-store.js). So two-phone sync only matters for the owner's test builds; testers can't sync.

## 4. App and card readers

| Check | Result |
|---|---|
| Due First rows, Corkbark vs the Reptiles card (`cork-duefirst`) | **0 DIFF, 0 wording differences** on its own data, the R8 and R9 shapes and all 9 old phones' data |
| Leaflitter: popup / tile / Tend All / Today / Pet Sitter Sheet (`leaf-duefirst`) | **0 DIFF** on its own data, the R9 shapes and all 9 old phones' data |
| Siphon (`sip-duefirst`), Leaflitter schedule text, Corkbark supplies, Leaflitter Monday reset, Leaflitter categories | **0 DIFF / clean**, as R10 |
| **In Blue safety net, new since R10** (a0bb7a32): 14 days In Blue with no shed brings the snake back with "In Blue N Days: Log The Shed" (new `cork-blue-readers.js`) | **Agree.** Blue 13 days is paused in both. Blue 14 and 20 days (one of them dated "12/01/2026") come back in both, with the same alert. After a shed, or with feeding not tracked, there's no alert in both.<br>The 2 DIFF rows are only the card's Saturday rule for the due date, which is by design: the app shows "Feed Due Today", the card "Next Feed Sat, Dec 26". |
| Due First colours and size on the dashboard cards (`css-cascade.js`) | **0 FAIL**, as R10. Its app lines use the repo's rigs, so they are the old look; the new look's lines are the next row. |
| **Due First colours on the new look** (new `css-kit.js`, the kit's CSS in the cascade) | **Siphon and Corkbark clean.** Red / amber / plain Due First lines are the app's red / amber / ink, bold and bigger than the small line. The kit list row's words and dot use the same red and amber (Siphon #ff8a7a / #f2b14c, Corkbark #dc664d / #e8a640), on phone and desktop, with container queries both ways. **Leaflitter has two reds (finding 2) and a green dot on a due row (finding 1).** |

## New findings, worst first

### 1. CONFUSING (new look, Leaflitter): a colony whose Protein, Calcium or Top-Up is due today gets the green "ok" dot in the main list

- **Repro:** `REPO=<checkout> node repro/leaf-row-level.js` → `out/leaf-row-level.txt`, row "Protein Today".
- **Steps:**
  1. Make a bin with Misting done yesterday (every 7) and Protein last Dec 10 (every 14), so Protein is due today, Dec 24.
  2. Open Leaflitter on the new look and look at the Colonies list.
- **Expected:** the row's dot is amber, as the colony page's "Protein: Due Today" [amber] and Today's Protein row say.
- **Actual:** "Tended · Protein Due" with `k-dot ok`, the green dot (#b9eaa0), and plain words.
  - Protein overdue gets the red dot, and Misting due gets amber, so only a due-today feeding job reads as all fine.
  - On the old look the tile was the "Tended" tile with the same "🍤 Protein Due" flag and no dot, so this isn't a regression. But the kit's dot now says "ok" in colour.
- **Where:** apps/isopod/src/isolayout.js:307 `const due2 = /Overdue/.test(flags) ? "late" : due ? "warn" : "";` (only Overdue flags or misting count), drawn at :315 / :319 `k-dot ${x.lv || "ok"}`.
- Corkbark's row never shows green for an animal that has something due; its dot is the muted one.

### 2. POLISH (new look, Leaflitter): two reds and two ambers in one app

- **Repro:** `REPO=<checkout> node repro/css-kit.js` → `out/css-kit.txt`, the "Leaflitter:" FAIL line.
- **What happens:** the main list's overdue row is #e8735a, the kit's `--k-late` (apps/isopod/src/index.html:12, with `--k-warn: #e3a857`). The colony page's Due First "Overdue 8d" is #d9825b, and its "Due Today" is #e2a45c (cards/isopod-room-card.js:2323 `.kv span.duebig.bad` / `.neg`, the card's own I_THEME).
- **Expected:** one red and one amber per app, as Siphon (#ff8a7a / #f2b14c) and Corkbark (#dc664d / #e8a640) have.
- **Note:** the difference is small, read by my cascade resolver. Part K owns the look.

### 3. CONFUSING (carried from R10, #14): the Corkbark trip wording

See section 1. Still open.

### 4. POLISH (carried from R10, #16): care names and "Bred Since"

See section 1. Still open.

## Different on purpose (not counted)

- Maintenance Days and trips are phone only, including the owner's accepted 10-day job running every 7 days.
- The card's Saturday feeding rule, also in the In Blue due date.
- Corkbark reads "10-14" as 10.
- A Leaflitter Purchase "Orange Dairy Cow" / "Cubaris" into a Dairy Cow bin is refused.
- The Pet Sitter Sheet's plain task names.
- Corkbark `.tdue` is 1.2em.
- The new look's default view with no saved choice: List in Corkbark and Leaflitter, Photo Cards in Siphon once a tank has a photo.
- `corkbark/hints` gets `first: 1` at start.

## Not checked, and why

- **No real WebView, layout or store upgrade.** Playwright and Chromium aren't installed, so browser tests and screen pictures are covered by the build session. Old builds were booted from their commits in jsdom, not installed over each other from the stores. I didn't run the store-build cut (`scripts/roomapp-store.js`) over the web files before booting; test1250 covers it in the build session.
- **Colours** come from my cascade resolver (`cascade-lib.js`), since jsdom's getComputedStyle ignores specificity. jsdom has no constructable style sheets, so the kit's sheet, which each card's shadow root adopts in a WebView, is put after the shadow root's own styles, where adopted sheets sit. The kit's `<style>` fallback is wiped by the card's next draw in jsdom.
- **The phones' photo tests:** Siphon builds from 42ce1fd on have no tank photo in the harness, so the Photo Cards default was checked only on the 1.0.8 and iPhone 1.0 phones.
- **The two-phone run with 42ce1fd** boots that build as Android (the sync code is the same).
- **Home Assistant's live scripts** aren't in the repo, so the card's `use_logic` path is the repo's script copy.
- **Finding 4 of section 1 ("Bred Since")** was read in the code, not run.

## Files

- **Report:** `/root/w/r11U/report.md`
- **Repros:** `/root/w/r11U/repro/`, runnable as `REPO=<checkout> node /root/w/r11U/repro/<file>.js` from any directory. Old-build repros take `OLD=<old checkout>`.
  - `REPO=<checkout> sh /root/w/r11U/repro/run-r11.sh` adds every old worktree, runs everything and removes the worktrees at the end (`KEEP=1` keeps them).
  - **New in R11:**
    - `run-r11.sh`, `run-oldx.sh`;
    - `iso-kit.js`, `kit-smoke.js`;
    - `prefs-upgrade.js`, `css-kit.js`, `cork-blue-readers.js`, `leaf-row-level.js`.
  - **Changed for R11:**
    - `lib.js` and `cork-lib.js` load the kit;
    - every Leaflitter repro boots through `iso-kit.js`;
    - the build lists include old-r10 / old-fix (and ios101 for Siphon);
    - the default REPO is `/root/w/r11wU`.
- **Outputs:** `/root/w/r11U/out/` (`runlog.txt` is the whole run), about 2.9 MB in all, every file under 1 MB. The static key lists are in `/root/w/r11U/tools/`.

Release blockers: none

GO / NO-GO, from the upgrade and sync side only:
- **Corkbark to Apple (TestFlight / App Review) and Google Play: GO.**
  - Neither store has had a Corkbark build, so testers start fresh.
  - Data from every earlier test build (b728435 to the R10 fix build) opens, upgrades and syncs with nothing lost.
  - No-change saves write nothing.
  - View choices are kept, and card and app agree, In Blue included.
  - What's left: the trip wording (CONFUSING), and that I couldn't run a real WebView or store upgrade.
- **Leaflitter to Apple and Google Play: GO.** The same as Corkbark, plus:
  - finding 1 (a green dot on a due-today feeding job, CONFUSING);
  - finding 2 (two reds, POLISH).

  Neither loses data.
- **Siphon's beta update (Play 1.0.8 → this build) and iPhone 1.0.2 (from 1.0 and from 1.0.1, 42ce1fd): GO.**
  - Each upgrade is clean: nothing rewritten, the same dates, Today and money, and the backup restores.
  - The Tanks sort, Money period, Group By and Money tile choices are kept.
  - No-change saves write nothing.
  - What's left:
    - D9 #1, which is 1.0.8's own sync engine: a 1.0.8 phone syncing after a phone on the new build can undo that phone's last change;
    - I couldn't run a real store upgrade.
