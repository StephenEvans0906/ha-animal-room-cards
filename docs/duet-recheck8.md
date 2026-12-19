# R8: re-check the R7 blockers

Test the latest commit on branch `counts-from-log`. Your R7 report, scripts and tester are on `duet-reports`.

1. **Re-run every R7 script** (the rounds-repros folder, J-K/new7, r7-jlots-app) and everything from R3–R6, plus the J upgrade run. Give each R7 blocker and "everything else" item a status. What changed since R7:
   - **`joinGone` matches rows by id.** A row without a base matches by the id it would get, the same rule as fishlogic's `stableRid`. So a rename or a swap on one side doesn't give two rows one id.
   - **Renames:** a rename made only on the losing side stays (R7 item 1, both directions).
   - **Rows added on the losing side:** a row the winner doesn't know, didn't remove and whose name is free is added (R7 blocker 3).
   - **"lots" rows judged by history position (R7 blocker 2).** A row has no number to refuse by where it showed text: from the day the text began until the first Count logged after it, by that Count's place in date order. This applies whether an entry is logged, edited or backdated. Read AGENTS.md.
2. **Update the stress tester to that rule.** On this commit, leg2 (385/400) and syncL (285/300) fail only `~lots0?` and `accepted-not-enough` cases, where a backdated Loss or Move lands in the text period before the Count that ended it. The app now allows those, by the rule above. Re-run leg2, syncL, full, rmrow_dead, and a sync run with renames on (rename:1, rmrow:1). That run was 300/300 here.
3. **Known and accepted:** R7's list, plus:
   - r7-join 4d (only an Added or a Count keeps a removed row);
   - the "two rows" trade-off;
   - round 8 #5;
   - the time zone of the text day (R7 item 2).
4. Release blockers first. If there are none, say so plainly.
