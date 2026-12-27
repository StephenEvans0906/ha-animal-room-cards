Report for R8 part U
Commit tested: e743c5c

Part U covers three things:

1. Re-running every R7 part U repro (first-release, previous-release and two-phone upgrades, app-versus-card readers, Due First app-versus-card agreement) and saying, for each finding, fixed / still broken / changed on purpose.
2. With the R7 fixes in, checking that data from each app's first release, from 8546da2, from 9061e60 and from the previous release 9839512 (new in R8) still opens, upgrades and syncs with nothing lost, and that a no-change save on a carried-over record writes nothing.
3. Hunting the "two readers for one value" class again across the three apps and the dashboard cards, including the Due First status of the same records in each app and its card, and reading the CSS cascade to check that the shared styles don't override the Due First colors or size anywhere.

Everything ran on the detached checkout of e743c5c (`/root/w/r8wU`, left clean). The old builds were extra worktrees under this folder: e2ac8b8, 096de95, 3541799, b728435, a56859d, 8546da2, 9061e60 and 9839512. All were removed at the end.

## Release blockers

None from this part.

All 8 R7 part U findings are fixed, apart from some wording left in finding 6 (see the POLISH finding 4 below). Old data from every build opens, upgrades and syncs as it did in R7. Data from 9839512 is clean.

The worst new case is finding 1, a DATA case. When Siphon's sync reads Home Assistant, its cleaner drops gear schedules, gear Last dates, Water Change Every, prices and percents that are saved as text, and the dashboard card reads all of these. The next ordinary write on the phone then removes them from Home Assistant too. Only shapes written by Home Assistant's chat or by hand trigger it, never the app's own forms. R7 ranked its finding S N1, which is the same kind of case, below blocker for that reason, so I have too. **The owner may want to rank it higher**, because a single ✓ Cleaned tap wipes the schedules of every piece of gear on the tank.

## 1. R7 part U findings, re-run

`repro/run-all.sh`, `run-r6.sh`, `run-r7old.sh` (new: 9839512) and `run-r7.sh` ran 47 steps on e743c5c, and every step exited 0. Apart from paths, ids and one sync-timing line, the upgrade, two-phone and no-change outputs are the same as R7's line for line. The changes are in the Due First and two-readers outputs, as listed below.

| R7 part U finding | Now | Evidence |
|---|---|---|
| 1. BROKEN: Corkbark and the Reptiles card read a gear Replace Every saved as text as a bare number ("2 weeks" = 2) | **Fixed** | `out/cork-two-readers2.txt` b) gives Screen Clean "2 weeks" every 14 and UVB "6 months" every 180, in both. `out/cork-duefirst.txt` gives Kai Mister Filter "Overdue 6d · Every 14 Days" and Ada Heat Mat "monthly" as "Every 30 Days", in both. `out/cork-two-readers.txt` gives Cy's Heat Mat every 30 (R7: 0). `out/sched-text.txt`: every text reads the same for gear as for care. |
| 2. BROKEN: Leaflitter, a bin with no readable Added, never fed: due now on the tile, in 14 / 30 days elsewhere | **Fixed** | `out/leaf-duefirst.txt` gives "No Added" / "Odd Added" Protein and Calcium as "Due Today" (amber) everywhere: tile Due, `_dueNow` true, dueSchedule today, sitter next today. 0 DIFF. |
| 3. BROKEN: Leaflitter didn't read "2 weeks", "weekly", "monthly", "every other day" | **Fixed** | `out/leaf-everytext.txt`: 0 DIFF. Top-Up "2 weeks" is every 14 with "Overdue 9d", "every other day" every 2, "3 weeks" 21, "weekly" 7. In each case the Edit Bin box, the row and the sitter agree. |
| 4. CONFUSING: Day Temps / Humidity text were targets in Corkbark, but not on the card | **Fixed** | `out/cork-two-readers2.txt` a). For a 95°F / 70% reading on "88-90°F" / "30-40%", the card's sensor chip gives inT=false and inH=false (off target), and the main page lists it. The stored `tgt` stays null on purpose (AGENTS.md "Corkbark R7": never written from the text). |
| 5. CONFUSING: an accent in a gear name counted on the card only | **Fixed** | `out/cork-two-readers2.txt` c) SAME. In `out/cork-duefirst.txt`, Kai Café Bulb is "Due In 14d" in both. |
| 6. POLISH: Due First wording differs between Corkbark and the card | **Mostly fixed.** One wording (changed on purpose, AGENTS.md rule 10) | The big lines agree ("Overdue 17d", "Due In 3d", "Due Today") and so do the small lines ("2d Ago", "Never Logged"): 17 of 17 rows SAME. One wording difference is left: the gear verb ("Replaced" in the app, "Bulb Changed" / "Done" on the card). Today also still says "Days Late" (finding 4 below). |
| 7. POLISH: care every 99999 days shown as "Every 99999 Days" | **Fixed** | A schedule over 3,650 days is no schedule (AGENTS.md "Corkbark R7"). Zed's Substrate Change has no due row in either app or card (`out/cork-duefirst.txt`). Pip's mist "3651" doesn't either (`out/cork-duefirst-r8shapes.txt`). |
| 8. POLISH: Siphon Room Equipment rows weren't Due First | **Fixed** | `out/css-cascade.txt`, dashboard and app: "Overdue 21d" is red (`--t-late`), "Due In 2d" amber, "Due In 69d" plain, at 1.1em and 700. The last date comes after. test3343 passes. |

