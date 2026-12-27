Report for D9 part U
Commit tested: 57c100f

Part U is D9 steps 4 and 5, in all three apps:

- **Step 4:** install the first release, make data in it, then upgrade to `main`.
- **Step 5:** one phone on the first release and one on `main`, syncing the same Home Assistant lists.

Steps 1-3 (every field and junk input, old Home Assistant shapes, saving old records) belong to the other parts.

## Release blockers

None from this part. Both data findings below come from code in older builds that `main` has already fixed and can't reach. They only affect the owner's own test phones:

- The owner-only sync can't be turned on in a Play build. On e2ac8b8, `app/www/app.js:1780` is `if (playBuild && !owner) return;`, and main has the same check at `app/www/app.js:2023`.
- iPhone builds have no link.
- Corkbark and Leaflitter store builds leave out `link.js`.

## Which builds I used, and why

| App | Build used | Why |
|---|---|---|
| Siphon, Google Play | **e2ac8b8**: 1.0.8, versionCode 8, Dec 24 | `docs/launch/releases.json` and the release log in `docs/launch/RELEASES.md:48` name it as the first and only Play build ("First closed-test build"). The versionCode is the play workflow's run number. No earlier Play upload is recorded anywhere (store/, docs/launch/, release notes, commit messages). |
| Siphon, App Store | **096de95**: 1.0, build 5010, Dec 24 | `releases.json` (released Dec 26) and `docs/launch/ios-setup.md:141`. I booted it as an iPhone (Capacitor `getPlatform()` = "ios", so its `ios.js` turns on) and booted main the same way. |
| Corkbark and Leaflitter | **3541799**: Dec 25 02:18 | **Neither app has been in a store.** `releases.json` has `play: null, ios: null` for both, and the release log lists only Siphon. 3541799 is the first commit on main with the store build workflow (`roomapps-play.yml`, merge of claude/roomapps-play). That makes it the build the first store upload would have come from. It is also the first build with the owner-only sync, so I used it for step 5. |
| Corkbark, oldest screens | **b728435**: Dec 24 | The first commit with Corkbark's screens: the oldest data a tester could have. |
| Leaflitter, oldest | **a56859d**: Dec 24 | "Isopod app: first version". |
| Control (step 5 only) | **8546da2**: Siphon 194, Corkbark 27, Leaflitter 29 | The "previous release" in `docs/duet-campaign3.md:60`. These are the builds the owner most likely has on his own phones. |

Each build was checked out with `git worktree add --detach` under `/root/w/d9U/old-*`, with main's `node_modules` linked. All six worktrees were removed at the end, and WT is clean. `repro/run-all.sh` adds them again and removes them afterwards.

## How it was tested

- **Siphon.** The real phone app shell runs in jsdom. Its script list comes from each build's own `index.html`, using Z4/D1's harness, copied as `repro/lib.js`. That harness has:
  - a fake IndexedDB for photos;
  - a settable clock;
  - fake Capacitor plugins.
- **Siphon data.** The old build makes its data through its own buttons and forms (`repro/sip-make.js`):
  - five tanks: a 75 gal with no dimensions, a 40 Breeder with 36×18×16 in, "20 Long Shrimp", a 12 gal, and a 10 gal quarantine;
  - livestock, gear, a dose, and feed / test / water-change schedules;
  - ten days of feeds, water changes, a test, a filter clean, a dose, a loss, a birth, a sale with a buyer, and a purchase;
  - a supply, an Edit Tank count change, a tank photo, and its own Full Backup.
