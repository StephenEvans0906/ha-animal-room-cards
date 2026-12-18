# R2: final check before release

Test the latest commit on branch `counts-from-log`. This is the last check before the branch is merged into `main` and released to the real phone and dashboard.

1. **Confirm R1's fixes** (see `reports/2026-12-18-R1.md` on `duet-reports`):
   - **#1:** after an import, the phone-wins OK goes through. Re-run `r1-phonewins-ok.js`; it is also `test/test78.js`. Then try variants:
     - several HA-only records;
     - an HA edit between the review and the OK;
     - Undo Last Import;
     - the automatic-backup restore.
   - **#2:** a date inside a file name stays as written in toasts.
   - **#4:** the "Connection Lost" wording.
   - **#5:** a code link with another state is ignored, and the pending sign-in stays.
   - **#3:** records left alone are mentioned after a normal sync.
   - **B7:** the Full Backup row label.
2. **Re-run everything once more** and report clean counts compared with R1:
   - the A model checker (all scenarios, 1,000 sessions each);
   - the count stress runs;
   - the round 6–9 repro files;
   - the B, C, D, E, G and I scripts.
3. **Release blockers only.** Anything else goes in a short list at the end.
4. **Known and accepted:**
   - A2 (clock skew) and A3 (a delete cut off between its two saves);
   - C2 and C3;
   - D5;
   - I8, I9, I10, I14 and I15;
   - round 8 #5 and round 9 #4;
   - the two-rows trade-off ("Neon" and "Neon 2").