The D9 cases carried forward:

| D9 case (R7 table) | Now | Evidence |
|---|---|---|
| 1. DATA: an older phone's sync wipes main's change when main syncs first | **Still broken with 1.0.8, 3541799 and 8546da2.** This is the old builds' own sync engine, which main can't reach. **Clean with 9061e60 and with 9839512 as the older phone.** | The same "B" FAILs as R7: `out/sip-twophones-old-sp.txt`, `-old-27.txt`, `out/leaf-twophones-old-room.txt`, `-old-27.txt`. `out/*-twophones-old-r6.txt` and `-old-r7.txt` have no "B" FAIL. |
| 2. DATA: Corkbark 3541799's Edit Animal wipes Prey | **Still** (an old-build loss). Main and the card read the junk as empty. | `out/cork-twophones-old-room.txt`, the same FAIL. |
| 3. CONFUSING: an older Leaflitter mixed lines with no sign | **Still fixed** | Main, 9061e60 and 9839512 refuse "Orange Dairy Cow" into Dairy Cow ("⚠️ Lines Stay Separate"), as the owner decided (`out/leaf-twophones-old-r7.txt`). |
| 4. POLISH: Siphon 1.0.8 shows Room Equipment as Supplies | **Still as written** (old-build code) | `out/sip-twophones-old-sp.txt` |
| 5. b728435 care with no `careSet` shows as due today | **By design** (rmodel.js:418-421) | `out/cork-upgrade-old-c0.txt`: the same 2 FAILs. The Due First rows match: `out/cork-duefirst-old-c0.txt`, 0 DIFF. |

**Harness limits, not findings (the same as R7):**
- sip-make.js can't reach Supplies behind the Tanks "Supplies" chip on 9061e60, 9839512 and main. The result is "the old build did every step" / "the old phone made its data" FAIL, so supplies aren't covered for those builds.
- Leaflitter main, 9061e60 and 9839512 refuse line mixing, so "main names the old phone's line mixing" has nothing to name.
- In `out/sip-twophones-old-sp.txt` the old phone's step-3 Sync Now says "nothing to change". Its own sync had already pulled the changes (R7: "5 tanks changed"). It ends with the same checks passing.

**Repro changes, and why:**
- The default REPO is now `/root/w/r8wU`.
- New `run-r7old.sh` runs the R7 build, 9839512, as OLD (`old-r7`). The `nochange-*` scripts and `run-r7.sh` include it.
- `leaf-duefirst.js`: a row with no schedule now has a big line too ("Never Logged", "No Schedule" under it, AGENTS.md rule 10, on purpose), so such a row counts as having no schedule. Before this change it gave 8 false DIFFs (4 on old data).
- `cork-two-readers2.js` a) is judged on the card's sensor chip. The card now reads the text as targets without writing `tgt`, on purpose.
- The `sched-text.js` gear column reads with `readDays` (R7: gear goes through it now).

