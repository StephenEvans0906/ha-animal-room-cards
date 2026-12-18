# R5: re-check the R4 blockers

Test the latest commit on branch `counts-from-log`. Your R4 report and scripts are on `duet-reports`.

1. **Re-run every R4 and R3 script** (new4/r4-*, new/reg-*, the J upgrade run and sweep, P-Q repair and recount-owed), and give each R4 blocker a status. What changed since R4:
   - **No more freezing.** A row whose old history doesn't add up stays live with its difference kept (`base.off` as of `base.at`) until a newer Count.
   - **Text counts:** "lots" ends only with a Count logged after the text (`base.textAt`). Typing text in Edit Tank sets it again.
   - **Old voice entries** (`source: "ha"`) use only the voice script's rule. A word it didn't match changed no row; on a one-row tank, it used that row.
   - **Entries that recorded no row:** an entry with `fx {tank}` and no row changed no row, except a Count.
   - **Recount notes** also show when the phone already had the recounted number.
2. **Correct two expectations in your scripts:**
   - **reg-loose's plural cases** ("guppies" → Guppy, "neons" → Neon Tetra on a two-row tank) assumed voice matched plurals. The real voice rule (and every old build) doesn't, so those voice entries changed nothing. Your R4 r4-voice-nomatch script has the right expectation. Update reg-loose to match.
   - **Accepted limit:** an old voice entry logged before its row was renamed in an older build (Cardinals → Cardinal Tetra) isn't matched to the renamed row. Older builds kept no former names.
3. **Teach your count stress tester the documented rules**, as you noted in R4:
   - real `fx.from` values rather than a fake 0;
   - a later Count sets the number;
   - `base.off` until a newer Count;
   - voice entries changing only the row voice matched.

   Then re-run leg2, syncL and full, and compare with R2.
4. Re-run the A model checker and the round 6–9 files.
5. Release blockers first. The known and accepted items are R4's list plus the renamed-row limit above.
