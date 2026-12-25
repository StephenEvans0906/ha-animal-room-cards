# Device Checks (25 Dec 2026)

Four checks across Siphon, Corkbark and Leaflitter: reminders in real life, older and slower phones, speed with lots of
data, and screen readers. Branch `claude/test-device`. Repeatable tests: test1850, test1851 (on the `npm test` list).
Scripts: `scripts/device/` (perf, a11y, adb reminder steps).

## 1. Reminders in real life

**Checked:** the scheduling code of all three apps against the Android cases (restart, Doze / battery saver, exact
alarms not allowed, daylight-saving days, time-zone change, app update, backup restore, swiped away, many reminders),
including the Capacitor 9 local-notifications plugin source the room apps rely on.

| Case | Siphon (native SiphonReminders) | Corkbark / Leaflitter (@capacitor/local-notifications) |
|---|---|---|
| Phone restart | ReminderBootReceiver (BOOT_COMPLETED, QUICKBOOT) re-arms; a missed one still comes that day | Plugin's LocalNotificationRestoreReceiver re-arms; a missed one shows 15 s after boot; fired ones never come again |
| Doze / battery saver | setAndAllowWhileIdle | allowWhileIdle: true on every reminder |
| Exact alarms not allowed (Android 12+) | inexact on purpose, permission removed | **Was broken, fixed (below)** |
| Daylight-saving day | the app works out each day's time in local time; test870 | local `new Date(y, m, d, h)`; **test1850** checks New York in March and November |
| Time-zone change (travel) | re-read in the new zone without opening the app (ReminderClock, test870) | stays at the old zone's clock time until the app is opened (it re-plans on every resume). Left as is: see "for the owner" |
| App update | MY_PACKAGE_REPLACED re-arms | Android keeps alarms across an update; the app re-plans when opened |
| Backup restore (Android Auto Backup) | prefs come back, alarm is set when the app opens | same: set when the app opens |
| Swiped away from Recents | alarms stay | alarms stay |
| Force Stop in Settings | Android clears all alarms until the app opens (any app) | same |
| Many reminders (500 pending cap) | one alarm at a time | 7 (Corkbark) / 14 (Leaflitter) ids, cancelled before each re-plan, so no doubles |

