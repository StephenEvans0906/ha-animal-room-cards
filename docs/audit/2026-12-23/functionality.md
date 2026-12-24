# Siphon functionality audit (real UI, Playwright on app/www)

Repo at `4abecbc` (pulled 2026-12-24). Everything was driven in Chromium through the real app shell (`app/www` + `cards/` served live, as `scripts/store-shots.js` does), with the `test/rig/init.js` pretend Capacitor shell (files persist in localStorage, so reloads are real), a LocalNotifications stub, the store-shots made-up seed (6 tanks, 82 log entries, fixed clock Sun Dec 20 2026 10:00 CT), Pro on (test build) unless noted. The Free tier was forced with the app's own "Preview Free Version" pref (`fishroom/pref.previewFree=1`).
The Android Back button was pressed by firing the Capacitor `backButton` listener, the same path the phone uses.
Driver scripts: `/tmp/claude-0/s/891885464719/scratchpad/audit/functionality/drv/` (h.js helper plus d0–d51). Screenshots: `/tmp/claude-0/s/891885464719/scratchpad/audit/functionality/shots/`.

**JS console:** no `pageerror`, console error or unhandled rejection in any of the ~50 runs, across every flow below.

**Local suite (`node test/run.js`):** the first run had 210 FAIL lines because this container has no `jsdom`. That is an environment problem: the repo's `node_modules` is empty. I installed jsdom@24 into my scratch folder and re-ran with `NODE_PATH`. Result: 257 of 260 ok. The 3 left were also environment problems:
- test160 and test161 can't find `playwright`. Re-run with `NODE_PATH=/opt/node-tools/node_modules`, both pass: "31 app texts checked", "7 widget rows".
- test261 requires `/home/user/ha-animal-room-cards/node_modules/jsdom` by absolute path, so it can't run here without writing into the repo.

So the suite has **no real failures**. Logs: `suite.log` (first run), `suite2.log`, `t160.log`, `t161.log` in the functionality folder. `git status` stayed clean.

---

## P1

None found. Every core flow (add, edit, log, undo, delete, archive, backup round trip, persistence, the Free limit) worked end to end.

## P2

### 1. The toast covers the Log / Add button and the bottom of sheets for 4.5 s and swallows taps — VERIFIED
- **Where:** all bottom-bar screens: the Tanks "Log" FAB, the Money "Add" FAB (`#moneyadd`), the Sort Tanks sheet's last row. The toast is in `app/www/app.js:438` (`toast()`, 4500 ms) and `fitToast()` (`app.js:392`). `fitToast()` only lifts card overlays (`--arc-overlay-bottom`). It doesn't lift the FABs.
- **What's wrong:** after any action, the toast sits exactly over the FAB, in the same bottom-right spot. You can't log twice in a row until it fades.
  - Logging a purchase from Money, then tapping "+ Add" again, hits the toast. Playwright: "`#toast … subtree intercepts pointer events`".
  - In Sort Tanks, choosing Custom Order shows "Sorted: Custom Order", which covers the last tank's drag handle. `elementFromPoint` on that handle returns the toast's `svg.tico`.
- **Evidence:** `83-after-purchase.png` (the FAB is hidden under "Logged: Purchase · Guppy Tank · 1 Heater 100W · $29.99 / Undo") and `24-home-with-photo.png` ("Photo Saved" covers the Log FAB).
- **Fix:** raise the FABs (`.xfab`) by the toast's height while it shows, the way `fitToast` already sets `--arc-overlay-bottom` for overlays. Or put the toast above the FAB row. Either way, keep the Undo reachable without hiding the FAB.

### 2. Custom Order drag loses the finger after one step, so a row can't be dragged more than a slot or two — VERIFIED
- **Where:** Tanks › ⋮ › Sort Tanks › Custom Order, drag handle. Code: `cards/animal-room-cards.js:1173-1192`.
- **What's wrong:** `move()` calls `list.insertBefore(li, at)` on the row that holds the pointer capture. Moving the node takes it out of the document, which ends `setPointerCapture`. I logged a `lostpointercapture` right after the first reorder, with both mouse and touch (CDP touch events).
  - After that, `pointermove`/`pointerup` only arrive while the finger happens to be over the handle.
  - Dragging the last tank (Guppy) to the top left it 5th with the mouse. A touch drag of row 6 to the top left it 2nd.
  - When `pointerup` is missed, the new order isn't saved.
