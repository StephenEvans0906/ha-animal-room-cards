# Data Safety Stress Test (24 Dec 2026)

Branch `claude/launch-data-safety`, from `claude/launch-integrate`. Tests 780–785 (rigs `test/ds-gen.js`, `test/ds-app.js`;
old backup samples in `test/fixtures/old-backups/`). Every fuzz test takes `FUZZ=<n>` for a longer run; the default keeps each
under ~15 seconds.

## What was tested

| Test | What | Default size |
| --- | --- | --- |
| test780 | Random valid data (made through the app's own scripts: every log kind, deletes with deletion records, tank renames, archived / paused tanks, plants, gear, doses, custom water values, supplies, money; emoji, RTL text, quotes, backslashes, new lines, zero-width spaces, 200-character names, several time zones) → Export → Full Backup → wipe a phone holding other data → restore → restart: every list, line, status and record text identical, in order; a second export is identical; the sync's cleaner leaves valid records alone | 2,500 data sets (~8,000 tanks, ~45,000 entries) |
| test781 | Bad files: empty, blank, a list, a number, a spreadsheet, a zip, binary, the Isopod and Reptile pages' backups, no lists, damaged lists, a newer version (2, 999), versions that aren't whole numbers; a good backup cut off at every length; a BOM and Windows line ends; random damage (characters changed, record text cut, null records, duplicates, bad numbers / dates, records nested 80 deep, a list or the format missing). Each is refused with a message, or every record in the file is either restored or named in the skipped list. Backups from three older builds (made with those builds' own `fishlogic.js`: 17, 18 and 23 Dec) and the very first Fish Room card backup (15 Dec: Home Assistant's records, a notes list, no deleted list) restore whole, and today's scripts keep working on them | 6,000 damaged copies |
| test782 | Replace Everything with a write failing on each list; the import saved but its read-back failing; the app stopped at every write of an import, an Undo Last Import and a two-list save (and with that write cut off half-way); Undo Last Import stopped between its safety copy and its save; restore → Undo Last Import → Put Back Before Undo; restoring the same file twice | — |
| test783 | Random storage faults on realistic data: writes that throw, writes that tear the file then throw, writes that land and still report an error, storage nearly full; the app stopped at random. After every restart the phone holds exactly what was last reported as saved | 1,500 rounds (~33,000 saves, ~11,000 failed) |
| test784 | The weekly automatic backup: written on the first start with data, left alone under a week (start and resume), rotated after a week (two generations, the third dropped), restored exactly (both), Undo Last Import after it, the clock set back 30 days and moved a few hours, a torn write, damaged data and every tank gone at start-up | — |
| test785 | Export → Log CSV into Import From Spreadsheet Or App on another phone: no entry dropped without a named reason, notes kept, the same file again imports nothing (all named duplicates), one added row imports just that row | 4 data sets |

`FUZZ=6000 node test/test783.js` (130,000 saves, 46,000 restarts) and `FUZZ=20000 node test/test781.js` also pass.

## Bugs found and fixed

1. **Replace Everything could lose the phone's earlier data for good** (app.js `replaceEverything`). If the import was saved
   but reading it back failed (a storage read error), the app put the *old* Undo Last Import copy back (or emptied it), so
   the copy of what the phone held just before the import was gone and the phone now held only the backup. Now an import
   that changed the phone keeps that copy, and the message says "What was on the phone before is kept: Undo Last Import
   puts it back". Phone Data's Undo button also updates after a failed import. (test782 part 2)
2. **Undo Last Import stopped part-way lost the data from before the import** (app.js Undo Last Import). Its safety copy is
   written over Undo Last Import's own file before the restore is saved; an app stopped in between (killed, crashed, phone
   died) left only the safety copy. The safety copy now carries the copy being undone to (`undoOf`) until the restore is
   saved; the next start puts it back (`fixUndoCopy`, inside `lockRun`), and a finished undo drops it. (test782 part 4)
3. **A save the app called "Not Saved" could come back as saved** (store.js). A write that lands but reports an error,
   followed by putting the files back failing too, left every file holding the new version, and the next start took the save
   as finished (a retry then logged it twice). A failed save is now named in `journal.failed.json` (`{key}`; the journal
   gets a random `key`), and the next start undoes it. The journal itself is never written over for this (a first try did,
   and test783 caught it tearing the journal). (test783)
4. **A list put back whole from the journal stayed flagged lost** (store.js). When a cut-off save tore both copies of a list
   and the journal put it back, `lost` stayed set: the weekly automatic backup and Cloud Backup were skipped that session and,
   on a phone linked to Home Assistant, the next sync warned of missing data. (test783)
5. **Restore cut every log entry's line at 200 characters** (store.js `parseBackup` / `cleanItem`). A long tank or livestock
   name made the line lose its count and price. Log and deleted lines now cap at 2000 (names stay at 200). (test780)

## Found, not fixed (for Stephen / the parent)

- **Log CSV round trip loses the kind.** Siphon's own Export → Log CSV, read by Import From Spreadsheet, brings every row
  in with its date, tank, what, count, price and note, but the "Type" column is read as a note, so water changes, sales,
  losses etc. come back as Notes (money and counts don't follow). No data is dropped silently and re-imports don't
  duplicate. Full Backup is the real restore; a Siphon CSV preset (Type → kind, Percent → %) would fix this.
- **One case the phone can't tell apart** (~4 in 130,000 faulty saves in the long run): storage failing so badly that the
  file write lands but reports an error, putting the files back fails, *and* writing the small failed-save note fails. The
  next start then finds the change finished although the app said Not Saved. Nothing is lost (at worst an entry is there
  once more than the user expects).
- **The Home Assistant card's Full Backup has a `notes` list** (`todo.fish_notes`); the phone has no notes list, so a
  restore ignores it without saying so. Nothing in the card or app reads that list today, so nothing visible is lost.
- **A livestock name over 200 characters is cut on restore** while the log entries naming it keep the full name, so the row
  and its entries no longer match. The app's own forms and imports cap names at 200; only Title Case of a word starting
  with "ß" (it becomes "SS") can make one longer. Very unlikely.
- **A backup cut off and then "closed" by chance** (still valid JSON) restores the records it still holds; the parser can't
  know records are missing. Not seen from real files.
- Photos: not tested here (another helper owns photo storage). No photo-related loss was seen in these paths; automatic
  backups say "No Photos" as designed.

## Things checked that hold

- A save that fails or is cut off is undone, never half-applied, across every list (test54 plus test782/783).
- Two quick edits (ten entries at once) all save; storage full: "Couldn't save on this phone", nothing changed, the next
  save works and survives a restart.
- The weekly automatic backup really runs and rotates; it never replaces a good copy with damaged data, an empty tank list,
  or a torn file (a torn main copy falls back to `.new`).
- Bad, foreign and future-version files are refused with a clear message and change nothing.
- Old backups (15, 17, 18, 23 Dec builds) restore whole.
