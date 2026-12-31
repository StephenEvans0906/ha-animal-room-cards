# Leaflitter For iPhone 1.0.1

Written 2026-12-30, rewritten 2026-12-31 for everything merged since (the weekly round and Log All Due, springtails off
the free count, plain words, Away Mode, the selling and Money fixes, the nightly reminder summary, On These Days, the
spreadsheet import and export, Automatic Backup). 1.0 (build 5031, from `e22d587`) is live since Dec 30. Covers every
user-facing change on `main` since that build; the coverage file is `docs/launch/notes/leaflitter-ios-1.0.1.json` and
`node scripts/notes-check.js leaflitter ios --version 1.0.1` must say OK before the build is submitted
(`scripts/roomapp-ios/submit.js` runs it too, on this exact text). The in-app What's New card says the same in three
lines (`apps/isopod/src/whatsnew.json`). 1.0.1 turns on iPad (`store/ipad.json`).

## What's New (Paste Into App Store Connect)

```
Thanks for using Leaflitter! New in this update:

• Log All Due does every due job in one tap, with one Undo. Racks and bins have Mark All Done, and Today's Tending Round goes bin by bin in rack order.
• Springtail cultures no longer count toward Free's 5 colonies, and Free covers 5 active colonies, up from 3.
• Plain words first: Babies Spotted (Mancae), Top Up Leaf Litter, Protein (e.g. Fish Flakes), Calcium (e.g. Cuttlebone).
• Away Mode in More, and Going Away? on Today: jobs around a trip say Due Today, not Overdue.
• Problems read as words ("Mites Since Dec 20"), with what to do and a Problem Cleared button.
• Rack Or Shelf on Add A Colony, and Racks And Shelves to set them all at once.
• Selling: the breeding reserve is per line across its bins, and a Sale Stock switch puts a whole bin up for sale.
• A trade no longer counts as cash, a sale asks which bin it came from, and a refund is its own line in Money.
• A waitlist that works, and the Sale form knows your buyers and prices.
• Leaflitter Pro: Claims, Holds and Paid on sales, Shipping Charged and Postage Paid, and a Selling card on Today.
• Reminders: one nightly summary instead of one per colony (One Per Colony is still a choice). Answer them right from the notification: Misted + Fed or Done.
• Add A Job: give any colony its own jobs, every few days, On These Days (any mix of Sun to Sat) or just once.
• Import From A Spreadsheet keeps species, lineage and racks, with Undo Last Import. Select archives several colonies at once.
• Export makes a file that imports back the same, and a split keeps its line and moves a generation on (F2 → F3).
• A weekly Automatic Backup on your phone, free, and a bigger species guide: 201 species and morphs plus 7 springtail cultures, with Add Your Own Species.
• A ‹ Back button on a form opened from Log (Note, Purchase, Sale and more), for when you picked the wrong one.
• Now on iPad, plus easier screen reader and keyboard use, Reduce Motion, no cut-off text with large text, and many smaller fixes.
```

(About 1900 characters; App Store Connect allows 4,000.) Nothing Android-only (Cloud Backup is Android only, so it isn't
named here), nothing about other apps. "One reminder per colony, stacked" from the first draft is gone: the default is now
one nightly summary, with One Per Colony as a choice.

## What Else Is In The Build (Not For What's New)

Dashboard-only work (the Isopod Grove card's app look and its Ask box, photo sync with the dashboard, which iPhone builds
leave out), Android-only Cloud Backup, store screenshots, feature graphics and Play Console answers, test and CI fixes.
Each is listed with its reason in the coverage file.

## Steps To Ship

1. Done: 1.0 is approved and released (Dec 30). The marketing version is 1.0.1 (`apps/isopod/scripts/ios.js` writes it
   into the generated project, app and widget) and `scripts/roomapp-ios/submit.js` sends 1.0.1 (`VERSIONS.leaflitter`).
2. Re-run `node scripts/notes-check.js leaflitter ios --version 1.0.1`: add any newer commit to the coverage file first.
3. Claude starts `leaflitter-testflight` on Codemagic from `main` (PRO_FOR_ALL "false"); Stephen checks it on TestFlight,
   on an iPhone and, if one is handy, an iPad.
4. App Store Connect → Leaflitter → Pricing and Availability: decide on "Make this app available on Mac" (on by default
   once an app runs on iPad; untick it unless Stephen wants it, `docs/launch/ipad.md`). Retake the in-app purchase
   review screenshot (`store/ios-leaflitter/pro-sheet.png` still says 3 colonies) if Apple asks for it.
5. Actions → `roomapps-submit` → app leaflitter, version 1.0.1, screenshots ticked (replaces 1.0.1's 6.9", 6.5" and 13"
   iPad sets with `store/ios-leaflitter/screenshots-v2`), dry run first; then again with dry run unticked. It makes 1.0.1
   (manual release, as 1.0), puts the What's New above on it, the newest 5000+ build, and submits.
6. After approval: release by hand, then `docs/launch/releases.json`, `site/app-versions.json` and the Log.
