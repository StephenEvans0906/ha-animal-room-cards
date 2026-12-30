# Leaflitter (The Isopod App): First Version (24 Dec 2026)

Branch `claude/app-isopod`. The Isopod Grove Home Assistant card turned into its own offline phone app, Android first and
ready for iPhone, with a phone layout like Siphon's. Working name **Isopod Grove**, placeholder ID `app.onemoretank.isopods`.

**APK (test build):** https://github.com/StephenEvans0906/ha-animal-room-cards/releases/download/isopod-latest/isopod-grove.apk
(release `isopod-latest`; the build number is in its notes). It installs as "Isopod Grove Test" (`app.onemoretank.isopods.test`), next to Siphon.
**Screenshots:** `docs/design/isopod-app/` (phone 412 px, 130% text, Fold open 884 px, small phone 360 px; `capture.js` makes them again).

## How it is built (and why Siphon is untouched)

- Everything lives in `apps/isopod/`. Nothing under `app/` (Siphon) changed. test950 checks this:
  - Siphon's build copies no Isopod file.
  - Siphon's APK workflow ignores changes to the Isopod app.
  - Building the Isopod app writes nothing in `app/` or `cards/`.
  - The dashboard card draws the same page and popup whether or not the app layout is loaded.
- **One config place:** `apps/isopod/app.config.json` holds the name, app ID, test name, free-tier limit, feedback address and colors.
  - `scripts/build.js` writes `capacitor.config.json` and `www/appconfig.js` from it.
  - test950 checks that the ID appears nowhere else.
  - **Rename before the first Play upload:** an app ID can never change after that.
- **Same rules as the dashboard:** the app runs the real Isopod Grove card (`cards/isopod-room-card.js`) and its rules (`app/www/isopodlogic.js`).
  - It runs on Siphon's phone Store (`app/www/store.js`, copied as is), so saves are journaled and crash-safe.
  - `apps/isopod/src/isohass.js` stands in for Home Assistant. It is a copy of Siphon's `localhass.js` with the isopod lists.
  - `isoscripts.js` runs the two scripts the card calls:
    - `isopod_log` is `IsopodLogic.isoLog`, which test258 already keeps in step with the HA script.
    - `isopod_add` copies `script.isopod_add`, which I read from Home Assistant (read only).
  - There's no AI care research and no Ask box in the app. Care cards are written by hand with ✏️ Edit Care.
- **Phone layout:** `apps/isopod/src/isolayout.js` (`ARC.ISOAPP`).
  - The card draws it only when the app passes `layout: "app"`.
  - The only card change is that one hook in `_render`, plus "Researching Care…" no longer showing when research is off.
