# Full audit, 23 Dec 2026 (build 175)

Six auditors worked in parallel, read-only, in the real UI (Playwright at 360, 412 and 900 wide) plus code review.
Each area's full report, with P3 polish items, is in this folder: visual.md, functionality.md, content.md,
a11y-layout.md, native-code.md, ux-launch.md.

Totals: 2 P1, 39 P2 (some overlap between areas), about 95 P3.

## P1: broken
1. Log sheet from Tanks/Today shows a tank as picked, but the first tap on any kind says "Pick A Tank First"
   (`s.logTank` never set on that path; cards/animal-room-cards.js:1277-1279, cards/applayout.js:576). [visual, ux]
2. Website screenshots are the old one-page layout and show "10% WC / 30% WC / 50% WC" (site/img). [ux]

## P2: grouped
Bugs
- Tap guards still on the wall clock (same bug as test519): `tooSoon` app/www/app.js:26 (Buy Pro, Restore Purchase
  and ~14 more), `_once` animal-room-cards.js:2008 (+ reptile/isopod copies), Today's check `_appCheck` :1299 (silent). [native]
- Reminder from a notification can be logged twice (SiphonReminders.java `queuedOn` same-day only). [native]
- Unfolding the Fold reloads the page and loses a half-filled form (density recreate). [native]
- Toast covers + Log / + Add and the bottom of sheets for 4.5 s and swallows taps (app.js:392 fitToast). [functionality]
- Custom Order drag loses the finger after one step (insertBefore drops pointer capture, :1173-1192). [functionality]
- Add Photo from the Tanks list says saved but the card doesn't update until the next redraw. [functionality]
- Today says "All Caught Up" while a card says Water Change Due Today (Today reuses the widget list, skips sample). [ux]
- Escape with the Money period panel open closes Money; focus not trapped in menus/sheets. [a11y]
Layout and visuals
- Floating + Log covers form Log buttons, Recent edit/delete, a card pill; in landscape it covers the Log tab and
  Today's first check. [visual, a11y]
- Main app bar ignores left/right insets in landscape (applayout.js:182). [a11y]
- Tap targets under 48px: log/purchase Edit/Delete 44, Money arrows/period 40, chart bars 26, Transactions chips 32,
  Share Tank chips 40, livestock thumb 28, Edit Tank link chips ~20, weekday chips ~30. [a11y, visual]
- 200% text: Log sheet labels collide, Share Tank layout cards overlap; "Landscape" spills at 130%. [a11y]
- Emoji icons still on More screens, Share Tank, Tank Journal and the tour, next to the line icons. [visual]
- Add Photo shows on Overview when the tank already has a photo. [visual]
- Pro sheet: price and Buy below a 10-bullet list, past the fold at 360x800. [visual]
- Money "Platform" tab cut off at 360. Browser ▼/▸ markers instead of section cards. Test form labels 10-11px. [visual]
- Amber means both "warning" and "money spent". [visual]
- Every Tanks card's 48px camera button crowds the list and wraps the status line. [ux]
Photos (never-crop rule)
- Home screen widget centre-crops the tank photo (WidgetKit.photo). [visual]
- Livestock row thumbnail uses object-fit: cover (animal-room-cards.js:5727). [a11y]
Wording
- Add A Tank's Group menu shows "Invert" (animal-room-cards.js:2615). [content]
- Share Tank and Tank Journal call every Fish tank "Freshwater", even saltwater/reef (share-card.js:72). [content]
- Dead places named in the app: "Backup & Phone Data" (Pro sheet app.js:79, import toast), "tap Archive at the
  bottom" (:667); a "Money On The Main Page" setting that does nothing (index.html:416). [ux]
- Pro sheet doesn't list two-tap logging on Today (Pro-only). [content]
- Metric units still offered/shown (mL default dose, L/cm tanks, °C/L/cm in Units and calculators). DECISION. [content, functionality]
Store and site
- Store screenshots are an earlier redesign (top-bar Log, Purchase/Sale header, a cut chip; no Today/Tanks list shot). [ux]
- site/help names "Backup & Phone Data" ~17 times and "main page"; privacy.html:59; listing has a stale Money bullet,
  no Today. Site says 289 species (data and listing: 290) and omits Plant Guide and Will It Fit?. Site says "Free is the
  whole app for up to 3 tanks" while listing 7 Pro-only features. [ux, content]
Daily use with many tanks
- No "log for several tanks" (9 overdue water changes = 18 taps); the Log picker is a 24-chip strip with no search;
  Today lists 24 separate Feed rows. [ux]
Process / CI
- apk.yml publishes to testers without waiting for the tests. Android cloud backup can silently skip the app past
  25 MB of photos. [native]

## Fine
No JS errors in any flow; backup export → import round trip identical (photo included); every Edit Tank field saves;
all log types + Undo; free 3-tank limit; no HTML injection; no secrets in code; 14 bad import files handled; startup
221 ms; all text passes contrast (placeholders 3.48:1 aside); every element has an accessible name; 61 tanks / 2,000
log entries at 64-144 ms per tap (desktop CPU); local suite 257/260 (the 3 are this container's paths).
