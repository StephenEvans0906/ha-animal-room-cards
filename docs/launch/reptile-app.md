# Reptile Room App: First Version (2026-12-24)

Branch `claude/app-reptile`. Working name **Reptile Room**, placeholder ID `app.onemoretank.reptiles` (test builds add
`.test`, named "Reptile Room Test"). Tests: test900–test902.

Test APK: https://github.com/StephenEvans0906/ha-animal-room-cards/releases/download/reptile-latest/reptile-room.apk
(Test build 3, from c53d0b8; the later commits change only docs and the emulator check). Screenshots: `docs/design/reptile-app/`.

## How It's Built

- **Its own folder, `apps/reptile/`**, so Siphon's `app/` is untouched. `git diff origin/claude/launch-integrate -- app/`
  is empty on this branch. test902 checks that Siphon's app ID, copied card files and workflows (apk, play, ios) don't
  build or publish anything from `apps/`, and that nothing in `app/` refers to `apps/reptile`.
- **One identity file: `apps/reptile/app.config.json`.** It holds the app ID, name, test name, developer, the free animal
  limit, the colors and the feedback email.
  - `scripts/configure.js` writes `capacitor.config.json` and `www/config.js` from it.
  - `android/app/build.gradle` reads it directly: applicationId, app name, widget name, colors.
  - test902 fails if any other tracked file repeats the app ID.
  - To rename before the first upload, edit that file and run `node apps/reptile/scripts/configure.js`.
  - The Java package `app.onemoretank.reptileroom` is internal. Users never see it and it doesn't need to change.
- **Same rules as the dashboard.** Every record is made by `app/www/reptilelogic.js` (ReptileLogic), already
  parity-tested against the HA scripts in test210. The app copies the file at configure time and changes nothing in it.
  - Records keep Home Assistant's todo-item shape, so an HA sync can be added later.
  - App entries get `app-…` ids, never `ha-…`.
  - Deletes write markers to a `deleted` list for sync.
- **Web app** (`apps/reptile/www`):
  - `rmodel.js`: a pure model of due dates, freezer, alerts, Today, money and widget rows.
  - `rstore.js`: storage. Each save keeps the previous copy as `.bak`. It uses Capacitor Filesystem on the phone and
    localStorage in a browser, and handles backup files.
  - `rapp.js`: the screens.
- **Android** (`apps/reptile/android`): Capacitor 9.2 with the same SDK levels as Siphon. MainActivity passes the system
  insets to the page, copied from Siphon.
- **Due Today widget**: the `ReptileWidget` plugin, which takes `update({data})`.
- **CI**: `.github/workflows/reptile-apk.yml` runs on pushes to `claude/app-reptile` only. It builds the debug APK and
  publishes it to the `reptile-latest` prerelease; it never touches `app-latest` or `play-latest`.
  - `.github/workflows/reptile-emulator.yml` with `scripts/emulator/reptile_check.py` checks the real APK on an API 35
    emulator. It fails the job on any of these:
    - the app crashes or its process dies;
    - the first-run screen or the 5 tabs are missing;
    - adding an animal named Noodle doesn't show its card;
    - Android Back from Today doesn't return to Animals.
  - The same check binds the widget, which drew "Nothing Due Today". A widget failure is only a warning.
  - Green: https://github.com/StephenEvans0906/ha-animal-room-cards/actions/runs/51665739425
  - Its `workflow_run` trigger only starts from the default branch, so it runs after reptile-apk only once it's on main.
  - **After merging to main, change its `branches:` to `[main]`,** or it won't build any more.

## What Works

- **Bottom tabs**: Animals (first), Today (with a due badge), Log, Money, More.
  - A floating ✏️ Log button on Animals; the other tabs have buttons in the top row.
  - Bottom sheets for every form.
  - Proper empty states on each tab.
- **Animals**:
  - Photo cards. A photo is shown whole and never cropped, with a blurred copy filling the edges.
  - A card without a photo is compact.
  - A colored edge shows the status: OK, due, late, or in blue.
- **Animal page**:
  - The photo, or an Add A Photo band if there isn't one.
  - The status line and quick buttons: Fed (one tap, also takes the feeder out of the freezer), Refused, Weigh, Shed,
    In Blue, Care, Note, More.
  - Overview: last fed, feeding schedule, last shed with the average gap, weight in g and oz, a weight chart, alerts,
    and the care schedule with Done buttons.
  - History, with tap-twice delete.
  - Details: Edit, Change Photo, Archive (tap twice), Delete (tap twice; removes its history, with Undo).
