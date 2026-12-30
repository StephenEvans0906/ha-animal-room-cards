# Corkbark: App Store Screenshots (Made Dec 28 2026)

Made Dec 28 2026 from the real app on `main` (the shared look, `apps/shared/appkit.js`), never mock-ups: the 8 pictures
below in `screenshots/6.9/` (1320 × 2868) and `screenshots/6.5/` (1284 × 2778), and `pro-sheet.png`. Same order and captions
as Google Play (`store/reptile/listing.md`), Title Case, US units, made-up animals only (no real names or photos), clock fixed to Sun Dec 20 2026
10:00 AM (Arizona). Each was looked at before commit: no store word but the App Store's, nothing cut off, 09:41 status bar.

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
6. `6-care-guide.png`: Compare Any 2 Of 1466 Species
7. `7-freezer.png`: Know How Many Feeders Are Left
8. `8-money.png`: Track What You Spend And Sell

Plus, for App Review only (not the listing): `pro-sheet.png`, the Corkbark Pro sheet as an iPhone build shows it (App Store
prices, Restore Purchase), for the three products' review screenshot.

## How They Were Made (The Plan)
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

## How To Redo
`node scripts/roomapp-ios-shots.js corkbark` (all 8 at both sizes, then `pro-sheet.png`; add shot numbers to redo just those, 9 is
the Pro sheet). It builds the iPhone web files the way `scripts/roomapp-ios/web.sh` does (stamped `"store": "ios"`, cut by
`scripts/roomapp-store.js`, no Home Assistant link) into a temporary folder, serves them on 127.0.0.1 and opens them in Playwright
with the iPhone's insets and a stand-in for StoreKit carrying the App Store Connect prices from `listing.md` (Pro owned for the listing, nothing
bought for `pro-sheet.png`). The shots and the made-up collection are the Google Play tooling's (`scripts/reptile-store-shots.js`), except picture 5 logs
Pip's feeding (feeder, prey weight, freezer count) rather than a dart frog's: the frog's long food list didn't fit the sheet whole. Rows the tab bar, the band behind
+ Log or a sheet's buttons would cut are left out. The script checks every PNG is RGB at the exact size; look at every picture
again before an upload. If a price changes in App Store Connect, change it in `scripts/roomapp-ios-shots.js` (`products`) too.

## v2 (Approved For The Next Editable Version, Made Dec 30 2026)

Stephen approved a new look for Siphon's store pictures (`store/screenshots-v2/`); Corkbark's v2 is the same treatment in
Corkbark's own colors (the `--k-*` tokens of `apps/reptile/www/styles.css`), so the three apps read as siblings. **Use v2 the
next time App Store Connect has an editable version** (and for Google Play, `store/reptile/screenshots-v2/`); the set above
stays live until then. Nothing was uploaded.

- `screenshots-v2/6.9/` (1320 × 2868) and `screenshots-v2/6.5/` (1284 × 2778), the iPhone drawn as above (Dynamic Island, 09:41);
  the Play set (1080 × 1920) and `compare.png` (v2 over the live set) in `store/reptile/screenshots-v2/`.
- No centred phone under a caption: each picture is one thing only Corkbark does, Title Case, big type, and the layout changes
  from picture to picture. 1 and 2 are one panorama across two frames.
- No photos: there are no reptile photos in the repo, so a drawn bark texture (an SVG noise filter, no photo) stands where
  Siphon has tank photos. Swap in real photos when there are some.
- Every screen is the real current app (a store build, made-up animals: Pip, Bowser, Duchess, Jade, Ziggy, Mango, Azul).
- Redo: `node scripts/reptile-store-shots-v2.js` (all three sets and `compare.png`; `play` or `ios`, and picture numbers, to redo
  some). The script checks every PNG is RGB at the exact size and that no page shows Home Assistant or a test-build word.

The v2 list (upload in this order):

| File | Headline |
|---|---|
| `1-glance.png` | Every Snake, Lizard And Frog, At A Glance (the Animals tab; left half of the panorama) |
| `2-fed-refused.png` | Fed Or Refused, One Tap (Today, the Fed menu open; right half) |
| `3-prey-size.png` | Is It Time To Size Up? (prey weight against body weight) |
| `4-care-guide.png` | Temps To UVB, Species By Species (1,466 species in the care guide) |
| `5-refusals.png` | Refused Again? See The Streak (refusals in a row, weight since the last meal) |
| `6-uvb-bulb.png` | UVB Bulbs Fade. Know When To Swap. (Replace By, on Today 3 weeks before) |
| `7-freezer.png` | Every Feeding Comes Out Of The Freezer (feeder counts, Take One Out Of The Freezer Count) |
| `8-free.png` | Free For 5 Animals. No Ads. |
