# Corkbark: App Store Screenshots (Plan, Not Made Yet)

Not made on purpose: the room apps' look is being redone on the `claude/kit-*` branches. Make these once that look is on
`main`, from the real app, never mock-ups. Same order and captions as Google Play (`store/reptile/listing.md`), Title Case,
US units, made-up animals only (no real names or photos), clock fixed to Sun Dec 20 2026 10:00 AM (Arizona).

## Sizes Apple Takes (iPhone Only: The App Is Built For iPhone, `TARGETED_DEVICE_FAMILY = 1`, So No iPad Set)
| Display | Pixels (portrait) | Needed |
|---|---|---|
| 6.9" | 1320 × 2868 (or 1290 × 2796) | Yes: the one set App Store Connect requires; it is scaled down for smaller iPhones |
| 6.5" | 1284 × 2778 (or 1242 × 2688) | Only if Apple asks for it when 6.9" is there (it currently doesn't); make it anyway from the same pages, it costs nothing |

PNG or JPEG, RGB, no transparency, 3 to 10 per size (we upload all 8).

## The List (Upload In This Order)
1. `1-animals.png`: Every Snake, Lizard And Frog At A Glance
2. `2-animal.png`: Feedings, Sheds And Weights In One Place
3. `3-prey-size.png`: Know When It's Time To Size Up
4. `4-today.png`: Everything Due Today, In One List
5. `5-log.png`: Log A Feeding In A Couple Of Taps
6. `6-care-guide.png`: Compare Any 2 Of 333 Species
7. `7-freezer.png`: Know How Many Feeders Are Left
8. `8-money.png`: Track What You Spend And Sell

Plus, for App Review only (not the listing): `pro-sheet.png`, the Corkbark Pro sheet as an iPhone build shows it (App Store
prices, Restore Purchase), for the three products' review screenshot.

## How (After The New Look Lands)
1. Run `scripts/reptile-store-shots.js` (the Play tooling: real `apps/reptile/www` in Playwright, the same made-up collection)
   with an iPhone page: viewport 440 × 956 at device scale 3 (= 1320 × 2868), `www/build.json` stamped `"store": "ios"` so
   every price and store word is the App Store's, and the frame and caption layout of Siphon's `scripts/store-shots-ios.js`
   (drawn iPhone, Dynamic Island, 09:41 status bar) in Corkbark's colors. Out folder: `store/ios-corkbark/screenshots/6.9/`.
2. The same pages at 428 × 926 at scale 3 (= 1284 × 2778) into `store/ios-corkbark/screenshots/6.5/`.
3. `pro-sheet.png`: open More › Corkbark Pro in the same run (Free, before Pro), 1320 × 2868.
4. Look at every picture before upload. Check: no "Google Play", no "Test Build", no Home Assistant, nothing cut off, the
   status bar reads 09:41.
A real-simulator pass (like `siphon-store-pictures`) is optional: the screens are the same web pages; only the widget would
need a simulator picture, and the list above has no widget picture.
