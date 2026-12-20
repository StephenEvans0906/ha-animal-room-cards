Report for ZR part C
Commit tested: 3d9f91f

Scope (part C):
- Every BLOCKER, DATA and BROKEN finding in Z6 and Z7.
- Z5's BROKEN findings 1-3 (c5404d9 says it fixed "safe keys, nested-record skip, long-text caps").
- Z7 re-timed: Search per keystroke at 5/1,000, 20/5,000, 50/20,000 and 200/50,000; saves and sync at 50,000; app start.
- ZR item 4 tried once: importing a backup with more tanks than the free limit, in a free Play build.

How it was run:
- Worktree `/root/w/zrwC` (3d9f91f). The Z5/Z6/Z7 repros were copied to `OUT/repro/z5`, `z6` and `z7`.
- My changes to the copies:
  - output goes to `OUT/out/`;
  - the default REPO is `/root/w/zrwC`;
  - `z6/lib.js` `h.tanks()` no longer throws on an unreadable tank record. It crashed `z6-probes.js` once the damaged-record check got far enough to call it.
- New scripts:
  - `OUT/repro/zr-free-import.js` (item 4);
  - `OUT/repro/zr-constructor-id.js` (Z5 #1 leftover);
  - `OUT/repro/z7/search-time.js` (Search at 4 sizes);
  - `OUT/repro/z7/search-fresh.js` (the cached Search index sees later changes).
- Run any of them with `REPO=<checkout> NODE_PATH=<checkout>/node_modules node /root/w/zrC/repro/<path>.js` from any folder. The Z7 scripts restart themselves with `--expose-gc`.
- **Machine load: much higher than Z7's.** Other helpers' fuzzers kept 2 to 3 of the 4 cores busy. The load average was 3 to 5.7 during my timings; Z7's was 0.3 to 1.2.
  - So for saves, sync and start I also timed the old commit 6c8ebce under the same load (`/tmp/zrC-base`, extracted with `git archive`; outputs `out/base-*.txt`), for a fair comparison.
  - Mid-phone factor ×4, as Z7 used. 3 runs, median.
  - jsdom has no layout or paint; Z7's split of app JS vs jsdom DOM (`breakdown.js`) is used where it matters.
- `test/test95.js` and `test/test96.js` in WT pass (`out/test95.txt`, `out/test96.txt`).

## Release blockers

None. Z7's blocker (Search froze on every keystroke) is fixed.

## Status of the findings I own

| Finding | Status |
|---|---|
| Z7 #1 BLOCKER: Search re-parses every tank per log entry, on every keystroke | **FIXED.** 20/5,000: 1.3 s → 15-35 ms a keystroke. The first keystroke after a change is still ≈1.4 s ×4 at 200/50,000 (new finding 2). |
| Z7 #2 BROKEN: every save re-hashes and rewrites the whole log | **STILL BROKEN** (unchanged vs 6c8ebce under the same load) |
| Z7 #3 BROKEN: every sync downloads all lists and spends seconds of CPU | **STILL BROKEN** (unchanged) |
| Z7 #4 BROKEN: first sync of a big phone sends 50,309 calls one by one, no progress | **STILL BROKEN** (unchanged) |
| Z7 #5 BROKEN: app start 2.1-2.5 s here at 50,000 entries | **STILL BROKEN** (unchanged) |
| Z7 #6 BROKEN: 97 MB Full Backup as one string; import ≈5 s here | **STILL BROKEN** (unchanged) |
| Z7 #7 DATA: `0,250` saved as 250, count `1.000` saved as 1 | **FIXED** |
| Z6 #1 BROKEN: 5-tank limit skipped by import, paste, Replace Everything, Undo Last Import, Restore Automatic Backup and sync | **CHANGED.** All import and restore paths now archive tanks past 5. **Sync from HA still brings in any number: STILL BROKEN for that path** (new finding 1). |
| Z6 #2 BROKEN: sample tanks give 3 extra tanks for good | **FIXED** |
| Z6 #3 BROKEN: unreadable tank record uses a free slot and can't be archived | **FIXED** (no longer counts). Archive on it still says "No tank matches " (new finding 7). |
| Z5 #1 BROKEN: built-in names break Money; `__proto__` pollutes Object.prototype | **FIXED** for Money and pollution. **A tank whose id is `constructor` is still left out of the sync memory, and that now drops an edit** (new finding 3, DATA). |
| Z5 #2 BROKEN: deeply nested HA record stops every sync; backup Check silent | **FIXED** |
| Z5 #3 BROKEN: very long text freezes the app for minutes | **FIXED** |

## Findings, worst first

### 1. BROKEN (Z6 #1, still open for sync): a free phone syncing with a Home Assistant that holds 8 tanks ends up with 9 active tanks
- Repro: `REPO=<checkout> node /root/w/zrC/repro/zr-free-import.js`, part F. It's also in `z6/z6-limit.js` part 7. Output: `out/zr-free-import.txt`, `out/z6-limit.txt`.
- Steps, in a free Play build (`store: "play"`, `proForAll: false`):
  1. The phone has 1 tank.
  2. Home Assistant has 8, for example added on the dashboard, which has no limit.
  3. Sign in, or Sync Now, then OK the plan.
- Expected: at most 5 active. Or the same "archived past the free limit" treatment the import paths now get.
- Actual: `✅ Synced. Home Assistant 1 tank added, 3 log entries added; this phone 8 tanks added, 24 log entries added.` That leaves 9 active tanks: Phone1 and HA1 to HA8.
- After that, Add Tank does open the Pro box.
- Where: `enforceFreeLimit` (`app/www/app.js:227-242`) is called only from `replaceEverything` (`:262`) and Undo Last Import (`:884`). The sync (`runSync` at `app/www/app.js:640`) never calls it.
- Commit 742c040 lists imports, restores and undo only. Sync may have been left out on purpose: archiving there would write `archived` back to HA. If so, write that down. Otherwise this is still a way around the limit.

### 2. BROKEN (at the 200-tank, 50,000-entry size only; not a blocker): the first Search keystroke after any change still takes ≈0.6 s here, ≈1.4 s of app JS on a phone
- Repro: `REPO=<checkout> node /root/w/zrC/repro/z7/search-time.js` (`SIZES=200x250` for this size only). Output: `out/search-time.txt` and `out/search-time-200-rerun.txt`.
- Each keystroke is one `input` event, as a keyboard sends it. Times are milliseconds here, with the ≈×4 phone estimate in brackets.

| Data (tanks / entries) | 1st key "n" (builds index) | "ne" | "neo" | "neon" | "neon" after a 💧 save | App JS: index build / filter |
|---|---|---|---|---|---|---|
| 5 / 1,000 | 44 (0.17 s) | 15 | 9 | 10 | 19 | 7 / 0 |
| 20 / 5,000 | 97 (0.39 s) | 23 | 15 | 14 | 49 | 31 / 3 |
| 50 / 20,000 | 201 (0.80 s) | 34 | 19 | 18 | 129 (0.51 s) | 127 / 3 |
| 200 / 50,000 | 572-631 (≈2.3-2.5 s) | 160-200 | 74-97 | 120-136 | 404-459 (≈1.6-1.8 s) | 320-359 (≈1.3-1.4 s) / 7-15 |

- Z7 had 150 ms, 1.2 s, 9.7 s and 85-88 s per keystroke for these four sizes.
- A/B on Z7's own `search-repro.js` at 20/5,000, under the same load:
  - 6c8ebce: 1,291-1,401 ms per keystroke, 101,000 `JSON.parse` calls each.
  - 3d9f91f: 110 / 35 / 18 / 16 ms, with 20 / 0 / 0 / 0 parses (`out/base-search-repro.txt`, `out/search-repro.txt`).
- What's left: the index is rebuilt with every model, so after every save. Building it formats and folds every log line: `searchIndex`, `cards/animal-room-cards.js:1274-1302`, with `fmt(l)` at `:1293`.
  - At 50,000 entries that is ≈0.32-0.36 s of app JS here, so the first keystroke of each Search after a change is about 1.3-1.4 s on a mid phone. That is over Z7's 1-second rule.
  - Later keystrokes filter in 7-15 ms. The rest of their time is jsdom drawing up to the per-group cap of results.
  - At 50/20,000 and below, every step is under 1 s at ×4.
- The cached index does follow changes. `search-fresh.js` (`out/search-fresh.txt`, 4/4) checked three cases after it was built: a renamed tank is found by its new name, a new note is found, and a deleted entry drops out.
- Idea: build the index when Search opens (before the first keystroke), or update it per changed entry instead of per model.

### 3. DATA (rare; Z5 #1 leftover): a tank whose id is "constructor" isn't kept in the sync memory, so an edit made on the other device is lost
- Repro: `REPO=<checkout> node /root/w/zrC/repro/zr-constructor-id.js`. Output: `out/zr-constructor-id.txt`. It's also in `z5/z5-proto-keys.js` Part 3.
- Steps:
  1. Two tanks, "Constructor" (id `constructor`) and "Plain", synced once.
  2. In HA, an older edit changes each tank's notes.
  3. On the phone, a newer edit changes each tank's water-change days.
  4. Sync.
- Expected: both edits kept on both tanks, as the field-by-field merge (0ed0b29) does for every other tank.
- Actual:
  ```
  sync memory keeps tank ids: ["plain"] (expected both: constructor, plain)
  OK   plain        phone after sync: wcDays 3, notes "edited in HA"
  LOST constructor  phone after sync: wcDays 3, notes undefined  ← HA's notes edit was dropped
  ```
- Where: `baseOf`, `app/www/sync.js:415`: `out[list] = {}` … `!(id in out[list])`. `"constructor" in {}` is true, so that id is never stored.
- Any tank named "Constructor" (or "constructor!", and so on) gets this id (`app/www/fishlogic.js:325`).
- Before 0ed0b29 this only skipped the memory, and newer-wins hid it. Now it loses the other device's change to a different field.
- Fix: `Object.create(null)` or `Object.hasOwn` here. Other plain `{}` maps in `sync.js` (`:117`, `:319`, `:434`, `:476`) are worth the same look.
- The Money side of Z5 #1 is fixed (`out/z5-builtin-names.txt`, `out/z5-proto-keys.txt`):
  - buyers, categories and tanks named `__proto__`, `constructor`, `toString`, `valueOf` and `hasOwnProperty` all show with their amounts;
  - Object.prototype gains nothing;
  - there are no errors.

### 4. BROKEN (Z7 #2, STILL BROKEN): each save still re-hashes and rewrites the whole 18 MB log
- Repro: `REPO=<checkout> node /root/w/zrC/repro/z7/perf.js` with `PARTS=start,saves`, and `breakdown.js`. Output: `out/perf-start-saves.txt`, `out/base-perf-start-saves.txt`, `out/breakdown.txt` and `out/sizes.txt`.
- Medians at 200 tanks and 50,000 entries:

| Save | 3d9f91f | 6c8ebce, same load | Z7 (low load) |
|---|---|---|---|
| 💧 quick water change → toast | 2.09 s | 2.27 s | 2.4 s |
| Loss backdated 8 years | 3.57 s | 3.78 s | 3.3 s |
| Edit Entry (note) | 2.47 s | 2.75 s | 2.3 s |
| Delete (incl. the 0.7 s between taps) | 3.16 s | 3.80 s | 2.6 s + 0.7 |
| Edit Tank, notes | 2.08 s | 2.06 s | 1.5-2.2 s |
| Edit Tank, a livestock count | 4.54 s | 5.11 s | 3.7 s |

- The quick log's app JS alone is 1.5-3.3 s here (`breakdown.txt`). `hashText` (`app/www/store.js:29`, from `_saveAll` `:399-411`) takes 1.0-2.5 s of that. Each save makes 4 writes, 36.7 MB in all.
- By size, the quick 💧 save takes 177 ms, 346 ms, 749 ms and 1,048 ms here at 1,000, 5,000, 20,000 and 25,000 entries. At ×4 that is 0.7, 1.4, 3.0 and 4.2 s.
- Nothing changed here. This load inflates each total by about 0 to 30% against Z7.

### 5. BROKEN (Z7 #3, STILL BROKEN): each sync still reads every list in full and spends seconds of CPU
- Repro: `node /root/w/zrC/repro/z7/sync.js` and `sync-tap.js`. Output: `out/sync.txt`, `out/base-sync.txt` and `out/sync-tap.txt`.

| Sync (200 tanks / 50,000 entries both sides) | 3d9f91f | 6c8ebce, same load | Z7 |
|---|---|---|---|
| Sync Now, nothing to change | 5.06 s | 6.24 s | 4.06 s |
| Automatic sync after one quick log | 7.08 s | 6.76 s | 5.04 s |
| 200 edited + 20 added in HA | 9.52 s (13 messages) | 10.66 s (9 messages) | 7.85 s |
| First sync, 300 differ each way: plan shown | 1.64 s | 1.76 s | 1.30 s |
| …then OK → Synced | 10.33 s (313 messages) | 10.58 s (309) | 8.99 s |
| First sign-in, same data: start → Synced | 8.50 s | 9.44 s | 6.17 s |

- A 💧 tapped during a sync shows its toast after 2.0-3.3 s (median 2.3 s, ≈9 s ×4). The sync then runs on for another ≈5.7 s. Z7 measured 2.0 s.
- Each sync still reads 18.9 MB (`todo/item/list` for every list, `app/www/sync.js:437`).

### 6. BROKEN (Z7 #4, #5 and #6, all STILL BROKEN, unchanged)
- **First sync of a full phone to an empty HA** (`out/sync-first.txt`):
  - 50,313 calls, one after another, in 65.2 s here (Z7: 50,309 calls in 60.2 s).
  - That is 25 min of round trips at 30 ms and ≈2 h at 150 ms.
  - The sync line still only says "⏳ Syncing With Home Assistant…" (`app/www/app.js:621-622`). There is still no progress.
- **App start at 50,000 entries:**
  - 2.54 s here (runs 2,622, 2,544 and 2,407 ms). Under the same load, 6c8ebce took 2.86 s; Z7 measured 2.1-2.5 s.
  - App JS is 1.67-1.97 s (`out/breakdown-start.txt`), ≈7 s ×4. The time goes to `parse` (`cards/shared.js:8`), `dstr`, `_buildModel` (`cards/animal-room-cards.js:1481`) and `nameKey`.
  - By size: 0.27, 0.35, 0.88 and 1.25 s here at 1,000, 5,000, 20,000 and 25,000 entries (`out/sizes.txt`).
- **Full Backup with 500 photos** (`out/perf-export-import.txt`):
  - Export: 0.78 s, a 96.9 MB file.
  - Pick → preview: 1.11 s.
  - Replace Everything: 5.14 s (Z7: 0.81, 1.0 and 4.9 s).
  - It's still one `JSON.stringify(doc, null, 2)` (`cards/animal-room-cards.js:3086`) and one `Filesystem.writeFile` (`app/www/app.js:133`). Reading is still `readAsText` (`:216`).

### 7. CONFUSING (new, from ZR item 4): an import past the free limit archives the tanks it reaches last in the file, not the ones least used, and the preview doesn't warn
- Repro: `zr-free-import.js`, part A. Output: `out/zr-free-import.txt`.
- Steps:
  1. Free Play build, empty phone.
  2. Paste a backup with 8 tanks: Imp1 last used 10 months ago, Imp8 used today.
  3. Check, then Import.
- **Preview (before Import):** "8 tanks · 8 active, 0 archived · made …", with the button "Import". Nothing says 3 will be archived.
- **After Import:**
  - Imp1-Imp5 are active and Imp6-Imp8 are archived. That includes Imp8, used today, while Imp1, unused for 10 months, stays active.
  - The rule is list order: `counted.slice(5)` (`app/www/app.js:237`).
- **Expected:**
  - the preview says something like "Siphon Free keeps 5 active: 3 will be archived";
  - the most recently used tanks are kept active, or the user picks which.
- Recovery works, and nothing is lost:
  - Archive an active tank (tap twice), then Unarchive the wanted one: "✅ Unarchived Imp6".
  - Every log entry is kept.

### 8. CONFUSING (new): after the import, nothing outside Phone Data says why tanks are archived, and the next sync archives them on the Home Assistant dashboard too
- Same repro, parts A and E.
- **On the phone:**
  - The import message is clear: "⚠️ 3 tanks Past The Free Limit Of 5 Were Archived (Nothing Deleted): Unarchive Them With Siphon Pro."
  - After 🐟 Open Siphon, though, the main page reads only "5 tanks. …" with an "Archived: Imp6, Imp7, Imp8" line at the bottom. There is no toast.
  - An archived tank's popup says "🗄️ Archived. Its history is kept." It never mentions the free limit. A user who missed the message (or comes back later) sees tanks archived for no stated reason.
- **On Home Assistant:**
  - A free phone signed in to HA imports 8 tanks.
  - The sync plan says only "Home Assistant: 8 tanks added, 24 log entries added".
  - After OK, HA holds `Imp6 (archived), Imp7 (archived), Imp8 (archived)`. The dashboard, which has no limit, now shows them archived as well.
  - This is the "phone wins after an import" rule working as designed, but the plan doesn't say that the archiving goes to HA too.

### 9. POLISH (Z6 #3 leftover): Archive on an unreadable tank still says "⚠️ Not Saved: No tank matches " with an empty name, and the header counts it
- Repro: `z6/z6-probes.js` (`out/z6-probes.txt`).
- Unreadable records no longer use a free slot: 4 good + 2 unreadable count as 4, and a 5th tank can be added. So this is cosmetic now.
- Still:
  - the header says "6 tanks.";
  - Archive on the broken one fails with an empty name (`brokenTank`, `cards/animal-room-cards.js:957`, has no usable id; `tankError`, `app/www/fishlogic.js:130`).

### 10. POLISH: the limit message mixes case: "3 tanks Past The Free Limit Of 5 Were Archived"
`limitNote`, `app/www/app.js:243`: `plural(n, "tank")` gives lowercase "tanks" inside a Title Case line.

## Fixed: what I re-ran

- **Z7 #7, DATA → FIXED** (`out/locale-num.txt`; `out/locales.txt`, 31 passed, 0 failed):
  - `0,250` → 0.25 (dose, logged "Dose · Ferts · 0.25 mL"; ammonia, "Ammonia 0.25 ppm").
  - An amount of `1,250` asks "Write 1250 Or 1.25"; `2,500` and `3,000` ask the same way.
  - A count of `1.000` asks "Write 1000 Or 1" and is not saved as 1.
  - `7,5`, `0,25`, `26,7` and `1,5` are read right. `1.250,50`, `1 250`, Arabic-Indic and full-width digits are refused as before.
  - Money `12,500` → 12500, which is sensible for money (no 3-decimal prices).
- **Z6 #1 import paths → FIXED / CHANGED** (`out/zr-free-import.txt`, `out/z6-limit.txt`). In a free Play build:

| Path | Result |
|---|---|
| Paste 8 into an empty phone | 5 active, 3 archived, 24 entries kept, with a note |
| File pick → Replace Everything, 9 over 3 | 5 active, 4 archived, with the note and "Undo Last Import is on this page" |
| Undo Last Import back to a 3-tank phone | 3 |
| Undo Last Import back to a phone that had 9 active (Pro data) | 5 active, 4 archived, with the note |
| Restore Automatic Backup of 7 | 5 active, 2 archived, with the note |

  - Unarchive at the limit opens the Pro box ("you have 5 active").
  - Opening a free build on a phone with 9 active tanks archives nothing: no import, no change, by design.
  - Two `z6-limit.js` checks now "fail" only because their expectations predate this, not because anything is broken:
    - "Pro box says 8 active": it now says 5, which is correct.
    - "Logging on the 8th tank works": the 8th is now archived.
- **Z6 #2 → FIXED** (`out/z6-limit.txt`):
  - Renamed samples count: 3 renamed samples, 2 real tanks and Clear Samples give 5 active.
  - A backup with 12 tanks flagged `sample` gives 5 usable tanks, not 17.
- **Z5 #2 → FIXED** (`out/z5-deep-nesting.txt`):
  - A tank nested 6,000 levels deep in HA: "✅ Synced. nothing to change. ⚠️ Left alone: 1 tank in Home Assistant skipped (nested too deeply to read)."
  - The ordinary tank "Main 40" arrives.
  - The same pair pasted as a backup shows the preview with no error. The limit is `MAX_DEPTH = 64` (`app/www/store.js:34`).
- **Z5 #3 → FIXED** (`out/z5-untrusted-C.txt`, `out/z5-thresholds.txt`). Z5's hangs, then and now:

| Case | Z5 (6c8ebce) | Now |
|---|---|---|
| Plants note reader, 400k-character crafted notes | up to 21.5 s | 1-13 ms |
| Did You Mean, 100k vs 50×200 characters | 69 s | 2 ms |
| Log Added with a 50k-character What | 195 s | 347 ms |
| Search with a 400k-character note | 104 s | 130 ms |
| Search with a 100k-character query | 126 s | 52 ms |
| Open the tank + Edit Tank | 164 s | 307 ms |

  - Typed name inputs now carry `maxlength="200"`.
  - jsdom's direct `.value` set still lets the harness store a 50,000-character name through Edit Tank. A real keyboard or paste is capped by `maxlength`, so this is only reachable by script, and it no longer hangs.

## Not checked

- Real WebView layout, paint and the Capacitor bridge with tens of MB; real flash and IndexedDB; real network round trips. These are estimated only, as in Z7.
- Timings are on a machine at load 3 to 5.7 (Z7: 0.3 to 1.2). The same-load runs of 6c8ebce show that the save, sync, start and backup numbers haven't moved; their absolute values are 0 to 40% above Z7's.

Release blockers: none
