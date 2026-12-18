# Re-check: the campaign fixes (A–I)

Test the latest commit on branch `counts-from-log`. Your reports and repro scripts from the campaign are on branch `duet-reports` under `reports/2026-12-18-*`.

1. Re-run every repro script and stress run from reports A, B, C, D, E, F, G and I against this commit. Adjust a script only where a fix changed the intended wording or behaviour; read AGENTS.md for the new rules. Report, per original finding: **fixed**, **partly fixed**, or **still broken**, with the evidence.
2. Look for regressions the fixes may have caused. These are the changed areas:
   - **Sync and import:** the lost-list flag, the phone-wins sync after an import or restore, cleaning records from Home Assistant, `before-import.json`, `before-ha-change.json`, and `joinGone`. Re-run the A model checker in full, all scenarios.
   - **Deleting a Move:** both halves are now deleted.
   - **Delete toasts:** "Count Kept" and readable dates.
   - **°C checks:** the 0.05 °C slack and the badge units.
   - **Wording:** Purchase instead of Expense, and Title Case.
   - **Pro:** fails closed (off until build.json is read; a Play build only with proForAll).
   - **Clear Samples:** a kept sample tank loses its made-up entries.
   - **The feedback card:** the address is shown.
   - **Sign-in links:** an error link must match the pending sign-in's state.
   - **Android:** the backup rules and file_paths.
3. Also re-run your livestock-count repro files (rounds 6 to 9, in `siphon-round9` or wherever you kept them) and the count stress runs. Round 9 fixes to confirm:
   - **DATA 1:** rows re-added in Edit Tank get their own ID, never a shared `-2`.
   - **DATA 2:** an old frozen entry edited on the other side is unfrozen, compared by a stored signature (`base.sig`).
   - **Confusing 3:** a removed row comes back only for an Added or a Count logged since the removal.
   - **Confusing 5:** Edit Entry changing a removed row's entry to another animal or tank takes it out of `gone`, so it counts there.

   Also known and accepted: round 9 item 4 (clock skew) and round 8 item 5 (rows frozen by an unreleased build).
4. Known and accepted, so don't re-report these:
   - A2 (clock skew).
   - A3 (a delete cut off between its two saves).
   - C2 (free users can export past years, for taxes).
   - D5 (DST reminder hour).
   - I10 and I14.
   - H (performance) is being fixed separately; skip it.

Give clean counts for every stress run, compared with the first campaign run.