- **Evidence:** d32 output: `events: pointerdown … pointermove LOST pointermove …`, `after mouse drag: …, Guppy Tank, Cory Tank`. Move Up / Move Down (`data-cmove`) work and toast correctly.
- **Fix:** call `g.setPointerCapture(e.pointerId)` again right after each `insertBefore`, or attach `pointermove`/`pointerup` to `window` for the drag. Moving the *other* rows instead of the dragged one also works.

### 3. Adding a photo from the Tanks list says "Photo Saved" but the tank's tile doesn't change — VERIFIED
- **Where:** the Tanks list, the 📷 button on a tank row. `_phSave` → `_phRefresh` (`animal-room-cards.js:3690-3712`) repaints thumbnails only. The list picks photo cards vs plain rows in `tanksHtml`/`photoState` (`cards/applayout.js:490, 523`), which only runs on a full render.
- **What's wrong:** the row keeps its drawn placeholder with no photo after 1 s and after 3 s. It turns into a photo card only after something else redraws the list (I tapped a filter chip). The user sees no change and may add the photo again.
- **Evidence:** d19: `after 1000 photo cards: (none)`, `after 3000 photo cards: (none)`, `after chip rerender: Blue Crayfish…`. Screenshots: `24-home-with-photo.png` vs `28-home-photo-after-rerender.png`.
- **Fix:** call `this._render()` after a tank photo is saved or deleted (or after `_phRefresh` when the key is a `tank:` key).

## P3

1. **Global Search doesn't search a sale's platform or buyer — VERIFIED.** Search "Facebook" gives no results, though the Dec 12 Fancy Guppies sale has platform Facebook. Money's own transaction search does find it. Fix: add `platform`/`buyer`/`seller` to the global Search text.
2. **"1 Days Overdue" in the Today row's accessible label — VERIFIED.** The TalkBack label reads `"50% Water Change, Guppy Tank, 1 Days Overdue"` (`cards/applayout.js:426`). Fix: singular "Day" when `r.late === 1`.
3. **The duplicate guard treats "Filter (blank = all)" as the same entry as the named filter just logged — VERIFIED.** Logging a Canister Filter clean, then a blank Filter Clean, gives "Already Saved: Logged: Filter Clean · Betta Sorority · Canister Filter. Tap Again To Save Another". The toast names the old entry, not the new one, which is confusing. Fix: compare `what` exactly (blank ≠ named) in the repeat-tap check.
4. **Changing a log entry's type from Test to Note keeps all the test readings — VERIFIED.** The entry becomes "Note · Temp 78°F · pH 6.8 · Ammonia 0 ppm …" (d7). Fix: drop the `p_*` fields when the type is no longer `test`, or ask first.
5. **Some saves are worded as if they're done when they aren't yet.**
   - VERIFIED: in Edit Tank › Plants, tapping a light level toasts "✅ Light For Plants: Medium · Saved With The Tank" before the tank is saved. Cancel then throws it away.
   - VERIFIED: the Edit Tank save toast "✅ Saved Betta Sorority Two · Logged 0: Nerite Snails · Count Logged · 1 Added Entry" is hard to read.
   - Fix: "Light For Plants: Medium (Saves With The Tank)", and spell out the save summary ("Nerite Snails Set To 0").
6. **Opening Quick Tips from More switches to the Tanks tab, so Back lands on Tanks, not More — VERIFIED** (d24: `nav_tanks` while the tips are open and after Back). Fix: remember the More screen and return to it when the tips close (as `moreBack` does for pages opened from More).
7. **Picking the sort you already have shows no toast — VERIFIED.** Choosing "Photos First" when it's already chosen closes the sheet silently. Every other choice toasts "Sorted …". Fix: toast "Already Sorted: Photos First", or keep the sheet open.
8. **Turning on Phone Reminders schedules the day 3 times — VERIFIED.** The LocalNotifications stub saw `cancel` + `schedule` of ids 7000–7013 three times for one tap. It's harmless but wasteful. Fix: debounce `remLater()`.
9. **Deleting a log entry or purchase has no Undo, unlike logging, moving and the Today check-off — VERIFIED.** Delete is a two-tap confirm and the toast is "🗑️ Deleted: …" with no Undo button. That may be intended, but it's inconsistent. Fix: offer Undo on the Deleted toast (the deletion record already exists).
10. **The Plant Guide doesn't suggest a match for a bare genus — VERIFIED.** Typing "anubias" shows only "Find In The Plant Guide". The guide has "Anubias Nana" / "Dwarf Anubias". Fix: let `P.match` fall back to a single-genus or prefix match.
11. **Metric options vs the "no metric anywhere" rule — VERIFIED; an AGENTS.md exception exists, so Stephen should decide.**
    - Edit Tank: Volume `gal | L`, Dimensions `in | cm`.
    - Dose / Treat / Calculator units `mL … g`.
    - Calculators › Units tab: "°F ⇄ °C", "gal ⇄ L", "ppm ⇄ mg/L", "in ⇄ cm".
    - Calculators › Volume: "Inches/Centimeters", "Gallons/Liters".
    - AGENTS.md:126 and :184 allow L/cm entry and a °C phone setting, but the content rule in the audit brief says no metric anywhere. Fix: confirm with Stephen. If the rule wins, remove the L/cm/°C choices and the metric half of the Units tab. mL may need its own exception, because dosing products are labeled in mL.
