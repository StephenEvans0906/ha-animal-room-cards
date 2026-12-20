Report for ZR2 part C
Commit tested: b233168

Scope (part C of `/root/w/zr2-spec.md`):
1. Re-run the repros of ZR findings 14, 15, 17, 18 and 19, and say FIXED / STILL BROKEN / CHANGED. Findings 11 and 12 are left out as the spec says.
2. Check an import past the free limit in a free Play build: paste, file, Replace Everything, Undo Last Import and Restore Automatic Backup. Each should keep the 5 most used tanks, warn first and be clear afterwards. Also check that a Home Assistant sync never archives tanks past 5 (`/root/w/zr2-agents-note.txt`).
3. Re-run the Z6 limit and build scripts and the Z5 checks that part C re-ran in ZR, and say if anything is worse than ZR.

How it was run:
- Worktree `/root/w/zr2wC`, detached at b233168. The ZR part C repros (`z5/`, `z6/`, `zr-free-import.js`, `zr-constructor-id.js`) and part B's `zr-dash-addtank.js` (with its `z3lib.js` and `devices.js`) were copied to `OUT/repro`. The default REPO is now `/root/w/zr2wC`.
- Everything runs in jsdom. The app-shell scripts boot the real `app/www/index.html` with its scripts, fake Capacitor and a fake Home Assistant over WebSocket. The dashboard checks use the real card in dashboard mode (FishLogic run by the card) on a fake Home Assistant.
- Run all of it with `REPO=<checkout> sh OUT/repro/run-all.sh` from any folder. One script alone: `REPO=<checkout> NODE_PATH=<checkout>/node_modules node OUT/repro/<file>.js`. Output goes to `OUT/out/`.
- What I changed in the copies:
  - `zr-free-import.js`:
    - The build is now 88.
    - Imp1 is now archived as least used, so the swap step archives the first active tank instead (as is, the script stopped with a TypeError at that step).
    - The message checks expect Title Case ("3 Tanks …").
    - "The main page says why" also accepts the new toast.
    - Part F now expects 9 active, because a sync never archives (decided 2026-12-20).
  - `zr-constructor-id.js`: with `STAMPED=1`, the phone's edit goes through `fish_tank_update`, as the app does (see item 3).
- New script: `OUT/repro/zr2-free-limit.js` covers item 2: which tanks stay, whether the preview count matches what the import does, the warning before each path, the 10-second toast, the archived tank's own page, Unarchive, the dashboard, and the sync.
- `test/test100.js`, `test66.js`, `test60.js` and `test65.js` pass (`out/test*.txt`).
- jsdom has no layout. I couldn't check whether the 10-second toast or the "Past The Free Limit" line fits on a phone screen.

## Release blockers

None.

## 1. ZR findings re-run

| ZR finding | Status |
|---|---|
| 14 CONFUSING: an import past the limit archives the last tanks in the file, and the preview doesn't warn | **CHANGED.** The preview now warns before Import, on paste, file and Replace Everything: "⚠️ 3 Tanks Past The Free Limit Of 5 Will Be Archived (The 5 Most Used Stay Active; Nothing Deleted)". The tanks kept are no longer the first 5 in the file. They are the 5 with the most log entries, ties going to the newest entry. ZR's repro now keeps Imp4–Imp8 and archives Imp1–Imp3 (Imp8 was used today, Imp1 ten months ago). What's left: the preview gives only a count, and "most used" is an all-time count (finding 2). |
| 15 CONFUSING: nothing outside Phone Data says why tanks were archived, and the next sync archives them on the dashboard too | **CHANGED.** On the phone it's fixed: a 10 s toast says "🗄️ 3 Tanks Past The Free Limit Of 5 Were Archived (Nothing Deleted): Unarchive Them With Siphon Pro.", and each such tank's own page says "Archived: Past The Free Limit Of 5 Tanks (Siphon Free)". On Home Assistant it's still as ZR found: the next sync archives those tanks on the dashboard, and the plan says only "Home Assistant: 3 tanks changed" (or "8 tanks added") (finding 1). |
| 17 POLISH: mixed case in the limit message | **FIXED**: "3 Tanks Past The Free Limit Of 5 Were Archived (Nothing Deleted): Unarchive Them With Siphon Pro." |
| 18 POLISH: Archive on an unreadable tank says "No tank matches " and the header counts it | **FIXED**: "⚠️ Can't Archive Broken: Its Saved Record Can't Be Read. Nothing Changed." The header now says "4 tanks." for 4 good tanks plus 2 unreadable records (`out/z6-probes.txt`). |
| 19 POLISH: on the dashboard, a new tank's rows aren't in the form's order when its first starting Added fails | **FIXED**: case D now gives "QT [qt-2]: Neon 5, Amano 10", the form's order (ZR had "Amano 10, Neon 5"). All 8 checks in `out/zr-dash-addtank.txt` pass. |