No button or message had changed.

## 2. Old data on main

| Check | Builds | Result |
|---|---|---|
| Upgrade, first release → main | Siphon e2ac8b8 and 096de95; Corkbark 3541799 and b728435; Leaflitter 3541799 and a56859d | **Clean**, as in R7: 53 / 55, 49 / 45, 44 / 44 ok. The only FAILs are the 2 by-design b728435 care rows. |
| Upgrade, 8546da2 and 9061e60 → main | all three apps | **Clean**: Siphon 53 / 52, Corkbark 49 / 49, Leaflitter 44 / 44 ok. The one Siphon 9061e60 FAIL is the supply harness limit. |
| **Upgrade, 9839512 → main (new)** | Siphon, Corkbark and Leaflitter at 9839512 | **Clean**:<br>• Siphon: `out/sip-upgrade-old-r7.txt`, 52 ok. The one FAIL is the supply harness limit.<br>• Corkbark: `out/cork-upgrade-old-r7.txt`, 49 ok.<br>• Leaflitter: `out/leaf-upgrade-old-r7.txt`, 44 ok.<br><br>In all three: nothing is rewritten on start, dates, Today and money are the same, the backup restores, and Maintenance Days and line checks work. |
| Two phones taking turns, part A | 1.0.8 / 3541799 / 8546da2 / 9061e60 / **9839512** + main | **Clean**: every main field survives, and both phones end identical. With 9061e60 and 9839512, part B is clean too. |
| No-change saves in the app, every carried-over record | Siphon, 5 old phones | **Clean**: 108 + 36 + 36 ok, every file byte for byte the same (`out/nochange-sip*.txt`). |
| | Corkbark, 5 old phones | **Clean**: 57 + 19 + 19 ok. |
| | Leaflitter, 5 old phones | **Clean**: 39 + 13 + 13 ok. `out/leaf-supply-nochange.txt` gives "No Changes" with the record unchanged. |
| No-change saves in the dashboard card | Reptiles card on 3541799's records (`out/cards-nochange.txt`) | **Clean**: 14 ok. |
| Due First on old phones' data, app vs card | Corkbark 3541799 / b728435 / 8546da2 / 9061e60 / 9839512; Leaflitter 3541799 / a56859d / 8546da2 / 9061e60 / 9839512 | **0 DIFF in all ten**, and 0 rows worded differently (`out/cork-duefirst-old-*.txt`, `out/leaf-duefirst-old-*.txt`). |

## 3. Two readers for one value, and the Due First rows

### Due First: the same records in each app and its card

| App | Repro | Result |
|---|---|---|
| Siphon (the app is the card) | `repro/sip-duefirst.js` | **0 DIFF.** The tank page and Today / the widget agree. CO2 now names the button Today names first ("Checked 21d Ago · Every 30 Days · Refilled 10d Ago"). A piece with no schedule says "No Schedule". |
| Corkbark app vs Reptiles card | `repro/cork-duefirst.js`; `data/cork-r8-shapes.js` + `cork-duefirst.js` (new) | **0 DIFF in 17 + 8 rows.** This covers the texts R7 taught `readDays`: "6 months", "quarterly", "every other day", "3 wks", "1 year", "2 mos" and "3651". Each row has the same status, colour and number of days in the app and on the card. One wording is left: the gear verb (finding 4). |
| Leaflitter (popup vs tile vs Tend All vs Today / reminders vs Pet Sitter Sheet) | `repro/leaf-duefirst.js` | **0 DIFF in 30 rows** (R7: 4). |
| Maintenance Days (Mon, Closest) on a 10-day job | `repro/maint-duefirst.js` | **Different on purpose (not reported).** The Leaflitter app gives "Due In 4d (Maintenance Day)" and the card "Due In 3d". Corkbark gives "Due In 7d" and the card "Due In 6d". Each app adds "Lands Every 7 Days On Your Days". The missing "(Maintenance Day)" in Corkbark is finding 3. |