- **Android:** the project is generated in CI (`cap add android`), then `native/android/` is applied on top:
  - MainActivity with the safe-area insets, copied from Siphon.
  - The "Due Today" widget and its plugin.
  - An adaptive isopod icon.
  - Test-build name and signing (Siphon's public debug key).
- **CI:** `.github/workflows/isopod-apk.yml` runs on pushes to `claude/app-isopod` only.
  - It builds the debug APK, publishes it to `isopod-latest`, and runs an emulator start check (crash, page errors, screenshots as an artifact).
  - It never touches `app-latest` or `play-latest`.
  - **After the merge it won't run on `main`:** add `main` to its branches, or dispatch it by hand.

## What works

- **Tabs:** Colonies (first), Today, Log, Money, More, with a page title and that page's own buttons in a top bar.
- **Colonies:** colony tiles, two columns on a phone, three or four on a Fold or tablet. A floating 📝 Log button opens a "What Happened?" sheet:
  - Pick a colony.
  - Or Purchase, Sale / Trade, Tend All, Add Species.
- **Colony page:** the card's own page, shown as a bottom sheet:
  - Quick buttons: Misted + Fed, Protein, Calcium, Sale.
  - Status, weekly tending, care card (✏️ Edit Care), the log form (counts, mancae, mold/mites, treatment, split, loss, note).
  - Recent entries with edit and delete plus Undo, then Edit, Archive and Photo.
- **Today:** what's due, each row with a Done button:
  - Mist + Feed, then Protein, Calcium and Litter / Substrate Top-Up.
  - Problems with ✅ Cleared.
  - Online orders, and supplies that are low or expiring.
  - A "Coming Up" week.
  - Tend All in the top bar. "All Caught Up" when nothing is due.
- **Log:** every entry, newest first, with ✏️ edit and tap-twice delete (the card's rules: the colony is put back from `fx`). Show More pages through older entries.
- **Money:** the month and year tile, Purchase and Sale / Trade, the latest 8 entries, and See All Money (the card's full Money sheet).
- **More:**
  - Pro.
  - Daily Reminder.
  - Supplies.
  - Export (CSV or full backup, through the phone's share sheet).
  - Save A Backup File, and Restore From A Backup. Restore shows what's in the file, replaces everything, keeps a copy first and offers Undo Restore.
  - Phone Data, Send Feedback (an email with the build number), Privacy.
  - The build line.
- **Empty states** on every page, each with a next step: Add Species and Try Sample Colonies.
- **Daily Reminder:** off by default. When on, one notification a day at the chosen time, on each of the next 14 days that has something due, naming the colonies. Redone after every change.
- **Home-screen widget "Due Today":** up to 5 colonies and what each needs. Updated after every change, on resume and at midnight; tapping it opens the app.
- **Android Back** closes, in order: the app's own sheet, then the card's popup, then the Log sheet, then goes from any tab to Colonies, then leaves the app.
- **Free-tier gate,** in one place (`IsoPro` in `isoapp.js`, limit `freeColonies` = 3):
  - Refused with a toast at the limit: Add Species, Purchase → New Bin, a Split into a new bin, and Unarchive.
  - Archiving a colony frees a place.
  - Test builds are Pro for everyone, with "Preview Free Version" to try the limit (as in Siphon).
- **Owner-only Home Assistant link:** stays off. Seven taps on the build line only says it isn't in this build. There's no password or HA code in the app (test950).
- **Toasts never cover a sheet** (as Siphon): sheets and the app's own sheets end above the toast, the Log button rises over it, and a tap puts it away (Undo still works).
- **Photos in the backup file:** Save A Backup File (and the card's Full Backup) holds every colony photo. Restore adds them back: valid images on colony keys only, nothing on the phone removed. If photos can't be kept, the data still restores and the toast says so.
- **Pro billing behind `IsoPro`:** `apps/isopod/src/isobilling.js` is a copy of Siphon's `billing.js` (Siphon's file is unchanged), with the product IDs from `app.config.json` → `products` (placeholders: `isopod_pro`, `isopod_pro_sub` with base plans `monthly`/`yearly` and offer `yearly-trial`; iPhone `isopod_pro_monthly`/`isopod_pro_yearly`). It loads only in store builds with `proOnSale: true`; test builds never touch it. The Pro sheet then shows the store's prices, Buy, Restore Purchase and Manage Subscription. With `proOnSale: false` (now), store builds show the limit and "isn't on sale yet".
- **iPhone project:** generated in CI (`scripts/ios.js`: `cap add ios`) with the app's view controller, the IsoWidget plugin (same JS call as Android) and a WidgetKit "Due Today" widget (small, medium, large, Lock Screen), added to the Xcode project by `native/ios/add-widget.rb` and sharing App Group `group.<appId>`. `.github/workflows/isopod-ios.yml` compiles app and widget for the simulator on GitHub's Macs (unsigned, no Codemagic) and launches it.
- **Store pack:** `apps/isopod/store/`: icon 512, feature graphic 1024×500, and 7 captioned 1080×1920 screenshots from the real app with sample data (`make-store.js` makes them again after a rename). Privacy page: `site/isopod/privacy.html`, its own page so Siphon's stays as it is (noindex until release).
- **Rules followed:** toasts on every action, Title Case labels (test955 checks the app's own), US units, safe areas on all four sides, 48 px or larger tap targets, sizes in em so 130% text wraps instead of clipping, and the Isopod Grove theme (`I_THEME`) kept as is.

## Tests (test950-test961, all passing locally)

`test/iso-boot.js` boots the real app page in jsdom with the phone's files in memory.

- **950:** Siphon and the dashboard are unchanged; one config place; the build copies the shared files untouched; no secrets.
- **951:** `isopod_add` and `isopod_log` on the phone:
  - `isopod_add` matches the HA script. `isopod_log` gives the same results as `isoLog`.
  - IDs stay unique within one millisecond. That was a real bug: sample colonies got duplicate IDs, and a restore dropped them.
  - A failed save changes nothing.
- **952:** the layout flows: tabs, empty states, add, Log sheet, colony page, quick logs, Today Done, Back, feedback, the 7 taps.
- **953:** the Pro gate on every path.
- **954:** backup to restore round trip, Undo Restore, bad files refused, CSV through the share sheet, widget data.
- **955:** reminders (on, time, redone, off, blocked), layout rules, Title Case.
- **956:** the toast never covers a sheet; photos in the backup file and back.
- **958:** fixes from the first code review (below).
- **961:** the two shared-rule fixes (below), checked in the rules and through the card in the app.
- **960:** fixes from test round 2: Today's On Order rows, typed edits never dropped silently, no research promised.
- **959:** the colony follows its log on the phone: Undo, delete and Edit Entry recount; a deleted Split puts both colonies back; a negative rough count is refused.
- **957:** store billing with a fake Google Play: prices, trial, cancel, buy, restore; nothing loaded when not on sale or in test builds.

## Code review round 1 (Sonnet reviewer, all fixed with tests in test958)

1. **DATA:** a Full Backup from the card's own Export (records saved as `data`) read as all-damaged, and Replace Everything then emptied the phone. Now that format restores, and a backup with nothing usable is refused with nothing changed.
2. **DATA:** photos of log entries (`row:iso-…`) were left out of the backup. They're included now.
3. **DATA:** the restore size limit was 50 MB, smaller than a photo-heavy backup. Raised to 400 MB.
4. **DATA (minor):** a photo read failure during backup was silent. It now says so before sharing.
5. **BROKEN:** two Add Supply buttons once a supply existed, and the big one did nothing. Now there's one.
6. **BROKEN (Pro gate):** Undo on "Archived …" could bring a 4th active colony into the free version. Now it's gated.
7. **BROKEN:** a colony overdue after the reminder time got no reminder until its next due day. Overdue care now carries to the following days.
8. **BROKEN:** the widget only knew "today" from when the app last ran. The app now sends 7 days, and the widget (Android and iPhone) picks today's by its own clock.
9. **CONF:** Undo Restore was only in a 12-second toast. It now stays in More as Undo Last Restore.
10. **CONF:** Back or a tab change silently dropped an entry being edited. Back now closes the edit and says "Discarded Changes".
11. **CONF:** a double tap on Try Sample Colonies warned "already a bin". Samples are now added once.
12. **COSM:** the backup file name used the UTC date. It now uses the phone's date.

Also: on the colony page, the Misted + Fed button lit up as done while its row said overdue. It now follows the misting schedule, like the tiles. This is in the card, so the dashboard gets the same fix.

## Careless-user test round 1 (Sonnet tester, Playwright on the browser preview)

1. **DATA (fixed, test959):** on the phone, Undo, delete and Edit Entry never put the colony back (count, dates, tended, problem), though the toasts said they did. The card reads fresh lists through `todo.get_items`, which the app's Home Assistant stand-in didn't answer. It does now. This was a release blocker; nothing had shipped beyond the test APK.
2. **DATA (fixed):** Add Species accepted a negative rough count ("-5"). Now it's refused, as Edit and Count Update refuse it. "lots" is still allowed by design and shows as Not Counted.
3. **COSM (fixed):** "All 1 Colonies Tended" now reads "Your Colony Is Tended". The Added line no longer shows "~~40".
4. **Not changed (shared card behavior, same on the dashboard):**
   - A Count Update backdated to before the colony was added still replaces the count. This is the shared isopod rules (`isopodlogic.js`, kept in step with the HA script), so a change belongs there for both.
   - Loss or Sale with How Many blank logs without changing the count, and doesn't say so.
   - A trade with a fee and no price warns "Fees more than the price?". That text is in `shared.js` and isn't Title Case.
   - Deleting a log entry is tap-twice, with no Undo.
   - ✕ after renaming a colony went to `about:blank` in the browser preview (history). In the app there's no earlier page, so it shouldn't leave; check on a phone.

## Test round 2 (Sonnet tester: orders, free limit, reminders, CSV, restore, Back)

1. **BROKEN (fixed):** Today's On Order rows were blank. They now show the item, colony, date and Open.
2. **BROKEN (fixed):** Back or a tab change from an entry edited on the Log tab dropped the typing silently. It now says "Discarded Changes".
3. **BROKEN (fixed, in the card):** a typed Arrived Alive number wasn't counted as typed, so closing didn't warn.
4. **CONF (fixed, in the card):** Purchase → New Bin said "Care Research Is Running" where research is off (the app).
5. **Not changed (shared card behavior):**
   - Undo of an all-dead arrival into a new bin leaves the count at 0 instead of blank.
   - Back on Money's period picker closes the whole Money sheet.
   - A new springtail culture is due for misting at once, and its Added date shows as YYYY-MM-DD.
6. **Decision for Stephen:** restoring a backup with more colonies than the free limit is allowed. It shows "5 of 3 free colonies used" and new ones are refused. Nothing is ever hidden or locked.
- **Worked:** orders (arrive with DOA, cancel, undo), every free-limit path, reminders and widget after archive, CSV contents (with formula guarding), backup → restore → Undo Last Restore with supplies and photos, Back in every sheet, treatments and problems.

## Renamed To Leaflitter (Stephen, 24 Dec 2026)

Briefly called Corkbark; Stephen then swapped the names: the reptile app takes Corkbark, and this app is **Leaflitter**.

- **Changed to Leaflitter:**
  - App name "Leaflitter" and test build "Leaflitter Test".
  - Store title "Leaflitter: Isopod Keeper" (25 of 30 characters), the listing, the privacy page, and the Pro name.
  - Store images, made again with `make-store.js`.
  - Backup file name `leaflitter-backup-<date>.json`, and the feedback subject.
  - APK `leaflitter.apk` on the same `isopod-latest` tag: https://github.com/StephenEvans0906/ha-animal-room-cards/releases/download/isopod-latest/leaflitter.apk. The workflow removes the old `corkbark.apk` from that release, so nothing on the isopod side says Corkbark.
- **Unchanged:** the app ID `app.onemoretank.isopods`, the folder `apps/isopod`, the backup format name `isopod-backup`, and the dashboard card (Isopod Grove).

## Shared Isopod Rules: Two Fixes (Dashboard And Leaflitter, test961)

1. **A Count Update dated before the colony was added no longer replaces its count.** The colony's "Added" entry (with its rough count) now counts as a known count in `IsoLogic.adjust`. Older colonies without an Added entry behave as before.
2. **Undo of an arrival with 0 alive into a new, uncounted colony leaves it uncounted (blank), not 0.**

- **Still open (Home Assistant side):** `script.isopod_log` itself still writes a backdated Count Update's number. The card puts the colony right at its next save for that colony.
  - `isoLog` (the JS copy) was left as is so the parity test (test258) still matches the live script.
  - To fix the script too, it would skip a Count Update dated before the bin's `added` date; then update `isoLog` and test258's recorded results together.

## Decisions for Stephen

1. **The name: decided, Leaflitter** (Corkbark went to the reptile app). (`docs/launch/isopod-app-names.md` has the other ideas.)
   - Pillbug, Burrow, Understory, Lichen and PodKeeper are taken.
   - The ID `app.onemoretank.isopods` doesn't contain the name, so it can stay whatever the name is.
2. **The ID itself.** Confirm `app.onemoretank.isopods` (or e.g. `app.onemoretank.grove`) before the first upload.
3. **Free limit and price.**
   - 5 active colonies free (3 until Stephen raised it, Dec 30 2026). Prices decided (Stephen, 24 Dec 2026; see docs/launch/bundle-pricing.md on main): Leaflitter Pro $2.99 a month, $19.99 a year with a 7-day trial, $44.99 lifetime. Set the same prices on the Play and App Store products.
   - `proOnSale` is false: store builds show the limit with no way to buy yet. Billing is wired: create the products named in `app.config.json` → `products` (or rename them there), then set `proOnSale: true`.
4. **Icon.** A simple gold isopod on moss green (vector, in `native/android/res/drawable/iso_launcher_fg.xml`). It's a placeholder.
5. **Feedback address.** It's `siphon.app.help@gmail.com` for now. Use a studio-wide address if you set one up (it's in `app.config.json`).

## What's left

- **Billing:** Stephen creates the Play products (and App Store ones for iPhone) and sets `proOnSale: true`. Then a real purchase test in the closed test.
- **iPhone:**
  - **Not compiled yet:** GitHub's Macs assigned no machine today. Siphon's own iOS runs were all cancelled with no runner too, probably the month's macOS minutes. `isopod-ios.yml` is ready (dispatch it with a runner choice). The Xcode project step (`add-widget.rb`) was run locally and adds and embeds the widget target; the Swift itself is unverified.
  - Signing, App Group and TestFlight (Codemagic or a Mac with the Apple account).
  - Siphon's extra iPhone polish (`ios.js`: text size, status bar) wasn't copied; safe areas come from CSS `env()`.
- **Owner Home Assistant sync:** port `sync.js` and `haauth.js` with the isopod lists (7 taps plus a password, off in store builds).
- **Store pack:** Play Console app, upload key (`scripts/make-upload-key.sh` on the HA box), data-safety form, the closed test with 12 testers. The images need making again after a rename (`make-store.js`).
- **Test rounds** (TESTING.md: A users and careless input, C code review) and a visual audit on a real phone. Nothing here was checked on a physical device. The emulator job passed (Android 15 Pixel 6: installs, opens, no crash, no page errors). Its screenshots are in the run's `isopod-emulator-shots` artifact; they weren't viewed from the cloud session.
- **Smaller items:**
  - Quick Tips tour.
  - Widget tap-to-log (Siphon's widget queue).
  - Reminders "Log It" action.
  - Supplies have no tab of their own (they're in More, and low ones show on Today).

## Shared files touched

- `cards/isopod-room-card.js`: the app-layout hook in `_render` and the research-off tile text. The dashboard output is unchanged (test950).
- `dist/ha-animal-room-cards.js`: rebuilt.
- `test/run.js`: test950-957 appended.
- New site page `site/isopod/privacy.html` (Siphon's `site/privacy.html` untouched).

Everything else is new: `apps/isopod/**`, `test/iso-boot.js`, `test/test950-955.js`, `.github/workflows/isopod-apk.yml`,
`docs/design/isopod-app/`, `docs/launch/isopod-app*.md`.
