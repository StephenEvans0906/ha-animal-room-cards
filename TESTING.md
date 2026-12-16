# Siphon App: Test Campaign (Supervisor Notes)

The app (Android, Capacitor) is the main product; most users will never link Home Assistant. The HA link is hidden
(7 taps on the build line; no password, his HA login protects the data) and is Stephen-only. This file is the plan a fresh supervisor session
follows. Code rules are in `AGENTS.md`; the release steps are in `CLAUDE.md`.

## Where things stand (2026-12-16)
- Round 8 (2be1b1e): 0 DATA left after fixes. Fixed with tests (test58–60): size cleared with its boxes, failed new-tank
  Added entries keep the animals, Paid needs a count, Start This Tank on a future date, Phone Data messages after
  Import/Cancel, Use on the first tap, Money tile Auto follows this year's sales. Left (COSM): Reptile By Animal ignores
  the year picker (reptile card, other session); a Dose with a blank product saves; no double-tap guard on Send Feedback.
- Since round 7: renamed to Siphon (`app.siphon.tanks`), tank size fields, Founders removed, blank Water Change = 0,
  new-tank livestock logged as Added, Money tile auto/slim with a year picker, visual-audit fixes, no HA password,
  Send Feedback (hidden until an address is set). Round 8 tests these (diff `d8fe8cc..HEAD -- app cards`).
- Play Store: Stephen goes straight to the closed test (12 testers, 14 days). Steps in `store/PLAY_CONSOLE.md`.
- Round 7 (d8fe8cc, stream A): clean apart from one edge Stephen chose to leave (2026-12-16): when a count lowered by hand in Edit Tank
  is more than what is left after earlier entries are deleted, the tank goes to 0 on the way and the final count can
  depend on delete order (A7/g2.js: 3 or 5). Everything else was clean. Next: Stephen's device checklist.
- Rounds 1–6 done. Round 6 (f66c75c) found 1 data bug (a count changed by hand in Edit Tank between entries was
  lost when an earlier entry was deleted), fixed with test57 part 5 and in `script.fish_log_remove`; round 7 reruns A.
- Earlier: Round 4 (122673c) found 6 data bugs, round 5 (e32bdb4) found 2 (a deleted Count's number came
  back; a Loss that had taken a row to 0 made later deletes order-dependent). All fixed with tests (test56, test57,
  test50): deleting an entry now replays the later entries of its row, so any delete order gives what replaying the
  entries left gives. `script.fish_log` and `script.fish_log_remove` in Home Assistant match the app (checked on
  ~3,000 generated cases against the app code, plus a live template run). 
- Known and left (low): deleting an entry changed in Edit Entry takes back the amount it changed the tank by, not
  the edited amount (follows from "editing doesn't change the tank count"); a Count typed with a loose name that leaves the number unchanged is not seen as a recount;
  entries with no `ts` (none are written today) are ordered first when later entries are brought in step.
- Free regression tests: `npm test` (test2–test60) runs on every push in GitHub. test54 is the phone-storage crash
  test (60,000 random cut-off saves plus full-storage start-up). test52's screen-size measurements run in Chromium,
  which CI now installs (the test fails in CI if the browser is missing, rather than skipping).
- Helpers: `app/www/card/` only exists in the APK build; helpers copy `cards/shared.js` and `cards/animal-room-cards.js`
  into a scratch copy of `app/www/card/`.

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
- A brand-new user sees "Welcome To Siphon" (the app is named Siphon; the HA card stays "Fish Room") and `#firsttank`. Phone Data is `#dataopen`, back is `#back`.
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

## Next, after the clean round and Stephen's device checklist (agreed 2026-12-16)
One copy of the fish rules: the HA dashboard card runs `app/www/fishlogic.js` (bundled into dist) for logging, delete,
undo and tank edits, and saves through the plain todo actions, as the phone app does. Keep `script.fish_log` only for
voice (test35 checks it); retire `script.fish_log_remove` once the card no longer calls it. Add a test that runs the
card against a fake HA with real todo actions, including a save that fails halfway. Phone app untouched.

## Open questions for Stephen (not blocking testing)
- Whether to allow deleting a tank (today: Archive only).

## Stephen's device checklist (~20 minutes, after the clean round)
Install over the old build (data kept) · icon and splash · Share and Copy · HA sign-in survives a restart ·
Android back gesture closes popups, not the app · keyboard never covers the field being typed in · fold open and
closed (if on a foldable) mid-form.