### The CSS cascade (colors and size)

`repro/css-cascade.js` with `repro/cascade-lib.js` → `out/css-cascade.txt`. It boots each card and app in jsdom with a plain, an amber and a red due line, collects every `<style>` in the element's shadow root or document, plus Corkbark's linked styles.css. It then resolves the cascade itself:

- every matching declaration is found with `element.matches`;
- they are sorted by origin, `!important`, specificity and order;
- `var()` is resolved, and colour, size and weight are inherited up the tree.

Each due line is checked on a 390×844 phone and on a 1280×900 desktop, with container queries both ways. Each dashboard card is also checked with a page-settings accent and compact density added (`_accentCss` plus the compact rules).

- **Clean in each dashboard card** (Fish Room tank popup and Room Equipment, Reptiles animal popup, Isopods colony popup), with and without the accent and compact density, and in the Leaflitter app and the Corkbark app:
  - red and amber are the theme's late / warn colours;
  - plain is the row's text colour;
  - every due line is 1.1em (Corkbark `.tdue` 1.05em) and weight 700, bigger than the label and the small line.
  - The rules that win are the card's own `.kv span.duebig…` / `.rgrow span.duebig…` (0,3,1):
    - animal-room-cards.js:7650;
    - reptile-room-card.js:1930;
    - isopod-room-card.js:2287;
    - Corkbark styles.css:51 and :83.
- **cards/shared.js doesn't override them anywhere.** Its rules that match the due span are:
  - `.neg` (0,1,0) at shared.js:2110, which loses to the card's rule;
  - the page settings' `.sect` / `button.primary` accent, which doesn't match the due span at all.
  - `FIT_RULES` and the shared `.kv span:last-child` (shared.js:2051) set no colour, size or weight on it.
- **One override: the Siphon app's own layout CSS (cards/applayout.js) mutes the plain due line.** This is finding 2.
- **Not rendered.** Chromium isn't installed, and test3340's rendered part was skipped for the same reason. The resolver doesn't do layout or container sizes, and it treats `:hover` / `:focus` as off.

### New findings, worst first

#### 1. DATA: Siphon's sync drops text schedules, old dates and text amounts that the card reads, then a phone write removes them from Home Assistant too

- **Repro:**
  - `REPO=<checkout> node repro/sip-sync-clean.js` → `out/sip-sync-clean.txt` (11 FAIL);
  - the value-by-value table: `node repro/sip-clean-table.js` → `out/sip-clean-table.txt`.
- **Steps (the real app and the dashboard card on one fake Home Assistant):**
  1. Home Assistant holds a tank with gear Sponge every "2 weeks" and Last "12/01/2026", HOB every "monthly" and Last "Dec 5, 2026", and FX6 every 60 and Last "2026-11-26". The tank's Water Change Every is "every 7 days".
  2. The log has a Water Change dated "12/19/2026", a sale with price "$12.50" and fee "$1.50", and a Water Change of "30%".
  3. The dashboard card shows Sponge "Overdue 12d · Every 14 Days", HOB "Due In 8d · Every 30 Days", Last Water Change Dec 19, and the sale in Money.
  4. A phone signs in and syncs.
  5. On the phone, tap ✓ Cleaned on HOB, add a note to the sale, and sync again.
- **Expected:** the phone reads these values as the card does (`ARC.oldDate`, `oldNum`, `oldDays`), or keeps them as stored. A write from the phone never removes a value it didn't change.
- **Actual:**
  - **After the first sync:**
    - The phone's tank has Sponge and HOB with no Every and no Last ("Never Logged"), and no Water Change Every (no water change reminders).
    - The "12/19/2026" water change isn't on the phone ("Left alone … not a real date"), so the phone's Last Water Change is Dec 10.
    - The sale has no price, and the water change has no %.
    - Home Assistant is unchanged.
  - **After the ✓ Cleaned and the second sync:**
    - Home Assistant's tank has lost Sponge's "2 weeks" and "12/01/2026", HOB's "monthly", and "every 7 days".
    - The sale has lost "$12.50" (it keeps the note).
    - The dashboard now shows Sponge "Never Logged" too.
  - The sync's own message only says "had values Siphon can't use (negative or odd numbers, long names); they were fixed on this phone".
