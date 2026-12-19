# W1 area 2: A week later (build 83, c16fc48)

Phone app shell (index.html, store, localhass, sync, app.js) driven in jsdom with fake Capacitor plugins, local mode, Pro on,
TZ America/Phoenix, fake clock in the page. Fake Android keeps pending notifications and "shows" each one when the clock
passes its time, so every 9:00 reminder that would have appeared is recorded.

**Setup (Day 0, Sat Dec 19, all through the UI):** Planted 20 (🔔 Remind Me Every 7 Days, Test Every 3, Planted (CO2) preset,
Feed Every 1, Neon Tetra 10, Easy Green 2 mL every 2 days, Rotala on the grid, Java Fern On Wood), Shrimp 10 (Shrimp group,
WC every 7, Neocaridina preset, Feed Every 2, Cherry Shrimp 25), QT 10 (Quarantine Tank, 10 days, Started Dec 16, WC every 3,
Harlequin Rasbora 8 $24), 💊 Treat Paraguard 5 days 5 mL on QT 10, a nitrate test, Phone Reminders on at 9:00.
**Days 1-10:** opened after the 9:00 reminder (day 6 at 21:00; days 4 and 8 a cold start of the app), main page, tiles and all
three popups recorded, then fed, dosed, Dosed Today (skipped on day 2), WCs (QT days 3/6/9, Planted day 5, Shrimp day 7),
nitrate 10 → 15 → 20, WC, 12 → 18 → 25, Otocinclus added to QT on day 3, an early move tried on day 4, the Harlequins moved out
on day 8.

