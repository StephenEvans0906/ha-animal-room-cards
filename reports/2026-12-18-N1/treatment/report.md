Report for N1, part 3 (Treatment Course, Quarantine, rising trend, dose history) — commit 6df3647 (branch counts-from-log)

Driven in jsdom the way test/test84.js does. I ran it two ways: as the phone app (Store + LocalHass + FishLogic, device dates) and as the dashboard (a fake Home Assistant, with fishlogic bundled in the page, Phoenix dates). Each script ran under TZ=America/Phoenix and TZ=Asia/Tokyo. A fake clock in `repro/h.js` moves "now" for node and for the page.

- Scripts: `reports/2026-12-18-N1/treatment/repro/` (shared harness `h.js`; reads the code from `process.env.REPO || "a checkout of counts-from-log at 6df3647"`).
- Outputs: `reports/2026-12-18-N1/treatment/repro/out/final/`. Files are named `<script>_<app|dash>_<TZ>.txt`. Older files directly under `out/` are earlier runs and can be ignored.
- Run any script like this: `cd reports/2026-12-18-N1/treatment/repro && TZ=America/Phoenix BOOT=app node t5_quarantine.js`. Use `BOOT=dash` for the dashboard. t1 is app only and t2 is dashboard only. Each check prints PASS or FAIL, and the script exits 1 if any check failed.
- test84 itself passes.

Counts: **DATA 0 · BROKEN 1 · CONFUSING 4 · POLISH 4**

## BROKEN

### 1. Dashboard left open past midnight: the Treatment box stays on yesterday ("✅ Dosed Today") and the header says nothing is due
- **Script:** `TZ=America/Phoenix node repro/t2_dash_midnight.js` (3 FAIL, same under Tokyo)
- **Steps:**
  1. Open the dashboard at 23:58 Phoenix, with a course on Day 2 Of 3.
  2. Tap Dosed Today. It logs correctly, dated Dec 31.
  3. The clock passes midnight. Home Assistant keeps handing the card new `hass` objects.
- **Expected:** at 00:05 the box shows Day 3 Of 3 with a 💊 Dosed Today button, the tile shows Day 3 Of 3, and the header shows "1 Treatment Due".
- **Actual:**
  - The popup still shows "Day 2 Of 3 … ✅ Dosed Today" with no button, so today's dose can't be logged from the box.
  - The main page left open still shows the tile on "Day 2 Of 3".
  - The header shows "All Tanks Current".
  - Any redraw (closing a popup, any save) shows the right state. The model is right; nothing redraws the page when the date changes.
- **Why:** the fish card has no `_wantsLive` (`cards/animal-room-cards.js:1137`). The base class only redraws on a new `hass` when `_wantsLive` is set (`cards/shared.js:249`). The phone app has `newDay()` (`app/www/app.js:809-811`), so the app is fine: t1 passes in both time zones.
- **Note:** this was probably true before for "WC Due" and similar. It matters more now because a daily course on a wall tablet looks finished every morning.

## CONFUSING

### 2. A dose of the medicine logged any other way doesn't count for the course
- **Script:** `node repro/t8_treat_misc.js` (first 2 FAIL)
- **Steps:**
  1. Start a Paraguard course.
  2. Log today's dose by voice ("dosed paraguard in alpha", which is `script.fish_log` and has no `treat` id), or with the Log form's Dose, or with a 🧪 Regular Dose button.
- **Expected:** today counts as dosed for the course.
- **Actual:**
  - The course still shows 💊 Dosed Today.
  - dueSchedule still lists today ("2 Treatments Due" with two tanks).
  - The phone reminder nags, and a second tap logs a second dose of the same medicine.
- **Where:** `cards/animal-room-cards.js:1353`. `dosedOn` only counts doses whose `treat` equals the course id. A same-day dose matched by `nameKey(what)` on the same tank would cover it.

### 3. A row added to a quarantine tank in Edit Tank gets no quarantine, and moving it out never asks
- **Script:** `node repro/t5_quarantine.js` (the 2 "Pleco" FAILs)
- **Steps:**
  1. Switch the tank to a quarantine tank.
  2. In Edit Tank, use + Add Livestock to add "Pleco" with count 2, then Save.
  3. Move Pleco out.
- **Expected:** "🩺 Clear On <today + 28>", and the move asks "Quarantine Isn't Finished (28 Days Left). Move Anyway?".
- **Actual:**
  - No quarantine line appears.
  - The move goes through at once ("✅ Moved 1 Pleco To Main").
  - Edit Tank logs a `count` ("Set in Edit Tank"), and only `added` entries start quarantine.
- **Where:** `cards/animal-room-cards.js:1364` (only `type === "added"`), with the Count coming from `_saveTank` at `:2230`.
- **Note:** this follows the spec's wording, but it is a natural way to put new fish into a QT. A new tank's rows are logged as Added, so they do work.

### 4. Edit Entry lets a Treatment's Days be 0: the course silently disappears
- **Script:** `node repro/t3_treat_two_edit.js` (1 FAIL)
- **Steps:**
  1. Open ✏️ on a Treatment entry.
  2. Set Days to 0 and Save.
