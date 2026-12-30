# Simulated Users: The Sim Harness

`scripts/sim/` runs **Corkbark** (apps/reptile), **Leaflitter** (apps/isopod, src built to www) or **Siphon** (app/www) in a
real Chromium phone screen and lets an agent use it the way one keeper would: one tap at a time, day after day, for 30-60
simulated days, with the app closed and opened again each day. Each persona agent gets its own **session**: its own browser,
its own local server and port, its own phone storage and its own log. Ten sessions can run side by side.

The app is started exactly as the store screenshots start it (the store build, local server and `openApp` exported by
`scripts/reptile-store-shots-v2.js`, `scripts/isopod-store-shots-v2.js`, and `scripts/store-shots.js`, which
`scripts/store-shots-v2.js` opens Siphon through). No app code is changed. The harness adds a phone around it: a clock, the
store, notifications, the share sheet, the file picker, downloads, Android's back button.

| File | What it is |
|---|---|
| `scripts/sim/drive.js` | The command line: `start` a session (a background process), send it commands, `stop` it |
| `scripts/sim/session.js` | One phone: clock, storage, Pro, notifications, the log |
| `scripts/sim/apps.js` | The three apps: build, serve, open (the store-shot functions), seeding through each app's own logic |
| `scripts/sim/page.js` | What runs in the page: the plugin stand-ins, the screen reader (`text`), finding what to tap |
| `scripts/sim/seeds/*.json` | Ready collections: `reptile-1`, `reptile-15`, `isopod-1`, `isopod-25`, `siphon-betta`, `siphon-6` |
| `scripts/sim/smoke.js` | The harness's own proof (all three apps, empty and seeded, 5 days, six sessions at once) |
| `test/test5880.js` | Clock and seed basics |

Needs Node and Playwright with Chromium (`require("playwright")` works on the dev box and in CI).

## Setting Up (Once Per Agent)

```bash
export SIM_DIR=/tmp/<your scratch folder>/sim     # where sessions keep their logs, screenshots and files (never the repo)
alias sim='node scripts/sim/drive.js'              # run from the repo root
```

Without `SIM_DIR`, sessions go to `<os tmpdir>/ha-sim/`. Everything for session `kim` is in `$SIM_DIR/kim/`:
`log.txt` (read this), `log.jsonl` (the same, one JSON object a line), `shots/` (screenshots), `files/` (what the app
downloaded or shared: backups, CSVs, pictures), `state/` (snapshots), `daemon.log` (the harness's own output).

## Starting A Session

```bash
sim kim start corkbark                                            # a fresh install, first run, Android phone 390x844
sim kim start leaflitter --seed scripts/sim/seeds/isopod-25.json  # 25 bins already logged
sim kim start siphon --seed store                                 # the store screenshots' made-up tanks (start Dec 20 2026)
```

`start` returns once the app is open (5-20 s) and leaves the session running in the background. Options:

| Option | Meaning |
|---|---|
| `--seed empty` (default) | Fresh install: the app's own first run |
| `--seed <file.json>` | A collection written through the app's own logic (format below) |
| `--seed store` | The collection the store screenshots use (its dates fit `--start 2026-12-20T10:00`) |
| `--flavour android` / `ios` | The Play build on Android (default) or the App Store build on an iPhone (safe areas, no back button) |
| `--size phone` / `small` / `large` / `WxH` | 390x844 (default), 360x780 small Android, 430x932 large iPhone, or any size |
| `--text 200` | The phone's font size at 200% (every font size in the app doubled, as Android's Font Size setting does) |
| `--dark` | The phone in dark mode (`prefers-color-scheme: dark`); light otherwise |
| `--offline` | No network (the app's own files still load: they're on the phone) |
| `--start 2027-01-04T08:00` | When day 1 starts, in the app's time zone (default Mon Jan 4 2027 08:00) |
| `--tz America/New_York` | The phone's time zone (default: the store shots' own, Arizona for Corkbark and Leaflitter, Chicago for Siphon) |
| `--pro free` / `lifetime` / `monthly` / `yearly` / `sub:<days>` | What the store says is bought (default free; a seed file can say `"pro"`) |
| `--notif allow` / `deny` / `granted` / `blocked` | How you answer "Allow notifications?" when the app asks (default allow), or already decided |
| `--idle 180` | The session stops itself after this many idle minutes (default 180) |

