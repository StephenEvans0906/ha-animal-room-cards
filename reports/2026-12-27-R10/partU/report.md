Report for R10 part U
Commit tested: 594b96e

Part U covers three things:

1. Re-running every R9 part U repro and saying, for each finding, fixed / still broken / changed on purpose. The repros cover:
   - first-release, previous-release and two-phone upgrades;
   - app-versus-card readers;
   - Due First agreement and the CSS cascade;
   - the R9 gear repros and the c8 confirm repro.
2. With the R9 fixes in, checking four things:
   - data from each app's first release and from the previous release (558c103, new here) still opens, upgrades and syncs with nothing lost;
   - no-change saves on carried-over records write nothing;
   - a gear rename or swap made on the Reptiles card syncs into Corkbark with nothing lost (new repro).
3. Hunting the "two readers for one value" class again across the three apps and the dashboard cards, including the Due First status and colours of the same records.

**How it ran:**
- Everything ran on the detached checkout of 594b96e (`/root/w/r10wU`), which was left clean.
- The old builds were extra worktrees under this folder: e2ac8b8, 096de95, 3541799, b728435, a56859d, 8546da2, 9061e60, 9839512, e743c5c and **558c103 (new)**. All were removed at the end.
- The machine was shared, so the whole run took about 21 minutes (`out/runlog.txt`).

## Release blockers

None from this part.

- **The R10 card blocker is fixed.** A Reptiles card gear rename now changes only the name:
  - the ✓ logged since Last is kept;
  - kind, note, brand and id are kept;
  - swaps and duplicates are handled as Corkbark handles them.
- **It syncs into Corkbark with nothing lost.** I checked this on main and on the two previous Corkbark builds (section 2).
- **Every R9 part U finding but one is fixed.** The one left is a POLISH care-name difference.

## 1. R9 part U findings, re-run

`repro/run-r10.sh` runs everything in order:
- every earlier runner: `run-all`, `run-r6`, `run-r7old`, `run-r8old`, the new `run-r9old` (558c103 as OLD), `run-r7` and `run-r8`;
- then the R9 additions: the r9 shapes, `cards-nochange` per build, `cork-gear-old`, `cork-gear-text`, `cork-card-rename-last`, `cork-card-newgear` and `c8/confirm/r8-gearblank.js`.

Every step exited 0. Apart from paths, ids and new rows for old-r9, the FAIL lines are the same set as R9's: the harness limits and old-build code listed below. The one exception is `cork-gear-old`, covered under finding 1.

| R9 part U finding | Now | Evidence |
|---|---|---|
| 1. DATA: the Reptiles card's rename in place dropped the ✓ logged since the stored Last ("Due In 24d" → "Overdue 20d") | **Fixed** | `out/cork-card-rename-last.txt`, in the card (stand-in scripts and `use_logic`) and in Corkbark:<br>• it stores `{"name":"Thermostat Probe","kind":"heat","every":30,"last":"2026-12-15","note":"Herpstat"}`;<br>• the row stays "Due In 24d · Replaced 6d Ago".<br>`out/cork-gear-old.txt`: the card's Heat Mat → Heat Pad rename now takes its Dec 12 ✓ as Last, as Corkbark does, on every old build's data.<br>**Repro change:** that check expected the name alone to change. I let it also accept `last → "2026-12-12"`, the R9 rule (AGENTS.md "Corkbark R9"). Its remaining FAILs are the old-build lines below.<br>**Still there, CONFUSING and minor:** the card's Edit Last box still shows the stored 2026-11-01 while the row says "Replaced 6d Ago" (cards/reptile-room-card.js:33 `rGearShown` last = `RR.readDate(g.last)`, drawn at :1620). |
| 2. BROKEN: renaming a piece whose Every is text ("2 weeks", "monthly", "6 months", "10-14", "every 3 weeks") was refused | **Fixed** | `out/cork-gear-text.txt`: Corkbark, the card and the card's script copy each save "✅ Saved Gus". The only change is `name`; the Every and Last are kept as stored. |
| 3. CONFUSING: a card rename turned a no-kind piece into Other ("Replaced" → "Done") | **Fixed** | `out/cork-gear-old.txt`: "card … rename Cork Hide → Cork Hide XL changes only its name" is ok on all 6 builds' data (R9: FAIL). The Kind select now shows "Not Set". |
| 4. CONFUSING: a new card gear piece with Last blank never came due | **Fixed** | `out/cork-card-newgear.txt`: the card stores `last: "2026-12-21"` and shows "Due In 30d", as Corkbark does. The "Done Today" wording comes from the repro picking Kind Other; the default is now Not Set, which is no kind, as in Corkbark. |
| 5. POLISH: the same care has different names in Corkbark and on the card | **Partly fixed** | "Water Change" now matches.<br>Still different:<br>• "Substrate Change" / "Full Substrate Change";<br>• "Calcium / Vitamins" / "Calcium / Vitamin Dusting".<br>Where: apps/reptile/www/rmodel.js:124 vs cards/reptile-room-card.js:24. |
| 6. POLISH: the card hid gear past three without saying so | **Fixed** | `out/card-gear-sync.txt`: the card shows "1 more gear piece is saved but not shown here." on the page and in Edit (cards/reptile-room-card.js:35 `rGearMore`, :931). |

