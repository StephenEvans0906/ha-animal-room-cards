# W1: fresh-user walkthrough of build 83

Test the latest commit on branch `main` (build 83). Pretend you're a new fishkeeper who has never seen the app: no
Home Assistant, phone-only (local mode), drive the real card in jsdom with the app shell as earlier rounds did.

1. **First hour:** start empty, add three tanks (one planted, one shrimp, one quarantine), add livestock, a few plants
   with the grid and tags, photos, a water test that's out of range, a regular dose, a treatment course, a trim, a move
   from the quarantine tank. Note every moment you'd be stuck, confused, or tap the wrong thing.
2. **A week later:** advance the clock day by day for 10 days and log the usual (feeds, doses, a water change, tests
   with nitrate rising). Check reminders, badges, the treatment box, quarantine dates and the rising warning each day.
3. **Upgrade path:** start from a build-82-shaped backup with a Plants note on two tanks and no plants2, import it,
   and do the plant review. Then export a backup with photos and import it on a fresh device.
4. **Search and history:** find things you logged, open them, edit one, go back.
5. **Words and looks:** every label Title Case, every save toasts, nothing overflows at 360 px, nothing says "Fish Room"
   or other old names, no developer jargon on screen.

Report BROKEN and DATA first, then CONFUSING (the most useful part of this round), then POLISH. Say plainly if an
area is clean.
