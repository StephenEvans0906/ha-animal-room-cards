You're reviewing the Siphon fish-tank app again: repo StephenEvans0906/ha-animal-room-cards, branch `counts-from-log`, latest commit. This is round 8, an adversarial data-integrity pass. Don't contact outside services.

Since round 7 (the full rules are in AGENTS.md, "Livestock counts come from the log", "Details"):
- **Row IDs:**
  - They keep the letters and digits of any script.
  - A name of only symbols or emoji uses a short hash.
  - A name made again after a removal gets the next free `-2`, `-3`, the same on both devices.
- **Frozen entries:** they keep their effect (`base.eff`), so a delete from the other side comes out on recount.
- **`gone`:** it holds a removed row's ID and every entry it had.
- **`fish_recount` steps:**
  1. A lost removal is re-applied, unless the other side logged on that row since. Then it stays, counted from those entries alone.
  2. The phone's copy by ID restores a lost base, and a lost rename unless that rename would duplicate a name.
  3. A plain row whose ID other entries carry gets its baseline.
  4. Missing rows come back.
  5. Frozen entries deleted elsewhere come out.

  Each step that changes something is announced in one "↩️ After Sync: …" toast.
- **Edit Tank hand Counts:** the card compares each row with the row it was (`renamedFrom`, or none when `fresh`), not by the current name.
- **Card `nameKey`:** it is Unicode-aware (cards/shared.js).
- **Follow-up sync guard:** it is now a one-minute window.
- **Phone Reminders** (app.js `remStatus`): the card shows the next reminder, warns when Android blocks notifications, and has a Send A Test Reminder button.

test71 check 11 holds your round-7 repros. Re-run your stress runs and both repro files (rounds 6 and 7) and report clean counts per category, compared with round 7.

1. Confirm round-7 findings 1–11 are fixed, including variants.
2. Attack the new pieces:
   - recount step order (1–5) interacting;
   - a lost removal plus a lost rename on the same row;
   - `-2` IDs when the two devices have different `gone` lists;
   - hash collisions;
   - `base.eff` with Count entries;
   - a removal kept because of activity since, then deleting that activity;
   - the reminder status on Android with notifications on, off, or revoked while the app is open.
3. Old data on first touch must keep its numbers.
4. Anything confusing.

Report each finding with:
- a label: DATA or CONFUSING;
- exact repro steps (test71-style);
- expected versus actual;
- the file and line.

Put DATA findings first. Say plainly if an area is clean.