- **Feeding rules**:
  - Next feed is the last feed plus Feeds Every.
  - After a refusal, it is offered again after N days (a setting, 4 by default).
  - In blue pauses feeding; a shed after blue makes the next feed due the day after.
  - An optional Feeding Day (for example Saturdays) moves next feeds to that day, like the dashboard's Saturday rule.
  - "No Schedule" when Feeds Every is 0.
- **Alerts**: 3+ refusals in a row; losing weight over 3+ weighings; a retained shed; Shed Due Soon (from the shed
  rhythm).
- **Care schedules** (every N days): Misting, Fresh Water, Spot Clean, Substrate Change, Calcium / Vitamins, Soak, UVB
  Bulb Change. Each counts from the day it was set or last done.
- **Freezer**:
  - Feeder sizes, each with a count (last Recount + Bought − Pulled), weeks left and who eats it.
  - A low warning at a set number, or when less than 2 weeks are left.
  - Bought with price (sets the cost per feeder), Recount, Edit/Hide.
  - Deleting a feed also deletes its pull.
- **Today**: late and due feeds (Fed / Refused buttons), care due or late (Done), alerts, sheds due, low feeders
  (Bought), Coming Up This Week, and freezer chips.
- **Log**: everything, newest first, grouped by day, with filters (Feeds, Sheds, Weights, Care, Health, Breeding,
  Freezer) and Show More.
  - Breeding is logged as Paired / Clutch Laid entries.
- **Money**: This Month, This Year and All Time (In / Spent / Net; sale fees count as spent).
  - Purchase and Sale sheets with categories.
  - The price paid for a new animal is logged as a purchase.
- **More**: Freezer, Archived Animals, Settings, Backup & Restore, Reptile Room Pro, Send Feedback (email), and the
  build line.
- **Backup & Restore**:
  - One JSON file (`reptile-room-backup`) with photos.
  - It is shared through Android's share sheet.
  - Restore checks the file first and asks before replacing.
- **Every save shows a toast**, with Undo where it makes sense. Undo is all-or-nothing and refuses if something changed
  since. A failed save puts everything back and says why.
- **Input checks**: required fields, numbers, no future dates, no duplicate names (case ignored), Title Case names.
- **Units**: US units (oz beside grams, °F), mL for medication doses.
- **Android Back**: sheet → animal page → More screen → Animals → leave.
- **Layout**:
  - Safe areas: notch and gesture bar.
  - Large text at 130%: checked on screenshots.
  - No sideways scrolling at 320 px.
  - Fold: 2 columns from 560 px, 3 from 900 px.
- **Home Assistant link**: hidden. Seven taps on the build line only say it isn't in this version.

## Decisions For Stephen

1. **Name**: see `docs/launch/reptile-names.md` (20 checked ideas). The top 3 are **Basker**, **Tongs** and **Sunspot**.
   Avoid Scute (an offline reptile tracker already uses it) and Brumate (a drinkware brand).
2. **Free limit and price**: the placeholder is 5 active animals free (archived animals don't count). Change it with
   `freeAnimalLimit` in `app.config.json`; the gate is `Gate` in `rapp.js`.
   - Pro prices are not set. Siphon's would be $4.99/month, $39.99/year or $99.99 lifetime.
   - Billing isn't wired yet. Test builds have an "Unlock (Test Build)" button on the Pro sheet.
3. **Icon**: the launcher icon is a placeholder gecko in amber on dark brown.
4. **Grams vs ounces**: weights are typed in grams (what keepers use), and ounces are shown beside them. Say if you want
   them typed in ounces.

## What's Left

- iPhone project (`apps/reptile/ios`) and an iPhone widget. Nothing iOS is done.
- Billing (Play/App Store purchases), copied from Siphon's `billing.js`.
- Editing a log entry. Today you can only delete it and Undo; there's no ✏️ edit yet.
- Gear list with dates, supplies, online orders, medication courses (days, dose given), quarantine countdown, search,
  photo per entry, CSV export, phone reminders (notifications).
- Owner-only Home Assistant sync (Siphon's `sync.js` / `haauth.js` pattern, 7 taps plus a password, off in store builds).
- Test rounds per TESTING.md (users, careless input, code review), a visual audit, store screenshots with captions, a
  feature graphic, a privacy page, and an upload key and Play listing for the new app ID.
- `store/reptile/listing.md` is a draft written from the brief; check its feature lines against the app before upload.

## Shared Files Touched

- `test/run.js`: appended test900, test901 and test902.
- New files only: `apps/reptile/**`, `.github/workflows/reptile-apk.yml`, `test/test900-902.js`, `docs/launch/reptile-*.md`,
  `docs/design/reptile-app/`, `store/reptile/`.
- No changes to `app/`, `cards/`, `dist/` or `app/www/reptilelogic.js`.
