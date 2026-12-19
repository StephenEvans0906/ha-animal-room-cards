# Batch 1 fixes (from Duet's N1 report)

Report: `git show origin/duet-reports:reports/2026-12-18-N1.md`; per-area reports and runnable repro scripts are under
`reports/2026-12-18-N1/<area>/` on the same branch (`git show origin/duet-reports:<path>`; copy a repro into a scratch
dir to run it, adjusting require paths to this checkout). Fix every DATA and BROKEN item in your area, and the
CONFUSING/POLISH items listed for you below. Turn the key repros into regression tests (a new test file, registered
in test/run.js). AGENTS.md rules apply.

## Supervisor decisions
- **Photos (security):** accept only `^data:image/(jpeg|png|webp|gif);base64,[A-Za-z0-9+/]+={0,2}$` (on import, on
  restore and when reading the store) and esc() the src/attributes on output anyway. No CSP change.
- **Photos never deleted by an import:** restore adds only; the 12-per-key limit applies to new photos taken, not to
  restores. Undo Last Import doesn't touch photos. Fix the preview wording to match.
- **13th photo:** add the new photo and delete the oldest in one IndexedDB transaction (both or neither).
- **Row photo keys:** use exactly the rid the row will get (`stableRid` logic, emoji by code points), so the key
  doesn't drift when the row is first logged. Unreleased, so no migration of old keys.
- **Orphan photos:** when a plant/row is removed its photos stay (restore brings them back); Settings/Export shows
  "N Photos Not Attached To Anything" with a Delete button (confirm, toast).
- **Wording:** "Photos Stay On This Device (Included In Exported Backups)"; it's not in the weekly auto backup.
- **Plants sync:** each plant gets `upd` (ms) on every change (add/edit/remove/restore). The join takes, per plant id,
  the newer `upd`, whichever side won the tank. Same-name active plants after a join (case/space-insensitive) merge
  into one (older id kept, cells/tags unioned, notes joined). Edit Tank never refuses a save because of duplicates it
  didn't create: merge them with a toast "Merged 2 Rotala Rows".
- **Plant history:** old trims without plantIds match the plant's current name OR any earlier name (keep `names: []`
  of past names on rename). Editing a Trim's What re-derives plantIds.
- **Migration parser:** don't split on "sp." / "spp." / "var." / abbreviations of months ("Oct."), strip list numbers
  ("1." "2)"), an unclosed "(" ends at the item end, "Background plants:" → section word, not a name.
- **Rising trend:** also hidden when a water change was logged after the last reading, or the last reading is older
  than 30 days.
- **Treatment:** any `dose` entry of the course's medicine (same name, case-insensitive) on that tank on a course day
  counts as dosed. Days must be ≥ 1 in Edit Entry. End Course note: "Ended <What> Early" only if before the last day,
  else "Finished <What>"; its toast reads "Course Ended". Quarantine: rows added by hand in Edit Tank get In Since =
  the day they were added (store `qSince` on the row when added in a quarantine tank). Quarantine Days 0 → refuse
  with a toast.
- **Dashboard midnight:** the fish card redraws when the date changes (like other cards' `_wantsLive` or a timer
  at local midnight).
- **Dashboard Back:** `_arcPop` closes the photo viewer first.
- **Search:** General entries open in an inline editor in the search popup itself (or the Money popup for
  sales/purchases); cap 50 per group, not shared; accent folding (NFD strip); livestock/plant results also match
  the tank name ("neon main"); results styled in the fish theme; opening a log result renders only that entry's
  neighbourhood (don't set recentN to all logs: scroll/expand to the entry instead).
