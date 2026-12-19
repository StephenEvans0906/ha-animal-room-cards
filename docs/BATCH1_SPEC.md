# Feature batch 1 (agreed with Stephen, Dec 19, 2026: items 1-9)

Everything lives in the fish card (`cards/animal-room-cards.js`, class for `fish-room-card`), which the phone app
wraps, so each feature works in the app and on the dashboard. Rules from AGENTS.md apply: every save toasts
success or failure, Title Case titles and labels, `esc()` every user string, units shown, isopod/reptile code untouched,
new tests added to `test/run.js`. Data that must sync goes in the tank record (its JSON description) or the log,
never in a new HA list.

## 1. Plants
Build exactly `docs/PLANTS_SPEC.md`. Plants also get a 📷 photo slot (see 4/8; key `plant:<tankId>:<plantId>`).

## 2. Known Issues
Supervisor writes `docs/KNOWN_ISSUES.md` (no code).

## 3. Dosing (already exists: Regular Doses, one-tap buttons, "every N days" due)
Add only:
- **Dose History in the tank popup:** under Regular Doses, the last dose date for each and "Due In N Days / Overdue".
- **Fertiliser preset words:** the dose Product datalist also offers common fertilisers (Easy Green, Thrive, Flourish,
  Flourish Excel, Root Tabs, Iron, Potassium) after the tank's own doses.

## 4 + 8. Photos (tanks, livestock rows, plants)
- **Storage:** photos stay on this device. IndexedDB database `siphon-photos`, store `photos`, key string, value
  `{key, blob or dataURL, at}`. Resize before saving to max 1280 px long side, JPEG quality 0.8.
  Several photos per key (newest first, max 12 per key; the 13th asks to remove the oldest).
- **Keys:** `tank:<tankId>`, `row:<tankId>:<rid>`, `plant:<tankId>:<plantId>`. Use the stable ids already in the data.
- **Adding:** a 📷 button opens `<input type="file" accept="image/*">` (the phone offers camera or gallery). Toast
  "Photo Saved" / "Couldn't Save The Photo: <reason>".
- **Showing:** tank popup header shows the newest tank photo as a banner (tap = full-screen viewer with swipe/next,
  Delete with a confirm). Livestock rows and plants show a small round thumbnail when they have one.
- **Backup:** the app's backup export includes photos (base64) in a `photos` section; import restores them.
  If the file would be over 50 MB, ask "Include Photos?" first.
- Settings text: "Photos Stay On This Phone (Included In Backups)". Not synced to Home Assistant.

## 5. Treatment Course
- New log type `treat` (label "Treatment", emoji 💊) with fields: What (medicine), Days (course length), Dose amount + unit
  (optional), Note. Quick button "💊 Treat" in the tank popup's quick grid.
- While a course is running (start date + days > today and not ended): tile badge "💊 <What> Day N Of M", the tank
  popup shows a "Treatment" box with "Dosed Today" (logs a `dose` entry with what = medicine, extra `{treat: <log uid or id>}`)
  and "End Course" (logs a `note` "Ended <What> Early", extra `{treatEnd: id}`).
- Dosed today already logged → the box shows "✅ Dosed Today". Due list (`dueSchedule`) counts "N Treatments Due"
  each day of a course not yet dosed; reminders/notifications pick it up the same way as doses.
- No livestock count change.

## 6. Quarantine Tank
- Edit Tank: "Quarantine Tank" switch + "Quarantine Days" (default 28). Stored in the tank record
  (`quarantine: true, qDays: 28`).
- For each livestock row in a quarantine tank, the "In Since" date is the latest Added / Move In log for that row.
  The row shows "🩺 Clear On <date>" (In Since + qDays) or "✅ Quarantine Done". Tile badge: "🩺 Quarantine: N Days Left"
  (the soonest unfinished row).
- Moving a row out of a quarantine tank before its date asks "Quarantine Isn't Finished (N Days Left). Move Anyway?".
- Computed from the log; nothing new stored per row.

## 7. Water-Test Warnings (out-of-range already exists)
Add only a **rising trend**: for Ammonia, Nitrite, Nitrate and Phosphate, if the last three readings each went up and
no water change was logged between the first and last of them, show "📈 <Name> Rising" in the tank popup's tests
section and as a tile badge (behind the `alerts` show-setting, like other alerts). Not for other values.

## 9. Search
- A 🔍 button in the main header opens a search box (full-width input, focus on open, Esc / Back closes).
- Matches, case-insensitive, any word order: tank names, livestock row names, plant names (incl. gone, marked
  "Removed"), and log entries (summary, what, note). Archived tanks included, marked "Archived".
- Results grouped: Tanks, Livestock, Plants, Log (newest first, max 50 with "Showing 50 Of N"). Tap a tank / row /
  plant → opens that tank popup; tap a log entry → opens it in the existing log editor.
- Empty query shows nothing; no match shows "No Matches".
