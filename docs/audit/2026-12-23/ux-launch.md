# UX And Launch Audit (area: ux-launch)

Repo at `4abecbc`. I drove the real UI with Playwright: `test/rig/lib.js` served `app/www`, the card copy in `app/www/card/` matched `cards/` byte for byte, and the clock was not fixed (Wed Dec 23, America/Chicago). The driver scripts are in `drv/` in this folder and the screenshots are in `shots/`.

Sizes checked: 360x800, 412x915 and 900x1000. Data sets:
- a fresh install;
- the sample tank;
- 24 tanks without photos, about 9 overdue, with daily feeding and a couple of tests, all seeded through the app's own `fish_tank_update` / `fish_log` scripts;
- 3 tanks on Free, using the test build's `previewFree` flag.

Rig limit: the rig has no LocalNotifications plugin, so the Phone Reminders row is hidden in More. That is not a finding.

---

## P1

### 1. The Log sheet shows a tank already picked, but tapping what you did says "Pick A Tank First". VERIFIED
- **Where:** the Log button on Tanks or Today, any time no tank was picked earlier in the session (for example right after the app starts). The sheet is built in `cards/applayout.js:576-580` (`logSheet`); the check that fails is `cards/animal-room-cards.js:1277-1279` (`_appLogKind`).
- **What's wrong:** the sheet falls back to `tanks[0]` for display. It shows "Logging for **Living Room 75** · 10 gal" with that chip checked, but `_appLogKind` reads `s.logTank`, which is still empty. Tapping Water Change (or any kind) does nothing except a ⚠️ toast. The user has to tap the chip that already looks selected. This is the main logging entry point of the redesign, and it fails on the first try of every session.
- **Evidence:** `shots/d-07-wc.png` shows "Logging for Living Room 75" with the chip checked and the toast "⚠️ Pick A Tank First". Script: `drv/daily3.js`.
- **Fix:** when the sheet opens, set `s.logTank` to the tank it shows (`pick`), or have `_appLogKind` use the same fallback. Add a rig test: open the Log sheet from Tanks, tap Water Change, and expect the tank's Log form.

### 2. The website's screenshots are the old one-page layout and show "10% WC / 30% WC / 50% WC". VERIFIED
- **Where:** `site/img/hero-phone.webp`, `site/img/shots/1-tank.webp` … `8-money.webp` (last changed Dec 23 09:32, before the redesign shots). They are used by `site/index.html`.
- **What's wrong:** they show the old tank popup (✕ close, emoji quick buttons, "STATUS" header) and the old Money popup with a ✕. The quick buttons read **"10% WC", "30% WC", "50% WC"**, which breaks the rule against writing "WC". This is the public page the Play listing links to.
- **Evidence:** `shots/_site.png` (hero, 1-tank and 8-money side by side).
- **Fix:** regenerate the site images from the current `store/screenshots/` (after item 4 is fixed). Make `scripts/site-build.js` copy from `store/screenshots/` so the two can't drift again.

---

## P2

### 3. Today says "All Caught Up" while the sample tank says "Water Change Due Today". VERIFIED
- **Where:** the Today tab with only the sample tank. Today is built from `widgetRows()`, which drops the sample tank (`cards/animal-room-cards.js:805`, `!isKitT(x)`, "the sample tank stays off the widget").
- **What's wrong:** a new user exploring the sample sees "Water Change Due Today" on Tanks, then "All Caught Up · Nothing is due in the next week." on Today. The new main tab looks broken, and the sample can't show what Today is for.
- **Evidence:** `shots/s-01-added.png` next to `shots/s-02-today.png`.
- **Fix:** let Today include the sample tank (keep it off the home-screen widget only), or say so on Today: "The sample tank isn't counted here."

### 4. The store screenshots are an earlier version of the redesign, and the two main tabs aren't in them. VERIFIED
- **Where:** `store/screenshots/1-tank.png`, `6-livestock.png`, `8-money.png` (made Dec 23 17:52; `cards/applayout.js` changed again Dec 24 00:30).
- **What's wrong:**
  - 1 and 6 show a **"+ Log" pill in the tank's top bar**. The app now has a floating Log button at the bottom right, and the top bar has only Share and ⋮.
  - 8 shows **Purchase / Sale buttons in the Money header**. Now it's a floating "+ Add".
  - In 1, the "30% Water Change" chip is cut off at the screen edge.
  - None of the eight shows the **Tanks list** or the **Today** tab, which are the redesign's headline screens.
