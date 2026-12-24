# Siphon audit: content (wording, units, store and privacy accuracy)

Repo at 4abecbc (main, pulled). Method: grep over the app's card files (applayout, animal-room-cards, shared, journal,
share-card, calculators), app/www, Android strings and Java, species and plant data, store/ and site/. Then I drove the real
UI with Playwright through the store-shots.js helpers at 412x915, seeded with made-up tanks: all 4 tabs, every tank's 4
tabs, Share Tank, the More pages, Add Tank, Edit Tank, Will It Fit, quick logs and gear toasts.
- Scripts: `/tmp/claude-0/s/891885464719/scratchpad/audit/content/crawl.js`, `crawl2.js`, `crawl3.js`, `toasts.js`
- Text dumps: `/tmp/claude-0/s/891885464719/scratchpad/audit/content/texts.txt`, `uniq.txt`, `texts2.txt`, `texts3.txt`, `toasts.txt`
- Screenshots: `/tmp/claude-0/s/891885464719/scratchpad/audit/content/shots/`
- test119, test500, test502 and test505 (the wording tests) all pass. jsdom isn't in the repo's node_modules, so I
  installed it in the scratchpad and pointed NODE_PATH at it.

No P1 findings. No content problem here blocks a user or risks a store rejection.

---

## P2

### P2-1. Add A Tank's Group menu shows "Invert" instead of "Invertebrates". VERIFIED
- **Where:** Tanks → + (Add A Tank) → Basics → Group. `cards/animal-room-cards.js:2615`.
- **What's wrong:** The Add form prints the stored value: `${F_GROUPS.map((g) => `<option ...>${g}</option>`)}`. Edit Tank
  (line 2653) runs the same list through `window.ARC.showLabel(g)` and shows "Invertebrates", so the two forms disagree.
- **Evidence:** DOM options on the Add A Tank page: `Fish / Amphibian / Invert / Shrimp / Other` (texts3.txt, "add tank").
  Screenshot shots/addtank.png.
- **Fix:** Use the line 2653 markup at 2615: `<option value="${g}" ...>${window.ARC.showLabel(g)}</option>`. Add a test119
  or test502 step that opens Add A Tank.

### P2-2. Share Tank (and Tank Journal) calls every Fish tank "Freshwater", including saltwater, reef and brackish tanks. VERIFIED
- **Where:** Share Tank picture kicker (style words), and the Tank Journal tank lines ("40 Gallons · Freshwater").
  `cards/share-card.js:72`: `{ Fish: "Freshwater", Shrimp: "Shrimp Tank", Invert: "Invertebrates", ... }[group]`.
- **What's wrong:** Only `group` is read. `waterPreset` (Saltwater (Fish Only / Reef), Brackish) and the species' water
  type are ignored, so a reef tank's picture says FRESHWATER in big letters. The post is public, so people will notice.
- **Evidence:** `ARC.shareCard.facts({group:"Fish", waterPreset:"saltwater", livestock:[{name:"Ocellaris Clownfish",count:2}]})`
  gives kicker `["Freshwater"]` (run in node).
- **Fix:** Pick the word from the tank's water preset (saltwater → "Saltwater" or "Reef", brackish → "Brackish"). Fall back
  to the livestock's species `w`, and leave the word out when unsure rather than guess "Freshwater".

### P2-3. The Pro sheet doesn't list one-tap logging on the Today screen, which is Pro-only. VERIFIED (code + UI)
- **Where:** Pro sheet (`app/www/index.html`, `#profeats`). The gate is in `cards/applayout.js:427`
  (`r.open || !pro ? <chevron "Open"> : <check circle>`). The Quick Tip in `app/www/app.js:211` says "With Siphon Pro, tap a
  task's circle twice to log it".
- **What's wrong:** On Free, the Today list's circles turn into chevrons, but the "Buy Siphon Pro" list only says "Log tasks
  right from your home screen widget". The listing (store/listing.md) and site/index.html don't mention it either. A Free
  user doesn't learn what Pro adds on the screen they use most. A Pro buyer finds a feature nobody told them about.
