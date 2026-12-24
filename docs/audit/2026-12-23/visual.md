# Siphon visual audit (area: visual)

How I tested: I drove the real UI (app/www plus cards/ served by `scripts/store-shots.js` `serve()`/`openApp()`, with the clock fixed, made-up tanks and Stephen's store photos) in Playwright Chromium at 360x800, 412x915 and 900x1000, deviceScaleFactor 1. I added two tanks with no photo ("Shrimp Rack", "Quarantine With A Really Long Tank Name") so the compact rows and long-name wrapping would show. I ran the first-run flow and the 0-tank empty states on `test/rig`. I drew the widgets with a copy of `app/scripts/widget-previews.js` whose output path points at my folder. The repo was not touched.

- Screenshots (427 PNGs): `/tmp/claude-0/s/891885464719/scratchpad/audit/visual/shots/` (`<width>-<nn>-<screen>[-pN].png`; pN = successive scroll positions)
- Contact sheets (every screenshot, labeled): `/tmp/claude-0/s/891885464719/scratchpad/audit/visual/contact-sheet-1.png` … `contact-sheet-5.png`, plus `contact-sheet-widgets.png`
- Drivers: `tour.js`, `tour2.js`, `tour3.js`, `tour4.js`, `first.js`, `lib.js` in the same folder

---

## P1

### 1. Log sheet: tapping what you did says "Pick A Tank First" although a tank is shown as picked (VERIFIED)
- **Where:** the Log sheet opened from the Tanks or Today `+ Log` button. `cards/animal-room-cards.js:1277-1279` (`_appLogKind`) and `cards/applayout.js:571` (`logSheet`).
- **What's wrong:** the sheet draws the first tank as picked: "Logging for **Betta Sorority** · 40 gal", with that chip checked. But `s.logTank` is only set when the sheet is opened from a tank page (`openSheet`, line 1373) or when a chip is tapped. Opened from Tanks or Today, `s.logTank` is undefined, so every kind tile (Water Change, Fed, Test …) only shows the toast "⚠️ Pick A Tank First". A new user's first tap on the main action fails while the screen says a tank is already picked.
- **Evidence:** all six frames in `412-07-logform-*` from the first run (that run was overwritten; the second run taps a chip first to get past this). The sheet reads "Logging for Betta Sorority", toast "Pick A Tank First". Code: `const t = this._model().tanks.find((x) => x.uid === s.logTank ...); if (!t) { this._toast("⚠️ Pick A Tank First"); return; }`.
- **Fix:** in `_appLogKind`, fall back to the same pick the sheet draws (`s.logTank` if valid, else the first live tank), or set `s.logTank` in the code path that opens the sheet from Tanks or Today.

---

## P2

### 2. The floating `+ Log` button covers form controls and row actions on the tank page (VERIFIED)
- **Where:** tank page, Log tab and Overview. The button comes from `xfab("tpfab")` at `applayout.js:569`.
- **What's wrong:** while scrolling, the button sits on top of real controls:
  - the right end of the form's own **Log** submit button and the "Water Change Calculator" link (`412-07-logform-wc-p1`, `412-07-logform-added-p1`)
  - the ✎/✕ actions of the second Recent row (`412-15-confirm-delete`)
  - the Note field in Test and Treat (`412-07-logform-test-p1`)
  - the temperature pill of the second tank card on Tanks at rest (`412-01-tanks-p1`, Betta Sorority's 78°F pill is hidden)

  The page ends with enough padding, but mid-scroll the primary submit button is half hidden.
- **Fix:** hide or shrink the button while a Log form field has focus, or once the form's own Log button is on screen. Also give tank cards and rows a right inset or bottom padding so the button never sits on an action at rest.

### 3. Emoji icons all over the More screens, mixed with the line-icon system (VERIFIED)
- **Where:** `app/www/index.html` (light-DOM More screens), plus a few card spots.
- **What's wrong:** the redesign uses one style of SVG line icons, but these still use color emoji:
  - "⬇️ Export A Backup File", "📂 Import File", "📋 Paste Backup" (Backup & Restore)
  - "📊 Choose A File", "⬇️ Download A Template" (Import)
  - "💡 Show Quick Tips", "✉️ Send Feedback", "🐞 Report A Problem", "🗑️ Clear Log" (Help & Feedback)
  - "🔒 Privacy Policy" (About)
  - "⭐ Pro: unlocked on this test build." and "⭐ Siphon Pro" (Pro screen and sheet title)
  - "⭐ Unlock Siphon Pro" (`index.html:374`)
  - "🖼️ Save To Photos" next to an SVG Share icon (Share Tank)
  - "💾 Save PDF" next to an SVG "Share PDF" (Tank Journal)
  - "✏️ Edit sets one by hand." (Livestock tab)
  - 💧 and 📊 inside the first-run tour bubbles, "🎉 Your First Tank"

  Side by side (Share | 🖼️ Save To Photos) it looks unfinished.
- **Evidence:** `412-24-more-backup-p1`, `412-24-more-import-p1`, `412-24-more-help-p1`, `412-24-more-about-p1`, `412-13-share-tank-p1`, `412-24-more-journal-p1`, `412-30-first-08-tour1`.
- **Fix:** run these strings through the existing `APP.iconize`/`deEmoji` (or the `ic()` SVG set) the way the card screens already are. Also swap the "✕" text close button on `#prosheet`/`#probsheet` for the SVG close icon.

### 4. "Add Photo" shows on Overview even when the tank already has a photo (VERIFIED)
- **Where:** tank page, Overview, bottom. `applayout.js:547` (`addPh`), styled at `applayout.js:362`.
- **What's wrong:** `docs/design/moved.md` says '"Add Photo" on Overview when there is none'. The button is drawn for every tank, and nothing hides it when the hero photo exists. So Betta Sorority, whose photo sits full width at the top, still gets a big "📷 Add Photo" pill above Edit Tank.
- **Evidence:** `360-08-tank-overview-p3`.
- **Fix:** add a `:has()` rule like the card's (`.tpage:has(.phhero .phfg) .addphoto { display:none }`), or only render it when the photo lookup returns none. "Add Photo" in the ⋮ menu covers adding another one.

### 5. Home screen widgets crop the user's tank photo (SUSPECTED: code plus the preview renderer)
- **Where:** `app/android/.../WidgetKit.java` `photo()`, comment "centre crop to the space's shape"; `widget_tank_wide.xml:17` and `widget_tank_photo.xml:14` (`fitXY` on an already-cropped bitmap).
- **What's wrong:** Stephen's rule is "Never crop the user's photos (object-fit: contain with a blurred backdrop)". The Tank 4x2 widget shows a tall slice cut out of the wide Betta photo, and 4x3 an even narrower one. The 2x2 "photo behind" is cropped to a square. AGENTS.md describes it ("`WidgetKit.photo` crops and rounds it"), but it still breaks the rule.
- **Evidence:** `contact-sheet-widgets.png` / `shots/widgets-sheet-*.png` ("Tank 4x2 · default, photo", "Tank 4x3 · taller", "Tank 2x2 · photo behind").
- **Fix:** draw the whole photo scaled to fit (contain) over a blurred, darkened copy of itself filling the box. That's the same pattern as the app cards, done in the bitmap `photo()` already builds.

### 6. Pro sheet: price and Buy sit below a 10-bullet wall; header scrolls away; stale menu wording (VERIFIED layout; Buy button SUSPECTED, since test builds hide it)
- **Where:** `#prosheet`, `app/www/index.html:445-465`; text at `app/www/app.js:79`.
- **What's wrong:**
  - `#probuy` and `#proprice` come after ten long bullets. At 360x800 the bullet list alone ends at y=864, below the screen, so price and Buy only appear after scrolling.
  - The title and ✕ scroll away with the content.
  - The free-preview note still says "tap Show Pro Again in **Backup & Phone Data**". That screen is now More → Siphon Pro.
- **Evidence:** `360-28-pro-sheet-free-p1`, `360-28-pro-sheet-free-end` (taken at 2.5x), `412-28-pro-sheet-free-p1`; DOM: `UL#profeats bottom=864` in an 800px viewport.
- **Fix:** move price and Buy (and Restore) into a sticky footer, or just under the one-line pitch with the bullets after. Make the head sticky. Change the text to "in More → Siphon Pro".

### 7. Money: the "Platform" tab is clipped at 360 wide (VERIFIED)
- **Where:** Money → Breakdown, the Category / Tank / Item / Who / Platform segmented control.
- **What's wrong:** at 360 the last segment reads "Platfor" and is cut off at the screen edge, with no sign that it scrolls. Fine at 412 and 900.
- **Evidence:** `360-18-money-breakdown-cat-p1`.
- **Fix:** let the segments shrink, using smaller padding below 380px, or make it a scrollable chip row with an edge fade like the Tanks filter chips.

### 8. Edit Tank: tap targets well under 48px (VERIFIED visually)
- **Where:** Edit Tank → Livestock, Schedules and Plants sections.
- **What's wrong:**
  - the "Link To Betta?" / "Link To Ember Tetra?" chips are about 20px tall, and the "Other" plain-text link next to them is about the same
  - the weekday chips Sun–Sat are about 30px tall
  - the "Low / Medium / High" light picker buttons touch each other ("Medium" butts into "High")

  The 48px rule is in the brief.
- **Evidence:** `412-14-edit-tank-open-p2`, `412-14-edit-tank-open-p6`.
- **Fix:** give these chips `min-height: 48px` (the visual pill can stay smaller inside a bigger hit box), with an 8px gap between segments.

### 9. Edit Tank: "More Notes" uses a native ▼ disclosure, unlike every other section (VERIFIED)
- **Where:** the last section of Edit Tank, "▼ More Notes (Stock, Equipment, Lights, Notes)".
- **What's wrong:** Basics, Schedules, Livestock, Equipment, Water Targets, Regular Doses and Plants are each a rounded card with a right-side chevron. More Notes is a bare `<details>` with the browser's triangle and no card, so it looks unfinished. Money's breakdown rows ("▸ Fish") and Overview's "Tank Details" (no chevron at all, just a heading with a big gap below) do the same.
- **Evidence:** `412-14-edit-tank-open-p5`, `412-14-edit-tank-open-p6`, `412-18-money-breakdown-cat-p1`, `360-08-tank-overview-p4`.
- **Fix:** style these `<details>` like the section cards (hide the marker, add the chevron icon that rotates).

### 10. Test form labels are much smaller than every other form's labels (VERIFIED)
- **Where:** Log → Test, the value grid ("Temp (°F)", "pH", "Ammonia (ppm)", "Nitrate (ppm)", "GH (dGH)", "KH (dKH)").
- **What's wrong:** these labels render at about 10–11px. "Percent Changed", "Note (Optional)", "Date" and every other form label are about 13px. It breaks the type scale, and the muted color is hard to read.
- **Evidence:** `412-07-logform-test-p1` against `412-07-logform-wc-p1`.
- **Fix:** use the same label class and size (`--fs-c` or whatever the other labels use) for the test grid.

### 11. Amber means both "due/warning" and "money spent" (VERIFIED)
- **Where:**
  - Money: the Spent figure, bars and amounts ($49, $25)
  - Tanks: the General Purchases list amounts ("$11", "$12")
  - Recent log rows ("Dec 6 · Purchase · Aquarium Plants · **$24**")
  - Transactions: an amber dot on every purchase
- **What's wrong:** the same amber is the urgency color for "Feed Due Today", "Water Change In 1d", "KH Falling" and "6d Late". A normal purchase reads as a warning, which goes against "urgency colors only where meaningful".
- **Evidence:** `412-18-money-breakdown-cat-p1`, `412-19-money-txn-p1`, `412-01-tanks-p4`, `412-08-tank-log-p2`.
- **Fix:** show spending in a neutral tone (text color, or a muted second chart hue) and keep amber and red for due, late and warnings only. The net loss can stay red.

---

## P3 (polish)

1. **The Today top bar is empty.** It's a 56px bar with only a search icon, then a big "Today" heading below. Tanks has the logo bar, and Money and More have titled bars. Put "Today" in the bar, or the date line in the bar. (`412-17-today-p1`)
2. **The welcome / 0-tank top bar** says plain "Siphon" with no logo; the Tanks bar shows the logo. (`412-30-first-01-welcome`)
3. **Empty Money stacks two empty messages:** "Nothing Logged In December 2026" (Title Case) directly above "Nothing logged yet. Purchases and sales you log add up here." Keep one. (`412-30-first-02-empty-money`)
4. **The Supplies empty state mixes cases:** "No Supplies Tracked Yet. Add food, test kits or medicine…". There are also two buttons for the same thing ("+ Supply" pill top right and "+ Add A Supply") in different styles. The Plants empty state has the same mix: "No Plants Listed. Add them to see where each one grows." (`412-01-tanks-p4`, `412-08-tank-livestock-p2`)
5. **Log sheet tile names mix tenses:** "Fed" and "Dosed" next to "Water Change", "Test", "Trim", "Treat". The form's dropdown calls the "Livestock" tile "Added". Pick one wording. (`412-06-log-sheet`, `412-07-logform-added-p1`)
6. **"☑ ✓ Dosed Today"** in the Treat form: the checkbox plus a ✓ glyph in the label. Drop the glyph. (`412-07-logform-treat-p1`)
7. **Equipment rows on Overview use solid primary-teal "✓ Cleaned / ✓ Checked / ✓ Refilled" pills,** often two to a row. They're the heaviest thing on the page and outweigh the real primary actions. Use the tonal style of the quick buttons. (`360-08-tank-overview-p2`)
8. **Livestock rows don't line up:** only the row with a photo gets a thumbnail, so "Female Bettas" starts about 30px right of "Ember Tetras". Reserve the thumbnail slot, or show a small group-icon placeholder. (`412-10a-species-match-p1`)
9. **Species-match rows:** "Pygmy Corydoras → Pygmy Cory" pushes its Yes / Not This onto a second line while the other rows keep them inline. (`412-10a-species-match-p2`)
10. **Water graph:** the temperature line for 78–79°F fills only the top quarter of a tall plot box, leaving a big empty band. Fit the y-range to the data or the target band. (`412-08-tank-water-p1`, `412-08-tank-water-p2`)
11. **Tanks grid at 900:** card heights vary (Blue Crayfish has two chips, Cory has a wrapping "Ich Medicine Day 4 Of 10" with "10" alone on the second line). The chevron sits mid-card on Cory but at the bottom right on the others, and Cory has no temperature pill. Align the chevron to the bottom, and let the course chip shrink or say "Day 4/10". (`900-01-tanks-p1`)
12. **Tank page at 900** spans the full 900px with a full-width hero, while the Tanks list is capped at about 730px. The hero photo gets huge and the lines get long. Cap it like the list. (`900-08-tank-overview-p1`)
13. **Toasts last a long time and follow you across tabs:** "Tap Again To Log: 50% Water Change · Guppy Tank" from Today still covers Money's rows after switching tabs, and "Saved Living Room" stays through the whole first-run tour. On Today the armed row already says "Tap Again To Log", so that toast says it twice. (`412-18-money-breakdown-cat-p1`, `412-30-first-0[8,9]*`, `412-17b-today-checked-toast`)
14. **Edit Tank:** the "Ammonia (ppm" text is clipped in the Water Targets Value select at 412 (`412-14-edit-tank-open-p4`). The top-bar "Save" is squeezed into a 40px circle (`412-14-edit-tank-closed`).
15. **Sub-screen titles repeat:** the bar says "Phone Reminders" and so does the card heading right below. Same for "Siphon Pro", "About" and "Units & Display". The Import screen's bar says "Import From A Spreadsheet" but its card says "Import From Spreadsheet Or App". (`412-24-more-*`)
16. **The Siphon Pro screen (unlocked)** is one small card and 80% empty. A short "What You Have" list would fill it. (`412-24-more-pro-p1`)
17. **Units & Display:** "Temperature: °F" is a full-width button with no toggle affordance. Use a segmented °F / °C control. (`412-24-more-units-p1`)
18. **Calculators section headings are teal** ("Two Changes In A Row", "A Reading After The Change"). Section headings everywhere else are white or muted. (`412-24-more-calc-p1`)
19. **Search results draw whole log lines in bold** ("Dec 18 · Betta Sorority · Test · Temp 78°F · pH 6.8 · Ammonia 0 ppm …"). It's heavy. Bold only the date or match. (`412-27-search-p1`)
20. **Share Tank:** "🖼️ Save To Photos" wraps to two lines at 360 and 412, so the pair of buttons doesn't match; "Planted Green" also wraps at 360. (`360-13-share-tank-p1`)
21. **Log sheet at 360:** "Water Change" wraps to two lines and makes the first row of the grid taller than the rest. (`360-06-log-sheet`)
22. **Focus rings show on tap:** the Today search icon keeps a teal ring when the Pro sheet opens over it (`412-28-pro-sheet-p1`). The docs/after Pro capture shows a boxed outline on the "⭐ Siphon Pro" heading. Use `:focus-visible` only.
23. **Radii are hard-coded outside the tokens** in `applayout.js` (13px, 15px, 18px, 22px next to `--r1..--r4`), which drift from the card radius scale.
24. **Widgets:**
    - Tank 4x3 has a large empty middle under two rows (`widgets-sheet` "Tank 4x3 · taller").
    - The 2x2 "photo behind" puts amber "6d Late" text straight over a busy photo, which cuts contrast.
    - A dose row reads "5 ml" (lower-case ml, and metric; AGENTS allows the dose units the user picks, so just flagging it).
25. **The species info button** next to "Livestock" is a text "ⓘ" glyph (about 14px), not the SVG icon set, and is tiny next to its heading. (`412-10a-species-match-p1`)

---

## Looks good
- **Tank photos in the app are never cropped.** Tanks cards (412 and the 900 grid) and the tank page hero use contain plus a blurred backdrop; I checked the Betta photo's 2.55:1 aspect at 412 (162px tall, whole). The Share Tank card shows the whole photo.
- **Share Tank shows no water values or verdicts** (only gallons, since date, days running, species, water change count and livestock).
- **The Siphon logo top bar on Tanks;** the filter chips scroll sideways with the cut-off chip as the hint; the check mark on the selected chip.
- **No-photo compact rows:** group-colored icon tile, a camera button, and a long name wrapping cleanly to two lines; "No Photo Yet" header.
- **Sort Tanks sheet:** radio list; Custom Order with grips and up/down arrows; the first and last arrows correctly disabled; toast "Sorted: Custom Order".
- **The floating button** shrinks from "+ Log" to "+" when scrolled; Money's "+ Add" menu (Purchase / Sale).
- **Tank page tabs:** the underline indicator, the four status cards, quick buttons and the Status list; Log ends with "Showing the newest 12 of 33" and Show More with room above the floating button.
- **Edit Tank and Add Tank:** collapsible section cards (except More Notes), the sticky Cancel / Save bar, US units by default (gal, in, °F; L and cm allowed per AGENTS).
- **Today:** progress bar "2 Of 9 Done", Due Now / Feeding / Done Today / Upcoming grouping, red only for "1d Overdue", the armed "Tap Again To Log" state; Free mode swaps the circles for chevrons.
- **Money:** month switcher, 12-month chart with the current month outlined, Breakdown tabs (fit at 412 and 900), Transactions with All / In / Out filters, the Purchase form.
- **More list:** icon tiles, subtitles, the Pro row at the top; the Phone Reminders on/off flow toasts "Phone Reminders On: 9:00 AM On Days Something Is Due".
- **First-run flow:** welcome card, 3-step setup with the progress dashes, the preset grid with pH and °F ranges, the size chips, the "You're All Set" summary, and a 3-stop tour pointing at the real buttons.
- **Quick Tips sheet, Search** (grouped Tanks / Livestock / Log), Will It Fit search, the Tank Journal preview, the inline "Tap Again To Delete" confirm, the Water Change "Logged … Undo" snackbar.
- **Widgets** (from the preview renderer): every line fits whole at every size, and it reports "every line fits whole". Late counts are amber and red, and there are no "tick" words.
- **No sideways page scroll or off-screen elements** at any of the three sizes in the first-run flow (`test/rig` layout check returned nothing).
- **Not covered:** the Plant Guide care cards (the sample tanks have no plants, so I only reached the "No Plants Listed / Add Plants" state), and the species care card (no `[data-spinfo]` chips until the species matches are accepted).
