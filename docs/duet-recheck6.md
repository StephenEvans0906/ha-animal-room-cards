# R6: re-check the R5 blockers

Test the latest commit on branch `counts-from-log`. Your R5 report, scripts and tester are on `duet-reports`.

1. **Re-run every R5, R4 and R3 script and the J upgrade run**, and give each R5 blocker and "everything else" item a status.
2. **Update the count stress tester first.** One rule changed: the kept difference (`base.off`) is applied **at its point in the history**, `base.at`, the row's last old entry. So later entries work on the corrected number, and a Count after it sets the number. It is no longer added at the end. The tester still adds it at the end, which reproduces your R5 blocker 1 as its expected answer. Examples, where the app is now right:
   - seed 2002: Neon shows 10; Loss 1 should give 9 (the tester says 10);
   - seed 2016: Cherry Shrimp 11; Sale 11 should give 0 (the tester says 1).

   Then re-run leg2 and syncL (R5: 382/400 and 284/300), plus full and rmrow_dead.
3. **Other changes since R5:**
   - **Text start time:** `base.textAt` now comes from the row's old history (the same on every device), not this device's first touch.
   - **"lots" rows with old numbers** get a live start like any row.
   - **Old entries with no animal named** count on the only row of a one-row tank.
   - **AGENTS.md** now covers the two cases you said it didn't (a negative start; a made row given text in Edit Tank).
4. **Known and accepted:** R5's list, plus R5 "everything else" item 2 (deleting the old Count on a row with both a start number and a kept difference). Its exact expectation isn't defined, and J's data doesn't hit it.
5. Release blockers first.
