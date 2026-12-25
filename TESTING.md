# Siphon App: Test Campaign (Supervisor Notes)

The app (Android, Capacitor) is the main product; most users will never link Home Assistant. The HA link is hidden
(7 taps on the build line, GitHub test builds only: Play builds ignore the taps since 2026-12-22; no password, his HA login protects the data) and is Stephen-only. This file is the plan a fresh supervisor session
follows. Code rules are in `AGENTS.md`; the release steps are in `CLAUDE.md`.

## Where things stand (2026-12-22)
- Since round 8, a lot of new code went in fast (Dec 19–22), checked by unit tests (test93–test117, `npm test`
  runs test2–test117) and one Claude review round (2026-12-22, no Duet: credits ran out). That review found 7 bugs
  and 6 risks, all fixed with test117. Duet's last run was ZR2 on build 88 (Dec 20); its blocker is fixed.
  New since then, none of it seen by Duet yet:
  - Money: periods / arrows / Year+Month pickers, Breakdown (Category, Tank, Item, Who, Platform) with drill-down,
    sortable columns, inline row details, Transactions with filters and search, fees (count as Spent), platform /
    From fields, rename-everywhere, Need A Look, month table, whole dollars on narrow screens, export per period.
  - Online orders (Not Arrived Yet → Arrived with dead-on-arrival / Cancel), linked entries.
  - Edit Entry row picker (rename / new row / keep / add to), Count row preselection, Log Something resets fields.
  - Equipment action words (Cleaned / Checked / Refilled / Replaced…, CO2 two buttons), Last Filter Clean uses gear
    dates, Edit Tank cleaned date later than before logs a clean.
  - Google Play Billing for Siphon Pro (`app/www/billing.js`, plugin `@capgo/native-purchases`, product
    `siphon_pro`; test builds and Pro-for-everyone builds never call billing). Not yet tried on a phone: needs the
    product made in Play Console and license testers (store/PLAY_CONSOLE.md 3b).
  - HA scripts: `fish_tank_update`, `fish_log` and `fish_log_remove` stamp `fat` per setting / gear piece.
- Next Duet round (when credits renew): re-run the A sync checker and Z3 with the new fields (fee, platform, seller,
  order, orderId, act), then a money + orders user journey and two-phone order arrival.
- Tests that use dates pin both the page and Node clocks (fixed Dec 21 2026); a test that reads the real clock
  breaks when the date rolls over (happened 2026-12-22).
- Store screenshots: `node scripts/store-shots.js` (made-up data, hobbyist-first set of 8).

## Earlier status (2026-12-16)
- Round 8 (2be1b1e): 0 DATA left after fixes. Fixed with tests (test58–60): size cleared with its boxes, failed new-tank
  Added entries keep the animals, Paid needs a count, Start This Tank on a future date, Phone Data messages after
  Import/Cancel, Use on the first tap, Money tile Auto follows this year's sales. The 3 COSM items were fixed after:
  Reptile By Animal says it covers all years when a year is picked; a Dose needs a product; Send Feedback opens once.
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
  the edited amount (no longer applies: counts are recounted from the log); a Count typed with a loose name that leaves the number unchanged is not seen as a recount;
  entries with no `ts` (none are written today) are ordered first when later entries are brought in step.
- Free regression tests: `npm test` (test2–test60) runs on every push in GitHub. test54 is the phone-storage crash
  test (60,000 random cut-off saves plus full-storage start-up). test52's screen-size measurements run in Chromium,
  which CI now installs (the test fails in CI if the browser is missing, rather than skipping).
- Helpers: `app/www/card/` only exists in the APK build; helpers copy `cards/shared.js` and `cards/animal-room-cards.js`
  into a scratch copy of `app/www/card/`.

## What the emulator proves (every APK build; test rounds don't re-check these)
`.github/workflows/emulator.yml` runs `scripts/emulator/device_check.py` on an Android 15 (API 35) Pixel 6 emulator after
every `apk` build (and on pushes to `scripts/emulator/`). Its job summary lists every check; screenshots and the Android
log are in the `emulator-shots` artifact (44 checks, ~6 minutes with the cached emulator). A red run means one of these
broke on a real device:
- **Update:** the previous build installs and opens; a tank saved in its storage is still there after the new build
  installs over it.
- **New user:** a fresh install opens on "Welcome To Siphon"; Add Your First Tank → type a name → Save shows
  "✅ Added …"; the tank opens; 💧 30% WC shows "✅ Logged: … Water Change · 30%" and the entry is in the saved log; Back
  closes the tank and the app stays open.
- **Restore:** a backup in Downloads, picked in Android's own file picker from Phone Data → Import File, shows Backup
  Found; Replace Everything imports it; On This Phone, the saved lists and the main screen all show its tanks and
  log entries (6 and 82 today), and the tank made before is gone.