## 2. Importing past the free limit, and Home Assistant sync

`out/zr2-free-limit.txt` (19/24; the 5 fails are findings 1–3) and `out/zr-free-import.txt` (13/13), free Play build (`store: "play"`, `proForAll: false`):

| Path | Warned before? | Kept active | Afterwards |
|---|---|---|---|
| Paste → Import, 8 tanks into an empty phone | yes, in the preview | 5 most used (Imp4–Imp8) | message, toast, line on each archived tank |
| File → Replace Everything, 9 over 3 | yes, in the preview | File5–File9 | same, plus "Undo Last Import is on this page" |
| Undo Last Import back to a 7- or 9-tank phone | **no** (finding 3) | the 5 most used | message, toast, line on each tank |
| Restore Automatic Backup of 7 | **no** (finding 3) | the 5 most used (Q2–Q6) | message, toast, line on each tank |
| A Pro (test) build, 7 tanks | no warning, as expected | all 7 | nothing archived |

- The preview's count matches what the import does, even with a planned tank, an archived one, a sample-flagged one, a damaged record and a duplicate id in the file (case 2: preview 1, archived 1). The planned tank, which has no entries, is the one archived.
- Nothing is deleted. Every log entry is kept.
- Unarchive at the limit opens the Pro box. Swapping works: archive Legacy 75, then Unarchive New QT. Unarchive clears `archivedWhy`, and a tank archived by hand never shows the free-limit line.
- **A Home Assistant sync never archives anything** (cases 4a and 4d, and ZR part F): CLEAN.
  - A free phone at 5 active tanks syncs with a dashboard holding 3 more: 8 active, nothing archived on either side.
  - Add Tank then opens the Pro box ("you have 8 active").
  - A tank unarchived on the dashboard comes back active on the phone (6 active), and nothing archives it again.
  - `enforceFreeLimit` is called only from `replaceEverything` (`app/www/app.js:307`: Import, Replace Everything, Restore Automatic Backup) and from Undo Last Import (`:932`). Sync and Undo Last Sync never call it.
- The dashboard handles tanks the phone archived: it shows "Archived: Past The Free Limit Of 5 Tanks (Siphon Free)", Unarchive there works (no limit), and it clears `archivedWhy`, stamped in `fat`.

## Findings, worst first

### 1. CONFUSING (ZR 15 leftover; needs your call): a phone linked to Home Assistant that imports or restores past the limit archives those tanks on the dashboard too, and the sync plan doesn't say so
- Repro: `REPO=<checkout> node OUT/repro/zr2-free-limit.js`, case 4b. Also `zr-free-import.js` part E. Output in `out/zr2-free-limit.txt` and `out/zr-free-import.txt`.
- Steps:
  1. Home Assistant has 8 active tanks (H1–H8), for example added on the dashboard, which has no limit.
  2. A free phone signs in and syncs: 8 active on the phone, which is allowed.
  3. On the phone, Phone Data → paste a backup of the same 8 → Import. The phone archives H6–H8.
  4. Sync Now.
- Expected: the decision says the limit is for phone-only use and a sync never archives tanks past 5. So either the dashboard's tanks stay active, or the plan says plainly that tanks will be archived on Home Assistant, and which ones.
- Actual:
  - The plan reads "Home Assistant Will Be Changed To Match This Phone … • Home Assistant: 3 tanks changed".
  - After OK, H6–H8 are archived on the dashboard (`archivedWhy: "limit"`).
  - On a phone that wasn't synced yet (ZR part E), the plan says "8 tanks added", and 3 of them arrive archived.
  - Restore Automatic Backup and Undo Last Import on a linked phone do the same.
- Nothing is lost:
  - the dashboard says why ("Archived: Past The Free Limit Of 5 Tanks (Siphon Free)");
  - Unarchive there works;
  - the phone then takes it back without archiving again (case 4d).
- Where: the import archives (`app/www/app.js:252`, via `:307` / `:932`), then the next sync makes Home Assistant match the phone (`phoneWins`, `app/www/sync.js:580`). The plan's wording comes from `describeLists` (`app/www/sync.js:654-661`), which only knows added / changed / removed.
- To decide: should an import on a linked phone skip the limit, as a sync does? If not, the plan should say "3 tanks archived (Siphon Free limit)".

### 2. CONFUSING: "most used" is the all-time entry count, so a tank set up last week loses to one unused for over a year, and the preview doesn't name the tanks
- Repro: `zr2-free-limit.js` case 1.
- Steps:
  1. Free Play build.
  2. Paste a backup with 7 tanks:
     - Legacy 75: 40 entries, newest 400 days ago;
     - New QT: 4 entries, used today;
     - five others: 8 to 15 entries each, used within the last month.
  3. Import.
