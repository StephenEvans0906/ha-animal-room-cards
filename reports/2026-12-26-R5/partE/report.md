Report for R5 part E
Commit tested: b9e0733

Part E: the new **Maintenance Days** setting in all three apps (More → Maintenance Days; Keep Exact Date in Edit Tank / Edit Details / Edit Bin). I own no D1-D8 findings, so this part has no fixed / still broken table. Maintenance Days is new since 17b4bc7 (commits 47be5e0, a17729b and 80eec43, merged in a816dfb, f12dcef and dc6e242).

## How it was run

- **The repo's own tests:** test2900-2902, 2930-2933 and 2960-2962 all pass (`out/repo-tests.txt`).
- **Harnesses:** all in `repro/`. Each runs as `REPO=<checkout> [TZ=<zone>] node repro/<file>.js` from any directory; `REPO` defaults to /root/w/r5wE. Nothing is written to REPO, and `git status` in WT stayed clean.
  - `pure-diff.js`: the three apps' `maintSnap`, each loaded from its own source, compared side by side:
    - every vector in test2900, test2930 and test2960;
    - a seeded 200,000-case fuzz (random settings and modes; due dates around month and year ends, Feb 29 and the US/EU clock-change days; today, last done, every, Keep Exact Date);
    - odd inputs;
    - a day-by-day trace of a job that isn't done;
    - two years of logging on the day shown.
  - `siphon-maint.js`: the real Siphon app, using a copy of the D3 `lib-siphon.js`:
    - A: the reminder plan and widget written on one day, against what the app shows on each later day;
    - B: a months-long fuzz with a keeper who does about 70% of what's due, one whole-room trip, a treatment course, a quarantine tank, Keep Exact Date, and a control run with the setting off;
    - C: the Pet Sitter Sheet;
    - D: Full Backup → restore → Undo Last Import, through the screens.
  - `corkbark-maint.js`: the real Corkbark app, booted as D3's `corkbark-away.js` boots it (shared files read from their sources):
    - A: day by day;
    - B: a fuzz on `rmodel.js` build, which Today, Late, the badge, the widget and the reminders all come from. It covers feeds, care, gear, UVB bulbs, Keep Exact Date, a medication course, quarantine and brumation;
    - C: rsitter.js;
    - D: restore and Undo Restore.
  - `leaflitter-maint.js`: the repo's `test/iso-boot.js` (read only), with a fresh boot each day:
    - A: day by day, with a control run with the setting off;
    - B: a fuzz with a quarantine and Keep Exact Date;
    - C: IsoSitter.
  - `run-away-maint.js`: D3's own `siphon-away`, `siphon-schedule`, `siphon-cycling`, `corkbark-away` and `leaflitter-away` (copied, with `MAINT=` added). Each runs with the setting off and with three settings on. A check that passes off and fails on is marked NEW (`out/away-America_Phoenix.txt`).
  - `trip-jumpback.js`: finding 2 with a trip (Corkbark model).
  - `run-zones.js`: the three app harnesses in five time zones, each fuzz starting near a clock change, a year end or Feb 29 (`out/zones-*.txt`, `out/zones-summary.txt`):
    - America/Phoenix from Dec 20 2026;
    - America/New_York from Mar 1 2027 (US change Mar 14);
    - Europe/Berlin from Oct 20 2027 (EU Oct 31, US Nov 7);
    - Asia/Tokyo from Feb 10 2028 (Feb 29);
    - Pacific/Kiritimati (UTC+14) from Dec 15 2027.
- **Not run:**
  - Playwright and Chromium aren't installed, so there is no real WebView and no layout. The chips' 48px CSS is only checked by test2902's text match.
  - The native widget and notification code (Java / Swift) wasn't run. The checks stop at what the web side hands over: Siphon's `SiphonReminders` plan and `widget/widget.json`, Corkbark's `reminderPlan()` and `widgetData`, Leaflitter's scheduled notifications and `IsoWidget.update` JSON.
  - The dashboard cards weren't re-checked beyond test2901 (it is accepted that they don't move dates).

## Release blockers

1. **Siphon's phone reminders and widget say "Overdue" on days the app says the job isn't due, then miss the days it is late** (finding 1).
2. **A job moved earlier by Closest or Earlier shows as due next week, then turns several days late overnight, in all three apps.** With a trip, an on-time job comes back as "Overdue Since" a day before the trip (finding 2). Part of this is the accepted "a late job can move earlier with Closest", but it is worse than written. The main session decides whether it blocks.

## Findings (worst first)

### 1. BROKEN (release blocker): Siphon's reminder plan and widget disagree with the app from one day to the next

