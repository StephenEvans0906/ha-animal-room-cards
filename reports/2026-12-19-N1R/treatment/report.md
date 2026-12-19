Report for N1R, part 3: re-check of Treatment Course, Quarantine, rising trend and dose history. Commit 7d3005c on branch counts-from-log, worktree a checkout of counts-from-log at 7d3005c.

I judged the results against `docs/batch1-fixes.md` (the supervisor's decisions) wherever it differs from the first spec.

**How it was run**
- Everything ran in jsdom with the same harness as N1: `repro/h.js` with a fake clock.
  - Phone app: Store, LocalHass and FishLogic, using the phone's own dates.
  - Dashboard: a fake Home Assistant with fishlogic in the page, using Phoenix dates.
- Every script ran under TZ=America/Phoenix and TZ=Asia/Tokyo. The midnight scripts and some others also ran under TZ=America/New_York, a zone with DST changes.
- Scripts are in `reports/2026-12-19-N1R/treatment/repro/`. They read the code from `REPO`, which defaults to a checkout of counts-from-log at 7d3005c.
- The new helper `hx.js` adds and removes records from outside the card, the way voice or another device would.
- New outputs are in `reports/2026-12-19-N1R/treatment/repro/out/final/`.
- The N1 outputs are kept in `reports/2026-12-19-N1R/treatment/out-n1/`, and the N1 report in `reports/2026-12-19-N1R/treatment/report-n1.md`.
- To check whether a problem is older than this batch, I unpacked 6df3647 to `reports/2026-12-19-N1R/treatment/old6df/` with `git archive` and pointed `REPO` at it. Nothing in git or the worktree was changed.
- Run a script like this: `cd reports/2026-12-19-N1R/treatment/repro && TZ=America/Phoenix BOOT=app node t12_dose_match.js`. Use `BOOT=dash` for the dashboard. Each check prints PASS or FAIL, and the script exits 1 if any check failed.

**Release blocker: none found.** No DATA or BROKEN findings. The new findings are 4 CONFUSING and 2 POLISH. All of them are narrow, and three of them were already there before this batch.

## N1 items

| # | N1 item (label) | Status | Evidence |
|---|---|---|---|
| 1 | Dashboard open past midnight: Treatment box, tile and header stay on yesterday (BROKEN) | **Fixed** | `t2_dash_midnight` 6/6 PASS in Phoenix, Tokyo and New York; it was 3 FAIL. `t10` covers a month end, both of New York's 2026 DST nights, a popup open and typing: the date flips at 00:00 Phoenix, and 10 hass pushes give exactly 1 redraw. One gap remains: focus left in a text box. See new finding 2. |
| 2 | A dose of the medicine logged any other way (voice, Log form Dose) doesn't count (CONFUSING) | **Changed as decided**: "any `dose` entry of the course's medicine (same name, case-insensitive) on that tank on a course day counts as dosed" | `t8r` 11/11 and `t12` 16/16 PASS on app and dashboard. A voice dose "paraguard", "PARAGUARD", "Paraguards" or "para-guard" counts. "para" and "Kanaplex" against a course named "Seachem Kanaplex" do not count, which matches "same name". A "Kanaplex Plus" dose counts only for the Kanaplex Plus course, not for the Kanaplex one. A dose on another tank, or outside the course's days, doesn't count. dueSchedule agrees. The old t8 check #1 still FAILs, but that check was wrong: the "1 Treatment Due" it saw is Beta's undosed course. `t8r` checks Alpha alone. |
| 3 | A row added in Edit Tank to a QT gets no quarantine, and moving it never asks (CONFUSING) | **Fixed** (`qSince`) | `t5` 21/21 PASS: "Clear On today+28", and the move asks first. `t14` covers more cases, all PASS: the date is stable two days later; a rename plus a count change keeps it; a row removed and re-added gets the new day; a row added in the same save that switches the tank on gets it; `qSince` survives a sync where Home Assistant's newer tank record wins (`planSync`). Related: new finding 4. |
| 4 | Edit Entry lets Days be 0 and the course vanishes (CONFUSING) | **Fixed** for that path | `t3` 19/19 PASS: "⚠️ Course Length Must Be At Least 1 Day". The Log form refuses 0, blank and -2 (`t14` H). Another path into the same state is still open: new finding 1. |
| 5 | "📈 Nitrate Rising" stays after a water change, with no age limit (CONFUSING) | **Changed as decided**: "also hidden when a water change was logged after the last reading, or the last reading is older than 30 days" | `t13` 9/9 PASS on app and dashboard in 3 zones: a WC after the last reading clears it; exactly 30 days still warns and 31 doesn't; it clears at midnight with no tap; a WC synced in from the other device clears it; a backdated WC dated before the readings doesn't. The old t6 check "WC same day as last reading, after it: warns" now FAILs, as the decision intends. |
| 6 | End Course toast doesn't name the course; "Early" on the last day (POLISH) | **Changed as decided**: "'Ended <What> Early' only if before the last day, else 'Finished <What>'; its toast reads 'Course Ended'" | `t8r`: the toast is "✅ Course Ended". The note is "Finished Metroplex" on Day 3 Of 3 and "Ended Paraguard Early" on Day 2 Of 5. The old t8 check "toast names the course" FAILs, as the decision intends. |
| 7 | Quarantine Days 0 saved as 28 with no word (POLISH) | **Fixed** | `t5` PASS. `t14` G: "0" and "00" give "⚠️ Quarantine Days Must Be At Least 1"; "-1", "1.5", "abc" and "4000" are refused; "", "1" and "3650" save. Related wording: new finding 5. |
| 8 | With `alerts` off, a rising-only tile is still coloured "due" (POLISH) | **Fixed** | `t6`: the last check PASSes, so the tile isn't `st-due`. |
| 9 | 💊 means two things on the tile (POLISH) | **Fixed** | `t17`: the tile reads "💊 Kanaplex Day 2 Of 3 🧪 2 Doses Due". The same check FAILs on 6df3647. |

The rest of N1's checks were re-run on 7d3005c with nothing broken:
- t1: 24/24 in Phoenix, Tokyo and New York.
- t7, Dose History and esc(): 14/14.
- t9, counts: 4/4.
- t3, t5 and t6 as above.

Status counts: **Fixed 6 · Changed as decided 3 · Still broken 0**. Items 1 and 4 are fixed, but each has a nearby gap, listed as new findings 1 and 2.

## New findings

No DATA findings, no BROKEN findings.

### 1. CONFUSING: Edit Entry can still save a Treatment with no Days, and the course never shows
- **Script:** `TZ=America/Phoenix BOOT=app node repro/t15_dose_to_treat.js` (also `BOOT=dash`; 2 FAIL in every run)
- **Steps:**
  1. Open ✏️ on a Dose entry ("Paraguard 5 mL").
  2. Change What Happened to Treatment and Save.
- **Expected:** a refusal ("Course Length Must Be At Least 1 Day"), or a Days box to fill in.
- **Actual:**
  - The editor still shows the Dose's fields (date, tank, type, what, amount, unit, note), with no Days box.
  - The toast says "✅ Saved: … Treatment · Paraguard · 5 mL".
  - The stored entry is `{type:"treat", what:"Paraguard"}` with no days.
  - There is no Treatment box, no tile badge and no reminder: the same silent result as N1 item 4.
- **Why:** the new check only runs when Days is present: `has(d, "days") && !(+d.days >= 1)`. A type change brings no `days`, and `_editRequired`'s "lost" rule only covers fields the old entry had (or What).
- **Where:** `cards/animal-room-cards.js:1767`. The editor's fields follow the saved type (`_editFields(old)`, `:1801-1803`).
- **Fix:** drop `has(d, "days") &&` for `treat`.
- **History:** the same on 6df3647, so it is older than this batch.

### 2. CONFUSING: dashboard, focus left in a text box overnight: the page stays on yesterday, and a note logged next morning is dated yesterday
- **Script:** `TZ=America/Phoenix node repro/t16_overnight_focus.js` (3 FAIL; the same in Tokyo). Also the last check of `t10_dash_midnight_break.js`.
- **Steps:**
  1. At 22:00, a tank popup is open and the cursor sits in the empty Note box (someone tapped it and walked away from the wall tablet).
  2. Home Assistant pushes 30 hass updates overnight.
  3. At 7:30 AM, type a note and tap Log.
- **Expected:** the page shows Day 3 Of 3, the date box shows Dec 20, and the note is dated Dec 20.
- **Actual:**
  - The page still shows "Day 2 Of 3 … 💊 Dosed Today" and the date box shows 2026-12-19.
  - The note is saved on Dec 19. The toast does say "✅ Logged: Sat, Dec 19", so it can be noticed.
- **Why:** the new midnight redraw waits while `_typing()` is true (`cards/shared.js:251`, with `_typing` at `:255`), and nothing redraws once the cursor leaves the box.
- **App:** the phone app is fine here (`t16b_overnight_focus_app.js` PASS), because newDay() pushes the lists, which redraws.
- **History:** on 6df3647 this failed with no focus at all, so this is what's left of N1 item 1.
- **Possible fix:** redraw on the next hass after a `blur`, or let the Log button read today again when the date box still shows the day the form was drawn.

### 3. CONFUSING: a date changed by hand in Edit Entry to "today", just before midnight, is undone by the midnight redraw
- **Scripts:**
  - `TZ=America/Phoenix node repro/t10_dash_midnight_break.js` (the "Edit Entry: a date the user changed…" check FAILs in 3 zones).
  - `TZ=America/Phoenix node repro/t11_app_midnight_dst.js` (the app: 2 FAIL).
- **Steps:**
  1. At 23:58, open ✏️ on an entry dated Dec 17.
  2. Set Date to Dec 19 (today).
  3. Midnight passes before Save.
- **Expected:** the date box keeps Dec 19.
- **Actual:**
  - The box goes back to 2026-12-17.
  - Save then says "No Changes", so the user's edit is silently lost.
- **Why:** `_restore` treats any date box that holds the old "today" as the Log form's default and doesn't restore it, `le_` boxes included.
- **Where:** `cards/shared.js:1045`. Excluding `le_` ids from that rule would fix it.
- **History:**
  - The app had this before this batch (the same on 6df3647).
  - The dashboard can now reach it too, because it now redraws at midnight.
- **Severity:** it needs an edit started in the last minutes before midnight. An entry already dated today keeps its date (PASS).

### 4. CONFUSING: switching an existing tank to Quarantine: rows already listed with no Added entry show nothing, and moving them out never asks
- **Script:** `TZ=America/Phoenix BOOT=app node repro/t17_badges_otto.js` (2 observation FAILs, also on the dashboard)
- **Steps:**
  1. A tank has "Otto 3", listed by hand before, with no Added entry.
  2. Switch Quarantine Tank on.
  3. Move 1 Otto to Main.
- **Actual:**
  - Otto shows no 🩺 line.
  - The move goes straight through ("✅ Moved 1 Otto To Main").
- **Note:**
  - This follows the spec ("In Since = the latest Added / Move In"). The decision only gave `qSince` to rows added while the switch is on (`t14` F: Otto gets no `qSince`; Cory, added in the same save as the switch, does).
  - Worth a one-line decision: should switching a tank on stamp `qSince` on rows that have no Added/Move In?
- **Where:** `cards/animal-room-cards.js:1445-1449`.
- **History:** the same on 6df3647.

### 5. POLISH: Quarantine Days refusal wording contradicts itself
- **Script:** `node repro/t14_qt_days.js` (G, "4000")
- **What happens:** "4000" gives "⚠️ Quarantine Days Must Be 0 To 3,650", but 0 is itself refused.
- **Why:** `readNum`'s "days" range is 0–3650 (`cards/shared.js:89,100`), and the new 0 refusal is a separate check (`cards/animal-room-cards.js:2296`).
- **Related wording:** the Edit Tank hint still says "this many days after it was Added or Moved In" (`:2140`). Rows added by hand in Edit Tank now count too.

### 6. POLISH: Quarantine Days 0 blocks saving a tank that isn't a quarantine tank
- **Script:** `node repro/t14_qt_days.js` (G, "non-QT tank…")
- **What happens:** the Quarantine Days box is always shown. Typing 0 there while the switch is off refuses the whole Edit Tank save ("Quarantine Days Must Be At Least 1").
- **Severity:** harmless but odd. The check could apply only when `qOn` is set.
- **Where:** `cards/animal-room-cards.js:2140, 2296`.

## Clean areas (verified by running)

**Midnight redraw**
- Dashboard (`t10`, `t2`, 3 zones):
  - The date flips at 00:00 Phoenix whatever the browser's zone, including Jan 31 → Feb 1 and New York's Mar 8 and Nov 1, 2026 DST nights.
  - It flips once per day change (1 redraw for 10 hass pushes; no redraws before midnight).
  - Text kept across the redraw: a note typed in the Log form (and the date box moves to the new day), an unsaved new Edit Tank row ("Pleco 2") and the typed tank name, a note typed in Edit Entry, and a Search query with its results.
  - A delete armed at 23:59 isn't confirmed by the redraw.
  - A note saved after the redraw is dated the new day.
- Phone app in New York across both DST nights (`t11`): Day N, the dose dates, dueSchedule and the counts are all right.

**Dose matching** (`t12`, `t8r`)
- Matching ignores case, plurals and punctuation, by the same name.
- Two similar course names stay separate.
- Two overlapping courses of the same medicine on one tank are both covered by one dose. That follows "any dose … counts".
- Other tanks and days outside the course don't count.
- A course with no medicine name doesn't match empty doses.
- Changing the dose's What to something else makes the course due again.
- A Log form Dose of the medicine counts.
- Undo, a double tap and deleting the End Course note all still work.
- Limit, as decided: a spoken or typed name that is only part of the medicine's name ("Kanaplex" against "Seachem Kanaplex", "general cure" against "API General Cure") doesn't count. Voice's row matching uses "contains", so this may surprise. Exact match is what keeps Kanaplex and Kanaplex Plus apart.

**Rising trend** (`t13`, `t6`): as in row 5 of the table. The popup's tests section agrees with the tile.

**Quarantine and Days** (`t5`, `t14`): as in rows 3, 4 and 7 of the table. A Treatment's Days in the Log form refuses 0, blank and -2.

**Livestock counts never change**
- None of the treatment, quarantine, dose-matching or midnight scripts changed a count. Rows stay exactly `[{"name":"Neon","count":10}]`.
- Counts typed in Edit Tank are stored as typed.
- Moves count as usual: Otto 3 → 2 in the QT and 1 in Main.
- t9 4/4.

**Not checked:** layout at 360 px (jsdom has no layout engine), and the real Home Assistant voice script (it isn't in this repo; I simulated its `dose` entries with `source: "ha"`).