- **What the cleaner does with each shape** (`out/sip-clean-table.txt`):
  - dropped: gear every "2 weeks" / "monthly" / "30 days"; gear last in any shape but YYYY-MM-DD; wcDays / feedDays "weekly" / "2 days"; Started as a number; pct "30%"; price "$12.50" / "1,250.00" / "12.5 each"; count "5 fish";
  - left alone (never copied to the phone): a log entry dated "12/19/2026", "Dec 19, 2026" or "2026-12-19T09:00:00".
  - The card reads every one of these.
- **Where:**
  - `app/www/store.js:172-176` (`days`: `Number()` or delete);
  - `:185-193` (price / pct / count: `Number()` or delete);
  - `:210-212` (gear `last` deleted unless `validDate`, `days(g, "every")`, `text(d, "started")`, `days(d, "wcDays")` / `feedDays`);
  - `:221` (`cleanItem`: a log entry with another date shape is "bad");
  - called for every Home Assistant record by `app/www/sync.js:24` and `:621`.
- **The card's readers for the same fields:**
  - `cards/animal-room-cards.js:187` (`oldDays`);
  - `:329` (`cleanLog`: count / pct / price / fee / days / amount through `oldNum`);
  - `ARC.oldDate` (cards/shared.js).
- **Read in code, not run:** Siphon's Restore runs the same `cleanRecord` (`store.js:150-152`).
- **Corkbark and Leaflitter aren't affected:** their syncs pass `clean: null` (`apps/reptile/www/link.js:1039`, `:1054`).

#### 2. POLISH: in the Siphon app, a plain due line (no urgency) is the muted label colour, not the text colour
- **Repro:** `REPO=<checkout> node repro/css-cascade.js`, section "Siphon app" (4 FAIL: "Due In 36d" and the no-schedule "Checked Yesterday", phone and desktop).
- **Expected:** as on the dashboard and in AGENTS.md rule 10: "Due In 34d" plain in the text colour; test3340 says "the plain due line has the text color, not muted".
- **Actual:** colour `#a3bbc1` (`--a-mu`, the label grey).
  - The app's style is `${STYLE}${THEME}${APP.CSS}…` (`cards/animal-room-cards.js:6232`). So applayout's `.muted, .tsub, .kv span:first-child, .msub { color: var(--a-mu) }` (`cards/applayout.js:143`, specificity 0,2,1) comes after the card's `.kv span.duebig { color: inherit }` (`cards/animal-room-cards.js:7650`, also 0,2,1) and wins on order.
  - Red and amber still win (0,3,1), and the size and weight are right (16.4px, 700).
  - The Siphon app's Room Equipment rows are fine (`.rgrow`).
- **Gap in the test:** test3340 reads only each card file's CSS, not applayout.js, so it passes.

#### 3. POLISH: Corkbark, a care or gear row moved onto a Maintenance Day doesn't say "(Maintenance Day)"
- **Repro:** `REPO=<checkout> node repro/maint-duefirst.js` → `out/maint-duefirst.txt`.
- **Steps:** Maintenance Days Mon / Closest, and a 10-day Fresh Water job.
- **Actual:**
  - Corkbark says "Due In 7d" (the card, without Maintenance Days, says "Due In 6d").
  - Leaflitter, on the same rule, says "Due In 4d (Maintenance Day)".
- **The rule:** AGENTS.md rule 10: "Maintenance Days add ' (Maintenance Day)'".
- **Where:**
  - the model knows (`moved` at `apps/reptile/www/rmodel.js:429` and `:476`);
  - `dueLine` doesn't use it (`apps/reptile/www/rapp.js:250`);
  - Leaflitter: `cards/isopod-room-card.js:130` (`dueWordM`).

