# Data Safety: Updates, Store Builds, Backups Across Phones (2026-12-25)

What was checked for Siphon, Corkbark and Leaflitter, what broke, what was fixed, and what is left for Stephen.
Branch `claude/test-data`. Tests: test1800-test1804 (on the `npm test` list); store-build browser check:
`scripts/data-safety/store-builds.js` (test1830, not on the list).

## 1. Updating over real data

How: `scripts/data-safety/upgrade-fixtures.js` checks out an older commit (git archive into a scratch folder), runs
that build's own code with that commit's own jsdom rig (`scripts/data-safety/upgrade-fill.js`), fills it with two years
of real-looking use, restarts it once, and saves what it left in the phone's storage to
`test/fixtures/upgrade/<app>-<commit>.json`. The tests load that storage into the current code. CI's checkout is
shallow, so the fixtures are committed; run the script again (full history needed) after a storage or backup change:
`node scripts/data-safety/upgrade-fixtures.js [corkbark|leaflitter|siphon]`, then add the new commit to `BUILDS`.

| App | Older builds | What was in them |
|---|---|---|
| Corkbark (test1801) | 3d902a2 (first storage, one photo file per animal), 42ed69f (samples), 89b0110 (photo timeline), 5fb4285 (Pet Sitter Sheet) | 8 animals, 735 log entries over 2 years (feeds, sheds, weights, notes with emoji and HTML), 2 freezer items, 7-13 photos (one animal with none), daily reminder on, Pro on, feed day, sitter details |
| Leaflitter (test1802) | a56859d (first version), 17c0162 (photos in backups), 89b0110 (timeline), 5fb4285 (sitter) | 6 colonies, 846 log entries over 2 years (misted/fed, counts, notes, a sale, a general purchase), reminder on at 8:00, sitter details |
| Siphon (test1800) | 3f33c12 (Dec 24), 94727f5 (Stocking Planner), 974b0a3 (Pet Sitter Sheet) | 3 tanks with gear and water presets, 461 log entries over 2 years, sitter details |

Checked after the update: never the welcome screen; every animal / colony / tank and log entry; every photo with exactly
one cover (Corkbark's older single photo files become the timeline's first photo, and the start-up photo tidy removes
nothing); reminder still on and planned (Corkbark) or scheduled at the chosen time (Leaflitter); Pro still on
(Corkbark test build); sitter details; a new entry saves; a restart keeps everything; Siphon's older log entries are
unchanged byte for byte.

**Result: nothing lost in any of the 11 updates.**

Not done here: Corkbark and Leaflitter have no emulator update check (Siphon's `device_check.py` has one). Their
emulator workflow takes the APK from a `reptile-apk` run on the same branch, and this branch has none, so a new step
couldn't be tried. Suggested next step: the same "install the previous APK from `reptile-latest` / `isopod-latest`, write
the fixture's files with `adb shell run-as`, install the new APK over it, check the animal names show" step that
Siphon's check does. Siphon photos (IndexedDB) can't be checked in jsdom (no IndexedDB here); Siphon's photo files are
covered by test530 / test770-773 and the emulator.

## 2. Store builds

How: `node scripts/data-safety/store-builds.js [--only siphon,corkbark,leaflitter] [--keep]` (test1830, ~80 s, not on
the `npm test` list: it skips when Chromium is missing) builds each app's test and store `www` the way CI does (Siphon:
`build.json` with `"store": "play"` + `npm run card`; Corkbark: `REPTILE_RELEASE=1 configure.js` + `roomapp-store.js`;
Leaflitter: `ISO_RELEASE=1 build.js` + `roomapp-store.js`) from a copy of the repo in a temp folder, serves it and runs
it in Chromium (412 × 915): first run, add, log, edit, delete, Undo, backup export, Restore (Replace) and reload, share
image, Pet Sitter Sheet (Copy As Text, image, PDF), More pages, the free limit, and a test build's over-the-limit
backup restored into the store build (every record arrives; Siphon archives the extra tanks and says so).