12. **The Save To Photos / Save PDF failure paths work; the success paths weren't tested.** In the browser rig they show "⚠️ Couldn't Save To Photos: This version can't save to the phone's photos. Use Share instead". That's correct for a missing native `SiphonPhotos` plugin, so the failure toast is good. The real save needs the emulator.
13. **The Money "Add" FAB covers the right-hand amounts of the last breakdown rows at 360 px** (`91-360-combo.png`, the Supplies and Plants Spent/Net columns). Fix: bottom padding on the Money page equal to the FAB height.
14. **The Journal "Share PDF" toast was missing on the all-tanks run — SUSPECTED, not reproduced.** It was missing on my second Share (all tanks, after "Custom Dates" was picked with empty dates). The PDF was written and shared (`share/siphon-journal-all-tanks-2026-so-far.pdf`) but no toast was showing 5 s later; the single-tank run did toast. Fix: check that the all-tanks path toasts, and that Custom Dates with empty dates either asks for dates or says it used This Year (the file name said "2026-so-far").

---

## Looks good (checked, working)
- **Add a tank:** every group (Fish, Amphibian, Invertebrates, Shrimp, Other) plus Planned, from the + button and from the empty-state "Use The Full Tank Form". Blank name → "⚠️ Give It A Name". Duplicate name → "⚠️ Not Saved: Pond already exists".
- **Edit Tank:** every field saved and read back from `tanks.json`:
  - name, group, volume, dimensions (stored size "45 gal · 36 × 18 × 16 in"), started date and note;
  - water change / test / feed days, food, fast days, quarantine and its days;
  - livestock count, remove row, add row; new equipment; water preset and a new TDS target; a dose;
  - plant light, a plant (including linking a Plant Guide entry), and the four notes boxes.
  - Cancel with no changes closes silently; Back cancels edits.
- **Archive / Unarchive:** two-tap Archive with "✅ Archived Cory Tank". The archived tank shows "Archived. Its history is kept." with "♻️ Unarchive" → "✅ Unarchived Cory Tank". Delete Tank doesn't exist, by design (TESTING.md:135).
- **Photos:** add from the tank row, the tank page and the menu (file chooser), "✅ Photo Saved". The tank page hero shows the whole photo on a blurred copy of itself, so it isn't cropped (`25-tankpage-photo.png`). The viewer's ‹ › work, and Delete is two taps → "✅ Photo Deleted". Back closes the viewer first.
- **Every log type from the tank page form:**
  - Water Change (quick 10/30/50% and the form);
  - Fed, Test (all 7 values, out of range), Loss, Birth, Berried, Molt, Filter, Dose (with unit);
  - Treatment (5 days, Dosed Today), Sale, Purchase, Count;
  - Added (existing row and a new kind, which adds the livestock row), Note, Trim.
  - Each toasts "✅ Logged: …".
  - Validation toasts are right: "Type The Note First", "Enter The Price", "Give The New Kind A Name", "Percent Must Be 1 To 100", "Percent Can't Be Negative", "Enter At Least One Test Result", "pH Must Be A Number".
  - Livestock counts after Loss, Birth, Sale and Added came out right (Ember Tetras 12 − 1 − 2 − 2 = 7).
- **Log sheet (FAB):** all 12 kinds open the right form for the picked tank (Purchase opens the purchase form with category and seller).
- **Undo on toasts:** water change, check-off, quick Filter/Trim, gear "✓ Cleaned", End Course, Move Livestock ("↩️ Undone: 2 entries · Tanks Put Back") and species link all undo correctly.
- **Log entries:** inline edit of date, tank (moved to another tank), type, WC % and note, each "✅ Saved: …". An empty date → "⚠️ Pick A Date". Cancel, then Back → "Discarded Changes". Delete is two taps → "🗑️ Deleted: …". The "Tap Again" arm times out after a few seconds.
- **Tank page:** the Overview / Water / Livestock / Log tabs. Back from a non-Overview tab goes to Overview first, by design (`app.js:1614`). The treatment card works (Dosed Today, End Course). Gear ✓ buttons work.
- **Move Livestock:** moves 2 Amano Shrimp across with "✅ Moved 2 Amano Shrimp To Guppy Tank" and Undo. "⚠️ Only 4 Otocinclus In Betta Sorority" for too many; "⚠️ Enter How Many To Move" for 0 or blank.
- **Today:**
  - the check-off arms ("Tap Again To Log…"), then logs, then Undo works;
  - a row opens its tank; Upcoming is listed; Done Today shows.
  - On Free, the check-offs become open-only, by design.
