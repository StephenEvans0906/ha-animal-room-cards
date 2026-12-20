# ZR. Re-check the Z1–Z8 fixes (build 87, commit 3d9f91f)

Check out `3d9f91fe5e4792a6e9827da83799380c6f722078`. Your Z reports and repro scripts are on the `duet-reports` branch
(`reports/2026-12-19-Z1` … `Z8`).

1. **Every BLOCKER and DATA finding** in Z1, Z2, Z3, Z6 and Z7: re-run its repro on this commit. Say per finding:
   FIXED, STILL BROKEN (with the output), or CHANGED (now does something else; say what).
2. **Known, accepted:** two devices writing in the same instant can still lose a record (Z3 race finding 4), and a
   few runs with equal timestamps take more than one sync to settle. Re-measure how often (same seeds as Z3); report
   only if it got worse. K7 and K8 (Z2, confusing) are left as they are.
3. **Regression sweep:** re-run the Z2 logic and screen fuzzers with fresh seeds (at least 100,000 logic steps and
   10,000 screen steps) and the Z3 sync chaos run. Any new failure: shrink it and include the trace.
4. **New behaviour to try once:** a Loss with no count later edited to give it a count; an Added edited into a Note
   and then deleted; Delete and Undo of a Move (both halves go in one save; a failed save keeps both); adding a tank
   with starting animals on the dashboard (the Home Assistant script now returns the new tank's id); importing a
   backup with more tanks than the free limit.

Report format as before: one line per finding with BLOCKER / DATA / BROKEN / CONFUSING / POLISH.
