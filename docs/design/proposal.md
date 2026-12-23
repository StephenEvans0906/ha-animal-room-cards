# Siphon App Design Review And Proposal

December 23, 2026. Design only: no app or card code was changed.

**Where the files are:**
- `docs/design/current/`: 63 screenshots of today's app at 1080x1920.
- `docs/design/proposal/A|B|C/`: 6 mockups per direction at 1080x1920.
- `docs/design/proposal/src/`: the mockup source. `node docs/design/proposal/src/render.js [A B C]` redraws them.

## How The Screenshots Were Made

This cloud container has no Android SDK, so I couldn't run the emulator here. Instead I drove the real app the same way
`scripts/store-shots.js` does: it serves `app/www` with the real card, uses a pretend Capacitor shell, fixes the clock to Sun Dec 20 2026, and fills in
six sample tanks through the app's own scripts. Each screen is a 360x640 viewport at 3x scale. That matches what the
WebView draws, but the native parts are missing: the status bar color, notifications and the live widget. For the widget,
`current/23-widget-store-frame.png` is the store screenshot. The current screenshots use the store sample names (Betta Sorority and so on).
The mockups use Stephen's own tank names.

- **Font scale 1.3** (`20-font1.3-*`): simulated by multiplying every font size by 1.3. This is close to what Android's
  font size setting does to a WebView.
- **Light theme:** the app is dark only (no `prefers-color-scheme` anywhere), so there was no light mode to capture.
- **Screens captured:** home (4 pages), tank popup (7 pages), water graph, test and treatment forms, the Logged toast,
  Edit Tank (6 pages), Add A Tank, Money, Purchase, Sale, Search, Calculators, species matching and the species card,
  Share Tank, Backup & Phone Data (6 pages), Pro sheet, Quick Tips, first launch (onboarding) and Move Livestock.
- **Known gaps in the set:** the `04-log-test-*` shots show the tank popup itself: tapping Test didn't bring up a separate form
  that the script could find, so the test form isn't in this set. `22-livestock-info` only partly opened.

## Critique

### What already works and should stay
- **The information itself.** Each tank tile shows what is due, when it was last done, its livestock and status chips
  ("KH Falling", "Ich Medicine Day 4 Of 10"). That is the right content. Hobby trackers usually show less.
- **One-tap logging with Undo.** The quick log buttons and the "Logged: ... Undo" toast are the app's best feature.
  Keep the toast and make it a proper snackbar that sits above any bottom bar.
- **Water insights and the graph.** Showing the trend ("Nitrate Is Up About 1.3 ppm A Day...") over a target band with
  water changes as dashed lines is better than most apps in this space.
- **Money.** The period picker, In / Spent / Net and the month bars are already well designed (`09-money-p1`).
- **Share Tank** (`15-share-tank-p1`) looks good and is ready to ship.
- **The deep-water palette** (navy surfaces, aqua accent, amber for things due). It suits the subject and is easy to
  read. Keep it as the dark theme.
- **Back button handling.** `app.js` already closes Quick Tips, the Pro sheet, Money's sheet and card popups in
  order before leaving.

### What reads as "dashboard card", not "app"
1. **Navigation is a block of header buttons.** The top of the home screen is a 2+3 grid of mixed buttons: Purchase,
   Sale, then emoji-only Search 🔍 and Calculators 🧮, then ➕ Tank, then a Money tile (`01-home-p1`). Nothing tells you
   which buttons matter. It's a dashboard card's toolbar. Android apps use a top app bar with 1–2 icons plus a ⋮ overflow
   menu, or a bottom navigation bar.
2. **Settings are hard to find.** "⚙️ Backup & Phone Data" is a text link at the very bottom of the home page, below
   roughly 2,200 px of tanks, supplies and purchases (`01-home-p4`). It opens a separate page with an "Open Siphon" button
   to get back (`16-phone-data-p1`), which feels like a second app. Settings belong in ⋮ or in a "More" tab.
3. **A card inside a page.** The whole app is drawn inside a rounded, bordered card with a margin around it. That's a
   Lovelace tell. It wastes width on a phone and gives every popup two sets of rounded corners.
4. **The tank is a dashboard modal.** One popup holds 12 sections and is 3,674 px tall (`02-tank-betta-p1…p7`): quick
   log, status, livestock, plants, water, equipment, a second "Log Something" form, recent log, details and a footer.
   The header doesn't stay visible as you scroll, and the photo scrolls away with it. On a phone the tank should be a
   full page or a full-height sheet, with its parts split into tabs or clear sections.
