# Corkbark For iPhone 1.0.1

Written 2026-12-30. Ships only after Apple approves and releases 1.0 (build 5030, from `e22d587`, Waiting for Review,
manual release). Covers every user-facing change on `main` since that build; the coverage file is
`docs/launch/notes/corkbark-ios-1.0.1.json` and `node scripts/notes-check.js corkbark ios --version 1.0.1` must say OK
before the build is submitted (`scripts/roomapp-ios/submit.js` runs it too). The in-app What's New card says the same in
three lines (`apps/reptile/www/whatsnew.json`).

## What's New (Paste Into App Store Connect)

```
Thanks for using Corkbark! New in this update:

• A much bigger care guide: 1,466 reptiles and amphibians, up from 333.
• Many species have care based on close relatives. They're clearly marked, so check before you buy.
• Add Your Own Species when something isn't in the guide, and send it our way with Suggest It To Us.
• Add A Job: give any animal its own jobs, repeating or just once, like a deep clean or a new bulb. They show on Today when they're due.
• Answer reminders right from the notification: Fed, Refused or Done. Tap one to open that animal.
• One reminder per animal, stacked together, so a busy day is easy to read.
• Tap a status tile (Fed, Shed, Weight, Temp or Care) to log it straight away.
• Quick menus: tap Feeding and pick what you fed. Quick actions sit in a tidy grid, with what's due first.
• What To Buy on the Freezer screen and on Today: what to grab on a Shop Run, what to Order Soon, and the oldest bags to use first.
• Bought From, Shop Or Seller and Bag Size on each feeder.
• Calmer screens: each fact said once, shorter overdue labels, and + Log no longer covers the last row on Today.
• Names, labels and numbers no longer get cut off, even with large text.
• Money shows whole dollars so In, Spent and Net always fit, and a free purchase reads Free.
• Many smaller fixes, and a faster app.
```

(About 1,350 characters; App Store Connect allows 4,000.) Nothing Android-only, nothing about other apps.

## What Else Is In The Build (Not For What's New)

Dashboard-only work (the Reptile Room card's app look, its Ask box and feeding schedule, photo sync with the dashboard,
which iPhone builds leave out), test and CI fixes, and the extra care sources behind 93 guide entries (covered by the
guide line). Each is listed with its reason in the coverage file.

## Steps To Ship (After 1.0 Is Approved And Released)

1. Apple approves 1.0; Stephen releases it (manual release). Record it in `docs/launch/releases.json` and the Log.
2. Set the marketing version to 1.0.1 (`apps/reptile/ios/App/App.xcodeproj`, `MARKETING_VERSION`) and the version
   `scripts/roomapp-ios/submit.js` submits (`VERSION`), with their tests. Not before: a 1.0 resubmission needs 1.0.
3. Re-run `node scripts/notes-check.js corkbark ios --version 1.0.1`: add any newer commit to the coverage file first.
4. Claude starts `corkbark-testflight` on Codemagic from `main` (PRO_FOR_ALL "false"); Stephen checks it on TestFlight.
5. App Store Connect → Corkbark → "+" → 1.0.1 → pick the build → paste What's New from above → Submit for Review.