- **Smart Reminders:** "Your Usual Rhythm" shows on Betta Sorority ("Water Test: Every 7 Days · Next Around Dec 25").
- **Phone Reminders:** On/Off and the time change each toast; the schedule bodies read right. Snooze itself is native-only.
- **Money:**
  - month ‹ ›, with › stopping at this month; bar tap; the period sheet (This/Last Month, This/Last Year, All Time, year/month pickers), and Back closes it;
  - the Category / Tank / Item / Who / Platform tabs and all 4 sorts;
  - Transactions All / In / Out with the right counts; search finds "plants" and shows "No Transactions Match “zzz”";
  - sale edit (price 30 → 36 shows "6 × $6 = $36"); purchase two-tap delete;
  - Add › Purchase saves ("✅ Logged: Purchase · Guppy Tank · 1 Heater 100W · $29.99") and the totals update.
  - The December numbers and the vs-November percentages check out by hand.
- **Search:** tanks, livestock rows, log entries, dates ("12/12"), amounts ("$30"), "No results"; a result opens the tank, and Back returns to Search.
- **Tanks list:** the All / Fish / Invertebrates / Amphibian chips filter correctly. Sorts by Name, Next Due, Size, Newest and Custom (Move Up/Down) give the right order and toast; the order survives a reload.
- **Species and Will It Fit:**
  - Species Guide: "Yes To All 6" links the rows, with care-card chips.
  - Will It Fit: an Oscar in 40 gal → "Oscars need 75+ gal"; Neon Tetras → "Looks Like A Good Fit"; "Which Of My Tanks Fits Best?" ranks the tanks.
- **Plant Guide:** search "rotala" lists 5+, and picking one links its care info and saves with the tank.
- **Calculators:** water change (40 gal at 30% → remove 12 gal; nitrate 40 → 28 ppm), and the Dosing, Medication, Volume and Units tabs open.
- **Share Tank:**
  - Square, Story and Landscape layouts; the 4 color themes; the show toggles (no water-parameter verdict options, so it follows the rule);
  - Share writes a PNG and toasts "✅ Shared Betta Sorority".
  - On Free, the "Made With Siphon" mark is locked on.
- **Tank Journal:** Share PDF works for one tank and for all tanks (a real PDF, 83 KB; text checked with pdftotext). The pages, sections and period buttons are there.
- **Export:**
  - Full Log CSV, Sales & Purchases CSV and Full Backup JSON each share and copy with a toast;
  - the backup carries tanks, log, supplies, notes, deleted and photos.
- **Backup round trip:** export from the seeded app, then paste into a fresh install. The preview reads "6 Tanks / 82 Log Entries / 1 photo". After Import, the tanks, log, supplies and deleted lists are **identical** (deep compare, minus timestamps) and the photo is restored. The result message is shown inline: "✅ Imported 6 tanks, 82 log entries and 0 supplies."
- **Persistence:** after a reload, every list is byte-identical (plus a new `auto-backup.json`), and the sort choice is kept.
- **Back button:**
  - Tanks exits the app (minimizeApp called);
  - Today, Money and More go to Tanks;
  - the Log sheet, the overflow menu, the tank menu, Search, Edit Tank, the Money period sheet, the photo viewer and the More sub-pages close first.
- **Free tier (FREE_TANKS=3):**
  - Tanks 1–3 add normally. The 4th Add opens the "Siphon Pro" box ("Siphon Free covers 3 tanks, and you have 3 active…", Get Siphon Pro / Go To My Tanks) and adds nothing.
  - Tank Journal opens the Pro sheet. Money shows the current year only.
  - Restoring a 6-tank backup on Free warns in the preview, then archives the 3 least-used tanks with "🗄️ 3 Tanks Past The Free Limit Of 3 Were Archived (Nothing Deleted): Unarchive Them With Siphon Pro."
- **Tap targets:** no visible button, select or input under 44 px on the Tanks, Today, Money or More screens or the Log sheet at 360×800 and 900×1000 (`90-*.png`).
