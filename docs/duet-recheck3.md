# R3: re-check campaign 2 fixes

Test the latest commit on branch `counts-from-log`. Your campaign 2 reports (R2, J, K, O, P, Q) and their repro scripts are on branch `duet-reports`.

1. **Re-run every repro script** from J, K, O, P and Q, and report each original finding as **fixed**, **partly fixed** or **still broken**. Most important:
   - J's upgrade run (build-old.js, upgrade-start.js, upgrade-ops.js, sweep.js, mixed.js): how many sweep differences from the old build remain, and does any number move at the upgrade?
   - Q1, Q2, Q3;
   - P1 to P6.
2. **Re-run the A model checker, the count stress runs and the round 6–9 repro files.** Compare the clean counts with R2.
3. **Check for regressions** in the changed areas:
   - loose name matching for entries without a row ID (plurals, renamed rows, "neon" against several Neon rows);
   - frozen entries and later Counts;
   - recount notes;
   - a recount owed after a cut-off sync;
   - text livestock counts ("lots") through sync and import;
   - the start-up file repair;
   - double-tap guards;
   - Back asking before discarding;
   - the accessibility changes (names, focus, aria-live).
4. Also accepted: J2's recount-only case, where an old phone app (build 81 or older) saves Edit Tank after the new dashboard, and a recount runs before any new log on that row. Stephen updates both at once.
5. Report release blockers first, then a short list of everything else. The known and accepted items are the same as in R2.