Scripts (run from anywhere: `REPO=<checkout> node /root/w/w1-B/repro/<file>.js`):
- `repro/week.js`: the 10-day walk, output `out/week.txt` (also writes `out/week-files.json`, the phone's lists at the end).
- `repro/extra.js`: focused repros S1-S6 with PASS/FAIL, output `out/extra.txt`.
- `repro/midnight.js`: app left open over midnight, output `out/midnight.txt` (waits about 62 s).
- `repro/blankwc.js`: a tank with WC days left blank, output `out/blankwc.txt`.
- `repro/h.js` (boot, fake clock, fake notifications), `repro/setup.js` (Day 0 setup).

No DATA findings. One BROKEN, six CONFUSING, three POLISH.

## What worked (clean)
- **Reminders:** all 11 shown reminders matched what was really due that morning (checked by hand against the log: e.g. Dec 24
  "1 Feeding Due", Dec 28 "1 WC Due · 1 Feeding Due"). Logging before 9:00 re-plans that day's reminder (S2 PASS). The plan
  survives cold starts, and the Settings line always named the next reminder correctly.
- **Treatment box:** Day N Of M, "Ends Wed, Dec 23", 💊 Dosed Today → ✅ Dosed Today, the 💊 tile badge and "1 Treatment Due" in
  the header and reminders, all right every day. The box, badge and reminders stop the day after the last day.
- **Quarantine:** "🩺 Clear On Sat, Dec 26" (Dec 16 + 10) and "Clear On Fri, Jan 1" for the Otocinclus added Dec 22 were right.
  The tile countdown was right every day. An early move asked "Quarantine Isn't Finished (9 Days Left). Move Anyway?" (right
  number). A move after the clear date didn't ask.
- **Rising warning:** "📈 Nitrate Rising" appeared on the third rising reading (Dec 23). The Dec 24 WC cleared it. It came back on
  Dec 29 after three new rising readings, together with "⚠️ Nitrate 25 ppm".
- **Counts:** Planted 20 had Neon Tetra 10 and Harlequin 8, Shrimp 10 had 25, QT 10 had Otocinclus 4 (plus a 0 row, see 2).
- **Midnight:** with the app left open over midnight, the box went to Day 2 Of 3, the badge to 4 Days Left and the date box to
  the new day, with no tap.
- **Blank "Water Change Every":** saves as 0 and shows "Only As Needed", as the hint says.

## Findings, worst first

### 1. BROKEN: "🔔 Remind Me Every 7 Days" never reminds until a first water change is logged
- **Repro:** `extra.js` S1. Also `week.js` for Planted 20 and Shrimp 10.
- **Steps:**
  1. Add Your First Tank, leave Started blank (it is blank by default), tap 🔔 Remind Me Every 7 Days, Save. The toast says
     "✅ Reminders Every 7 Days".
  2. Turn on Phone Reminders.
  3. Open the app on Dec 26, 27 and 30.
- **Expected:** a "WC Due" reminder and tile around Dec 26, 7 days after the tank was added.
- **Actual:**
  - No reminder at all.
  - The header says "All Tanks Current".
  - The tile says "No Water Change Logged" with a grey border, on Dec 30 too.
  - In the week walk, Planted 20 got no WC reminder until the user happened to do a WC on day 5, and Shrimp 10 none until day 7.
    Only QT 10 reminded, because I had typed a Started date for it.
- **Why:** the schedule counts only from the last WC or from `started` (`cards/animal-room-cards.js:1399-1408`). The Add Tank
  form leaves Started empty (`:2190`), and saving doesn't fill it.
- **Fix idea:** treat a new tank's Started as the day it was added, or count from the tank's creation, for the WC due date.
  Then a tank with no WC logged gets "WC Due (None Logged Yet)".

### 2. CONFUSING: moving every fish out leaves a "0" row that the tile shows as if the fish were still there
- **Repro:** `extra.js` S3. Also `week.js` day 8.
- **Steps:** in QT 10, ↪️ Move all 8 Harlequin Rasbora to Planted 20.
- **Expected:** QT 10 no longer lists Harlequins, or shows them as 0 / gone.
- **Actual:**
  - The tile reads "4 Otocinclus, Harlequin Rasbora".
  - A row at 0 is printed as the bare name, exactly like a row that was never counted ("Nerite Snail, Guppy" in S3). A new user
    reads this as "the Harlequins are still in QT".
  - The popup shows "Harlequin Rasbora 0 ✅ Quarantine Done", which reads as if the fish finished their quarantine in this tank.
- **Where:** `stockLine`, `cards/animal-room-cards.js:805` (`x.count ? \`${x.count} ${x.name}\` : x.name`); `qLine` at `:3197`.
- **Fix idea:** leave 0 rows out of the tile line (or show "0 X"). Give no quarantine line to a 0 row. Possibly offer to remove the
  row once it is empty.

### 3. CONFUSING: the header says "All Tanks Current" while a tile shows "📈 Nitrate Rising"
- **Repro:** `extra.js` S4. Also `week.js` day 4 evening and day 5 morning.
- **Steps:** log nitrate 5, 10, 15 on three days.
- **Expected:** the header summary mentions it (as it does "1 Out Of Range").
- **Actual:**
  - The header says "All Tanks Current", but the tile has a warning badge.
  - The phone reminder doesn't mention it either.
  - On Dec 29, with nitrate 25, the header says "1 Out Of Range" and still nothing about rising.
- **Where:** `dueTxt`, `cards/animal-room-cards.js:3060` (no rising count); the header at `:3259`.

### 4. CONFUSING: a tile with warning badges keeps a grey (neutral) border when the tank has no water change logged
- **Repro:** `extra.js` S4; `week.js` days 0-4.
- **Actual:**
  - Planted 20 showed "🍽️ Feed Due Today | 🧪 Dose Due" (day 2) and "📈 Nitrate Rising" (day 4) with class `st-none`.
  - The same badges on a tank with a WC logged turn the tile amber (`st-due`).
  - Combined with 1, a new user's tanks look "fine" for their whole first week.
- **Where:** `cards/animal-room-cards.js:3025`: `t.status === "ok" && warnTile ? "due" : t.status`, so `none` never becomes `due`.

### 5. CONFUSING: the quarantine badge doesn't say whose countdown it is, nothing says when quarantine ends, and "days in" isn't shown
- **Repro:** `extra.js` S6. Also `week.js` days 6-7.
- **Badge:**
  - The tile badge counts down the soonest unfinished row without naming it.
  - It jumped "🩺 Quarantine: 1 Day Left" (Dec 25) → "🩺 Quarantine: 6 Days Left" (Dec 26) when the Harlequins cleared and the
    Otocinclus took over. S6 shows the same jump: 1 → 3.
  - A new user sees the countdown go up overnight.
- **When it ends:** no reminder, toast or badge says that the Harlequins are done. The phone reminders never mention quarantine
  (S6: none shown on Dec 22 or Dec 25). You only find out by opening the popup ("✅ Quarantine Done").
- **Days in:** the popup shows only "Clear On <date>". Nothing shows the In Since date or how many days the fish have been in, so
  the user can't check that it started on the right day (here it rightly took the Started date, Dec 16).
- **Where:** `cards/animal-room-cards.js:3032` (badge), `:1494` (`quarLeft`), `:3197` (`qLine`). `dueSchedule` (`:1362`) has no
  quarantine entry.
- **Fix idea:** a badge like "🩺 Otocinclus: 6 Days Left", a "Quarantine Done: Harlequin Rasbora" line on the clear day (tile and
  reminder), and "In Since Wed, Dec 16 (Day 4 Of 10)" in the popup.

### 6. CONFUSING: phone reminders name no tank and no item, and are long enough to be cut off
- **Example:** "1 WC Due · 2 Feedings Due · 1 Test Due · 1 Dose Due · 1 Treatment Due" (Dec 22-23 plans, about 70 characters).
- **No names:** the reminder doesn't say which tank needs the WC or which dose is due. With three tanks the user has to open the app
  and scan every tile.
- **Cut off:**
  - The notification is sent with `body` only (`app/www/app.js:341`), and no `largeBody` is set.
  - On Android a long body is then shown on one line and cut, about 35-45 characters on a 360 px phone.
  - I can't check this in jsdom: it needs a device.
- **Fix idea:** set `largeBody` to the full text, with tank names (e.g. "QT 10: WC, Paraguard · Planted 20: Feed, Easy Green").

### 7. CONFUSING: a missed treatment day leaves no trace, and the course ends silently
- **Repro:** `extra.js` S5. Also `week.js` day 2.
- **Steps:**
  1. Run a 3-day Kanaplex course.
  2. Dose on day 1, skip day 2, dose on day 3.
- **Actual:**
  - On day 3 the box just says "Day 3 Of 3".
  - The day after the last day, the box and badge are gone, and nothing says that the course finished or that 1 of 3 doses was
    missed. The log shows only the doses that were given.
  - A new user can't tell whether the course is over or whether they did something wrong.
- **Fix idea:** "Day 3 Of 3 · 2 Of 3 Doses Given" in the box. On the day after the course, a "Finished Kanaplex" line, or the note
  that End Course writes.

### 8. POLISH: the treatment tile badge reads the same dosed or not
- **Actual:** "💊 Paraguard Day 3 Of 5" is the text both before and after dosing. Only the colour changes (`warn`). The header and
  the reminder say "1 Treatment Due", but the tile doesn't say which state it is in.
- **Where:** `cards/animal-room-cards.js:3031`.
- **Fix idea:** add "· Due" or "✅" to the badge text.

### 9. POLISH: the popup subtitle repeats today
- **Actual:** on the due day it says "WC Due Today · Next Sat, Dec 19" (QT 10, Dec 19, 22, 25 and 28).
- **Where:** `cards/animal-room-cards.js:3239`.
- **Fix idea:** drop "· Next …" when the WC is due today or overdue.

### 10. POLISH: the shrimp tile says "25 shrimp"
- **Actual:** the stock line is lowercase and generic ("Cherry Shrimp" is the row).
- **Where:** `cards/animal-room-cards.js:803`. Area 5 may also list this.
