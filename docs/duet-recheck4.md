# R4: re-check the R3 blockers

Test the latest commit on branch `counts-from-log`. Your R3 report and scripts are on `duet-reports`.

1. **Re-run every R3 script.** Report each R3 blocker (1–4) and its "everything else" items as **fixed**, **partly fixed** or **still broken**. In particular:
   - reg-backdate-sweep;
   - reg-backdate-upgraded;
   - reg-frozen;
   - reg-loose;
   - reg-edit-orphan;
   - reg-lots;
   - reg-notes;
   - reg-dates;
   - repair.js case 6b;
   - q3b-blank-name-app.
2. **Re-run the count stress runs** (leg2, syncL and full should be back at R2's 400/400, 299/300 and 74/200 or better), the A model checker, the round 6–9 repro files and the J upgrade run.
3. **Check what changed since R3 for regressions:**
   - old rows get a live start number again;
   - voice-rule matching (`voiceIndex`) for entries without a row ID;
   - text counts are kept in `base.text`;
   - Edit Entry never starts a row from an old entry;
   - saveList writes the damaged main copy first;
   - blank-name records don't count as "still different".
4. Release blockers first. The known and accepted items are the same as in R3.