- **Repro:** `ONLY=A REPO=… node repro/siphon-maint.js`. Output: `out/zones-America_Phoenix-siphon-maint.txt`, section A. It is the same in all five zones. The fuzz shows the same in normal use (section B, "yesterday's forecast"):
  - 9 of the 15 runs with the setting on fail this check, 5 to 40 job-days each;
  - all 9 Closest or Earlier runs fail; all 6 Later runs pass;
  - all 6 control runs with the setting off pass.
- **Steps:** Maintenance Days Mon, Closest (Earlier gives the same). A tank "Reef" with a water change every 10 days, last done Mon Dec 21, so the real due date is Thu Dec 31, moved to Mon Dec 28. Phone Reminders on. The app writes the plan and `widget.json` on Sat Dec 26. Nothing is logged after that.
- **Expected:** on each later day, the reminder and the widget's day say what the app says that day.
- **Actual:**

  | Day | Plan / widget written Dec 26 | App opened that day |
  |---|---|---|
  | Dec 28 | due | Due Today |
  | Dec 29 | "Reef · 20% Water Change · Overdue 1d", listed | Water Change In 6d (next Jan 4) |
  | Dec 30 | Overdue 2d, listed | In 5d |
  | Dec 31 | Overdue 3d, listed | In 4d |
  | Jan 1 – Jan 8 | Overdue 4d … 11d | Overdue 4d … 11d |

  - Opening the app on Dec 29 makes a new plan that has nothing until Jan 4. But on Jan 1 the app says Overdue 4d, so the phone stays silent through Jan 1-3 while the job is late.
  - The fuzz has a 7-day leap: Earlier, Tuesdays, Reef's water change. On Dec 21 the forecast for Dec 22 was "due today, 0d late"; on Dec 22 the app shows it 7 days late.
  - Room Equipment and the D3 `siphon-schedule.js` seasonal cases show the same with the setting on: 6 NEW failures each for Mon Closest and Sat Earlier, none with Mon + Thu Later (`out/away-America_Phoenix.txt`).
- **Where:**
  - `cards/animal-room-cards.js:1200-1206`: `_widgetRowsCalc(on)` and `dueSchedule` (`:1138`) work out a later day from today's model. `maintSnap` is called with `today` = the real today (`:1924`, `:8520`).
  - `maintSnap`'s "never late when it isn't" guard (`:437`) depends on that today. So the date the app shows on day D differs from what was forecast for day D.
  - Corkbark doesn't have this: `rapp.js:220` and `:243` build each later day's model with that day as today. My Corkbark section A passes.
  - Leaflitter's plan only lists a job on its own day (`isoapp.js` `dueByDay`), so it never shows Overdue ahead. Its one gap (a job that goes late after the plan was made isn't on the plan's later days) is the same with the setting off, so it isn't counted here.
- This breaks two R5 points: "Today, the widget, reminders, late counts … agree on the same day" and "a job that isn't late is never made late". The phone tells the keeper a job is overdue three days before its real due date.

### 2. BROKEN (blocker candidate; worse than the accepted note): a skipped maintenance day rolls a job forward, then it turns late overnight

- **Repro:**
  - `REPO=… node repro/pure-diff.js`, section d (the rule alone, the same in all six zones);
  - `REPO=… node repro/trip-jumpback.js` (Corkbark with a trip);
  - `ONLY=A node repro/corkbark-maint.js` and `ONLY=A node repro/leaflitter-maint.js` (the real apps).
- **Steps:** Mon only, Closest. A 10-day job last done Mon Dec 21 (real due Thu Dec 31) is shown on Mon Dec 28. The keeper skips that Monday.
- **Expected:** once shown, a job's date and Late count only move forward as days pass: it stays due, or goes late one day at a time.
- **Actual, all three apps:**
  - Dec 28: Due Today.
  - Dec 29-31: "Next Jan 4". Corkbark says "Next Feed Jan 4, 2027"; Leaflitter says misting on Jan 4.
  - Jan 1: "Overdue 4d", counted from Dec 28. Corkbark says "Feed Overdue Since Dec 28, 2026".
- **How often:** of 343 job setups (7 settings × 7 intervals × 7 start days), a skipped day jumps back like this in:
  - 147 with Closest, a late count leaping by up to 4 days overnight;
  - 259 with Earlier, a leap of up to 7 days;
  - 0 with Later.