One session name, one running session: `start` refuses a name that's running. Use your persona's own name.

## The Commands

Every command prints the simulated day and time first, then what happened: toasts (💬), sheets and dialogs, the system's
notification question (🔔), the share sheet (📤), downloads (📥), the file picker (📂), store purchase sheets (🛒), console
errors (🐞), and "new on screen" (the lines that appeared). `sim kim help` lists them all.

| Command | Does |
|---|---|
| `text` | Read the screen: its words top to bottom, then everything tappable as `[N] button "label"` with its state (`pressed`, `= "typed value"`, `off`, `disabled`). Covered things (behind a sheet) are left out. `text --all` covers the whole page, off-screen too |
| `tap "<words>"` | Tap a button, row, tab or chip by its words (exact first, then starts-with, then contains; things in an open menu or sheet win). Says when several match: then use `tap @N` |
| `tap @N` | Tap exactly `[N]` from your last `text` (refused if the screen changed since: look again) |
| `tap css=<selector>` | Last resort, for the harness's own checks |
| `longpress "<words>"` | Press and hold |
| `type "<field>" "<text>"` | Type into the field with that label or placeholder; a dropdown picks that option; a checkbox takes `on` / `off` |
| `key Enter` | A key (Enter, Escape, Tab, Backspace…) |
| `scroll down` / `up` / `top` / `bottom` `[screens]` | Scroll where a thumb would (the middle of the screen) |
| `back` | Android's back button (on an iPhone it says there is none: use the screen's own back) |
| `screenshot <name>` | A PNG in `shots/` (`--full` for the whole page). Look at it with your image viewer (the Read tool) |
| `wait <seconds>` | Time passes with the app open |
| `next-day [HH:MM]` | Put the phone away, open the app tomorrow at HH:MM (default 08:00). Prints the notifications that showed meanwhile |
| `advance 3d` / `6h` / `1d12h` | The same for any length of time; `--warm` keeps the app in the background and brings it back (resume) instead |
| `at 2027-01-20T18:30` | Put the phone away until then |
| `open` / `close` / `reopen` | Open the app, swipe it away, or both |
| `now` / `status` | Day number, time, Pro, notification setting, the next notification |
| `notifications` | Waiting and already-shown notifications |
| `tap-notification <id> [button]` | Tap a shown notification (opens the app if closed), or one of its buttons (Corkbark: `fed`, `refused`, `done`) |
| `notif-perm allow` / `deny` / `ask` | Change the app's notification setting as in the phone's Settings |
| `pro <state>` | `free`, `lifetime`, `monthly`, `yearly`, `sub:<days>` (cancelled, ends in that many days), `cancel`, `expire`, `refund`; `buy:approve` (default) / `buy:cancel` / `buy:pending` / `buy:fail` for the next purchase sheet; `no-trial` |
| `offline on` / `off` | The phone's network |
| `dialog accept` / `dismiss [text]` | Answer an alert / confirm / prompt |
| `files` | What the app saved (downloads) or shared (share sheet), with paths |
| `pick-file <path or name>` / `pick-file --cancel` | Answer the open file picker (or get ready for the next one) |
| `new-phone` | A new, empty phone (the app freshly installed). `files/` stays: restore through the app's own Restore |
| `export-state [name]` / `restore-state <name>` | Snapshot the phone's storage / a new phone holding that snapshot (a phone swap without using the app's backup) |
| `note "<what happened>"` | Write a finding in the log, as it happens |
| `log [n]` | The last n lines of `log.txt` |
| `stop` | End the session (its browser and server close; a final snapshot goes to `state/last.json`) |
| `dev-eval <js>` | For harness checks only. A persona never uses it: a real keeper can't |

### The Clock

