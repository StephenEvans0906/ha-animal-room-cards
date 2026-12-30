# Leaflitter: App Store Screenshots (Made Dec 28 2026)

Made Dec 28 2026 from the real app on `main` (the shared look, `apps/shared/appkit.js`), never mock-ups: the 8 pictures
below in `screenshots/6.9/` (1320 × 2868) and `screenshots/6.5/` (1284 × 2778), and `pro-sheet.png`. Same order and captions
as Google Play (`apps/isopod/store/listing.md`), Title Case, US units, made-up colonies only (no real names or photos), clock fixed to Sun Dec 20 2026
10:00 AM (Arizona). Each was looked at before commit: no store word but the App Store's, nothing cut off, 09:41 status bar.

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
5. `5-guide.png`: Which Springtails Suit Each Of 201 Species And Morphs
6. `6-split.png`: Split A Colony Into New Bins
7. `7-sales.png`: Every Sale And Trade, With Top Buyers
8. `8-money.png`: Sales, Purchases And Profit By Year

Plus, for App Review only (not the listing): `pro-sheet.png`, the Leaflitter Pro sheet as an iPhone build shows it (App Store
prices, Restore Purchase), for the three products' review screenshot.

## How They Were Made (The Plan)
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

## How To Redo
`node scripts/roomapp-ios-shots.js leaflitter` (all 8 at both sizes, then `pro-sheet.png`; add shot numbers to redo just those, 9 is
the Pro sheet). It builds the iPhone web files the way `scripts/roomapp-ios/web.sh` does (stamped `"store": "ios"`, cut by
`scripts/roomapp-store.js`, no Home Assistant link) into a temporary folder, serves them on 127.0.0.1 and opens them in Playwright
with the iPhone's insets and a stand-in for StoreKit carrying the App Store Connect prices from `listing.md` (Pro owned for the listing, nothing
bought for `pro-sheet.png`). The shots and the made-up colonies are the Google Play tooling's (`apps/isopod/store/make-store.js`), except picture 8 is scrolled
to the year's chart and breakdown (the part "By Year" names). Rows the tab bar, the band behind
+ Log or a sheet's buttons would cut are left out. The script checks every PNG is RGB at the exact size; look at every picture
again before an upload. If a price changes in App Store Connect, change it in `scripts/roomapp-ios-shots.js` (`products`) too.

## V2: Approved For The Next Editable Version (Dec 30 2026)
Stephen approved a new look for the store screenshots (Siphon's `scripts/store-shots-v2.js`); Leaflitter's set in the same
family look, in Leaflitter's own colors (its `--k-*` tokens and Cormorant Garamond headlines), is in
`screenshots-v2/6.9/` (1320 × 2868) and `screenshots-v2/6.5/` (1284 × 2778), with the Google Play set in
`apps/isopod/store/screenshots-v2/` (1080 × 1920, plus `compare.png`, new over current). Use it for the next version App Store
Connect lets us edit; nothing is uploaded yet, and the set above stays live until then. Upload in this order:
- `1-colonies.png`: Every Colony, Every Count (with 2, one panorama)
- `2-care-days.png`: Care On Your Days (Maintenance Days)
- `3-lines-pure.png`: Keep Lines Pure: Lines And Morphs, Never Mixed
- `4-splits.png`: Split A Colony. Watch It Grow.
- `5-selling.png`: Sell Starters Like A Breeder (Buyer Book, Waitlist, Available List, QR Bin Labels)
- `6-guide.png`: 201 Species And Morphs (the guide's real count, read from the app)
- `7-money.png`: Do Your Isopods Pay For Themselves?
- `8-free.png`: Free For 5 Colonies. No Ads.

Every screen is the real app (App Store build, made-up colonies and made-up buyers "Casey M." and "Jordan P."). No photos yet:
the repo has no isopod or bin photos, so the backdrop is a drawn leaf-litter pattern; real bin photos from Stephen can replace
it (`drawLitter` in the script). Redo: `node scripts/isopod-store-shots-v2.js ios` (or `play`, or both with no argument).