**Broke and fixed:** Corkbark and Leaflitter scheduled reminders as *exact* (the plugin's default). With exact alarms not
allowed (Corkbark's manifest takes the permission out; on Android 14+ it is denied by default for new installs) the
plugin opens Android's "Alarms & reminders" settings screen on **every** schedule call, and both apps schedule on every
resume and every change. Now both pass `isExactNotification: false` (as Siphon does), and Leaflitter's
`scripts/android.js` also takes the exact-alarm permission out of its manifest (it declared it before). Test: test1850.

**On an emulator:** `scripts/device/reminders-adb.sh <package>` walks restart, Doze, battery saver, time-zone change and
kill, printing the app's pending alarm after each. Not run here (no emulator in this container, and the emulator
workflows test the APK built from main, which doesn't have these fixes yet). Worth one run after merge.

## 2. Older and slower phones

**Checked:** every JS file the three apps load (57) parsed at each ECMAScript level, a scan for newer built-ins and CSS.
All three declare minSdk 26 (Android 8). Code is not transpiled.

- **JS needs Chrome 80** (optional chaining / `??`, ES2020). Nothing newer: no `Array.at`, `structuredClone`,
  `replaceAll`, `Object.hasOwn`, `findLast`, `??=`; `requestIdleCallback` always behind a check. Android 8–10 phones with
  Google Play update their System WebView, so they are fine; a phone that never updated it (Android 9's first WebView is
  about Chrome 66–69, Android 10's about 74) showed a **blank screen**.
  **Fixed:** Capacitor's `android.minWebViewVersion: 80` with `server.errorPath: webview-update.html`, a plain ES5
  page in each app ("Siphon Needs A Newer Android System WebView", Update button to Play, Try Again). If that page ever
  shows on a new WebView (a loading error), it says "Couldn't Open This Screen" instead.
- **`inset:` (Chrome 87)** on every popup backdrop, sheet and photo viewer: on Chrome 80–86 popups would not cover the
  screen. **Fixed:** written out as top/right/bottom/left in everything the apps load (29 places, including Siphon's
  `cards/applayout.js`). test510's dashboard fingerprint was made again (the CSS is equivalent).
- **`aspect-ratio` (Chrome 88)**: Corkbark's photo cards and photo grid, Siphon's tank cards and water chart, and the
  photo timeline would fold to 0 height.
  **Fixed:** `@supports not (aspect-ratio: 1)` heights.
- Left (looks only, nothing breaks): flex `gap` (Chrome 84: tighter spacing), `:has()` (105: Corkbark's no-photo card
  layout, toast position over a popup), `@container` (105), `color-mix` (111: two tinted backgrounds go plain).
- Test: test1851 (syntax level, built-ins, no `inset:`, fallbacks, the floor page). No Android 9/10 emulator run: the
  floor page is the answer for those, and it's ES5.

## 3. Speed with lots of data

`scripts/device/perf-siphon.js` (Siphon: 60 tanks, 730 days × 10 entries = 7,382 entries, 2.8 MB) and
`scripts/device/perf-rooms.js` (Corkbark / Leaflitter, the sweeps' heavy data: 60 animals or colonies). CPU 6× slower
(about a cheap phone).

| Siphon, 6× CPU | ms |
|---|---|
| First screen (60 tanks listed), includes loading every script | 2,524 |
| Open a tank | 719 |
| Tank's Log tab | 196 |
| Today tab | 291 |
| Money tab | 368 |
| Save a log entry (until saved and redrawn) | 1,683 |
| Backup export (3.0 MB) | 90 |
| JS heap after loading / after the steps | 25 MB / 45 MB |

| Corkbark, 6× CPU, 60 animals | ms |
|---|---|
| Cold start | 591 |
| Today / Log / Money / More / Animals tabs | 151 / 138 / 252 / 136 / 195 |
| Open an animal | 116 |

- Siphon's **save** is the slow one with two years of data: about 1.7 s at 6× (about 0.3 s on a desktop). The profile
  has no single hotspot: it is the whole-list work per save (JSON of 7,400 entries, the journal's hash and patch,
  re-reading entries for the tank's counts, habits). **Not changed:** that code is the storage layer the other helper is
  working on. The obvious next step is a per-item parse cache in `fishlogic.js` (the parse results are mutated by
  callers, so it needs care) and hashing only the changed list.
- Siphon's **first screen** (2.5 s at 6×) is mostly parsing the scripts (unminified, ~3 MB with species data).
- No photo test with 500 photos (photos are in IndexedDB per photo and load lazily; not measured).
- Leaflitter not timed (its build clears `apps/isopod/www`, which the test run was using). Run
  `node scripts/device/perf-rooms.js leaflitter`.

## 4. Screen reader (automated)

`node scripts/device/a11y.js [siphon|corkbark|leaflitter|all]`: axe-core (WCAG A/AA + best practice, contrast and
target size left to the phone sweeps) on every scene the phone sweeps reach (45 Siphon, 47 Corkbark, 44 Leaflitter),
plus scripted checks: popup has role=dialog and a name, focus inside the open popup, page behind it not reachable,
focus back on the opener after Back, toasts announced, bottom tabs say which is selected, emoji-only buttons labelled.

**Found and fixed:**
- Leaflitter: Add A Species and Edit Colony popups had no `role="dialog"` / name, and Edit didn't move focus into it
  (now `aria-modal`, `aria-labelledby`, and the shared code focuses the title).
- Leaflitter: closing a More sheet (Pro, Reminders, Pet Sitter, Storage, Privacy…) sent focus to the page body: the
  opener was saved as the card element. Now the real button inside the card (or the last one tapped, since a
  TalkBack double-tap doesn't always move focus), or the same button after a redraw.
- Corkbark: on an animal page no bottom tab said it was current. Now Animals (or the tab you came from) is
  `aria-current="true"` (the highlight, keyed on `aria-current="page"`, is unchanged).
**Left:** Money's breakdown tables (`cards/shared.js`, Siphon and Leaflitter) have a header row with `role="row"` and
sortable `columnheader`s but no `role="table"` around them and plain body rows (axe: critical, aria-required-parent).
The sort buttons are named ("Sort By Spent") so it is usable; a proper fix gives the whole table table roles (test112
checks aria-sort). Heading levels skip (moderate) (a level-4 section heading under the h1 on a colony page; an h3 on Siphon's tank
photos). Changing levels touches many tests; worth a small pass later. Leaflitter's Pet Sitter Sheet (shared
`app/www/sitter.js`) closed with Back leaves focus on the page body. After the fixes the Leaflitter sweep is at 6
problems (from 20), Corkbark 0 (from 19), Siphon only these (the rest were axe's experimental name rule and Money
being a page, not a popup).
Everything else was clean: names on buttons and inputs, icons hidden, toasts `role=status`, tabs `aria-selected`,
focus trapped in popups.

## TalkBack checklist (10 steps, for the owner)

Settings › Accessibility › TalkBack on. Swipe right/left moves, double-tap taps.
1. Open Siphon. Swipe through the Tanks screen: each tank reads its name and status, no "unlabelled button".
2. Swipe to the bottom tabs: one says "selected" (Tanks). Double-tap Today: TalkBack says Today is selected.
3. Open a tank: focus lands on the tank's name, not at the top of the old screen.
4. Tap Log Something (+): focus goes into the popup, and swiping never reaches the tanks behind it.
5. Log a Water Change: TalkBack reads the "✅ Logged…" toast without you moving to it.
6. Press Back: the popup closes and focus is back on the button that opened it.
7. Open Corkbark, open an animal: the bottom bar still says Animals is the current tab.
8. In Corkbark, Log a feed: the toast is read; Undo in it is reachable.
9. Open Leaflitter › More › Daily Reminder, then close it: focus returns to the Daily Reminder row.
10. In Leaflitter, Add A Species: focus starts on the popup's title; swipe to Species and type a name.

## For the owner

- Travel with Corkbark or Leaflitter: their reminder stays at home time until the app is opened in the new zone (Siphon
  handles it without opening). Fixing it needs a small native receiver in each app; not done.
- Siphon save time with years of data (above): fine for now, worth the storage helper's attention.
- After merging, one `emulator.yml` run (or `scripts/device/reminders-adb.sh`) on the new APK to see reminders survive
  a restart on a real Android image.

## Follow-ups (25 Dec 2026, branch `claude/device-followups`)

Tests: test1930, test1931, test1932 (on the `npm test` list).

**Travel (Corkbark, Leaflitter): done.** Each daily reminder now carries its clock time (`extra.wall`, "2026-12-26T08:00").
A small native receiver in each app, `ReminderZoneReceiver.java` (TIMEZONE_CHANGED / TIME_SET, the same in both apps; plain
`ReminderZone.java` does the sums), moves every reminder in the plugin's store (`NOTIFICATION_STORE`) to that clock time
where the phone is now, drops one whose time has already passed there (the app plans again when it opens), and has
@capacitor/local-notifications set its alarms again (`LocalNotificationRestoreReceiver`, as after a restart). Corkbark's
manifest declares it; Leaflitter's `scripts/android.js` adds it. Reminders saved by an older build (no `wall`) are left
as they were until the app opens. test1930 compiles and runs `ReminderZone` (Phoenix → New York, Tokyo, a skipped
spring hour), compiles the receiver against stand-ins for the Android classes, and checks both manifests. **Not run on a
phone or emulator:** one run of `scripts/device/reminders-adb.sh <package>` (its time-zone step) on a new test APK is the
real check.

**Screen reader: Leaflitter 0, Corkbark 0, Siphon 0** (`node scripts/device/a11y.js all`; `--headings` now prints each
scene's heading outline).
- Money's tables (`cards/shared.js`, Siphon, Leaflitter and the dashboard): the rows are buttons, which can't take the row
  role, so the header row no longer claims `role="row"` / `columnheader`. The sort buttons say the order instead:
  `aria-pressed="true"` and "Sort By Spent, Highest First" (A To Z / Z To A for the name). The month table's header is
  hidden (each row's label already says In, Spent, Net). Same look (test510's snapshot made again for the attributes).
- Heading levels: Leaflitter's layout runs `ISOAPP.headLevels` after each draw (each section one level under the heading
  above it); the Photo Timeline's heading (`<h3 aria-level>`) goes through the app's pass in Siphon and Leaflitter.
- Pet Sitter Sheet (`app/www/sitter.js`, all three apps): focus goes back to the button that opened it: the focused one
  inside the card (not the card itself), or the last one tapped, or the same button again after a redraw.

**Siphon speed (6× CPU, 60 tanks, 7,382 entries; this container, which is faster than the first run's):**

| | before | after |
|---|---|---|
| Save a log entry | 858 ms | about 416 ms (416–497 across runs) |
| First screen | 1,691 ms | about 1,700 ms (the draw itself: 967 → 743 ms in the profile) |

- What a save did again for every entry: parse each one for the model (now kept by its text), work out all 60 tanks'
  habits (now kept while a tank's entries and settings are the same), FishLogic parsing every entry for free ids (its
  memo was per object and the app hands it new objects each time; now by text), and the first save's hash of the whole
  log file (now worked out when the phone is idle after start). `nameKey`, `realDate` and habits' date check keep their
  answers. Stored files, the journal, backups and sync are unchanged.
- First screen: taking scripts out of the start did not change the time here (tried both the species and plant data
  and the eight scripts the first screen doesn't use), so scripts were left as they are. The rest of the first screen is
  the model and the draw. Left: the model's per-tank `build` (about 90 ms at 6×), and the automatic backup reading and
  writing a 3 MB copy right after start once a week (`showAuto` also parses both copies on every start to show their
  dates).
- `PROFILE=first node scripts/device/perf-siphon.js` profiles the first screen, `PROFILE=1` the save (inclusive times too).

**For the owner:** one emulator run of the time-zone step on the next Corkbark and Leaflitter test APKs; then a TalkBack
pass on Leaflitter's Money and a colony page (steps 9–10 of the checklist above).