- Actual:
  - The preview says "⚠️ 2 Tanks Past The Free Limit Of 5 Will Be Archived (The 5 Most Used Stay Active; Nothing Deleted)". It doesn't say which.
  - After Import, New QT (used today) and Planted (used 30 days ago) are archived. Legacy 75, untouched for 400 days, stays active.
- This is the rule as the commit wrote it: most entries, then the newest entry (`pastLimit`, `app/www/app.js:257-269`). It's still a surprise for a quarantine or new tank, which always has few entries.
- Recovery is easy and nothing is lost (archive one, Unarchive the other).
- Expected: rank by recent use (the newest entry first, or entries in the last 90 days), and name the tanks to be archived in the preview (`app/www/app.js:201-202`).

### 3. CONFUSING (minor): Undo Last Import and Restore Automatic Backup archive tanks past 5 with no warning first
- Repro: `zr2-free-limit.js` cases 3 and 3b.
- Steps:
  - **Undo Last Import:** a free phone holding 7 tanks (from a Pro build) imports a 1-tank backup, then taps Undo Last Import twice.
  - **Restore Automatic Backup:** a phone with 1 tank, whose automatic backup holds 7, taps Restore Automatic Backup twice.
- What they say before the second tap:
  - Undo Last Import: "Copy saved …, just before a backup was imported. Undoing puts the phone back as it was then (anything logged here since is lost)."
  - Restore Automatic Backup: "Restoring puts the phone back as it was on Dec 19 … Tap again to restore."
  - Neither mentions the limit.
- After the second tap: the message and toast say "2 Tanks Past The Free Limit Of 5 Were Archived".
- Expected: the same warning as the import preview, since the spec asks that tanks past the limit be warned about first.
- Where: `app/www/app.js:911` and `:1118`.

### 4. POLISH: AGENTS.md doesn't describe the import rule
AGENTS.md has the new line that a sync never archives (`zr2-agents-note.txt`). It has nothing on what imports and restores do: keep the 5 most used, mark the rest `archivedWhy: "limit"`, clear it on Unarchive, show the toast. That's written only in commit 28841b0 and `test/test100.js`. One line next to the Sample Tanks line (`AGENTS.md:133`) would keep the next change from undoing it.

## 3. Z6 and Z5 checks again: nothing worse than ZR

- **`z6-limit.js`: 17/20, the same 3 "fails" as ZR**, all expected now:
  - "Pro box says 8 active": it says 5, which is right after the import.
  - "Logging on the 8th tank": the 8th is now archived.
  - "Sync stays within 5": a sync never archives, by design.
  - Every import and restore path gives 5 active.
  - Samples can't be used as extra tanks.
- **`z6-build.js`: 22/24.** Still taken as a test build (Pro plus Preview Free): a `build.json` that is `[]` or `{}`. That's the rule "no `store` means a test build" (`app/www/app.js:36`), unchanged since 3d9f91f. Z6 #4's other shapes stay fixed.
- **`z6-features.js`: 29/30.** The one fail is the open question of whether free users may export past years' Sales & Purchases (Z6 #5). It's still yours to decide.
- **`z6-probes.js`: 6/7.** The one fail is the known Z6 CONFUSING: the header says "4 tanks + 1 planned" while the Pro box says "5 active (1 planned)". It's the same as ZR. Finding 18's part is now fixed.
- **Z5 (`z5-builtin-names`, `z5-proto-keys`, `z5-deep-nesting`, `z5-thresholds`, `z5-untrusted` part C): the same as ZR.**
  - Built-in names show in Money with their amounts, and `Object.prototype` gains nothing.
  - The 6,000-deep record is skipped with a note.
  - Every long-text case finishes in 1–336 ms (ZR: 1–347 ms).
- **ZR 9 (tank id "constructor"):**
  - The sync memory now keeps both ids.
  - With the phone's edit made the way the app makes it (through `fish_tank_update`, which stamps it), both tanks keep the phone's water-change days and Home Assistant's notes (`out/zr-constructor-id-stamped.txt`).
  - The old repro edits both sides directly without stamps, and now loses Home Assistant's notes on both tanks (`out/zr-constructor-id.txt`, and `z5-proto-keys` part 3, where "Plain" too now shows `notes undefined`). That's the rule in f22d55b ("a tank never stamped keeps the newer record's settings"), not a fault of the id. Only a tank that neither side ever stamped is affected, and the app stamps every tank edit. I'm reporting it as changed on purpose, not worse.

## Not checked
- Layout: whether the 106-character toast and the archived-tank line fit on a phone screen (jsdom has no layout).
- Real Play Billing.

Release blockers: none
