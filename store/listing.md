# Siphon: Google Play listing

**App name (title, max 30):** Siphon: Aquarium & Fish Tank
**Package (permanent):** app.siphon.tanks
**Category:** Lifestyle (or Tools) · **Tags:** aquarium, fish, pets
**Contains ads:** No · **In-app purchases:** Yes: Siphon Pro, optional, through Google Play Billing: a subscription `siphon_pro_sub` (base plans `monthly` $4.99 and `yearly` $39.99, the yearly one with a 7-day free trial for new customers, offer `yearly-trial`) or the one-time Lifetime unlock `siphon_pro` ($99.99; everyone who bought it before keeps it). Play shows "In-app purchases" on the listing by itself once a product is active. Closed-test bundles built with "Pro for everyone" unlock Pro for every tester and never ask Google Play.
**Contact email:** siphon.app.help@gmail.com

**Privacy policy:** https://stephenevans0906.github.io/ha-animal-room-cards/privacy.html

## Short Description (Max 80)
Log water changes, tests, livestock and sales for every tank in your fish room.

## Full Description (Max 4000)
Siphon keeps the whole fish room in one place: every tank, rack and tub, what lives in it, and what you did to it.

New to it? Set Up My First Tank takes about a minute, or explore a sample tank first.

Tanks, Today, Money
• Tanks: every tank at a glance, with photo cards, its next task and any warning, sorted your way
• Today: everything due across all your tanks, with the same job on several tanks grouped into one row
• + Log from anywhere, and Log For Several Tanks: one water change, feeding or filter clean for a whole rack at once

For Every Tank
• One-tap logs: water changes, feeding, filter cleans, trims and doses
• Learns your rhythm from your log and offers a schedule
• Maintenance Days: pick your tank-work days and due dates move onto them
• Phone reminders you can act on (Siphon Pro): Log It, In 2 Hours or Tomorrow, right from the notification
• Water tests with targets, out-of-range warnings and a graph per value
• Warnings when KH, pH or GH keeps falling, or pH or temperature swings between tests
• Water insights (Siphon Pro): how fast nitrate builds and how often to change water to stay under your target
• Equipment with cleaning schedules: canisters, sponges, CO2, wavemakers
• Calculators: water change, dosing, medication course, tank volume, hardness and salinity
• US units: gallons, inches and °F, with volume worked out from the dimensions

Livestock That Stays Right
• Counts that follow what you log: added, born, sold, lost, recounted
• Shrimp colony estimates, molts, berried females and breeding notes
• Species & Plant Guide: 745 fish, shrimp, snails, crabs and more, with care cards, Good and Bad Tankmates, Compare, and Use These Settings for a tank's water targets
• Will It Fit? Check a fish against your tank's size, water and tankmates before you buy
• Undo or delete entries: the counts follow

On Your Home Screen
• A Today widget with everything that's due, plus Next Up, Tank and Water Tests widgets
• Log tasks right from the widget (Siphon Pro): tap, tap again to confirm, once more to undo

Photos, Plants And Care
• Photos for a tank, a livestock row or a plant
• A Plant Guide to 303 aquarium plants: light, CO2, growth and height, Compare and Plant Tips for your tank
• A plant list and tank map, quarantine countdowns and treatment courses
• Supplies with low-stock flags, and Search across tanks, livestock, plants and notes
• Share Tank: a picture of your tank with its stock, plants and gear, ready to post
• Tank Journal (Siphon Pro): a printable PDF of a tank's year

Sales And Spending (Optional)
• Its own Money tab: purchases and sales by tank and category, in, spent and net, with a chart
• This year on Free; past years with Siphon Pro

Free, With An Optional Siphon Pro
• Siphon Free covers up to 3 active tanks
• Siphon Pro is optional: $4.99/month, $39.99/year (7-day free trial for new customers) or $99.99 once for life. It adds unlimited tanks, past years in Money, phone reminders, logging tasks on the widget and Today, water insights, Graph Overlays, Automatic Doses, Health Log loss rate and chart, Breeding colony growth, more than 1 Stocking Plan, Cloud Backup, the Tank Journal, Will It Fit? across all your tanks, and no Made With Siphon mark on Share Tank pictures
• Subscriptions renew until you cancel, anytime in Google Play. If one ends, nothing is deleted: you keep 3 tanks active and the rest are paused, read-only, until you subscribe again

Your Data Stays Yours
• Everything is kept on your phone. No account, no ads, no tracking
• Back up and restore with one file; export spreadsheets (CSV)
• Cloud Backup (Siphon Pro): every night and after changes, to Google Drive or a folder you pick. Siphon only sees that one file or folder, and restoring is free
• Import water tests, water changes, livestock and purchases from a spreadsheet or another app (CSV or Excel, free)
• An automatic weekly backup on the phone

Made by a fish keeper with a room full of shrimp racks, for anyone with more than one tank.

## Graphics In This Folder
- icon-512.png (512×512, app icon)
- feature-graphic.png (1024×500), rendered by `node scripts/feature-graphic.js` from `scripts/feature-graphic.html`; the previous one is kept as feature-graphic-old.png
- Phone screenshots (1080×1920), in `store/screenshots/`: 1-tanks, 2-tank, 3-widget, 4-today, 5-log-several, 6-share, 7-guide, 8-money (made by `node scripts/store-shots.js` from the build 178 app, 7-guide from the Update 2 Species & Plant Guide, with Stephen's own tank photos from store/photos; 3-widget is drawn from the app's own widget rows and layouts, or replaced by the real emulator capture when DEVICE_SHOTS is set, see TESTING.md). Contact sheet: `docs/launch/store-screenshots-contact-sheet.png`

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
None as of 2026-12-24 (build 178): everything the other chats were building has shipped and is in the description (Cloud Backup,
the Next Up / Tank / Water Tests widgets, Share Tank, guided first tank with a sample tank, spreadsheet and app import,
the species guide, the Plant Guide, Will It Fit?, reminders with Log It, calculators, and the build 178 layout: Tanks / Today / Money / More, + Log, Log For Several Tanks, Sort Tanks). Add a line here for anything new that isn't on `main` yet.
- 2026-12-25: the Species & Plant Guide line (Good and Bad Tankmates, Compare, Use These Settings) and `7-guide.png` are
  for Update 2. They are on `main`; paste the description and upload 7-guide with the Update 2 bundle, not before.