- **Navigation and Back (Redesign B):** the bottom bar has Tanks / Today / Money / More and Siphon opens on Tanks; a tank
  opens as a page; Back goes Water tab → Overview, closes the Log sheet, then the page (to Tanks); Today → Tanks; a More
  screen → More's list → Tanks; only Back on Tanks leaves Siphon. (Restore now goes More → Backup & Restore.)
- **Widget (Siphon Pro, test build):** the real widget on a home screen (`scripts/emulator/widget-host`, a test-only
  home app that binds it) draws its rows (not "Loading…") with a "N Due" header; no RemoteViews / widget error in the
  log; the first tap on a water change row says "Tap Again To Log", the second "Logged · Tap To Undo"; opening Siphon
  from the widget shows "✅ Logged From Widget: …", the saved log has exactly one new entry for that day, and the row
  leaves the widget.
- **Smart Reminders (step E; builds with `app/www/habits.js`, an older APK notes it as skipped):** a tank with water
  changes every 6 days and no schedule, written to the app's storage, shows "Your Usual Rhythm · Water Change: Every 6
  Days" in its popup; Turn On Phone Reminders hands the native side a plan (`shared_prefs/siphon_reminders.xml`) with
  "Rhythm Tank: Water Change usually every 6 days, it's been 8." on Dec 22 and none before; with the clock moved to Dec 22
  at the reminder time and the alarm's broadcast sent to `ReminderReceiver`, the real notification posts with that line
  (`dumpsys notification`). The clock goes back to Dec 20 after.
- **Always:** no Siphon crash, ANR or uncaught JavaScript error in the Android log.
The emulator's clock is Sun Dec 20 2026 ~10:00 (the day `scripts/emulator/seed-backup.json` is dated for). Not covered
there: Google Play Billing, Home Assistant sign-in and sync, sharing, notifications, photos, a phone's own launcher
(Pixel Launcher is switched off, see below), fold / rotation, other Android versions. test160 checks every app text the
script waits for still exists, so a renamed button fails `npm test` first; test161 runs the restore and widget-row
steps in the browser rig.
- **Old flake, fixed (2026-12-23):** "a fresh install of the previous build opens" failed in 7 of ~40 runs: the Pixel
  Launcher hit "isn't responding" on a cold boot and its dialog covered the app for the whole run. The test home screen
  now replaces it before anything opens, the Pixel Launcher is switched off, and any other system "isn't responding"
  dialog is answered (Wait) and noted (one about Siphon fails the run). Quick Tips is skipped wherever it shows.
- Store screenshot 3 (the widget) is the real widget from the emulator, framed by `scripts/store-shots.js`
  (`DEVICE_SHOTS=<emulator-shots folder> node scripts/store-shots.js 3`; CI does it in the `store-shot-widget`
  artifact). Without a device shot, store-shots.js still draws its browser copy.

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
- **The rig serves `app/www/card/`, a gitignored copy that goes stale.** Before any rig run, refresh it with
  `node app/scripts/copy-card.js` (it only writes that ignored folder), or the helper tests old code (two did on 2026-12-23).
- A brand-new user sees "Welcome To Siphon" (the app is named Siphon; the HA card stays "Fish Room") with `#guidestart` (Set Up My First Tank, 3 steps), `#sampletank` (Explore With A Sample Tank) and the links `#firsttank` (the full Add Tank form) and `#restorebtn`. Phone Data is `#dataopen`, back is `#back`.
  Stored data: `localStorage["fishroom/<list>.json"]`.
- Report: each finding with severity DATA / BROKEN / CONF / COSM, a script that reproduces it plus its output,
  expected vs actual, file:line if known; what was and wasn't covered. Only reproduced problems; no padding, no
  fix code. Under ~500 words.

## Already decided: helpers must not report these
No Delete Tank (Archive only) · a livestock number is its baseline plus the log in date order (Edit Entry and Delete recount; no Recalculate; no "Count Kept"; voice stays incremental) · `count: null` = not counted ·
changing the type in Edit Entry doesn't change fields · update check / store listing · sync behaviour · CSV
"Moved to X" uses the old tank name · reserved name "General" · invisible characters in names · entry-form typing
lost on Edit Tank + Cancel · delete toast showing the edited count · DST sortKey · deleting the Dec 10 then Dec 15
filter clean leaves Dec 10 · Move undo being two saves · same-name gear sharing an fx key · long names cut in select
boxes · Isopod header on 2 rows at 561px+ · a count changed in Edit Tank is logged as a Count entry (by design, so the history explains every number) · Qty carrying
from a refused Sale to Expense · "undone" notice after a "Not saved" while storage is still full · supply delete
being two saves (owner sync only) · the toast covering a button at 200% text (tap closes it) · no upper limit on
Fed amount · old entries from before `fx` existed, edited to a new tank · "Import didn't finish" wording on
restore · a kill before the journal was written loses that save (no success toast was shown).