The page's clock is Playwright's: `Date` and timers run from the simulated time, the same across reloads and new pages.
`next-day` / `advance` close the app (the page goes away, as when a phone is put down and the app is swiped away or killed),
move the clock and open it again: a cold start, as most keepers open the app each day. Storage (localStorage, IndexedDB,
Siphon's files) is the phone's and lasts. With `--warm` the page stays and its timers fire once (the app's midnight rollover
check, for example), then the app gets Capacitor's `resume`. The clock never goes back.

### Notifications

The apps schedule reminders through Capacitor's LocalNotifications (Corkbark, Leaflitter) or Siphon's own reminder plugin
(its 14-day plan). The harness keeps what was scheduled and, when time passes, lists each one that would have shown, at
its time, with its words, in the command's output and the log. Whether the app asked for permission, and your answer, is
in the output too. Turning reminders on is up to the persona (each app: Settings / More).

**Known limitation (Dec 30 2026, found through the stale-reminder reports of s-betta / s-fishroom / s-planted):** on a
freshly opened page, the app's own timers (`setTimeout`) can fire up to about 2 real minutes late under Playwright's
clock (measured: a 500 ms timer took 129-135 s right after `next-day` / `open`, and 0.5 s once the page had been open a
while). `next-day` / `advance` also close the page without the app's pause or `visibilitychange`. So work an app puts
behind a short timer (a debounced save, a plan made "a moment later") may never run before the persona closes the app.
Read a finding that hangs on such timing against the app's code before calling it an app bug; `wait 150` keeps the app
open long enough for late timers. The apps now plan phone reminders with no timer in between (test5890-5892).

### Free And Pro

Pro comes from a stand-in for the store plugin (`NativePurchases`), as in the store-shot scripts, but answering from the
session: `--pro` / `pro`. A subscription has an end date on the simulated clock; `sub:3` is one cancelled 3 days before it
runs out, so a persona sees what happens on day 4. The app notices when it next asks the store (opening, coming back).
Purchases go through the app's real Pro sheet; the store's own sheet is answered by `buy:approve` (default) and the others.
Siphon runs as a store build (its build.json is stamped play / ios), so its Free limit (3 tanks) applies.

### Phone Swap

The real way, through the app (what a persona should try first):

1. Make the backup in the app (Corkbark: More › Backup & Restore › Save Backup File; Leaflitter: its Backup screen;
   Siphon: More › Backup & Restore › Export A Backup File › Full Backup › Share). The output says where the file landed
   in `files/` (a download, or the share sheet).
2. `sim kim new-phone`
3. In the app's first run, choose Restore (Corkbark: Restore From A Backup › Restore From A File; Siphon: Have A Backup?
   Restore It › Import File) and answer the file picker: `sim kim pick-file <the file>`.

The harness way: `export-state old` then `restore-state old`.

### Seed Files

Every `daysAgo` counts back from the start; `"@ago:N"` anywhere is the date N days back (YYYY-MM-DD). Keys the format
doesn't name go straight into the app's own record (any field the app knows). Look at `scripts/sim/seeds/` for full
examples. In short:

```json
{ "app": "reptile", "pro": "lifetime",
  "freezer": [{ "name": "Small Rats", "low": 4, "grams": 60 }],
  "animals": [{ "name": "Noodle", "species": "Ball Python", "guide": "ball-python", "stage": "adult", "sex": "Female",
                "feedDays": 14, "prey": "Medium Rat", "acquiredDaysAgo": 400, "lastFedDaysAgo": 9, "lastShedDaysAgo": 40 }],
  "log": [{ "daysAgo": 5, "type": "weight", "animal": "Noodle", "grams": 1610 }] }

{ "app": "isopod",
  "colonies": [{ "species": "Dairy Cow", "guideId": "laevis-dairy-cow", "count": "40", "addedDaysAgo": 90,
                 "lastFedDaysAgo": 2, "lastCountDaysAgo": 10, "lastCount": "55" }],
  "log": [{ "daysAgo": 4, "species": "Dairy Cow", "event": "Sold", "quantity": "10", "price": "35", "buyer": "Expo" }] }

{ "app": "siphon", "pro": "lifetime",
  "tanks": [{ "name": "Betta Tank", "group": "Fish", "size": "5 gal", "volume": 5, "volumeUnit": "gal", "wcDays": 7,
              "feedDays": 1, "startedDaysAgo": 90, "livestock": [{ "what": "Betta", "count": 1, "daysAgo": 85 }],
              "plants": [{ "what": "Java Fern", "daysAgo": 85 }], "tests": [{ "daysAgo": 6, "p_ph": 7.0, "p_no3": 10 }],
              "lastWcDaysAgo": 6, "lastFedDaysAgo": 1,
              "jobs": [{ "id": "j-glass", "name": "Clean The Glass", "every": 7, "unit": "d", "start": "@ago:3" }] }],
  "log": [{ "daysAgo": 3, "tank": "Betta Tank", "type": "expense", "what": "Pellets", "price": 6, "cat": "Food" }] }
```

