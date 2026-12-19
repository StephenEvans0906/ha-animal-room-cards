# R9: re-check the R8 blockers

Test the latest commit on branch `counts-from-log`. Your R8 report, scripts and tester are on `duet-reports`.

1. **Re-run every R8 script and the stress runs**: syncR, syncRL, leg2, syncL, full, rmrow_dead and the rest. Also re-run R3–R7 and the J upgrade run, and give each R8 item a status. What changed since R8:
   - **"lots" periods:** every time a row's text was set counts. `base.textHist` keeps the earlier starts, so typing "lots" again doesn't undo an earlier period (R8 blocker 1).
   - **Removed rows:** a row removed on one side comes back when the other side logged an Added or a Count on it after the removal, even when the removing side's tank record won. It's counted from those entries alone (R8 blocker 2).
   - **Kept removed rows:** a removed row kept for entries since no longer counts entries from before the removal, from either side (R8 item 2).

   Here, syncR gave 300/300 and syncRL 293/300.
2. **Look at what's left in syncRL** (row-missing, extra-row, count~samename, count) and say whether each is an app problem or a tester limit.
3. **Known and accepted:** R8's list, plus:
   - item 1 (a dashboard swap, remove + rename or chain rename lost when the phone wins; counts stay right);
   - items 3, 5 and 6.
4. Release blockers first. **If there are none, say so plainly.** This is meant to be the last round before release.
