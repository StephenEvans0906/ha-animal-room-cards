# Siphon: iPhone Screenshots

## v2 Set (Approved, For The Next Editable Version)

Stephen approved the v2 design (the Google Play set in `store/screenshots-v2/`). The same eight images, laid out for the
iPhone's taller screen, are in:

- `store/ios/screenshots-v2/6.9/` — 6.9" iPhone slot, 1320 × 2868
- `store/ios/screenshots-v2/6.5/` — 6.5" iPhone slot, 1284 × 2778
- `store/ios/screenshots-v2/compare.png` — the 6.9" set in a row

Order: 1-glance, 2-today (1 and 2 are one panorama), 3-tankmates, 4-quick, 5-money, 6-jobs, 7-free, 8-share.

They are for the **next editable App Store version**. Version 1.0.2 is in review, so its media is locked: don't upload
them there. They go on with 1.0.3 through the API, no browser: the siphon-ios-submit workflow with `version` 1.0.3 and
`screenshots` ticked runs `scripts/ios-submit-siphon.js --shots=store/ios/screenshots-v2`, which replaces 1.0.3's 6.9"
(APP_IPHONE_67) and 6.5" (APP_IPHONE_65) sets with these folders in the order above, before it submits (test5410). It
refuses a version that is live or in review. Try it with `dry_run` first.

Made by `node scripts/store-shots-v2.js --ios` (Playwright with Chromium; about a minute). The app runs as the iPhone
build does (ios.js on, an iPhone Pro Max's 440 × 956 pt screen with its safe areas, Siphon Pro on), and a drawn phone is
the iPhone of `scripts/store-shots-ios.js` (Dynamic Island, iOS status bar, home indicator).

## Live Set (Versions 1.0 To 1.0.2)

`store/ios/screenshots/` (1320 × 2868), made on a Mac from an iPhone simulator by `app/ios/scripts/store.sh` and
`scripts/store-shots-ios.js`. It stays in place until the v2 set is uploaded.