The carried-forward cases are unchanged from R9:

| Earlier case | Now |
|---|---|
| D9 #1: an older phone's sync wipes main's change when main syncs first | **Still broken with 1.0.8, 3541799 and 8546da2**, in those builds' own sync engines (`out/sip-twophones-old-sp.txt`, `out/leaf-twophones-old-room.txt`, `-old-27.txt`: the same "B" FAILs).<br>**Clean with 9061e60, e743c5c and 558c103** (`out/*-twophones-old-r9.txt`: Siphon 27, Corkbark 22, Leaflitter 17 ok, no "B" FAIL). |
| D9 #2 class: Corkbark 3541799 / 8546da2's Edit Animal "no change" rewrites the animal and drops gear kind and note | **Still there** (old-build code). `out/cork-gear-old.txt`: old-room / old-27 "Home Assistant still holds main's gear …" FAIL; Last and Every survive. 9061e60 and later are clean. |
| D9 #3: an older Leaflitter mixed lines | **Still fixed**: main and every build from 9061e60 refuse it. |
| D9 #4 (Siphon 1.0.8 Room Equipment as Supplies) and #5 (b728435 care with no `careSet` is due today) | **As written / by design** (`out/cork-upgrade-old-c0.txt`: the same 2 FAILs). |

**Harness limits, not findings (the same as R9):**
- sip-make.js can't reach Supplies on 9061e60 and later ("the old build did every step" / "made its data").
- Leaflitter's "main names the old phone's line mixing" has nothing to name.
- The Siphon sync-clean rig runs the dashboard on the real date, 5 days from the phone (`out/sip-sync-clean.txt`: 1 FAIL; every Every and Last is kept).
- `cork-two-readers.txt` "8 DIFF rows" is the card's Saturday feeding rule. It was in R6 to R9 and is by design.

## 2. Old data and card renames on 594b96e

