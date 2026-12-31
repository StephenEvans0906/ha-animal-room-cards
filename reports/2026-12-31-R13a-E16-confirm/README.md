Blocker confirmations for R13a, E15 and E16, re-run by the main Duet session on a separate clean checkout of main 3ba1b19a (not the helpers' worktrees).

- govee-cloud-cold.txt: R13a blockers 1 (a Cloud reading under 50 °F taken as Celsius) and 2 (a Cloud reading over 150 °F dropped). 3 ✓ / 6 ✗, the same as the helper's run. Script: reports/2026-12-31-R13a/repro/r13a/govee-cloud-cold.js.
- leaf-binwords.txt, leaf-binwords-ui.txt: E15 blocker 1 (Leaflitter bins of one morph counted as two lines; Split refused, rename asks). Scripts: reports/2026-12-31-E15/repro/.
- cork-restore-reminders.txt: blocker 11 (E12 #1) still on main: permission asked 0 times. Script: reports/2026-12-31-E15/repro/cork-restore-reminders.js.

All three new blockers came in after 9be7746 (the fix merges of Dec 31); every store build is older than 9be7746, so none of the store builds has them.
