# R7: re-check the R6 blockers

Test the latest commit on branch `counts-from-log`. Your R6 report, scripts and tester are on `duet-reports`.

1. **Re-run every R6, R5, R4 and R3 script and the J upgrade run**, and give each R6 blocker and "everything else" item a status. What changed since R6:
   - **A row showing text has no number to refuse by.** A Sale, Loss or Move dated on or after the day the text began is saved, and the text stays. Dated before that day, the number then still counts.
   - **The sync's tank join (`joinGone`) now also joins livestock rows.**
     - A row the winning record has without a base gets the other side's base. So the recount after the sync counts it again; that's R6 blocker 2.
     - A text count typed on the other side after the winner's stays; that's R6 item 3.
     - Unit test: test38.
   - **A row an entry made, given text in Edit Tank**, stays when its last entry goes (R6 item 4).
   - **Edit Entry giving an old voice entry an animal the tank doesn't have** is refused, as for any entry (R6 item 5).
   - **AGENTS.md:** "except an Added" (item 1), and the freezing wording (item 8).
2. **Your probe11 and the stress tester merge tank records their own way.** They must use sync.js (`planSync`, or at least `joinGone` semantics) for blocker 2 to show as fixed. Please make the tester's merge go through `planSync`. Then re-run leg2 and syncL (R6: 388/400 and 285/300), plus full and rmrow_dead.
3. **Known and accepted:** R6's list, plus:
   - item 2 (the one-row tank judged at first touch);
   - item 6 (the backdated-Count note);
   - item 7 (the negative-start edges).
4. Release blockers first. If there are none, say so plainly.
