# Leaflitter: App Store Screenshots (Plan, Not Made Yet)

Not made on purpose: the room apps' look is being redone on the `claude/kit-*` branches. Make these once that look is on
`main`, from the real app, never mock-ups. Same order and captions as Google Play (`apps/isopod/store/listing.md`), Title Case,
US units, made-up colonies only (no real names or photos), clock fixed to Sun Dec 20 2026 10:00 AM (Arizona).

## Sizes Apple Takes (iPhone Only: The App Is Built For iPhone, `TARGETED_DEVICE_FAMILY = 1`, So No iPad Set)
| Display | Pixels (portrait) | Needed |
|---|---|---|
| 6.9" | 1320 × 2868 (or 1290 × 2796) | Yes: the one set App Store Connect requires; it is scaled down for smaller iPhones |
| 6.5" | 1284 × 2778 (or 1242 × 2688) | Only if Apple asks for it when 6.9" is there (it currently doesn't); make it anyway from the same pages, it costs nothing |

PNG or JPEG, RGB, no transparency, 3 to 10 per size (we upload all 8).

## The List (Upload In This Order)
1. `1-colonies.png`: Every Colony At A Glance
2. `2-bin.png`: Counts, Care And History For Each Bin
3. `3-today.png`: See What's Due Today
4. `4-log.png`: Misting, Feeding And Notes In A Few Taps
5. `5-guide.png`: Which Springtails Suit Each Of 166 Species And Morphs
6. `6-split.png`: Split A Colony Into New Bins
7. `7-sales.png`: Every Sale And Trade, With Top Buyers
8. `8-money.png`: Sales, Purchases And Profit By Year

Plus, for App Review only (not the listing): `pro-sheet.png`, the Leaflitter Pro sheet as an iPhone build shows it (App Store
prices, Restore Purchase), for the three products' review screenshot.

## How (After The New Look Lands)
1. Run `apps/isopod/store/make-store.js` (the Play tooling: real `apps/isopod/www` in Playwright, the same made-up colonies)
   with an iPhone page: viewport 440 × 956 at device scale 3 (= 1320 × 2868), the build stamped `"store": "ios"` (`ISO_RELEASE=1 ISO_STORE=ios node apps/isopod/scripts/build.js`) so
   every price and store word is the App Store's, and the frame and caption layout of Siphon's `scripts/store-shots-ios.js`
   (drawn iPhone, Dynamic Island, 09:41 status bar) in Leaflitter's colors. Out folder: `store/ios-leaflitter/screenshots/6.9/`.
2. The same pages at 428 × 926 at scale 3 (= 1284 × 2778) into `store/ios-leaflitter/screenshots/6.5/`.
3. `pro-sheet.png`: open More › Leaflitter Pro in the same run (Free, before Pro), 1320 × 2868.
4. Look at every picture before upload. Check: no "Google Play", no "Test Build", no Home Assistant, nothing cut off, the
   status bar reads 09:41.
A real-simulator pass (like `siphon-store-pictures`) is optional: the screens are the same web pages; only the widget would
need a simulator picture, and the list above has no widget picture.