| Check | Builds | Result |
|---|---|---|
| Upgrade, first release → main | Siphon e2ac8b8 / 096de95, Corkbark 3541799 / b728435, Leaflitter 3541799 / a56859d | **Clean**, as in R9:<br>• Siphon 53 / 55 ok;<br>• Corkbark 49 / 45 ok (b728435's 2 by-design rows);<br>• Leaflitter 44 / 44 ok. |
| Upgrade, 8546da2 / 9061e60 / 9839512 / e743c5c → main | all three apps | **Clean**: the same counts as R9. |
| **Upgrade, 558c103 → main (new)** | all three apps | **Clean**:<br>• `out/sip-upgrade-old-r9.txt`: 52 ok (the 1 FAIL is the supply harness limit);<br>• `out/cork-upgrade-old-r9.txt`: 49 ok;<br>• `out/leaf-upgrade-old-r9.txt`: 44 ok.<br>Nothing is rewritten on start. Dates, Today and money are the same, the backup restores, and Maintenance Days and line checks work. |
| Two phones taking turns, old phone + main | every build, **558c103 new** | **Clean** with 9061e60 and later (`out/*-twophones-old-r9.txt`). The older builds are D9 #1 above. |
| No-change saves in each app on every old phone's data | 7 builds each, plus the R9 shapes | **Clean**:<br>• Siphon 108 + 36 × 4 ok;<br>• Corkbark 57 + 19 × 4 + 6 ok;<br>• Leaflitter 39 + 13 × 4 ok.<br>Every file is byte for byte the same (`out/nochange-*-old-r9.txt` new). |
| No-change saves in the Reptiles card | Corkbark data from 3541799 to **558c103**, plus the R9 shapes | **Clean**: 14 ok each and 7 on the shapes (`out/cards-nochange-old-r9.txt` new). |
| Due First on old phones' data, app vs card | Corkbark × 7 builds, Leaflitter × 7 builds | **0 DIFF and 0 wording differences** in all 14. |
| Corkbark gear Every 0 / blank and renames on old builds' data | 3541799, 8546da2, 9061e60, 9839512, e743c5c, **558c103** | **Clean on main**, card included (`out/cork-gear-old.txt`).<br>The only FAILs are the D9 #2-class two-phone lines with 3541799 and 8546da2 (old-build code). |

### A gear rename or swap on the Reptiles card syncs into Corkbark with nothing lost (new: `repro/card-gear-sync.js`)

**The setup:**
- One pretend Home Assistant (`test/roomlink-ha.js`) whose lists are the card's data, so the card and a signed-in Corkbark phone share one HA.
- Rex has four gear pieces as the card or chat writes them: kind, note, brand, id, and a hidden fourth piece. Rex also has ✓ entries logged after their stored Last.
- Gus has a piece Corkbark made (no kind) and one with Every "2 weeks" and Last "12/01/2026".

**The edits**, each made on the card, then Sync Now on the phone. Every edit ran with the card's stand-in scripts and again with `use_logic` (the script copy).
1. A rename in place after a ✓.
2. A swap of two names.
3. A rename onto the hidden fourth piece's name.
4. A rename of a no-kind piece.
5. A rename of a text-Every piece.
6. A case-only rename.
7. A ✓ on the phone under the new name.
8. A card rename while the phone, not synced yet, ✓s a care on the same animal.

**Result: 0 FAIL** (`out/card-gear-sync.txt`).

After each sync:
- the phone holds the animal byte for byte as Home Assistant does;
- only the intended fields changed:
  - the rename took the Dec 15 ✓ as Last;
  - the swap moved whole rows, kind, Every, Last, note, brand and id included;
  - the hidden-name rename was refused ("⚠️ Spare Lamp Is Already In The Gear List") and nothing was written;
  - no kind stayed no kind;
  - "2 weeks" stayed;
  - the case-only rename said "No Changes";
- Corkbark and the card show the same gear rows (status, days, verb, colour class);
- Corkbark's Edit Animal saved with no change says "No Changes" and writes nothing;
- the phone's ✓ under the new name reaches the card ("Due In 30d");
- the card's rename and the phone's care ✓ both survive.

**The same run with the previous Corkbark builds as the phone:**
- `PHONE=…558c103`: `out/card-gear-sync-old-r9.txt`, 0 FAIL.
- `PHONE=…e743c5c`: `out/card-gear-sync-old-r8.txt`. The data checks all pass. The only FAILs are e743c5c's own wording: it says "Replaced" for a UVB piece where the card says "Bulb Changed", the R8 verb change it predates.

## 3. Two readers for one value, and the Due First rows

| App | Repro | Result |
|---|---|---|
| Siphon (the app is the card) | `sip-duefirst.js` | **0 DIFF** |
| Corkbark app vs Reptiles card | `cork-duefirst.js` on its own data, the R8 shapes and the R9 shapes | **0 DIFF and 0 wording differences** |
| Leaflitter (popup / tile / Tend All / Today / Pet Sitter Sheet) | `leaf-duefirst.js` on its own data and the R9 shapes | **0 DIFF** |
| CSS cascade (colours and size) | `css-cascade.js` | **0 FAIL**: every dashboard card, the three apps, phone and desktop widths. Corkbark `.tdue` is now 1.2em (19.2px), on purpose (AGENTS.md "Corkbark R9"). The card's new `.kv.care span.duebig { display: block }` (cards/reptile-room-card.js:1966, specificity 0,3,1) sets only `display`, so colour and size still come from `.kv span.duebig` and its `.late` / `.warn` rules. |
| Leaflitter purchase Category in older spellings | new `leaf-cat-readers.js` | **Clean**: "isopods", "ISOPODS", " Isopods " and "Isopod" read as Isopods in `catOf` / `isoCat` and are one Money By Category row ($72 in 5). |
| Corkbark vs card, the same multi-row gear edits | new `gear-rotate.js` | The two apps and the script copy **store the same gear** in all three edits. See finding 1 for what they store in one of them. |

### New findings, worst first

#### 1. DATA: moving gear names round in one save (row 1 gets a new name, row 2 takes row 1's old name) duplicates row 1 and silently drops row 2's piece. Corkbark, the card and the script copy all do it.

- **Repro:** `REPO=<checkout> node repro/gear-rotate.js` → `out/gear-rotate.txt`, "move round".
- **Steps:**
  1. Rex has:
     - Thermostat (heat, every 30, Last Nov 1, note "Herpstat", id g-th, a ✓ on Dec 15);
     - UVB Tube (uvb, every 180, Last Aug 1, brand "Arcadia", id g-uv);
     - Heat Mat.
  2. In Edit Animal (Corkbark), or Edit on the card, type "Probe" in row 1 and "Thermostat" in row 2. Touch nothing else and Save.
- **Expected:** one of these:
  - row 2 is the UVB Tube renamed, keeping its kind, Every, brand and id, as the boxes beside it showed;
  - or the save is refused with a message.

  UVB Tube's schedule should never vanish behind "✅ Saved".
- **Actual:** "✅ Saved Rex" in all three, storing:
  - `{"id":"g-th","name":"Probe","kind":"heat","every":30,"last":"2026-12-15","note":"Herpstat"}`;
  - `{"id":"g-th","name":"Thermostat","kind":"heat","every":30,"last":"2026-11-01","note":"Herpstat"}`;
  - Heat Mat.

  **The result:**
  - The UVB Tube row is gone: kind uvb, Every 180, brand and Last all lost.
  - Its ✓ history no longer matches any piece.
  - The Thermostat is now two pieces with one id.
  - The UVB row stops showing, and nothing says so.
  - The card's sync carries this into Corkbark as written.
- **Where:**
  - apps/reptile/www/rapp.js:1626 and cards/reptile-room-card.js:1709. `old` is the stored row of the typed name, so row 2 takes Thermostat's whole row ("a name typed onto another row's name brings that whole row").
  - The duplicate check only compares names: cards/reptile-room-card.js:1726-1729 on the card, and app/www/reptilelogic.js:214 (`byName`) with its checks at :231 and :237, which Corkbark and the script copy run.
- **Not a blocker:** it needs an unusual edit, and a plain swap (A ↔ B) is handled right (section 2).

#### 2. CONFUSING: on a Pet Sitter trip, Corkbark still shows a job due later in the trip as amber "Due In 1d". Leaflitter and Siphon say "With The Sitter".

- **Repro:** `REPO=<checkout> node repro/cork-trip-later.js` → `out/cork-trip-later.txt`. The Leaflitter control is `repro/leaf-trip-later.js` → `out/leaf-trip-later.txt`.
- **Steps:**
  1. Corkbark: Rex has Water Change every 3, done Dec 19, so it's due Dec 22. It has Thermostat every 30, due Dec 23.
  2. The Pet Sitter Sheet trip is Dec 21 → back Dec 27. Today is Dec 21. Open Rex.
- **Expected:** the rule AGENTS.md:180 gives for Siphon, "the same rule as Leaflitter and Corkbark": a row due now or later in the trip, up to its last night away, says "With The Sitter", not coloured.
- **Actual:**
  - **Corkbark** shows:
    - "Water Change: Due In 1d" [amber];
    - "Thermostat: Due In 2d" [amber];
    - only "Spot Clean" (due today) says "With The Sitter".
  - **Leaflitter**, for its version of the same trip, says "✈️ With The Sitter" for Misting due tomorrow, Protein due in 2 days and Calcium due today.
  - **Siphon** has the same rule as Leaflitter (`sitIn`).
- **Where:**
  - Corkbark: apps/reptile/www/rmodel.js:507 and :513 (`if (!c.isDue) return;`, `if (!g.isDue) return;`: only rows due by today rest with the sitter), drawn at apps/reptile/www/rapp.js:646 and :649.
  - Leaflitter: cards/isopod-room-card.js:146 (`x.next <= away`).
  - Siphon: cards/animal-room-cards.js:37 (`sitIn`).
- **The docs disagree:** AGENTS.md:317 (Corkbark R8) says "a UVB bulb due after today stays 'Due In 17d' on a trip".
- **Why it matters:** an amber "Due In 1d" during a trip asks the keeper to do a job the Pet Sitter Sheet gave the sitter.

#### 3. POLISH: the two care names left from R9 #5

See the R9 table: rmodel.js:124 vs reptile-room-card.js:24.

#### 4. POLISH: Leaflitter's share card counts "Bred Since" only from Mancae Spotted entries dated YYYY-MM-DD

- **Where:** apps/isopod/src/isocharts.js:270, `realDate(x.date)` on the raw entries. Every other screen reads log dates with `careIso` (R9 "one date reader"), and isocharts.js:59 does so too.
- **Effect:** an older Mancae Spotted entry dated "11/02/2026" is skipped, so the share card can say "Bred Since Dec 2026" instead of Nov 2026.
- **Status:** read in the code, not run. The bin's own `mancae` field is the fallback (`careIso(d.mancae)`), so a colony with only that one entry still shows a month.

### Different on purpose (not counted)

- Maintenance Days and Pet Sitter trips are phone only. This includes the owner's accepted 10-day job every 7 days.
- The card's Saturday feeding rule.
- Corkbark reads "10-14" as 10.
- A Leaflitter Purchase like "Orange Dairy Cow" into a Dairy Cow bin is refused.
- The Pet Sitter Sheet's plain task names ("Fresh Water", "Change The Bedding").
- Corkbark `.tdue` at 1.2em against the card's 1.1em.

### Clean

- Leaflitter's Category readers.
- The card's case-only gear rename ("No Changes").
- A rename onto the hidden fourth piece's name is refused in both.
- Corkbark refuses a rename onto another row's name in another case ("⚠️ Heat Mat Is Already In The Gear List", the card too).

## Not checked, and why

- **No real WebView or layout:** Playwright and Chromium aren't installed. Colours and sizes come from my cascade resolver (`repro/cascade-lib.js`), because jsdom's getComputedStyle ignores specificity. It doesn't do layout, it treats `:hover` / `:focus` as off, and container queries ran both ways.
- **Home Assistant's live scripts and data** aren't in the repo. The card's `use_logic` path is the repo's script copy, and the default path is the rig's stand-in scripts.
- **Real store upgrades:** the old builds were booted from their commits, and the old builds' gear kind / note were put on by hand, as the card or chat writes them.
- **Siphon Supplies** with 9061e60 and later as the older phone: the harness can't reach them.
- Finding 4 was read in the code, not run.

## Files

- **Report:** `/root/w/r10U/report.md`.
- **Repros:** `/root/w/r10U/repro/`. Run any of them as `REPO=<checkout> node /root/w/r10U/repro/<file>.js`.
  - Old-build repros take `OLD=<old checkout>`.
  - `cork-gear-old.js` takes `OLDS=a,b`.
  - `card-gear-sync.js` takes `PHONE=<older checkout>`.
  - `REPO=<checkout> sh repro/run-r10.sh` runs everything and removes the old worktrees at the end (`KEEP=1` keeps them).
- **New in R10:**
  - `run-r9old.sh`, `run-r10.sh`;
  - `card-gear-sync.js`, `gear-rotate.js`, `cork-trip-later.js`, `leaf-trip-later.js`, `leaf-cat-readers.js`.
- **Repro changes:**
  - the default REPO is `/root/w/r10wU`;
  - `old-r9` (558c103) is added to the default build lists;
  - `cork-gear-old.js` accepts the R9 ✓-as-Last rule on the card's rename.

  No button or message had changed.
- **Outputs:** `/root/w/r10U/out/` (`runlog.txt` is the whole run). Every file is under 1 MB, about 2.1 MB in all.

Release blockers: none

Closed test (upgrade and sync side only):
- Closed test: GO for Corkbark. Data from every earlier build (3541799 to 558c103) opens, upgrades and syncs with nothing lost, and no-change saves write nothing. Gear renames and swaps made on the Reptiles card now change only the name and sync into Corkbark byte for byte, on main and with the 558c103 phone. What's left:
  - finding 1, an unusual multi-row rename, not ordinary use;
  - finding 2, a wording difference on trips;
  - things I couldn't run: a real WebView and real store upgrades.
- Closed test: GO for Leaflitter. Upgrades from every earlier build, two-phone syncs with 9061e60 and later, and no-change saves are clean. Due First agrees in all five places on every old build's data. What's left is old builds' own sync code (D9 #1, 3541799 / 8546da2, which testers never had on Play) and the same things I couldn't run.