Corkbark entries go through `ReptileLogic.update` / `ReptileLogic.log`, Leaflitter's through its `isopod_add` / `isopod_log`
scripts (each made on its own day), Siphon's through `fish_tank_update` / `fish_log` (log `type` is the app's: `wc`,
`feed`, `test`, `added`, `expense`, `sale`, `loss`, `filter`, `dose`, `treat`, `note`…; `steps` takes raw
`{ "daysAgo", "service", "data" }` calls). The seed result (and anything refused) is the `SEED:` line of `log.txt`.

## Rules For Persona Agents

1. **One action at a time, like a person.** One tap, one field, one scroll per command. No shortcuts a person can't take
   (no `dev-eval`, no `css=`, no editing storage). If you can't find a way in the app, that is the finding.
2. **Read the screen before you tap.** `text` first (and a `screenshot` when layout, colour or size matters: crowded
   rows, cut-off words, 200% text). Tap by the words you can see; use `@N` when words repeat.
3. **Live the days.** Each simulated day: `next-day` at a time your persona would open the app (morning feed, evening
   mist), do what they'd do that day, then move on. Skip days when your persona would forget (that's when overdue states
   and notifications get tested). 30-60 days, not 30-60 identical days.
4. **Record friction as it happens** with `note "…"`: what you expected, what happened, the screen it was on, and how bad
   it is for this persona (blocked / annoying / cosmetic). Include the screenshot path. Wrong words, wrong dates, a number
   that doesn't add up, a toast you couldn't read in time, a dead end, a step that took five taps.
5. **Believe the screen, not the code.** Report what a keeper would see. Read code only to explain a finding afterwards.
6. **Don't touch other sessions**, never `pkill` / `killall`: `stop` your own session when done (it stops itself after
   3 idle hours anyway).
7. **Report** from `log.txt`: day by day, the findings (`FRICTION:` lines) with screenshots, and anything the harness
   couldn't simulate that mattered (see Limits).

## Worked Examples (3 Days Each)

### Corkbark: A New Leopard Gecko Keeper (Empty Start)

```bash
sim gecko start corkbark --start 2027-01-04T18:00
sim gecko text                         # Welcome To Corkbark · [1] "Add Your First Animal" · [2] "Try With Sample Animals" …
sim gecko tap "Add Your First Animal"
sim gecko type "Name" "Sunny"
sim gecko tap "Leopard Gecko"          # 💬 toast: 📖 Leopard Gecko Care Info Filled In: Change Anything Before Saving
sim gecko tap "Add Animal"             # 💬 toast: ✅ Added Sunny  Undo  Arrival Checklist
sim gecko screenshot day1-added
sim gecko tap "More"                   # turn on the reminder: More › Settings › Daily Reminder › On
sim gecko tap "Settings"
sim gecko text --all                   # find Daily Reminder's [N] "On"
sim gecko tap @23                      # 🔔 system dialog: "Allow Corkbark to send notifications?" → Allow
                                       # 💬 toast: ✅ Daily Reminder On: 8 AM
# day 2
sim gecko next-day 19:00               # while you were away, the phone showed: 🔔 … (if anything was due)
sim gecko tap "Today"
sim gecko text                         # Sunny · Feed Due Today?  (read it: is it what a new keeper expects?)
sim gecko tap "Fed: Sunny"             # opens a small menu: Fed / Refused / Fed With…
sim gecko tap "Fed"                    # 💬 toast: ✅ Logged: Sunny Fed  Undo
sim gecko note "Day 2: the Fed button opens a menu instead of logging; needed two taps (annoying, not blocking)"
# day 3 (the persona forgets until late)
sim gecko next-day 21:30
sim gecko notifications
sim gecko screenshot day3-today
sim gecko stop
```

### Leaflitter: A Breeder With 25 Bins (Seeded, Pro Monthly Running Out)

