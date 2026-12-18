You're reviewing the Siphon fish-tank app again: repo StephenEvans0906/ha-animal-room-cards, branch `counts-from-log`, commit f0ccd1d. This is round 6, an adversarial data-integrity pass.

Since your last round, the livestock count rules gained permanent row IDs. The full rules are in AGENTS.md under "Livestock counts come from the log" (read the "Details" part). In short:
- Each row has `base.rid`, and entries carry `rid`.
- A rename keeps the ID. A new row, even one with an old name, gets a new ID.
- Rows removed in Edit Tank are listed in the tank's `gone`.
- After a sync, the app runs `fish_recount` with the phone's pre-sync rows. That restores lost bases and lost made rows, and the app syncs again once if anything changed.
- The two halves of a Move are 1 ms apart.

Code: `app/www/fishlogic.js` (pure functions), `app/www/app.js` (`recountAfterSync`, `rowsNow`), `app/www/sync.js`, and `cards/animal-room-cards.js` (the Edit Tank save around `dataset.orig`). The stress test is `test/test71.js`; check 9 holds your round-5 repros. Run `npm test`.

1. Confirm each round-5 finding is fixed: name-reuse after a rename; a removed row's entries leaking into a new row; a made row lost in a sync; a base lost in a sync; editing a removed row's entry; Move timestamps; the dashboard staying stale after a recount. Try variants, not just the test cases.
2. Attack the new ID design:
   - mixing voice entries (no `rid`, from Home Assistant `script.fish_log`) with app entries;
   - renaming twice, or renaming A to B and B to A in one save;
   - removing a row and re-adding the same name in the same save versus in two saves;
   - `own` claims across two tanks;
   - Edit Entry changing `what` or tank on an entry with a `rid`;
   - a row restored by recount whose name is taken;
   - `gone` growing forever;
   - two phones syncing in different orders;
   - the re-sync loop guard.
3. Check old data. Tanks and entries from before row IDs (no `base`, no `rid`) must keep their numbers on first touch, and deleting an old entry must still give the right number.
4. Anything a user would find confusing (toasts, refusals, a row coming back).

Report each finding with:
- a label: DATA (wrong numbers or lost data) or CONFUSING;
- exact repro steps, ideally as a test71-style snippet;
- expected versus actual;
- the file and line.

Put DATA findings first. Say plainly if you found nothing in an area.