- **Evidence:** Pro sheet text (index.html): "Log tasks right from your home screen widget". There is no Today line.
- **Fix:** Change that line to "Log tasks with two taps from Today and your home screen widget", and use the same wording in
  the listing's Free/Pro paragraph and in the site's comparison table ("Log tasks from the widgets" → "Log tasks from Today
  and the widgets").

### P2-4. Metric units show in the UI against Stephen's "no metric anywhere" rule; needs a decision. VERIFIED
- **Where and evidence:**
  - Doses use mL: the Cory Tank Overview shows "💊 Ich Medicine 5 mL", and its log shows "Dose · Ich Medicine · 5 mL" and
    "Treatment · Ich Medicine · 10 Days · 5 mL". `DOSE_UNITS = ["mL", "drops", "pumps", "capfuls", "tsp", "g", "tablets"]`
    (`cards/animal-room-cards.js:47`) puts mL first, so it's the default. The seed's All-In-One Fertilizer is "2 mL".
  - Add / Edit Tank volume unit `gal / L` and dimension unit `in / cm` (`VOL_UNITS`, `DIM_UNITS`, line 108). Share Tank
    prints "200 Liters" for a tank typed in L (`share-card.js:84`).
  - Calculators: the Water Volume unit is `gal / L`, and the unit converter shows °C, L and cm (`calculators.js:90-95`).
  - More → Units & Display offers a °C temperature option (`index.html` "Temperature: °F", `animal-room-cards.js:104`).
  - The store and site copy advertise metric: "Size by volume (gallons or liters)" (store/listing.md, site/index.html,
    site/changelog). site/help says "°F and °C, gallons and liters" and "inches or centimeters".
- **What's wrong:** The brief's rule is "No metric units anywhere in the UI, not even in parentheses". AGENTS.md has
  exceptions: rule 5 keeps grams, and Stephen's 2026-12-16 note lets volume and dimensions stay in the unit typed. Neither
  covers mL doses, the °C option or the converter. mL is the most visible case: it's the default dose unit and shows on
  daily screens.
- **Fix:** Ask Stephen. Either make mL, °C, L and cm deliberate, written exceptions in AGENTS.md rule 5, or drop them: put
  tsp/drops first, remove °C and the metric half of the converter, and drop "or liters" from the store and site copy.

### P2-5. The website says 289 species. The app and the store listing say 290, and the site leaves out the Plant Guide and Will It Fit?. VERIFIED
- **Where:** site/index.html ("A built-in species guide: 289 species ...") and site/help/index.html ("289 species"). store/listing.md says
  "290". `SPECIES_DATA` has 290 entries and `PLANT_DATA` has 167 (counted in node).
- **What's wrong:** The numbers don't match between the site and the store. The site's feature list also has no Plant Guide
  (167 plants, Plant Tips) and no Will It Fit?, which the listing and the Pro sheet sell.
- **Fix:** Change the site and help to "290", and add the listing's two lines (Plant Guide to 167 plants; Will It Fit?, with
  the all-tanks version marked PRO) to "Livestock That Stays Right" or "Photos, Plants And Care". Better still, build the
  counts from the data in scripts/site-build.js so they can't drift again.

---

## P3

1. **The species guide uses "inverts" in its tips.** VERIFIED (data). `app/www/species-data.js`: "Small toby that nips fins
   and samples inverts." and "Among the milder triggers, but still eats inverts and small fish." Fix: "invertebrates".
2. **Overdue is worded four different ways.** VERIFIED. Today shows "1d Overdue". The tile shows "Water Change Overdue 1d".
   The Overview shows "Overdue 1d". The widgets say "Water Change 3d Late" / "Blue Dreams · 3d Late" (`WidgetKit.java:271,383`).
   The Today screen reader label says "1 Days Overdue", with bad grammar (`cards/applayout.js:426`). Fix: pick one word
   (Overdue) and one order, and pluralize the aria text ("1 Day Overdue").
3. **Placeholders are in sentence case, and livestock names in them aren't Title Case.** SUSPECTED (code). Edit Tank:
   "e.g. Cherry shrimp", "e.g. pellets". Purchase / Sale (`cards/shared.js` ~1200-1400): "e.g. Congo tetra", "0 if free",
   "Breeder / where from (optional)", "Platform cut, shipping you paid", "incl. shipping/tax". Placeholders count as labels
   under AGENTS.md rule 4. Fix: "e.g. Cherry Shrimp", "e.g. Congo Tetra", "0 If Free", "Breeder / Where From (Optional)", and so on.
4. **Some widget footers and states are sentence-case labels.** SUSPECTED (code). "Log these from here with Siphon Pro",
   "Log from here with Siphon Pro", "Open Siphon to see them", "Open Siphon to update", "Open Siphon to set up", "Open Siphon
   for today’s tasks" (SiphonWidget.java:138-157, SiphonTankWidget.java:169,208, SiphonNextUpWidget.java:99, WidgetKit.java:397).
   Nearby strings are Title Case ("Open To Update", "Tap To Open"). Fix: Title Case them, or add a full stop and treat them as sentences.
5. **The "nothing due" state has five names.** "All Caught Up", "Caught Up", "All Done ✓", "Nothing Due Today", "Nothing
   Due" (widgets). Fix: pick one or two.
6. **The Import screen has three names.** More row "Import From A Spreadsheet", page card "Import From Spreadsheet Or App",
   sheet "Import Your History". Fix: use one name ("Import From A Spreadsheet Or App").
7. **The Help row doesn't match its page.** The More row subtitle says "Report A Problem, Send An Idea", but the page's
   button is "✉️ Send Feedback". Fix: "Report A Problem, Send Feedback".
8. **"It goes straight to the developer" isn't accurate.** More → Help & Feedback: Send Feedback opens the person's own
   email app with a draft (app.js:1154-1163), and the privacy policy says so. Fix: "It opens your email app with a message to
   the developer, with your build number and phone model filled in."