- **Evidence:** `shots/_store.png`, compared with `shots/w-tank-412.png` and `shots/w-money-412.png`.
- **Fix:** re-run `scripts/store-shots.js` on current main. Swap 7-calculators (or 5) for a Today shot ("Everything Due Today, In One List") and a Tanks list shot. Shot 1 should start with the quick buttons scrolled to the left edge.

### 5. The help page and parts of the listing still describe the old layout. VERIFIED (text)
- **Where:**
  - `site/help/index.html`: "Backup &amp; Phone Data" about 17 times (lines 91, 110, 184, 261, 283, 294, 302, 314, 358, 390, 416, 438, 450, 458, 471); "main page" at lines 79, 99, 138, 155 ("main page header counts it as"), 277, 390, 424; "tap its tile".
  - `site/privacy.html:59` (Backup & Phone Data).
  - `store/listing.md:55` (and `site/press/index.html`): "Stays a small Money line until you sell something". Money is a tab now.
  - The listing never mentions the Today tab or the bottom bar.
- **Fix:** rewrite the help with the table in `docs/design/moved.md` (More → …, Tanks ⋮, the Log button, Today). Drop the "small Money line" bullet and add one bullet for Today.

### 6. Text inside the app points to places that no longer exist. VERIFIED
- **Siphon Pro sheet (test build, so every closed tester sees it):** "tap Show Pro Again in **Backup & Phone Data** to turn Pro back on" (`app/www/app.js:79`). It is now More → Siphon Pro. Evidence: the PROSHEET dump from `drv/free2.js`.
- **Free tank-limit sheet:** "open the tank and **tap Archive at the bottom**" (`cards/animal-room-cards.js:667`). Archive is now in the tank's ⋮ menu (tap twice). Evidence: `shots/f-04-addtank.png`.
- **Import warning toast:** "Details are under Backup & Phone Data." (`app/www/app.js:538`).
- **Fix:** say "More → Siphon Pro", "open the tank, tap ⋮, then Archive Tank", and "Details are under More → Backup & Restore." In app layout, choose the wording based on `layout: "app"`.

### 7. Units & Display has a setting that does nothing: "Main Page / Money On The Main Page". VERIFIED
- **Where:** More → Units & Display (`app/www/index.html:416-421`, `#moneytilecard`).
- **What's wrong:** there is no Money tile on the Tanks tab any more; Money is a bottom tab. The box offers "Auto (Big Once Something Is Sold) / Always Big / Always Small" for a page that doesn't exist.
- **Evidence:** `shots/w-units-412.png`.
- **Fix:** hide `#moneytilecard` when the app layout is on, so it only shows with the HA-style layout.

### 8. Logging the same task on many tanks is slow. Today has no "log all", and the Log sheet's tank picker is one long sideways row. VERIFIED
- **Where:** Today's Due Now list, the Log sheet (`cards/applayout.js:576-583`), and the 24-tank data set.
- **What's wrong:**
  - With 9 overdue water changes, Today needs **18 taps** (two per circle), and every row also has a 5-second arm window.
  - The Log sheet shows 24 tank chips in one horizontal strip about 3,100 px wide, in **creation order**, while the Tanks list is A–Z. There is no search and no multi-select.
  - Logging one water change on a tank that isn't first takes FAB, then swiping to find the chip, then the chip, then Water Change, then the tank's form.
  - Today also lists **24 separate "Feed" rows** for a keeper who feeds daily, which pushes Done Today and Upcoming far down (the page is about 3,000 px long; `shots/d-today-full.png`).
- **Evidence:** `shots/m-today-360.png`, `shots/d-03-logsheet.png`, `drv/daily.js` dump.
- **Fix:**
  - Add "Log All" (with one Undo) to each Today section header: "Water Change All 9 Overdue" and "Fed All 24".
  - In the Log sheet, sort the chips like the Tanks list (or most-due first), wrap them into a grid or list with a search box when there are more than about 8 tanks, and allow several tanks for Water Change / Fed.
  - Collapse Feeding to one row ("Feed 24 tanks ›") when it's more than about 5 rows.

