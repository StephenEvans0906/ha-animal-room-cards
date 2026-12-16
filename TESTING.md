# Fish Room app: test campaign (supervisor notes)

The app (Android, Capacitor) is the main product; most users will never link Home Assistant. The HA link is hidden
(7 taps on the version line plus a password) and is Stephen-only. This file is the plan a fresh supervisor session
follows. Code rules are in `AGENTS.md`; the release steps are in `CLAUDE.md`.

## Where things stand (2026-12-16)
- Rounds 1–4 done. Round 4 (on 122673c) found 6 data bugs, all fixed in commits 8decf4e and the "Round 4 fixes" commit
  after it, with tests test56, test57 and a new test50 case. `script.fish_log` and `script.fish_log_remove` in Home
  Assistant were changed to match (checked live). Round 5 reruns streams A, B and C, which all found data bugs.
- Fixed in round 4: a no-tank entry later given a tank counted as a recount; deleting cleans in some orders left a
  date with no entry behind it, or lost the original one; deleting an entry and then the Count after it miscounted;
  deleting a new kind's entries oldest-first left a 0 row; the shrimp estimate ignored "a Count logged later wins".
- Known and left (low, typed-name only): a Count typed with a loose name that leaves the number unchanged is not seen
  as a recount when an earlier entry is deleted.
- Free regression tests: `npm test` (test2–test57) runs on every push in GitHub. test54 is the phone-storage crash
  test (60,000 random cut-off saves plus full-storage start-up). test52's screen-size measurements run in Chromium,
  which CI now installs (the test fails in CI if the browser is missing, rather than skipping).
- Helpers: `app/www/card/` only exists after `npm run build`; helpers who can't build must copy `cards/shared.js` and
  `cards/animal-room-cards.js` into a scratch copy of `app/www` (the supervisor can run `npm run build` first instead).

## How a round runs (cheap by default)
1. **Helpers run on Sonnet** (Agent tool `model: "sonnet"`). The supervisor keeps the stronger model for checking
   reported data bugs and writing fixes. Haiku is fine for a plain wording/Title Case sweep.
2. **3–4 helpers, not 7** (merged streams):
   - **A. Users + abuse**: new-user journeys (no HA, empty app, set up tanks, buy/sell/lose/count/test/supplies/
     money, edit, undo) and careless input (blanks, huge/negative numbers, emoji, HTML, fast double taps with real
     Playwright clicks, back/close mid-form).
   - **B. Long use**: ~90 simulated days with backdated entries, edits, deletes/undos, recounts, filter cleans;
     counts, money and due dates must stay right.
   - **C. Code review**: one reviewer for data loss and button wiring together, on the diff since the last round.
   - **D. Screen sizes**: only when CSS or layout markup changed since the last round (test52 covers the basics).
   - Phone-storage safety is covered by test54. Send a storage helper only if `app/www/store.js` changed.
3. **What triggers a rerun:** only **DATA** (loses, corrupts or miscounts data) and **BROKEN** (a feature doesn't
   work, or no success/failure toast) findings. **CONF** and **COSM** findings go on a list and are fixed in one
   batch, with no new round for them.
4. **Every confirmed DATA/BROKEN bug gets a test in `test/`** in the fixing commit, so no helper has to recheck it.
5. **Finish line:** one round with no new DATA/BROKEN findings → Stephen's device checklist → 3–5 days of normal
   use. Real use, not more rounds, is the last check.

## Briefing a helper
Give it: its stream (above), the commit to test, "what changed since last round" (a few lines), the "already
decided" list below, and these rules:
- Tester only. Never edit anything in the repo; no git changes; no `npm test` or `npm run build` (they write files).
  Scratch files only in its own work folder. No network except localhost. Never touch Home Assistant.
- Browser rig: `test/rig/` (`lib.js` serves `app/www` at phone size with the phone plugins faked by `init.js`;
  `seed.js` imports a backup; `common.js` has storage-failure helpers; `example.js` shows a flow). Playwright and
  Chromium are preinstalled in the cloud container (`require("playwright")`); don't install them. Run scripts from
  the work folder (screenshots go to `./shots/`).
- A brand-new user sees "Welcome To Fish Room" and `#firsttank`. Phone Data is `#dataopen`, back is `#back`.
  Stored data: `localStorage["fishroom/<list>.json"]`.
- Report: each finding with severity DATA / BROKEN / CONF / COSM, a script that reproduces it plus its output,
  expected vs actual, file:line if known; what was and wasn't covered. Only reproduced problems; no padding, no
  fix code. Under ~500 words.

## Already decided: helpers must not report these
No Delete Tank (Archive only) · editing an entry doesn't change the tank count · `count: null` = not counted ·
changing the type in Edit Entry doesn't change fields · update check / store listing · sync behaviour · CSV
"Moved to X" uses the old tank name · reserved name "General" · invisible characters in names · entry-form typing
lost on Edit Tank + Cancel · delete toast showing the edited count · DST sortKey · deleting the Dec 10 then Dec 15
filter clean leaves Dec 10 · Move undo being two saves · same-name gear sharing an fx key · long names cut in select
boxes · Isopod header on 2 rows at 561px+ · a hand-changed count in Edit Tank is not a recount · Qty carrying
from a refused Sale to Expense · "undone" notice after a "Not saved" while storage is still full · supply delete
being two saves (owner sync only) · the toast covering a button at 200% text (tap closes it) · no upper limit on
Fed amount · old entries from before `fx` existed, edited to a new tank · "Import didn't finish" wording on
restore · a kill before the journal was written loses that save (no success toast was shown).

## Open questions for Stephen (not blocking testing)
- The app ID contains his handle; decide before the first Play Store upload.
- Whether to allow deleting a tank (today: Archive only).

## Stephen's device checklist (~20 minutes, after the clean round)
Install over the old build (data kept) · icon and splash · Share and Copy · HA sign-in survives a restart ·
Android back gesture closes popups, not the app · keyboard never covers the field being typed in · fold open and
closed (if on a foldable) mid-form.