- **Expected:** a ⚠️ refusal, the same as the Log form ("Enter The Course Length In Days", `:3167`).
- **Actual:**
  - The toast says "✅ Saved: … Treatment · Paraguard · 5 mL" with no "Days" in it.
  - `days: 0` is stored, and the course vanishes from the box, the tile and the reminders.
- **Where:** `_editCheck` / `_editRequired` (`cards/animal-room-cards.js:1663-1672`) only check that the value is there, and `readNum` "days" allows 0.

### 5. "📈 Nitrate Rising" stays after a water change done in response
- **Script:** `node repro/t6_rising_doses.js` (check "WC same day as last reading, after it: warns")
- **Steps:**
  1. Log three rising Nitrate readings.
  2. Do a water change, which is the natural reaction to the warning.
- **Actual:** the badge stays until the next Nitrate test, because only a WC between the first and last reading clears it. The badge also has no age limit: three readings months old still warn.
- **Note:** this matches the spec's wording. Worth a decision: should a WC after the last reading clear it?
- **Where:** `cards/animal-room-cards.js:1385`.

## POLISH

### 6. End Course: the toast doesn't say what ended, and the note says "Early" even on the last day
- **Script:** `node repro/t8_treat_misc.js` (last 2 FAIL)
- The toast reads "✅ Logged: Sat, Dec 19 · Beta · Note".
- On Day 3 Of 3 the note is still "Ended Metroplex Early".
- **Where:** `cards/animal-room-cards.js:3150`.

### 7. Quarantine Days typed as 0 is saved as 28 with no word
- **Script:** `node repro/t5_quarantine.js` (last FAIL)
- The toast is "✅ Saved Qt" and the stored value is `qDays: 28`.
- **Where:** `cards/animal-room-cards.js:2150-2151`.

### 8. With the `alerts` show-setting off, a tank with only a rising trend is still coloured "due", with nothing on the tile saying why
- **Script:** `node repro/t6_rising_doses.js` (last FAIL)
- The tile is `st-due` but shows no badge.
- **Where:** `cards/animal-room-cards.js:2703`. `warnTile` counts `t.rising` while the badge sits behind `alerts`. Out Of Range already worked this way.

### 9. 💊 now means two things on the tile
- "💊 Kanaplex Day 2 Of 3" is a treatment, while "💊 3 Doses Due" is the regular doses. Dose buttons and Dose History use 🧪.
- **Where:** `cards/animal-room-cards.js:2711` vs `:2720`.

## Clean (verified)

**Treatment Course** (t1, t3, t7, t8, t9)
- Start from 💊 Treat; Days are required.
- Dosed Today logs a `dose` with `treat` id, amount and unit. A double tap logs one dose. Undo works.
- End Course works, and Undo of End Course brings the course back. Deleting the End Course note also brings it back.
- In the phone app (Phoenix and Tokyo), a course across midnight, across the year end, and across Feb 28 → Mar 1 is right:
  - the dose is dated the right day;
  - Day N moves on at midnight;
  - reminders drop the dosed day and stop after the last day;
  - nothing is left after the course ends.
- Two courses on one tank: two badges, "2 Treatments Due", the right dueSchedule per day, and independent Dosed Today.
- Editing the Treatment entry works: Days 5 → 3, a medicine rename (keeps today's dose), and a type change to Note (ends the course). Deleting it works too.
- Livestock counts never changed. That includes a Treatment named like a row ("Neon") that was logged, re-dated, ended and deleted. No `rid` or `fx` appears on these entries.

**Quarantine** (t5)
- The switch turns on and off, with a toast; default 28.
- Rows added before the switch are done at exactly 28 days.
- Move In restarts the row ("Clear On" today + 28, tile "28 Days Left").
- Move Out early asks once; after the date it doesn't ask.
- A count-0 row keeps its line but no tile badge.
- A backdated Added dated before the latest one changes nothing; one dated 5 days ago restarts from that date.
- Switched off: no lines and no badge.
- App and dashboard behave the same.

**Rising trend** (t6)
- Warns for Ammonia, Nitrite, Nitrate and Phosphate.
- A WC between readings clears it, including same-day order by time.
- Ties don't warn (5,10,10 / 10,10,20 / 0,0,0.25).
- A missing value in the middle is skipped.
- Temp and pH never warn.
- Values stored as text still work.
- The popup tests section shows it, and the tile badge hides with `alerts` off.

**Dose History** (t7)
- Shows the newest Last (case ignored), "Due In 4 Days", "Due Today", "Overdue 2 Days", "Never Logged", and Last only for a dose with no Every.

**AGENTS rules in my area** (t7)
- `esc()` holds for a hostile medicine name, note, dose name and row name in the tile, the Treatment box, the datalist, Recent and Dose History. No element is injected, and the `data-tdose` id is intact.
- New labels are Title Case: Dosed Today, End Course, Medicine, Course Length (Days), Dose Amount (Optional), Quarantine Days, Clear On, Quarantine Done.
- Every saving button toasts.
- No metric units appear.
- Not checkable in jsdom: overlap at 360 px (there is no layout engine).
