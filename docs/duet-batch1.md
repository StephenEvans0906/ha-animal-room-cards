# Batch 1: test the new features

Test the latest commit on branch `counts-from-log`. The specs are `docs/BATCH1_SPEC.md` and `docs/PLANTS_SPEC.md`;
the new tests are test82 (plants), test83 (photos), test84 (treatment, quarantine, rising trend, dose history) and
test85 (search). Drive the real card in jsdom the way those tests do, and the app shell where it matters (backup).

1. **Plants.** Migration from messy real-world Plants notes (make at least 10: sections, parentheses, "added Oct 31",
   duplicates, emoji, empty pieces, one huge note). Nothing may save before the review. Add / edit / grid / tags /
   remove / restore / rename, then Trim with several plants and free text; history must survive a rename. Sync: both
   sides edit plants while offline (use the sync tester from earlier rounds) — no plant lost, none duplicated.
2. **Photos.** Add, view, delete, the 12 limit, a corrupt or huge image, a tank / row / plant key after a rename or a
   row removal, backup export with and without photos, import twice, import an old backup with no photos.
3. **Treatment Course.** Start, Dosed Today, End Course, a course across midnight and month end, two courses at once,
   editing or deleting the treat entry afterwards, reminders (`dueSchedule`). Counts must not change.
4. **Quarantine.** Switch on/off, rows added before and after the switch, Move In, Move Out early (must ask) and after
   the date (must not ask), a row with count 0, a backdated Added.
5. **Rising trend and dose history.** Three rising readings with and without a water change between, ties, a missing
   value in the middle, Temp (must not warn).
6. **Search.** Word order, case, accents, emoji, archived tanks, removed rows and plants, 1000 tanks / 20000 log entries
   (time it), opening results, Back / Esc.
7. **Everything together:** a tank with plants, photos, a running treatment and quarantine — the tank popup and tile
   still render, every button still works, nothing overlaps at 360 px wide. Also check AGENTS.md rules (toasts,
   Title Case, esc()).

Report DATA and BROKEN first. Say plainly if an area is clean.
