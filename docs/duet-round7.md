You're reviewing the Siphon fish-tank app again: repo StephenEvans0906/ha-animal-room-cards, branch `counts-from-log`, latest commit. This is round 7, an adversarial data-integrity pass. Don't contact outside services.

Since round 6 (the full rules are in AGENTS.md, "Livestock counts come from the log", "Details"):
- **IDs:** a row's ID is now `r-<tank id>-<name>`, so two devices touching the same old row, or making the same new kind, agree. It gets the time added only when that ID is gone or taken on the tank.
- **Voice entries:** entries without an ID are claimed whenever the row is touched. Edit Entry changing What or tank takes the claim back.
- **`gone`:** it now also holds a removed row's claimed entries. For a row without a base, it holds the `r-<tank>-<name>` ID and the row's entries.
- **New rows in Edit Tank:** a row added in the form is sent with `fresh: true` and is always a new row (cards/animal-room-cards.js, around `dataset.orig`).
- **`fish_recount`:** it takes `{rows, gone}` from the phone's pre-sync copy. It re-applies a removal the sync lost, restores a rename the sync lost (matched by ID), and shows a "↩️ Kept After Sync" toast for a row it brings back. The follow-up-sync flag resets on every recount (app.js `recountAfterSync`).

test71 check 10 holds your round-6 repros. Please re-run your stress runs and repro file (duet-round6-repros.js) against this commit and report the new clean counts per category.

1. Confirm round-6 findings 1–10 are fixed, including variants.
2. Attack the new design:
   - stable-ID collisions: remove a row, then the same name comes back by voice, Edit Tank or Added on two devices;
   - a name with only symbols, or two names that differ only in punctuation (the ID drops non-alphanumerics);
   - renaming to a name whose stable ID is someone else's;
   - re-claiming on every touch (`own` growth, a claim moving between rows);
   - a lost removal re-applied when the other device deliberately re-added that row;
   - `fresh` rows in the Add Tank form.
3. Old data on first touch must keep its numbers.
4. Anything confusing to a user.

Report each finding with:
- a label: DATA or CONFUSING;
- exact repro steps (test71-style);
- expected versus actual;
- the file and line.

Put DATA findings first. Say plainly if an area is clean.