- **With a trip (Corkbark, Sat, Earlier; `out/trip-jumpback-America_Phoenix.txt`):** Bo is fed every 7 days, last fed Dec 24 (real due Dec 31, a trip day). The trip is Leave Dec 28, Back Jan 3.
  - Dec 27: "Next Feed Jan 2, 2027" (the sitter's day).
  - Jan 3, the day back: "Feed Overdue Since Dec 26, 2026", late 8 days.
  - With the setting off, Jan 3 says "Feed Due Today". So the trip no longer wins: the job isn't in Welcome Back, and the trip days count as late.
  - The D3 harnesses show the same with Sat Earlier:
    - `corkbark-away.js` "Welcome Back lists the feeding …" fails (NEW);
    - Siphon `siphon-away.js` "Jan 4: wc|murder-bowl late 1 (the trip left out)" gives 3 (NEW).
- **Where:** the guard `if (today && r < today && due >= today) r = next`:
  - `cards/animal-room-cards.js:437`
  - `apps/reptile/www/rmodel.js:99`
  - `app/www/isopodlogic.js:340`

  It applies only while the real due date is still ahead. The day after the real due date the rule falls back to the earlier day, which is in the past, so the job leaps into Late.
- **Accepted note:** KNOWN in R5's brief: "a job that is already late can move earlier with Closest". This is worse than written:
  - it also happens with Earlier, more often and further;
  - the job isn't late when it starts: the app first says next week, then several days late;
  - it breaks "trips still win".
- **A possible fix:** once the moved day has passed, keep the next maintenance day on or after the real date (`next`) and never go back to the earlier one. Then the date only moves forward, and Late counts from a day the app actually showed. This also makes finding 1 smaller, but Siphon should still forecast day D with D as today.

### 3. BROKEN: Siphon's Undo Last Import doesn't put Maintenance Days back

- **Repro:** `ONLY=D REPO=… node repro/siphon-maint.js` (screens: Backup & Restore → paste → Replace Everything → ↩️ Undo Last Import, tapped twice).
- **Steps:** a phone set to Sat, Later restores a Full Backup made with Mon + Fri, Closest, then taps Undo Last Import.
- **Expected:** the phone goes back to how it was before the import; the button's own hint says "Undoing puts the phone back as it was then". So the setting should be Sat, Later again.
- **Actual:**
  - `maintdays.json` stays `{"days":[1,5],"mode":"closest"}`, and Reef's next date stays Jan 1 instead of Jan 2.
  - The same happens for a phone that was Off (it stays Mon, Closest) and for a backup that was Off (the phone's Mon, Earlier is lost for good).
  - The toast says "✅ Phone restored to before the last import".
- **Where:**
  - `app/www/app.js:919`: `replaceEverything` saves the backup's `maint`.
  - `:888-893`: the Undo Last Import copy (`SyncFiles.IMPORT_FILE`, `{at, phone: store.lists, why}`) holds only the lists.
  - `:2081`: `restoreLists(snap.phone)` restores only those.
- Corkbark and Leaflitter pass:
  - Corkbark: `doRestore` restores `db.settings`, so the setting returns to Sat, Later (`corkbark-maint.js` D);
  - Leaflitter: `before-restore.json` carries `maint` (test2961).
- R5 asks for "the setting survives backup, restore and Undo Restore". Seen in passing: the Pet Sitter Sheet's saved settings (`sitter.json`, `app.js:920`) have the same gap. They are not mine to report; noted for whoever owns the Pet Sitter Sheet.

### 4. CONFUSING: Siphon's Pet Sitter Sheet moves only the first meal

- **Repro:** `ONLY=C REPO=… node repro/siphon-maint.js`. The same in every zone.
- **Steps:** a trip Leave Mon Dec 28, Back Mon Jan 25. A shrimp tank fed every 5 days with Mon + Thu (or every 3 with Mon Wed Fri, or every 2 with Mon-Sat).
- **Expected:** the sheet's meals are the days the app itself would move feeding to.
- **Actual:** Mon + Thu, every 5:

  | | Meals |
  |---|---|
  | Sheet | Dec 31, Jan 5, Jan 10, Jan 15, Jan 20 (Tue, Sun, Fri, Wed) |
  | App | Dec 31, Jan 4, Jan 7, Jan 11, Jan 14, Jan 18, Jan 21 |

  - Mon Wed Fri, every 3: the sheet puts 6 meals on days that aren't maintenance days.
  - Mon-Sat, every 2: two Sunday meals.
- **Where:**
  - `app/www/sitter-siphon.js:78` passes only `next` (the moved first date).
  - `app/www/sitter.js:97-106` then adds `every` days with no move.
- Corkbark (`rsitter.js` `feedDays`, `careDays`) and Leaflitter (`isositter.js` `snapDays`) move each meal, and my C sections for both pass.
- Siphon could hand the sheet the moved days as `on` (as Corkbark's `encode` does).
- A daily feeder is unaffected, because every 1 stays exact.

### 5. CONFUSING: with one maintenance day, a schedule's rhythm changes for good

- **Repro:** `REPO=… node repro/pure-diff.js`, section e: two years of the job done on the day shown.
- The date never drifts: it is always within 6 days of last done + every. But the rhythm the keeper ends up with is rounded the same way every time:

  | Setting | Every 10 days becomes | Every 30 days becomes |
  |---|---|---|
  | Mon only, Closest or Earlier | 7 days (−30%) | 28 days |
  | Mon only, Later | 14 days (+40%) | 35 days (+17%) |

  With two or three days the effect is small (±5-7%).
- **Where:** `maintSnap` works from the day last done, which is the design in AGENTS.md ("always from the day last done … so nothing drifts").
- The screen only says "Jobs still follow their schedules; their due dates move to these days". A line under the mode, such as "Every 10 days on Mondays only comes round every week", would set the expectation. It is a design call, not a code bug.

### 6. POLISH: the three `maintSnap`s differ on inputs no caller passes

- **Repro:** `pure-diff.js`, section c.
- **Every vector agrees.** The 200,000-case fuzz agrees in every case, with the same digest in America/Phoenix, America/New_York, Europe/Berlin, Asia/Tokyo, Pacific/Kiritimati and Pacific/Pago_Pago.
- **Where the three apps differ:**

  | Input | Siphon | Corkbark | Leaflitter |
  |---|---|---|---|
  | `every` 0 or negative | unchanged | moved | moved |
  | `every: true` | unchanged | moved | unchanged |
  | `ctx` null | ok | ok | throws `TypeError: Cannot read properties of null (reading 'lastDone')` (`isopodlogic.js:339`) |
  | due "2026-02-30" | unchanged | moved to Mar 2 (its `realDate` accepts it, `rmodel.js:16`) | unchanged |
  | a `lastDone` with a time ("2026-12-28T10:00:00") | ignores it | ignores it | compares it as text and moves the job a week (`isopodlogic.js:339`) |
  | a `lastDone` that isn't a date | ignores it | ignores it | compares it as text and moves the job a week (`isopodlogic.js:339`) |

- No current caller passes these: every caller passes a ctx object, real dates and every > 0. But "the same answers for the same inputs" holds only for well-formed inputs. Worth one shared guard if the rule is ever copied again.

## Clean

- **The shared rule:** all vectors pass in all three apps.
- **Fuzz invariants (200,000 cases), in all six zones:**
  - no difference between the apps;
  - a moved date is always a maintenance day, at most 6 days from the real date;
  - never on or before the day done;
  - never makes an on-time job late;
  - Later never moves a date earlier;
  - nothing moves when off, all 7 days, Keep Exact Date or every < the gap.
- **In the apps (section B fuzzes, 5 zones, months each, plus control runs):**
  - Siphon: water change, test, top off, feeding, gear, doses.
  - Corkbark: feeds, care, gear, UVB Replace By.
  - Leaflitter: misting, protein, calcium, top-up.
  - In all three, moved dates obey the same invariants; there is no drift; Keep Exact Date and short schedules stay exact.
  - Never moved: Siphon treatments and quarantine, Corkbark medication courses, quarantine and brumation, Leaflitter quarantine.
  - Siphon cycling: D3's `siphon-cycling.js` gives identical results with all three settings.
  - Siphon: Today's water-change rows always match the same day's reminder names, and nothing is late on a trip day.
- **On the same day, Today, the widget rows, reminders and Late agree** in all three apps. Corkbark and Leaflitter also agree across days, apart from finding 2.
- **Trips:** apart from finding 2, all the D3 checks give the same results with the setting on as off:
  - `leaflitter-away.js`: identical for all three settings;
  - `corkbark-away.js`: identical for Mon Closest and Mon + Thu Later;
  - `siphon-away.js`: no NEW failures with Mon Closest or Mon + Thu Later.
- **The Pet Sitter Sheet in Corkbark and Leaflitter** matches each app's own moved days.
- **Backup and restore:** all three carry the setting, including Off. Corkbark Undo Restore and Leaflitter Undo Restore (test2961) put it back.
- **Time zones:** Phoenix, a DST zone across its change days, east-of-UTC zones, month and year ends and Feb 29 change nothing in any harness: the same passes and the same failures everywhere.

## Notes for the main session

- **The D3 harnesses at b9e0733:** `siphon-away.js` already fails 28 checks and `leaflitter-away.js` 8 with Maintenance Days off. They look like the D3 fixes changing what the trip's `to` / Back day means, and D3 belongs to another part, so I didn't look further. I only compared off against on.

Release blockers: 1 (Siphon reminders / widget forecast disagree with the app, finding 1); 2 (a moved job rolls forward, then turns late overnight, incl. trips; extends an accepted issue, finding 2)