5. **Emoji as icons.** 💧🍽️📊🧽✂️💊🧪📷📸📖🧾💵🔍🧮➕💰⚙️: they look different on each Android version and phone maker,
   can't take the theme's color, come in several art styles side by side (📊 for Test, 🧽 for Filter), and screen
   readers say their names out loud. One consistent line-icon set, tinted aqua, would do the most for "beautiful"
   of any single change.
6. **The summary line is heavy.** "1 WC Due · 1 Water Warning · 5 Feedings Due · Gear Due On 1 Tank" is 20 px bold
   and wraps to 3 lines (4 at font scale 1.3). Chips such as "1 Water Change Due" and "4 Feedings" say the same in one
   tappable row. "Water Warning" is also close to a verdict; "Water Trend" is safer.
7. **No photos on the home screen.** Tank photos exist, but the tiles are text only, so every tile looks the same.
   Photos at their own shape (wide tank photos make nice banner cards) would make the home screen feel like your
   tanks rather than a list.
8. **The type scale and spacing are loose.** Sizes in use include 12, 13, 14, 15, 17, 18 and 20 px. Section labels
   are letter-spaced ALL CAPS teal (STATUS, LIVESTOCK, WATER TESTS), which also breaks the Title Case rule. Material 3
   uses five roles: Display, Headline, Title, Body and Label. Spacing varies between 6 and 18 px with no 4/8 grid.
9. **Touch targets and destructive actions.** Every log line has a small ✏️ and ✕ side by side (`02-tank-betta-p5`).
   It's easy to hit ✕ meaning ✏️, even with tap-twice. Swipe-to-delete with Undo, or a tap that opens the entry, is
   the Android pattern.
10. **Font scale 1.3 breaks the button grid** (`20-font1.3-tank-p1`). Quick log labels push the emoji onto their own
    line and the buttons grow unevenly. The summary takes 4 lines. Key/value rows ("Last Filter Clean") wrap badly.
11. **The empty start screen shows controls that can't work yet.** On first launch (`19-onboarding-1`), Purchase,
    Sale, Search, Calculators, Add Tank and Money all appear above "Welcome To Siphon" before any tank exists. The
    welcome card itself is good: hide the toolbar until there's a tank.
12. **Small polish.** The Pro sheet opens with a white focus box around its title (`17-pro-sheet-p1`). Forms put Save
    as a small chip at the top right (`07-edit-tank-p1`). Material puts the main action in a full-width button at
    the bottom or in the top app bar.
13. **Motion.** I couldn't judge animation from still screenshots. In any direction, a tank should open with a
    container transform from its tile, sheets should slide up, and snackbars should slide in. Android 14's predictive
    back gesture should show the page underneath.

## Three Directions

All three keep the data, rules, wording style and deep-water colors. They differ in structure.

### A: Polish Within The Current Structure
`proposal/A/`: A1 home, A2 ⋮ menu with settings, A3 tank sheet, A4 water, A5 log a test, A6 money.

- **What changes:**
  - A top app bar ("Siphon", Search, ⋮). Backup, Reminders, Import, Tank Journal, Settings, Quick Tips, Pro and Help move into ⋮.
  - The summary becomes chips.
  - The 5 header buttons become one even row of 4 tonal buttons (Purchase, Sale, Calculators, Add Tank).
  - Money becomes a one-line tile.
  - Tanks become photo cards (photo at its own shape, name, due line with a colored dot, chips).
  - A "Log" button floats at the bottom right.
  - The tank opens as a full-height sheet with a drag handle. Photo / Share / Journal sit in one row, then a Quick Log
    grid of 8 icon buttons, then the same sections as now.
  - Forms are sheets with outlined fields and a full-width Save at the bottom.
  - One icon set replaces the emoji.
- **Cost:** about 1 week of helper work, mostly CSS in `ARC.STYLE` / `F_THEME` and swapping emoji for icons.
  **Risk: low.** No new screens, and the logic is untouched. Any tests that match button text with an emoji in it would need updating.
- **HA card:** behind a config flag the app already has a pattern for (`setConfig({... pro_gate, samples, guided ...})`
  in `app.js`): add `layout: "app"`. Without the flag the card draws exactly as today, so dashboards don't change.
  The icon set could go to the dashboard too later, since it's tinted with the theme's CSS variables.
- **Downside:** it's still one long page plus one long tank sheet. Better looking, but the same structure.

### B: Bottom Navigation And Full-Screen Tank Pages
`proposal/B/`: B1 Today, B2 Tanks, B3 tank page, B4 water tab, B5 Log sheet, B6 More.