9. **Restore A Backup's hint is out of date.** More → Backup & Restore: "To make one, open Siphon and tap Export, then
   Share." You're already in Siphon, and the button on that page is "⬇️ Export A Backup File". Fix: "To make one, tap Export
   A Backup File above."
10. **The Pro sheet's Money line is misleading.** "Past years in Money: Last Year, All Time and every earlier month" suggests
    Free loses earlier months of this year. Free actually keeps this year plus Last Month (`shared.js:312`). Fix: "Past
    years in Money: Last Year, All Time and any month before this year".
11. **The "g" unit is ambiguous.** In the dose units, "g" means grams (`DOSE_UNITS`). In tank sizes the parser reads "90g"
    as gallons (`animal-room-cards.js:128`, `applayout.js:477`). Fix: show "grams" in full in the dose unit menu, or keep "g"
    out of anything a person reads as a size.
12. **Raw or vague errors reach toasts.** Fallback "unknown error" is lowercase inside Title Case toasts ("⚠️ Dead On Arrival
    Not Logged: unknown error", `animal-room-cards.js:1790,1846,1982,3063-3112`; `shared.js:1595`; `billing.js:10`;
    `drivebackup.js:95`). Fix: "Something Went Wrong. Try Again." or a specific cause.
13. **The sample-tank toast mixes a headline and an unpunctuated sentence.** "✅ Sample Tank Added: Try anything on it,
    then tap Remove Sample Tank" (app.js:1961). Fix: add a full stop.
14. **"fishkeepers" and "fish keeper" are both used.** About says "fishkeepers". The listing and site say "fish keeper".
    Fix: pick one spelling.
15. **The privacy policy doesn't mention the Google Play In-App Review card.** Play Core review 2.0.2
    (SiphonReviewPlugin.java) runs from Rate Siphon. It also has no "last updated" date. Fix: add one sentence ("Rate Siphon
    opens Google Play's own review card; your review goes to Google Play, not to us") and a date line.
16. **Share Tank's "Save To Photos" button wraps to two lines at 412 px** next to Share (shots/share.png). It's cosmetic.
    Fix: shorten it to "Save" or put the buttons on separate rows.
17. **The equipment kind and the log label disagree.** In the main-page log, the Bichir Planted heater check reads
    "Filter Clean · Heater" (aria and edit labels). The tank's own log reads "Checked Heater". Fix: use the gear's action
    word (`Checked`) in both lists.

---

## Looks good
- **Water Change** is never shortened to WC in visible text, toasts, the widget strings or the store and site copy
  (test500 passes; grep found no "WC" in user text).
- **No "tick"** in user text (the only matches are code comments).
- **US spelling:** colour, behaviour, grey and litre appear only in code comments. The data, UI, store and site text use
  US spelling.
- **Stored "Invert" / "Inverts"** go through `showLabel` in Edit Tank, the tank header ("29 gal · Invertebrates"), Money
  categories, the Journal and Share Tank. Add Tank (P2-1) and the species tips (P3-1) are the only misses.
- **Share Tank shows no water values or verdicts.** The Show chips are Photo, Size, Age, Style, Livestock, Plants and
  Equipment; Fun Stats are Days Running, Species Count, Born Here and Water Changes. The site says "no water test results,
  ever" (verified in the UI).
- **Species and plant names** in the data are all Title Case (290 + 167 checked), with no metric units and no doubled words.
- **Toasts I triggered are Title Case headlines with no repeated words:** "Logged: Water Change · Guppy Tank · 50%",
  "Logged: Fed · Guppy Tank · Flakes", "✓ Cleaned Canister Filter", "✓ Checked Heater", "✓ Refilled CO2 Cylinder", each
  with Undo. The duplicate-collapsing rule (`animal-room-cards.js:5875`) is in place.
- **Free vs Pro is consistent:** 3 active tanks in the app (FREE_TANKS = 3), in the limit dialog ("Siphon Free covers 3
  tanks…"), in the listing and on the site. $6.99 one-time appears only on the site; the app shows Google Play's localized
  price, which is correct. The Pro sheet's other features match the code (insights, reminders, Cloud Backup, Journal, Will
  It Fit across tanks, the Made With Siphon mark, archived-tank restore).
- **The privacy policy matches the code** for Send Feedback (build, Android version, model, tank and log counts, recent
  errors), Report A Problem, Cloud Backup scope, the weekly local backup without photos, the GitHub update check on test
  builds only, and Play Billing. There's no analytics or other network use in app/www.
- **Dates are consistent:** "Fri, Dec 18" style in logs, "Nov 2, 2025 (14 mo)" for Started, "Sunday, December 20" on Today.
  Money uses "$11", "−$19" (true minus) and "Avg $5 Each" everywhere.
- **Empty states follow the rule** (a headline plus one short sentence): "No Water Tests Yet. Log one to start the graph.",
  "No Plants Listed. Add them to see where each one grows.", "Not Tested Yet: GH, KH".
- **No lorem, TODO or dev placeholder text** in user strings. The More → About build line ("Build 1 · 0000000") comes from
  the test server's fake build.json, not the app.
