# Corkbark For iPhone 1.0.1

Written 2026-12-30, rewritten 2026-12-31 for everything merged since (the simulated-user fixes: Done For All safety,
feeding pauses, one calcium record, free charts and tips, the daily reminder summary, On These Days, the spreadsheet
import, Automatic Backup and the Genetics Calculator). 1.0 (build 5030, from `e22d587`) is live since Dec 30. Covers every
user-facing change on `main` since that build; the coverage file is `docs/launch/notes/corkbark-ios-1.0.1.json` and
`node scripts/notes-check.js corkbark ios --version 1.0.1` must say OK before the build is submitted
(`scripts/roomapp-ios/submit.js` runs it too, on this exact text). The in-app What's New card says the same in three
lines (`apps/reptile/www/whatsnew.json`). 1.0.1 turns on iPad (`store/ipad.json`).

## What's New (Paste Into App Store Connect)

```
Thanks for using Corkbark! New in this update:

• Done For All is safer: the button counts what it will log ("Log 7 Feeds + 2 Refused"), and gravid, In Blue and no-prey animals start on Skip. Weigh and Shed have their own Done For All too.
• One-tap Refused and Shed on Today and the animal page, with Undo and Add Details.
• A refusal during In Blue keeps feeding paused, and an early refusal never pulls the next feed earlier.
• Gravid females pause feeding until a week after the clutch. Hatchlings wait for their first shed, then start on the care guide's baby feeding with a first feeder picked.
• One calcium record: a dusted feed marks the Calcium job done.
• Fed While You Were Away? on Today catches up missed feeds in one save, with the right dates.
• Free Temperature and Humidity charts on Growth, and free What's Normal tips for common species.
• Morph, hets and sex on each animal row, and Hets on Add and Edit.
• Reminders: one daily summary ("6 Animals Due Today"), or turn on One Per Animal. Answer them right from the notification with Fed, Refused or Done.
• Add A Job: give any animal its own jobs, every few days, On These Days (any mix of Sun to Sat) or just once.
• Import A Spreadsheet brings everything: last fed, feeding schedule, prey, sheds, weights, breeder and more. Over Free's 5 animals, you pick which 5 stay active, and Bring Back All returns the rest after Pro.
• Feeding day: Today says what to thaw, each feed names its prey, and the Feeding list marks Fed, Refused or Skip in one save. Regurgitated is a choice too.
• What To Buy on the Freezer screen and on Today, and Bag Size on each feeder.
• A weekly Automatic Backup on your phone, free. New in Corkbark Pro: the Genetics Calculator for ball pythons and leopard geckos.
• A much bigger care guide: 1,466 reptiles and amphibians, up from 333. Care based on close relatives is clearly marked, and you can Add Your Own Species.
• A ‹ Back button on a form opened from Log, for when you picked the wrong one.
• Now on iPad, plus easier screen reader and keyboard use, Reduce Motion, no cut-off text with large text, and many smaller fixes.
```

(About 2,050 characters; App Store Connect allows 4,000.) Nothing Android-only (Cloud Backup is Android only, so it isn't
named here), nothing about other apps. "One reminder per animal, stacked" from the first draft is gone: the default is now
one daily summary, with One Per Animal as a choice.

## What Else Is In The Build (Not For What's New)

Dashboard-only work (the Reptile Room card's app look, its Ask box and feeding schedule, photo sync with the dashboard,
which iPhone builds leave out), Android-only Cloud Backup, store screenshots and feature graphics, test and CI fixes, and
the extra care sources behind 93 guide entries (covered by the guide line). Each is listed with its reason in the
coverage file.

## Steps To Ship

1. Done: 1.0 is approved and released (Dec 30). The marketing version is 1.0.1 (`apps/reptile/ios/App/App.xcodeproj`,
   `MARKETING_VERSION`, app and widget) and `scripts/roomapp-ios/submit.js` sends 1.0.1 (`VERSIONS.corkbark`).
2. Re-run `node scripts/notes-check.js corkbark ios --version 1.0.1`: add any newer commit to the coverage file first.
3. Claude starts `corkbark-testflight` on Codemagic from `main` (PRO_FOR_ALL "false"); Stephen checks it on TestFlight,
   on an iPhone and, if one is handy, an iPad.
4. App Store Connect → Corkbark → Pricing and Availability: decide on "Make this app available on Mac" (on by default
   once an app runs on iPad; untick it unless Stephen wants it, `docs/launch/ipad.md`).
5. Actions → `roomapps-submit` → app corkbark, version 1.0.1, screenshots ticked (replaces 1.0.1's 6.9", 6.5" and 13" iPad
   sets with `store/ios-corkbark/screenshots-v2`), dry run first; then again with dry run unticked. It makes 1.0.1
   (manual release, as 1.0), puts the What's New above on it, the newest 5000+ build, and submits.
6. After approval: release by hand, then `docs/launch/releases.json`, `site/app-versions.json` and the Log.
