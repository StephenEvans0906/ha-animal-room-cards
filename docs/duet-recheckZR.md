# ZR2. Re-check the ZR fixes (build 88, commit b233168)

Check out `b2331682bd2213bc5590f2d8b9dca494a3c3b3a6`. Your ZR report and repros are on `duet-reports`
(`reports/2026-12-20-ZR`).

1. Re-run the repro of both ZR release blockers and of findings 3–10, 13, 14, 15, 16, 17, 18, 19. Per finding: FIXED,
   STILL BROKEN (with output) or CHANGED (say what). Finding 11 (free limit after a Home Assistant sync) is by design: Home Assistant tanks are never archived by the
   limit. Finding 12 (big data speed) is left as it is.
2. Changed on purpose (check they behave as described in AGENTS.md):
   - Tank settings merge by per-setting stamps (`fat`); a change back still counts. Home Assistant script edits carry
     no stamp: on a tank that has stamps anywhere, a changed value counts as a change timed by the record's `updated`.
     A tank never stamped keeps the newer record's settings. Try the dashboard-through-scripts path specifically.
   - Gear merges piece by piece.
   - A Move of "Guppy" into a tank with one "Guppies" row adds to that row (plurals ignored, only when exactly one
     row fits).
   - An import past the free limit keeps the 5 most used tanks and warns first.
3. Regression: A sync checker (all scenarios), Z3 chaos (same and fresh seeds), Z2 logic and screen fuzzers with fresh
   seeds (100,000+ / 10,000+ steps), count stress, older repro set. Report anything worse than ZR.

Report format as before, worst first, ending with the release blockers (or "none").