**Result: no store-only bug.** No JS or console error, no missing file, and an ESLint `no-undef` pass over the cut
builds finds nothing the test-only cut left dangling. Differences are the intended ones: Siphon's phone reminders are Pro
in store builds (so store reminder scheduling wasn't exercised there), free limits apply, no test unlock, Leaflitter's
7-tap link does nothing. Not exercised in a browser: native files, share sheets, billing, widgets, photos in backups.
Found on the way (both builds): Corkbark's restore toast said "1 Log Entries" (fixed); with no billing plugin
(a browser only, never a phone) Corkbark's store Pro sheet stays on "Loading prices…" because `loadPrices` in
`rbilling.js` doesn't call `onChange()` when the plugin is missing (left: not reachable on a phone).

## 3. Backup and restore across phones

- **Corkbark (test1801, test1804):** each updated phone's backup restores whole on a fresh phone (animals, log, freezer,
  every photo of every timeline, sitter details, reminder setting), and stays after a restart. A file cut off at ~3,000
  lengths, 400 copies with changed bytes, an empty file, a newer version, a Siphon or Leaflitter backup and binary data
  are each refused with a clear toast and the phone's storage unchanged byte for byte. A partial backup (animals only)
  restores what it has.
- **Leaflitter (test1802):** the same across phones, photos included (3 on a colony) with the photo count in Restore
  This Backup?; cut-off, changed, newer, foreign and empty files refused with the fresh phone's files untouched.
- **Siphon:** already covered by test780-test783 (round-trip fuzz, cut-off and corrupted files, older builds' backups
  in `test/fixtures/old-backups`) and the emulator's restore through Android's file picker.
- **Android ↔ iPhone (test1803):** all three apps write the backup with the same code on both (Capacitor Filesystem,
  UTF-8, then the share sheet) and read it with the same file input and `readAsText`, so the file is the same. A file
  that went through iPhone Files or a computer (byte-order mark, pretty-printed with CRLF line ends, emoji) reads whole
  in all three apps. The file picker accepts `.json`, `application/json` and `text/plain` in all three.

## Bugs found and fixed

1. **Corkbark: Restore had no way back** (`apps/reptile/www/rapp.js` `doRestore`). Restoring a wrong or old backup
   replaced everything with no Undo and no copy kept (Leaflitter and Siphon keep one). Now a copy of the phone's data
   (a full backup, photos included) is written to `before-restore.json` first, the toast offers Undo, and Undo Restore
   brings back every animal, entry, setting and photo. If the copy can't be written (phone full), nothing changes:
   "⚠️ Not Restored: A copy of what's on this phone couldn't be kept first, so nothing changed." (test1804)
2. **Corkbark: a cut-off backup said "This Isn't A Corkbark Backup File"** (`rstore.js` `readBackup`), which reads as
   the wrong file. It now says "This Backup File Is Damaged Or Cut Off: Nothing Was Changed". (test1804)
3. **Corkbark: no size limit on the picked file** (a video picked by mistake was read whole into memory). Now refused
   past 400 MB, as Leaflitter does: "⚠️ That File Is Too Big For A Backup".
