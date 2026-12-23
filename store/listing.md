# Siphon: Google Play listing

**App name (title, max 30):** Siphon: Aquarium & Fish Tank
**Package (permanent):** app.siphon.tanks
**Category:** Lifestyle (or Tools) · **Tags:** aquarium, fish, pets
**Contains ads:** No · **In-app purchases:** Yes: one optional one-time purchase, Siphon Pro (product id `siphon_pro`, Google Play Billing; no subscription). Play shows "In-app purchases" on the listing by itself once the product is active. Closed-test bundles built with "Pro for everyone" unlock Pro for every tester and never ask Google Play.
**Contact email:** siphon.app.help@gmail.com

**Privacy policy:** https://stephenevans0906.github.io/ha-animal-room-cards/privacy.html

## Short Description (Max 80)
Log water changes, tests, livestock and sales for every tank in your fish room.

## Full Description (Max 4000)
Siphon keeps the whole fish room in one place: every tank, rack and tub, what lives in it, and what you did to it.

New to it? Set Up My First Tank takes about a minute, or explore a sample tank first and remove it with one tap.

For Every Tank
• One-tap logs: water changes, feeding, filter cleans, trims and doses
• Days since the last water change on every tank, with optional phone reminders when one is due (Siphon Pro)
• Reminders you can act on (Siphon Pro): Log It, In 2 Hours or Tomorrow, right from the notification
• Learns your usual rhythm from your log, with zero setup: "You usually change this tank's water every 6 days. It's been 9." Set a schedule from it in one tap (phone nudges with Siphon Pro)
• Calculators: water change, dosing, medication course, tank volume and a unit converter
• Water test results with targets, out-of-range warnings and a graph per value
• Warnings when KH, pH or GH keeps falling, or pH or temperature swings between tests
• Water insights (Siphon Pro): how fast nitrate builds after a water change, when it reaches your target, and how often to change water to stay under it
• Equipment with cleaning schedules: canisters, sponges, CO2, wavemakers
• Size by volume (gallons or liters) and dimensions, with the volume worked out for you

Livestock That Stays Right
• Counts that follow what you log: added, born, sold, lost, recounted
• Shrimp colony estimates from your last count
• Molts, berried females and breeding notes
• A built-in guide to 290 fish, shrimp, snails, crabs and more: care cards, tips and suggested water targets you can use in one tap
• Will It Fit? Check a fish against your tank before you buy: tank size, water, group size and every tankmate it would bully, nip or eat (or that would eat it)
• Undo or delete entries: the counts follow, and when a later count sets the number, it says so

On Your Home Screen
• A Today widget with every water change, feeding, dose and filter clean that's due
• Next Up (the one task most overdue), a Tank widget for one tank, and a Water Tests widget with its targets and warnings
• Log tasks right from the widget (Siphon Pro): tap, tap again to confirm, tap once more to undo

Photos, Plants And Care
• Add photos to a tank, a livestock row or a plant, and see them in a viewer
• A plant list and tank map, quarantine countdowns and treatment courses
• A Plant Guide to 167 aquarium plants: care cards with light, CO2, growth and height, and gentle Plant Tips for your tank
• Supplies with low-stock flags, and Search across tanks, livestock, plants and notes
• Share Tank: a picture of your tank with its stock, plants and gear, ready to post (Square, Story or Landscape)
• Tank Journal (Siphon Pro): a printable PDF of a tank's year, with its livestock, water charts, maintenance and photos

Sales And Spending (Optional)
• Purchases and sales by tank and category for this year (past years with Siphon Pro)
• Buyers, net, and what each tank has cost and earned
• Stays a small Money line until you sell something

Free, With An Optional Siphon Pro
• Siphon Free covers up to 3 active tanks and this year in Money
• Siphon Pro is one payment through Google Play, no subscription: unlimited tanks, Cloud Backup to Google Drive, logging tasks from the home screen widget, water insights, phone reminders, the Tank Journal, Will It Fit? across all your tanks and past years in Money

Your Data Stays Yours
• Everything is kept on your phone. No account, no ads, no tracking
• Back up and restore with one file; export spreadsheets (CSV) for Excel or Sheets
• Cloud Backup (Siphon Pro): every night and after changes, Siphon backs up your tanks, log and photos to Google Drive or a folder you pick. Lose your phone and a new one restores from it. No account, and Siphon only sees that one backup file or folder
• Bring your history from a spreadsheet or another app: import water tests, water changes, livestock and purchases from CSV or Excel (free)
• An automatic weekly backup on the phone, ready to restore or share

Made by a fish keeper with a room full of shrimp racks, for anyone with more than one tank.

## Graphics In This Folder
- icon-512.png (512×512, app icon)
- feature-graphic.png (1024×500), rendered by `node scripts/feature-graphic.js` from `scripts/feature-graphic.html`; the previous one is kept as feature-graphic-old.png
- Phone screenshots (1080×1920), in `store/screenshots/`: 1-tank, 2-share, 3-widget, 4-water-insights, 5-species, 6-livestock, 7-calculators, 8-money (made by `node scripts/store-shots.js` with Stephen's own tank photos from store/photos; 3-widget is the real widget, captured on an Android emulator by the emulator workflow, see TESTING.md)

## Data Safety Form (Answers)
Full answers, code evidence and the permission list: `docs/launch/data-safety.md` (re-derived 2026-12-23; answers unchanged).
- Does the app collect or share user data? **No.** Everything stays on the phone; exports and backups go only where the
  user sends them, and Cloud Backup (Pro) writes only to a file or
  folder the user picks (such as their own Google Drive); Play builds can't reach the hidden Home Assistant sync.
- Siphon Pro: Google Play's billing system handles the payment; data the payment service collects isn't declared.
  Fallback only if Google asks: Financial info → Purchase history, collected, not shared, required, App functionality.
- Account creation: the app doesn't let users create an account. Deletion: uninstalling deletes all data.

## Content Rating
Questionnaire category: All Other App Types (utility). Users can purchase digital goods: **Yes** (Siphon Pro, through Google Play). No user-generated content shared with others, no violence, no gambling → Everyone.

## Closed Testing (Needed Before Public Release On A Personal Account)
At least 12 testers opted in for 14 days in a row. Testers join the Google Group siphon-testers@googlegroups.com, then
opt in with the link from Testing → Closed testing → Testers. Tester kit and 14-day plan: `docs/launch/testers.md`.

## Pending Features (Not In The Listing Yet)
None as of 2026-12-23: everything the other chats were building has shipped and is in the description (Cloud Backup,
the Next Up / Tank / Water Tests widgets, Share Tank, guided first tank with a sample tank, spreadsheet and app import,
the species guide, the Plant Guide, reminders with Log It, calculators). Add a line here for anything new that isn't on `main` yet.