### 9. Every tank card has a big camera button, which crowds the list for a keeper without photos. VERIFIED
- **Where:** the Tanks list (`tankCard` in `cards/applayout.js`). There are 24 "Add Photo For …" 48 px buttons in a 328 px card.
- **What's wrong:** the camera button takes about 30% of the card's text width. At 360 px, "Water Change Overdue 4d" wraps onto two lines on most overdue cards, so the list is less scannable, and the most important status gets the least room. The floating Log button also covers part of the cards.
- **Evidence:** `shots/m-tanks-360.png`.
- **Fix:** keep "Add Photo" in the tank page (it's already on Overview and in ⋮). On the list, show the camera only on the placeholder thumbnail (tap the thumb), or only until the user dismisses it once.

### 10. The website says "Siphon Free is the whole app for up to 3 tanks", but the same page lists 7 features Free doesn't have. VERIFIED (text)
- **Where:** `site/index.html:204`. The comparison table right under it marks widget logging, the Journal, insights, reminders, past years, Cloud Backup and hiding the Share mark as "Not included".
- **What's wrong:** this is an honesty and consistency problem a Play reviewer or user can quote back. The rest is consistent: $6.99 one time and 3 active tanks match on the site, the press page and the app's sheets. The app itself never states the price outside Play; that's fine, because it loads the price from Play.
- **Fix:** "Siphon Free is free for up to 3 tanks, with every log, test and backup tool."

### 11. The first-run tour leaves the quick-button row scrolled, so the first chip is cut off ("% Water Change"). VERIFIED
- **Where:** the tank page Overview after "Show Me Around". Tour step 1 centers the 30% chip; after the tour the row stays scrolled, with "10% Water Change" cut on the left. The spotlight in step 1 is also cut at the right edge.
- **Evidence:** `shots/fa-08-tour.png`, `shots/fa-11-after.png`.
- **Fix:** scroll the `.quick` row back to `scrollLeft = 0` when the tour ends or skips, and in step 1 scroll so the chip is fully inside the screen (`inline: "nearest"`).

---

## P3

12. **The Today circle shows a ✓ after the first tap** ("Tap Again To Log"). It looks done before it is. Use a half-filled or pulsing ring for the armed state instead (`shots/d-01-check1.png`). VERIFIED
13. **Mixed case in empty states:** "No Equipment Yet. Add a filter or heater to get cleaning reminders." and "No Supplies Tracked Yet. Add food, …". The first part is Title Case and the rest is a sentence. Use sentence case: "No equipment yet. Add …". VERIFIED
14. **The sample tank's name shows the size twice:** "Sample: Planted 20 · 20 gal" (`shots/s-01-added.png`). Name it "Sample: Planted Tank". VERIFIED
15. **Today with no tanks** keeps the "Siphon" title and repeats the Tanks welcome card (`shots/empty-today.png`). A Today-specific empty state ("Add a tank and its due tasks show here") would teach the tab. VERIFIED
16. **Empty Money has two buttons that do the same thing:** "Log A Purchase" in the body and "+ Add" floating (`shots/empty-money.png`). Keep one. VERIFIED
17. **Money shows a "Tank Journal" link** next to Export at the bottom (`shots/w-money-412.png`), which is a surprising place for it. The Journal is a tank or More thing. VERIFIED
18. **Step 2 of the setup:** on a 360x800 phone, the Popular Picks and the Next button are below the fold, under 12 kind cards. A sticky Next / Back bar would help (`shots/fa-04-kind.png`). VERIFIED
19. **`docs/launch/checklist.md:36`** (C2) says "open Backup & Phone Data and tap the build". Change it to More → About. VERIFIED (text)
20. **The Siphon Pro sheet doesn't list "Log tasks from the Today tab"**, even though Today's footer sells it ("Log These From Here With Siphon Pro"). Add it to the list so the gate and the sheet match. VERIFIED

---

## Measured Flows

- **Fresh install → first tank (10 Neon Tetra, 20 gal, weekly) → first water change logged: 11 taps + 11 typed characters.**
  - Steps: Set Up My First Tank → name → Next → Community Fish → + Neon Tetra → How Many "10" → Next → 20 gal → Create Tank → Show Me Around → 30% Water Change.
  - Toast: "✅ Logged: Water Change · Living Room · 30%", with Undo and the 🎉 "First Water Change Logged" banner.
  - This beats Aquarimate, Aquarium Note and Fishkeeper, which all need a long tank form first.
- **Sample:** 1 tap to add it, 1 tap to remove it (top banner on both Tanks and Today), with the toast "✅ Sample Tank Removed" + Undo, and the welcome comes back. Clear and removable.
- **24 tanks:**
  - Today's Due Now is correctly sorted, most overdue first.
  - Sort Tanks (in Tanks ⋮) offers Photos First, Name A–Z, Next Due First, Biggest First, Newest First and Custom Order. Useful, but the default is A–Z, so overdue tanks are scattered. Consider Next Due First as the default once a keeper has more than about 6 tanks.
  - The filter chips (All 24 · Fish 16 · Invertebrates 7 · Amphibian 1) work.

## Launch Readiness (Play Closed Test)

| Item | State |
|---|---|
| store/screenshots | Redesign, but an earlier iteration (top-bar Log, Money header buttons); no Today or Tanks shot (P2 #4) |
| site/img (hero + shots) | Old one-page layout, with "WC" (P1 #2) |
| site/help | Old layout names everywhere (P2 #5) |
| store/listing.md | "small Money line" is stale; Today not mentioned; prices and limits consistent (P2 #5) |
| site/privacy.html | Accurate on data handling; one stale label "Backup & Phone Data" (line 59). The checklist's own open item (a Share Tank line) is still open |
| Price / limit wording | $6.99 one time and 3 active tanks are consistent across the site, press page and app sheets; "whole app" claim (P2 #10) |
| In-app stale pointers | Pro sheet, Free-limit sheet, import toast (P2 #6) |
| docs/launch/checklist.md | Account, console and product steps are all still unticked (expected); C2 wording is stale |

## Top 5 UX Improvements (Compared With Top Aquarium And Pet-Care Apps)

Apps compared: Aquarimate, Aquarium Note, Fishkeeper, 11Pets, Tropica's app.

1. **Batch logging.** Fish-room apps and 11Pets let you mark one task done across several pets or tanks at once. Add "Log All" on Today's sections and multi-tank Water Change / Fed in the Log sheet (#8). This is the biggest time saver for the owner's 24 tanks.
2. **Fix the Log sheet's tank picker:** the auto-pick bug (#1), a searchable or wrapped list sorted like the Tanks list, and most-due tanks first. Aquarimate opens logging from a tank list, not a sideways strip.
3. **Today as a real daily checklist:** group feeding into one row with "Fed all", single-tap check with Undo (the snackbar already gives the safety that double-tap is guarding against), and include the sample tank. Pet-care apps (11Pets, Pawtrack) win on a one-tap daily list.
4. **A Tanks list for many tanks:** a denser row option without the camera button, Next Due First as the default above about 6 tanks, and perhaps a "Due" filter chip next to All / Fish / Invertebrates. Status should never wrap to two lines.
5. **One source of truth for marketing images:** regenerate store and site shots from the current build, with Today and Tanks as shots 1–2. Competitors lead with the dashboard and to-do screens, and those are Siphon's strongest new screens.

## Looks Good

- Welcome screen: one clear primary action, the sample as the secondary, and restore / import / full form as links. Nothing else competes on a fresh install.
- Guided setup: "Step N Of 3", Skip on every step, Popular Picks, size chips, suggested weekly schedule and a summary on "You're All Set". The tour's first step logs a real water change.
- Toasts confirm everything I tapped: logged, sample added or removed, "Tap Again To Log", "Pick A Tank First" (correct message, wrong situation), Undo where it matters.
- Tap targets in the bottom bar, top bar, chips, Today rows and the Log sheet measured 48 px or more. The welcome links are 44 px (borderline). No errors in the page console in any run.
- Bottom-bar IA (Tanks / Today / Money / More) is clear. The tank page tabs (Overview / Water / Livestock / Log) and back arrows work, with no dead ends found. Sort and filters work. At 900 px wide, the Tanks list goes to two columns and the tank page to three status cards, cleanly.
- Pro gates checked: Add Tank past 3 opens a clear sheet with Get Siphon Pro and Go To My Tanks; Today's footer says "Log These From Here With Siphon Pro"; More shows a PRO badge on Tank Journal. The Pro sheet lists value well ("One payment, yours to keep. No subscription, no account.").
- Units are gal / °F only. I saw no metric units and no "WC", "Invert" or "tick" wording in the app screens.