- **What changes:**
  - A Material 3 bottom bar with **Today / Tanks / Money / More**.
  - **Today** is the widget's list in full: everything due across all tanks with check circles, grouped Due Now,
    Feeding and Done, plus a progress bar ("2 Of 8 Done"). The badge on Today counts what's still due.
  - **Tanks** shows photo cards with filter chips (All, Fish, Invert, Amphibian, Planned).
  - A tank opens as a **full-screen page**: a large photo, back arrow, share and ⋮, then tabs for
    **Overview / Water / Livestock / Log**. Overview has four "what's next" cards and quick-log chips.
  - One **Log** button on Today and the tank pages opens a sheet: pick a tank, then what you did.
  - **More** holds Siphon Pro, Backup, Reminders, Units, Import, Tank Journal, Calculators, Home Assistant and Help.
  - Purchase and Sale move into the Log sheet and the Money tab. Search goes in the top bar.
  - The Android back button goes from tank page to Tanks tab to exit.
- **Cost:** about 2–3 weeks.
  - A new shell in `app/www` (bottom bar, routing, back stack).
  - Today is built from data the card already has: `widgetRows()` and `dueSchedule()`.
  - The tank page reuses the existing tank popup sections, split across tabs.
  - **Risk: medium.** Navigation and back-stack bugs, and every test round's steps change.
- **HA card:** the card keeps drawing its single-page layout for dashboards. The app passes `layout: "app"`, and the card
  then draws one *part* at a time (home list, one tank's tab, Money) while the app shell provides the navigation.
  The logic, scripts and lists stay shared, so nothing forks.
- **Upside:** this is what people expect from an Android tracker app. Today makes the daily routine one screen.
  Settings become easy to find. The tank page has room to grow (plants, photos) without becoming a 3,700 px scroll.

### C: Photo-First And Journal-First (Bolder)
`proposal/C/`: C1 tank pager, C2 journal, C3 tank story (dark), C4 insights, C5 quick log, C6 settings.

- **What changes:**
  - Home is a **pager**: swipe left and right between tanks. Each page has a large rounded photo, the name in display
    type, and three big "rings" (next water change, fed, latest nitrate). Tank names run across the top as tabs.
  - A floating dock: **Tanks / Journal / + / Insights / Settings**, with a big round Log button in the middle.
  - **Journal** is a timeline of everything in every tank: photos at full shape, doses, tests.
  - **Insights** works across tanks: the coming week with task dots, nitrate sparklines per tank, and spending.
  - **Quick Log** is a full-screen grid of big tiles that shows what's due on each.
  - The tank page leads with big stats (Days Running, Animals, Water Changes).
  - Adds a **Light theme** (sand and sea) with a Light / Dark / System choice. C3 shows the same design in dark.
- **Cost:** about 4–6 weeks. Everything in B plus the Journal feed, Insights page and pager. A light theme has to
  restyle every card surface: the CSS variables help, but every hard-coded color has to be found.
  **Risk: high.** It depends on photos, so tanks without one need a designed placeholder. A pager hides tanks from a
  quick look: with 10 tanks you swipe 10 times where B or A shows a list.
- **HA card:** the same `layout: "app"` approach as B, plus a light palette. On the dashboard, HA's own light/dark
  setting could also use the light palette later.
- **Upside:** the most distinctive, and the best store screenshots. Journal is a feature in itself.

## Comparison

| | A Polish | B Bottom Nav | C Photo + Journal |
|---|---|---|---|
| Feels like a native app | Better | Yes | Yes, with its own character |
| Settings | ⋮ menu | More tab | Settings tab |
| Tank view | Full-height sheet | Full-screen page with tabs | Pager + story page |
| Daily routine | Home chips + tiles | **Today** tab | Insights week + Log tiles |
| Light theme | No | Optional later | Yes |
| Work | ~1 week | ~2–3 weeks | ~4–6 weeks |
| Risk | Low | Medium | High |
| HA card | Flag, unchanged by default | Flag, card draws parts | Flag + light palette |

## Recommendation

**B, built in two steps, taking a few pieces from A and C.**

1. **First, the A pieces inside B** (about 1 week, low risk, can ship on its own): the icon set, type scale and
   spacing, photo tank cards, the top app bar with ⋮, settings moved off the bottom of the home page, and the snackbar.
   This fixes most of what looks dashboard-like, behind `layout: "app"`.
2. **Then B's structure**: bottom bar, Today, full-screen tank pages with tabs, the Log sheet and More.
3. **Later, from C, if wanted**: the Journal tab (it fits as a fifth tab or inside Today) and a Light theme.

Why B: the app is a daily task tool first. Today puts the widget's list inside the app, and full pages fix the
3,700 px popup. Bottom navigation is the Android pattern people already know. C is lovely but costly. A pager also
scales badly past a few tanks and depends on everyone having photos. Making A the first step means the redesign
starts paying off within days, even before the bigger structural work lands.