- **Siphon upgrade.** Main then opens the same phone: its files, the WebView localStorage and the photo store.
- **Siphon sync.** Each sync is the app's own 🔄 Sync Now, plus the Sync button when it shows a plan, against one Home Assistant held in memory. The old phone is the owner's build: `owner.json` is unlocked.
- **Corkbark.** `apps/reptile/www` is booted without running `configure.js` (`repro/cork-lib.js`).
  - The data is made through the old build's own sheets: Add Animal with care, gear and targets; freezer; quick feeds; Care Done; weight; shed; purchase; sale.
  - For step 5, each phone puts its own `link.js` together from that checkout's own parts, as `configure.js` does.
  - Each phone signs in the real way (7 taps on the build line, sign-in, the first sync's plan) to main's `test/roomlink-ha.js`. Later syncs are the link's own Sync Now.
- **Leaflitter.** Each build is booted with its own `test/iso-boot.js`.
  - The data is made with 🌱 Species, the quick care buttons, Split, Supplies and Edit Bin; a sale uses the card's own log script.
  - The sync is each build's own link (`isolink.js` and friends) through the same sign-in flow.
- **Not checked:** Playwright and Chromium aren't installed, so there is no real WebView, layout or canvas. Native plugins, notifications and Home Assistant are stand-ins. "Draws" means the screen's text has no `undefined`, `NaN` or `[object …]` and no page error was raised; it says nothing about how the screen looks.

## Findings, worst first

### 1. DATA (not a blocker): an older phone's sync wipes main's changes to the same record (Siphon 1.0.8 / 194, Leaflitter 3541799 / 29)
- **Repros:** part B of each two-phone repro. Output is in `out/sip-twophones-old-sp.txt`, `out/sip-twophones-old-27.txt`, `out/leaf-twophones-old-room.txt` and `out/leaf-twophones-old-27.txt`.
  - `REPO=<main> OLD=<old Siphon checkout> node repro/sip-twophones.js`
  - `REPO=<main> OLD=<old checkout> node repro/leaf-twophones.js`
- **Steps (Siphon):**
  1. Both phones are in sync.
  2. On main: close the Quarantine 10 Health case as Recovered, and tap ✓ Replaced on the RO/DI Cartridges (Room Equipment).
  3. A minute later, before syncing, on the old phone: Edit Entry on the same Health case (add a note), and Supplies → RO/DI Cartridges → Qty 3.
  4. Main syncs, then the old phone, then both again.
- **Steps (Leaflitter):**
  1. On main: Edit Bin → Zebra → Line A, F1.
  2. On the old phone, a minute later: Zebra's quick care button.
  3. Main syncs first, then the old phone.
- **Expected:** each phone's change is kept.
- **Actual (Siphon):**
  - The case is open again: `outcome` and `closed` are gone, and only the old phone's note is left.
  - The cartridges are back to `last: 2026-06-20` with `done: []`.
  - This is on both phones and in Home Assistant.
- **Actual (Leaflitter):** Zebra's `line` and `gen` are gone on both phones and in Home Assistant.
- **The other order is fine:** when the old phone syncs first, both changes are kept.
- **Control:** with main on both phones (`OLD=<main>`), every change is kept (`out/*-twophones-control-main.txt`).
- **Cause:** the older sync engine keeps the newer record whole when both sides changed it:
  - `app/www/sync.js:450` at e2ac8b8;
  - `app/www/sync.js:466` at 3541799;
  - and the same in 8546da2.
- **What main does instead:** main joins field by field. For Siphon that is `mergeRecFields` (`app/www/sync.js:249`, `:511`), added in b23c3c9. For Leaflitter that is `mergeFields` (`apps/shared/roomlink.js:56`), added in 2e8f31c. But the older phone has the last word.
- **What can be done:** main can't fix this. Stephen should update every phone that syncs to a build at or after b23c3c9 (Siphon) or 2e8f31c (Leaflitter) before he uses it next to a main phone. The Play / App Store 1.0 users can't sync, so they aren't affected.
- **Corkbark:** I didn't run the concurrent case. Its sync keeps the newer record whole on main too (`apps/shared/roomlink.js:41`, `mergeTanks: null`, no `mergeFields`), so for Corkbark this isn't an old-versus-new difference.

### 2. DATA (old build, already fixed in main): Corkbark 3541799's Edit Animal wipes Prey, and the sync carries that to main
- **Repro:** `REPO=<main> OLD=<3541799 checkout> node repro/cork-twophones.js` (`out/cork-twophones-old-room.txt`).
- **Steps:**
  1. On the 3541799 phone, open Kyle, Snakey or Loki.
  2. Tap ✏️ (Edit Animal), then Save with no change.
  3. Sync, then sync main.
- **Expected:** Prey stays "Dubia Roaches" / "Small Mice".
- **Actual:**
  - Kyle and Snakey (no weight logged) are saved with `prey: ""`.
  - Loki (a weight logged) is saved with `prey: "[object Object]"`.
  - After the syncs main has the same values. Main shows the box blank and doesn't print "[object Object]".
  - The typed Prey is gone, so a feed logged on main afterwards has no prey (`prey undefined`).
- **This happens with no main phone at all:** it is that build on its own data.
- **Cause:** in that build `apps/reptile/www/rmodel.js:254` spreads the computed prey-size object (`prey`) over the animal's `prey` text. Edit Animal then fills the box from it (`rapp.js:451`, `v("prey")`).
- **Fix:** 9442b27 ("the computed prey size no longer overwrites the keeper's Prey text", Dec 25 01:24) fixed it. That commit isn't in 3541799, because the roomapps-play branch was cut before it. Build 27 (8546da2) is clean (`out/cork-twophones-old-27.txt`).
- **Not a blocker:** Corkbark's first real store upload will come from main.
- **What could still be done:** main could treat a saved `prey` of "[object Object]" as empty when it saves. The text that was lost can't be got back.

### 3. CONFUSING: an older Leaflitter phone has no line checks, and main gives no sign after the sync
- **Repro:** `leaf-twophones.js` part A (`out/leaf-twophones-old-room.txt`).
- **Steps:** on the 3541799 phone, after it has synced main's Line A on Dairy Cow:
  1. Split 3 Rubber Ducky into Dairy Cow #2 (a Dairy Cow bin from a split).
  2. Purchase 4 "Orange Dairy Cow" into Dairy Cow.
  3. Split 3 Dairy Cow into main's Mixed Bin.

  Then sync both phones.
- **Actual:**
  - All three go through on the old phone, as that build has no checks.
  - After the sync, main shows "Dairy Cow" (Line A, count 56, including the 4 Orange) and "Dairy Cow #2" (8, including 3 Rubber Ducky) as ordinary pure bins.
  - Main says nothing.
- **Main itself is right:** on its own, main refuses exactly these steps (finding-free tables below). That includes the owner's rule that "Orange Dairy Cow" or "Cubaris" can't go into a Dairy Cow bin.
- **Possible fix:** a ⚠️ on a bin whose log has an entry from a phone that skipped the checks, or simply "update the other phone first". This is mostly a note for Stephen.

### 4. POLISH: what a Siphon 1.0.8 phone shows of main's new records
These come from old code and can't be changed in main. None of it loses data (`out/sip-twophones-old-sp.txt`, part A).

- **New records look like supplies.** Main's Room Equipment (RO/DI Cartridges) and Shopping List (Filter Floss) records appear in the old phone's Supplies list as ordinary supplies. Their Qty can be edited there.
  - The edit adds `qty` to the record.
  - Main keeps every Room Equipment and Shopping List field, and still shows them correctly: as Room Equipment and on the Shopping List, not in Supplies.
- **Raw words in Home Assistant's summaries.** The old Edit Entry on a Top Off or Health entry rewrites the item's summary to "2026-12-20 · Community 75 · topoff" or "… · health · Otocinclus". The cause is `title(ev)` for a type it doesn't know (`app/www/fishlogic.js:206` at e2ac8b8). Main ignores summaries, but Home Assistant's own to-do list shows the raw word.
- **Top Offs:** the old phone doesn't count main's Top Offs as water changes. That is correct.

### 5. POLISH: Corkbark data from b728435 (Dec 24, before c53d0b8) shows every never-logged care item as due today
- **Repro:** `REPO=<main> OLD=<b728435 checkout> node repro/cork-upgrade.js` (`out/cork-upgrade-old-c0.txt`).
- **Actual:** after the upgrade:
  - Kyle's Substrate Change (every 90 days, added Dec 10) is due today (Dec 20) instead of Mar 10.
  - Snakey's Fresh Water and Spot Clean are due today instead of 7 and 3 days late.
- **Cause:** that one-day build saved no `careSet`. Main counts a care item with no start and nothing logged as due today, by design (`apps/reptile/www/rmodel.js:346`, "never done and no start: due today").
- Nothing is lost. Data from 3541799 and later is unaffected.

## Clean areas (step 4: first release → main, nobody editing anything)

- **Siphon, Play 1.0.8 and iPhone 1.0** (53 checks each, `out/sip-upgrade-play.txt`, `out/sip-upgrade-ios.txt`):
  - main rewrites no record on start and shows no prompt or page error;
  - the same livestock, water change, test, feeding and gear dates, the same Today / widget rows, and Money In $25 / Spent $12.99;
  - the photo is kept, and the old Full Backup restores into main with every record and its photo.
- **Siphon inch Top Off on the carried-over tanks** (each toast as expected):

  | Tank | Buttons | 1 tap gives |
  |---|---|---|
  | Community 75 (standard 48×18) | inch | +1 In → `{in:1, gal:3.7, std:"75"}` |
  | Planted 40 Breeder (its own 36×18) | inch | +½ In → 1.4 gal |
  | 20 Long Shrimp (standard 30×12, read from the name) | inch | +2 In → 3.1 gal, std "20 Long" |
  | Quarantine 10 (standard 20×10) | inch | +1 In → 0.9 gal |
  | Nano 12 (no standard size) | gallon | +1 gal |

- **Siphon standard footprints in Edit Tank:** "Assumed Standard 75 Gal: 48 × 18 × 21 In", "… 20 Gal Long: 30 × 12 × 12 In" and "… 10 Gal: 20 × 10 × 12 In" show with the matching placeholders. Save with no changes says "No Changes" and writes nothing assumed.
- **Siphon Maintenance Days (Sat, Closest):**
  - water changes and gear move onto Saturdays;
  - the phone reminders and Today's rows agree;
  - an overdue job stays overdue;
  - Off puts every date back.
- **Corkbark, 3541799 and b728435** (`out/cork-upgrade-*.txt`):
  - nothing rewritten, and `settings.json` untouched;
  - every tab and animal page draws;
  - Edit Animal → Save with no change keeps every field. Main adds only `hatched` and `careOwn`, and for b728435 its defaults.
- **Corkbark Maintenance Days (Sat):**
  - Kyle, fed every 2 days, stays exact.
  - Snakey (14 days) and Loki (10 days) move to Sat Dec 26.
  - Substrate (90 days) and the UVB gear (180 days) move onto Saturdays.
  - Today on Dec 26 lists both animals, and neither is Late on its old due day.
  - Off restores every date.
  - The old backup restores into main unchanged.
- **Leaflitter, 3541799 and a56859d** (`out/leaf-upgrade-*.txt`):
  - nothing rewritten, with the same bins, counts and 14-day care days;
  - the old `count: "40"` text and `added: "Dec 10, 2026"` are read correctly (120 Isopods total);
  - every tab draws, and Edit Bin → Save with no change says "No Changes".
- **Leaflitter Maintenance Days (Sat):**
  - Dairy Cow, Powder Blue and Rubber Ducky move from Thu Dec 17 to Sat Dec 19;
  - the reminder plan follows;
  - Off restores.
- **Leaflitter line checks on the carried-over bins:**
  - "Orange Dairy Cow", "Cubaris" and "Rubber Ducky" are each refused into Dairy Cow ("⚠️ Lines Stay Separate: … Pick ➕ New Bin Under Bin").
  - "Dairy Cow" goes in.
  - A split from Dairy Cow into Rubber Ducky is refused; one into Dairy Cow #2 goes through.
- **Leaflitter Mixed Bin on a carried-over bin:**
  - Powder Blue → Mixed, renamed Cleanup Crew: "Mixed Bin On · Renamed From Powder Blue · 2 Log Entries Moved".
  - Rubber Ducky goes into it.
  - Its animals are refused into Dairy Cow, and Dairy Cow goes into it.
  - The old backup restores into main unchanged.
- **Step 5, one after the other** (part A; no editing at the same time):
  - **Siphon:** every new field of main's survives the 1.0.8 phone's Edit Tank saves, its Edit Entry on the Top Off and Health entries, its Qty edits, and its logs. That covers Top Off `in` / `gal` / `std`, Top Off Every, trips, Automatic Doses, Seasons, Cycling, the test time, the Loss cause, the Health case, Room Equipment and Shopping List. Both phones end identical.
  - **Corkbark (3541799 and 27):** main's own care item (Outdoor Time every 3), checkup, For Sale, UVB bulb, brumation, Keep Exact Date, dust, fecal and shipping all survive the old phone's Edit Animal. The old form drops `own_outdoor_time` from `care`, but main still schedules it from `careOwn.every` (Outdoor Time every 3, due Dec 23). That is the D1 fix, confirmed.
  - **Leaflitter (3541799 and 29):** Line / Gen / Selected For / Line From, Mixed Bin, Keep Exact Date, the food and the shipping / DOA all survive the old phone's care, Edit Bin and splits. Both phones end identical.

## Tables: what the first release stored → what main does with it

These carried-over fields stand in for D9's "junk tried" column in my part. The person's own typing comes from the first release's own forms.

**Siphon (Play 1.0.8 e2ac8b8; iPhone 1.0 096de95 the same)**

| Field (as the first release stored it) | Type | Old shape tried | Result in main | Pass/fail |
|---|---|---|---|---|
| tank `size` / `volume` / `volumeUnit` | text / number / "gal" | "75 gal", 75, gal; no dims | assumed 48×18 footprint, inch Top Off, placeholders; nothing written | pass |
| `dimL/dimW/dimH`, `dimUnit` | number, "in" | 36/18/16 in | inch Top Off from the tank's own size | pass |
| tank name with "20 Long" | text | "20 Long Shrimp", volume 20 | 20 Long footprint (30×12) | pass |
| `volume` with no standard size | number | 12 | gallon buttons | pass |
| `quarantine`, `qDays` | bool / number | true, 21 | kept; 10 gal footprint | pass |
| `wcDays` / `testDays` / `feedDays` | number | 7 / 14 / 1 | same dates; Maintenance Days move them; Off restores | pass |
| `equipmentList[{name, every}]` | array | Canister 30, Sponge 14 | same dates; moved onto Saturdays | pass |
| `doses[{what, amount}]` | array | Easy Green 2 | kept | pass |
| `livestock[{name, count, base}]` | array | 6 rows | same counts | pass |
| log feed/wc `pct`/test `p_ph p_no3`/dose `amount`/loss/birth/sale `price buyer`/expense | mixed | 30 entries | same; Money In $25 / Spent $12.99 | pass |
| supply `qty`/`low` | number | 1 / 1 | kept | pass |
| tank photo | IndexedDB | 1 | kept; in the backup | pass |
| Full Backup file | JSON | 1.0.8's own | restores everything with its photo | pass |
| (step 5) main's new fields under the old phone's ordinary edits | various | Edit Tank, Edit Entry, Qty | kept | pass |
| (step 5) the same record changed on both phones, main syncs first | log / supply | case Recovered + note; ✓ Replaced + Qty | main's change gone | **fail** (old engine, finding 1) |

**Corkbark (3541799; b728435 where it differs)**

| Field | Type | Old shape tried | Result in main | Pass/fail |
|---|---|---|---|---|
| `feedDays`, `feedMode`, `prey`, `enclosure` | number / text | 2 / 14 / 10; "48x24x48 screen" | same next feeds; Maintenance Days move the 10- and 14-day ones | pass |
| `care{k: days}` + `careSet` | object | mist 1, substrate 90, water 3, spot 7 | same due dates; moved onto Saturdays | pass |
| `care` with **no** `careSet` (b728435) | object | same | never-logged items due today | POLISH (finding 5) |
| `gear[{name, every}]` | array | UVB Bulb 180 | same Replace By; Saturday | pass |
| log feed / care / weight `grams` / shed `quality` / purchase / sale `buyer` | mixed | 13 entries | same; every screen draws | pass |
| backup file | JSON | old `exportBackup` | restores unchanged | pass |
| (step 5) main's careOwn / checkup / forSale / bulbs / brum / keepExact / dust / fecal / ship under the old Edit Animal | various | Edit Animal ×3 | kept (own item via `careOwn.every`) | pass |
| (step 5) `prey` after 3541799's Edit Animal | text | "Small Mice" | "" / "[object Object]" | **fail** (old build, finding 2; fine with build 27) |

**Leaflitter (3541799; a56859d the same)**

| Field | Type | Old shape tried | Result in main | Pass/fail |
|---|---|---|---|---|
| bin `count` | number **or text** | 50, "40" | read as numbers (total 120) | pass |
| bin `added` | text date | "Dec 10, 2026" | read; care days the same | pass |
| `last_care`, `protein` | ISO date | 2026-12-10 | same 14-day care days; Maintenance Days move them | pass |
| `guide`, `tgt`, `care` (3541799) | text / object | from the guide | kept; line checks use them | pass |
| no guide (a56859d) | — | names only | line checks still refuse other names | pass |
| log `qty` | text | "60" | read | pass |
| split `pair` / `note` | text | "To Dairy Cow #2" | kept | pass |
| Edit Bin → Mixed on an old bin | bool | Powder Blue → Cleanup Crew | Mixed rules work | pass |
| backup file | JSON | old `backupFile()` | restores unchanged | pass |
| (step 5) main's line / gen / selFor / lineFrom / mixed / maintExact / food / ship / doa under the old phone's edits | various | care, Edit Bin, splits | kept | pass |
| (step 5) the same bin changed on both phones, main syncs first | bin | Line A + old care | Line gone | **fail** (old engine, finding 1) |
| (step 5) old phone splits another species into a lined bin | — | Rubber Ducky → Dairy Cow #2 | main shows it as pure | CONFUSING (finding 3) |

## Files

Repros are in `/root/w/d9U/repro/`. Each runs as `REPO=<checkout> OLD=<old checkout> node /root/w/d9U/repro/<file>.js`, or use `REPO=<checkout> sh /root/w/d9U/repro/run-all.sh` to run them all.

- `sip-upgrade.js` (add `IOS=1` for the iPhone build), `cork-upgrade.js`, `leaf-upgrade.js`;
- `sip-twophones.js`, `cork-twophones.js`, `leaf-twophones.js`;
- the helpers `lib.js`, `sip-make.js`, `cork-lib.js`.

Outputs are in `/root/w/d9U/out/`: the `*.txt` results, the `*.log` full logs, and the `state-*.json` old phones. Every file is under 1 MB.

Release blockers: none