4. **Leaflitter: Android cloud backup could stop backing up anything.** The generated Android project had Capacitor's
   default `allowBackup` with no rules, so Google's cloud backup took the photos (the page's IndexedDB) too; past
   Android's 25 MB per-app limit nothing is backed up, colonies and log included. Now `scripts/android.js` points the
   manifest at `native/android/res/xml/data_extraction_rules.xml` / `backup_rules.xml` (Siphon's rule): photos stay out
   of the cloud backup (they are in the backup file), phone-to-phone transfer keeps everything, the owner-only sign-in
   never moves. (test1803; the APK build itself was not run here.)

## For Stephen to decide

(All four done in section 4 below.)

- **Corkbark has the same 25 MB problem and it can't be fixed by a rule.** Its photos are files in the same folder as
  the lists (`files/reptileroom/photo-*.txt`), and Android's backup rules can't leave out files by pattern. With about
  100-150 photos Google's cloud backup of Corkbark stops completely (animals and log too). Fix: move photos into
  `reptileroom/photos/` (with a start-up move of existing files, then a rule leaving that folder out). That's a storage
  migration, so it wasn't done in this pass. Until then, backup files and phone-to-phone transfer are safe.
- **Leaflitter's photos are only in the page's storage (IndexedDB).** Siphon also keeps a file per photo
  (`app/www/photokeeper.js`) because iOS can clear a web view's storage and an iPhone backup may leave it out. Leaflitter
  (with an iPhone build) has no such copy. Suggest adding photokeeper.js to Leaflitter before its iPhone release.
- **Leaflitter's reminder setting isn't in the backup file** (it's page storage: `isopod/remind`). A restore on a new
  phone brings everything except that the daily reminder is off until turned on again. Corkbark's is in the backup.

## 4. Photo safety pass (2026-12-25, branch `claude/photo-safety`)

The four "for Stephen" items above, done. Tests test1900-test1904 (on the `npm test` list).

- **Corkbark photos out of Android's cloud backup (test1900).** Photo files (`photo-<id>.<at>.txt`, the older
  `photo-<id>.txt`) and the timelines' indexes (`photos-<id>.json`) now live in `files/reptileroom/photos/`; the lists
  stay in `files/reptileroom/`. New `apps/reptile/android/app/src/main/res/xml/data_extraction_rules.xml` and
  `backup_rules.xml` (the manifest points at both) leave `reptileroom/photos` and `reptileroom/before-restore.json` (the
  Undo Restore copy, a whole backup with every photo) out of Google's cloud backup, so the lists always fit under 25 MB.
  Phone-to-phone transfer keeps everything except, as in Siphon and Leaflitter, the test builds' owner-only Home
  Assistant sign-in (`reptileroom/ha-auth*.json`, `sync-state.json`), which never moves. The one-time move (`rstore.js` `db.movePhotos`, run at start-up before the
  photo tidy): each file is copied into `photos/`, the copy read back and compared, and only then the older file goes.
  Until then reads look beside the lists first (the older version's file is the one trusted), writes go to `photos/` and
  take the older copy of that name away, removals take both. A copy that can't be written (full phone) or reads back
  different keeps the older file, which stays the one shown; the next start tries again. Checked over the four older
  builds' storage: every photo byte for byte, the move stopped at every single step (app killed) loses nothing and the
  next start finishes, running it again changes nothing, restores and new photos write `photos/` only.
  Older tests that looked for photo files beside the lists now look in `photos/` (test1335-1338); test1804 waits for the
  start-up move before it compares storage.
- **Leaflitter photo files (test1901).** Siphon's `app/www/photokeeper.js` is copied into Leaflitter's build
  (`lib/photokeeper.js`, `build.js` SHARED; `index.html` loads it) and started by `isoapp.js` `startPhotoFiles` on a phone
  (Android and iPhone): every photo also gets a file `photos/p_<key>_<at>.json` (existing photos get theirs a few seconds
  after start: the one-time move; nothing in IndexedDB is changed), and when the page's storage has no photos at start
  (iOS cleared it, or a phone moved without it) they're put back from the files with a toast. Android's cloud backup
  leaves `photos` out (Leaflitter's `native/android/res/xml` rules); phone-to-phone transfer and iPhone backups keep it.
  Backup files still carry every photo. Restore now notes which photos it added, and **Undo Restore removes exactly
  those** (and their files); if what was on the phone couldn't be read first, Undo leaves photos alone. `isopod-apk.yml`
  now also builds on a change to `app/www/photokeeper.js`.
- **Leaflitter reminder in the backup (test1904).** Backup files (and the Undo Restore copy) carry
  `remind: {on, at: "HH:MM"}`. Restoring turns the reminder on at that time and schedules it, asking for notifications
  (the tap on Replace Everything); if they're blocked, reminders stay off and the toast adds "🔕 Reminders Off: Allow
  Notifications, Then Turn Them On In More". A backup with it off turns it off. An older backup without the field keeps
  the phone's setting. Undo Restore puts the phone's own setting back. Scheduling code itself is unchanged.
- **Corkbark store Pro sheet with no billing (test1903).** `rbilling.js` `loadPrices` with no plugin now sets "Google Play
  Billing isn't available on this phone, so Corkbark Pro can't be bought here." (App Store wording on iPhone) and redraws,
  instead of "Loading prices…" for ever. Leaflitter's `isobilling.js` had the same gap and got the same fix. Siphon's
  `app/www/billing.js` has it too (not changed here: reference app).

Not done: the APKs weren't built here, so the new manifest attributes and rules weren't run through `gradle`/Android
lint (same attributes Siphon's manifest uses). No emulator check of the move on a real phone's files.