## Done: one copy of the fish rules (2026-12-16)
The dashboard card runs `app/www/fishlogic.js` and saves with plain todo actions (see AGENTS.md); test61 covers parity
with the phone, a save failing halfway, and saves made at the same time.

## Open questions for Stephen (not blocking testing)
- Whether to allow deleting a tank (today: Archive only).

## Stephen's device checklist (~20 minutes, after the clean round)
Install over the old build (data kept) · icon and splash · Share and Copy · HA sign-in survives a restart ·
Android back gesture closes popups, not the app · keyboard never covers the field being typed in · fold open and
closed (if on a foldable) mid-form.
**Cloud Backup (test140–146 cover the rules with a fake plugin; these need a phone, Pro):** ☁️ Back Up To Google
Drive → Android's save screen offers Google Drive → save "Siphon Backup.json" → toast "Backed Up To Google Drive", and
the file opens in the Drive app (readable JSON, photos inside) · 📁 A Folder: check whether Google Drive is offered in the
folder picker at all (expected: not, or greyed out; if it is, pick a Drive folder and confirm dated files appear) and
pick a phone folder: dated `siphon-auto-…` files appear, the status warns "on this phone only" · leave the phone
overnight with Siphon closed → next morning the status shows a time around 3 AM (WorkManager ran) · close and reopen
Siphon: still chosen (permission kept), and after a phone restart too · airplane mode, Back Up Now: Drive queues it or
a clear ⚠️, never silent · delete the backup file in Drive → reopen Siphon: ⚠️ "The Backup File Is Gone" + toast ·
second phone (or after Clear Data): Restore From A Backup → Backup File → pick "Siphon Backup.json" → ⏸️ status, one
copy listed with tank / entry / photo counts → Import → tanks, log and photos back, then the next backup goes to the
same file · 📄 Existing File on a backup from another phone: ⏸️, nothing written until Restore or Back Up Now · Free
(Preview Free): ⭐ Pro badge, the nightly job stops · install over the old build: data kept, the section appears.

**Reminders you can act on (Siphon Pro, device only):** turn Phone Reminders on (Android 13+ asks; refuse once: the
explanation and ⚙️ Open Notification Settings show, allow there and come back: they turn on by themselves) · Send A
Test Reminder arrives on the "Phone Reminders" channel · set the time 2 minutes ahead with 3+ things due: one bundle,
one sound, a task per notification with Log It / In 2 Hours / Tomorrow, a water test with Open (opens the test form) ·
Log It with Siphon swiped away: "Logged ✓ · Tap To Undo" for ~6 s then gone, the widget shows it ticked, open Siphon:
one "Logged From Widget" toast with Undo, the entry dated today, logged once · Log It, then tap the notice: back with
its buttons, nothing logged · Log It with Siphon open: logged a few seconds later, one toast · In 2 Hours: comes back
(set the phone clock ahead, or wait); log it in Siphon first and it doesn't · restart the phone before the reminder
time: it still comes · One Summary: a single notification · a quiet day: none that day · Free (Preview Free): none.

**Play review (test420–421 cover the rules with a fake plugin; these need a phone and a Play-installed build):** on a
GitHub test APK nothing ever asks (expected) · Settings → About → Rate Siphon On Google Play opens the Play Store app on
Siphon's listing, toast "⭐ Opening Siphon On Google Play…"; on a phone without the Play Store the web page opens instead
· on the closed-test (Play) build, with the counters pre-met (install 7+ days ago, opened on 5 days), log a water change
on a phone with 10+ (wait a minute after opening first): a few seconds later Play's own review card slides up, nothing
in front of it, no toast either way; or share a tank from Share Tank · log another water change the same day: no card
(90-day spacing) · Play may show nothing at all (its quota, or a review already given): that's expected, not a bug ·
to see the card again use an internal test track account that hasn't reviewed (internal app sharing shows it with the
submit button greyed out).

**Stocking Planner (tests 1370–1375 cover the rules and screens; a quick look on a phone):** Tanks ⋮ → Plan A Tank →
New Plan: type a name and 29 gal, search Neon Tetra and tap it (6 added, toast), add Pygmy Cory, − / + change counts,
the summary updates (Stocking %, Shared Water, Group Sizes, Good Additions); tick Planted: Plant Ideas · add Angelfish:
"Angelfish may eat Neon Tetras…" under Conflicts · ✕ a species: toast with Undo puts it back · Back: "✅ Plan Saved",
then the list · Free (Preview Free): a second New Plan opens Siphon Pro · a tank page ⋮ → Plan Additions: its linked
livestock shows "N Already In" · Turn Into Tank: a Planned tank with targets and the species; Undo removes it · Share
Plan opens the share sheet with the list (no verdicts) · Export → Full Backup, restore it: the plans come back.