```bash
sim bins start leaflitter --seed scripts/sim/seeds/isopod-25.json --pro sub:2 --start 2027-01-04T19:00
sim bins text                          # 25  1,054  54  0 · Colonies Isopods Due Problems · [10] "🍄 Bolivari~68 Needs Tending …"
sim bins tap "Today"
sim bins text                          # Misted + Fed Overdue 1d … Protein Overdue 112d …
sim bins tap "Misted + Fed: Wild Type Vulgare"
sim bins note "Today lists 54 things for 25 bins; Protein Overdue 112d on a bin added 2 months ago looks wrong"
# day 2
sim bins next-day 19:00
sim bins tap "Add A Colony"            # try adding a 26th bin on Pro
sim bins type "Species" "Rubber Ducky"
sim bins text                          # is the guide match offered? pick it or "None Of These"
sim bins tap "Add"
# day 3: the cancelled subscription ended overnight
sim bins next-day 19:00                # 💬 toast: (what the app says about Pro ending, if anything)
sim bins status                        # … the monthly subscription has ended (Free) …
sim bins tap "Add A Colony"            # what does Free allow with 26 bins?
sim bins screenshot day3-free-limit
sim bins stop
```

### Siphon: One Betta Tank On An iPhone (Seeded, Phone Swap)

```bash
sim betta start siphon --flavour ios --size large --seed scripts/sim/seeds/siphon-betta.json
sim betta text                         # Quick Tips · 1 Of 5 · [1] "Skip" [2] "Next"
sim betta tap "Next"                   # read the five tips as a new user would (Next ×4, then Done)
sim betta tap "Betta Tank, 5 gal"      # the tank's page: Fed / Water Change / Test / Top Off / Dosed / More
sim betta tap "Water Change"           # a menu: 10% / 30% / 50% Water Change / Other Amount…
sim betta text
sim betta tap "30% Water Change"
# day 2
sim betta next-day 08:00
sim betta back                         # an iPhone has no back button: use the screen's own ←
sim betta tap "Fed"
# day 3: new phone
sim betta tap "More"
sim betta tap "Backup & Restore"
sim betta tap "Export A Backup File"
sim betta tap @7                       # Full Backup › Share: 📤 … kept as …/files/siphon-backup-2027-01-06.json
sim betta new-phone
sim betta tap "Have A Backup? Restore It"
sim betta tap "Import File"            # 📂 THE FILE PICKER IS OPEN
sim betta pick-file siphon-backup-2027-01-06.json
sim betta tap "Import"                 # Backup Found: 1 tank, 6 log entries → Import
sim betta text                         # is everything back? the water change from day 1?
sim betta stop
```

## Limits: What The Harness Can't Simulate

- **Real push / local notifications**: no notification shade, grouping, sounds, or Android's exact-alarm and battery
  rules. The harness only says which scheduled notifications would have shown and when (Siphon's per-task buttons: only the
  tap that opens the app).
- **Home screen widgets** (Siphon's, Corkbark's), Live Activities, app shortcuts, deep links from QR labels (no camera).
- **The native share sheet, Files / Downloads apps, Google Drive / iCloud**: shared and downloaded files land in
  `files/`; picking one is `pick-file`.
- **Real purchases**: Google Play / App Store sheets, prices, receipts, family sharing, refunds and grace periods are a
  stand-in answering from `pro`. Prices are the store-shot stubs' (Siphon's are made up).
- **Home Assistant link**: store builds have no link.js, so nothing of HA is exercised.
- **Native-only parts**: camera and photo picker (an `<input type=file>` image picker can be answered with `pick-file`
  and an image), Siphon's cloud folder backup (SiphonBackup / Drive), in-app review, store update prompts, haptics, the
  status bar, the keyboard covering fields, a real phone's touch (taps are clicks at the element's centre; swipes and
  pinch aren't simulated), system back gestures on iPhone.
- **Text size**: `--text` scales every font as Android's Font Size setting does in a WebView. iOS Dynamic Type doesn't
  reach web content that way, so on `--flavour ios` it's a stress test, not a faithful iPhone.
- **Performance and memory** of a real phone; the browser is desktop Chromium in a phone-sized window with a phone's touch
  flags and user agent of the store-shot scripts.
- Siphon runs from `app/www` and `cards/` as `scripts/store-shots.js` serves them (as its store shots do), not from a
  cut store build; Corkbark and Leaflitter run their store builds.