#### 4. POLISH (left from R7 finding 6): Corkbark app and Reptiles card word the same row differently in three places
- **Repro:** `out/cork-duefirst.txt` (1 row) and `out/cork-duefirst-r8shapes.txt`.
- **The gear verb:**
  - The app always says "Replaced" (`apps/reptile/www/rapp.js:249` comment, `:640`).
  - The card uses the gear kind's verb: "Bulb Changed" for a UVB, "Done" for other (`cards/reptile-room-card.js:26`, `:909`).
  - So the same UVB is "Replaced 184d Ago" in the app and "Bulb Changed 184d Ago" on the card, and a hide is "Replaced 6d Ago" against "Done 6d Ago".
- **Today:** Corkbark's Today rows still say "Fresh Water: 17 Days Late" and "UVB Tube: Replace (4 Days Late)" (`apps/reptile/www/rmodel.js:530`, `:534`), while the row above says "Overdue 17d". AGENTS.md rule 10's "never 'Days Late'" is written for the Due First rows, so this may be out of its scope.
- **Care names:** the same care has different names:
  - "Fresh Water" / "Water Change";
  - "Substrate Change" / "Full Substrate Change";
  - "Calcium / Vitamins" / "Calcium / Vitamin Dusting".
  - Where: `apps/reptile/www/rmodel.js:113` vs `cards/reptile-room-card.js:24`.

### Different on purpose (not counted)
- **Maintenance Days and Your Own Care Items:** phone only; the Reptiles and Isopods cards ignore them. This includes the owner's accepted 10-day job running every 7 days.
- **"10-14":** Corkbark reads it as 10 ("the shorter"), while Siphon and Leaflitter read no schedule. Each is documented (AGENTS.md "Corkbark R7" and "Leaflitter R7"), and they are different apps (`out/sched-text.txt`).
- **The Reptiles card's `tgt`:** it stays unset when the card reads Day Temps text as targets.

### Clean
- Corkbark and the card read every R7 schedule text the same: care, gear, Feeds Every, accents, and the 3,650-day cap.
- Leaflitter's tile, Tend All, popup, Today, reminders and Pet Sitter Sheet give one answer on every row, also on all five old phones' data.
- Siphon's tank page and Today agree.
- The Due First colours and size win the cascade in all three dashboard cards, the Leaflitter app and the Corkbark app, and no shared style overrides them.

## Not checked, and why
- **No real WebView, layout or canvas:** Playwright and Chromium aren't installed. Colours and size come from my own cascade resolver (`repro/cascade-lib.js`), not from a browser, because jsdom's getComputedStyle ignores specificity. The resolver doesn't do layout or real container sizes: container queries ran both ways, and none changed a due line. It treats `:hover` / `:focus` as off.
- **Siphon supplies with 9061e60 / 9839512** as the older phone: the harness can't reach Supplies in the new layout.
- **Home Assistant's own scripts and automations** aren't in the repo, and neither is the live data that holds text shapes. So I can't say how many of the owner's records have the shapes finding 1 drops.
- **Real store upgrades:** the old releases were booted from their commits.

## Files
- **Repros:** `/root/w/r8U/repro/`. Run any of them as `REPO=<checkout> node /root/w/r8U/repro/<file>.js`. Old-build repros also take `OLD=<old checkout>`.
- **Runners:**
  - `sh repro/run-all.sh`: the R6 set, adds and removes the old worktrees;
  - `run-r6.sh`: 9061e60;
  - `run-r7old.sh`: 9839512, new;
  - `run-r7.sh`: the Due First / two-reader checks;
  - `run-r8.sh`: new; the cascade, the sync-cleaner checks, and Corkbark on the R7 schedule texts.
- **New in R8:** `cascade-lib.js`, `css-cascade.js`, `sip-sync-clean.js`, `sip-clean-table.js`, `data/cork-r8-shapes.js`, `run-r7old.sh`, `run-r8.sh`.
- **Outputs:** `/root/w/r8U/out/`. Every file is under 1 MB, and the folder is about 1.3 MB in all.

Release blockers: none
