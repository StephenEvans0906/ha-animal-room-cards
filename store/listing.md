# Siphon: Google Play listing

**App name (title, max 30):** Siphon: Aquarium & Fish Tank
**Package (permanent):** app.siphon.tanks
**Category:** Lifestyle (or Tools) · **Tags:** aquarium, fish, pets
**Contains ads:** No · **In-app purchases:** Yes: one optional one-time purchase, Siphon Pro (product id `siphon_pro`, Google Play Billing; no subscription). Play shows "In-app purchases" on the listing by itself once the product is active. Closed-test bundles built with "Pro for everyone" unlock Pro for every tester and never ask Google Play.
**Contact email:** siphon.app.help@gmail.com

**Privacy policy:** https://stephenevans0906.github.io/ha-animal-room-cards/privacy.html

## Short description (max 80)
Log water changes, tests, livestock and sales for every tank in your fish room.

## Full description (max 4000)
Siphon keeps the whole fish room in one place: every tank, rack and tub, what lives in it, and what you did to it.

For Every Tank
• One-tap logs: water changes, feeding, filter cleans, trims and doses
• Days since the last water change on every tank, with optional phone reminders when one is due (Siphon Pro)
• Water test results with targets, out-of-range warnings and a graph per value
• Warnings when KH, pH or GH keeps falling, or pH or temperature swings between tests
• Water insights (Siphon Pro): how fast nitrate builds after a water change, when it reaches your target, and how often to change water to stay under it
• Equipment with cleaning schedules: canisters, sponges, CO2, wavemakers
• Size by volume (gallons or liters) and dimensions, with the volume worked out for you

Livestock That Stays Right
• Counts that follow what you log: added, born, sold, lost, recounted
• Shrimp colony estimates from your last count
• Molts, berried females and breeding notes
• Undo or delete entries: the counts follow, and when a later count sets the number, it says so

On Your Home Screen
• A Today widget with every water change, feeding, dose and filter clean that's due
• Log tasks right from the widget (Siphon Pro): tap, tap again to confirm, tap once more to undo

Photos, Plants And Care
• Add photos to a tank, a livestock row or a plant, and see them in a viewer
• A plant list and tank map, quarantine countdowns and treatment courses
• Supplies with low-stock flags, and Search across tanks, livestock, plants and notes

Sales And Spending (Optional)
• Purchases and sales by tank and category for this year (past years with Siphon Pro)
• Buyers, net, and what each tank has cost and earned
• Stays a small Money line until you sell something

Free, With An Optional Siphon Pro
• Siphon Free covers up to 3 active tanks and this year in Money
• Siphon Pro is one payment through Google Play, no subscription: unlimited tanks, Cloud Backup to Google Drive, logging tasks from the home screen widget, water insights, phone reminders and past years in Money

Your Data Stays Yours
• Everything is kept on your phone. No account, no ads, no tracking
• Back up and restore with one file; export spreadsheets (CSV) for Excel or Sheets
• Cloud Backup (Siphon Pro): every night and after changes, Siphon backs up your tanks, log and photos to Google Drive or a folder you pick. Lose your phone and a new one restores from it. No account, and Siphon only sees that one backup file or folder
• Bring your history from a spreadsheet or another app: import water tests, water changes, livestock and purchases from CSV or Excel (free)

Made by a fish keeper with a room full of shrimp racks, for anyone with more than one tank.

## Graphics in this folder
- icon-512.png (512×512, app icon)
- feature-graphic.png (1024×500)
- Phone screenshots (1080×1920), in `store/screenshots/`: 1-tank, 2-share, 3-widget, 4-water-insights, 5-water-change, 6-livestock, 7-maintenance, 8-money (made by `node scripts/store-shots.js` with Stephen's own tank photos from store/photos; 3-widget is the real widget, captured on an Android emulator by the emulator workflow, see TESTING.md)

## Data safety form (answers)
- Does the app collect or share user data? **No.** (All data stays on the device. The optional Home Assistant
  sign-in sends data only to the user's own server, chosen by the user; it is not collected by the developer. The
  optional Cloud Backup (Siphon Pro) writes copies only to a file or folder the user picks in Android's file picker, such
  as their own Google Drive; nothing goes to the developer, so it isn't "collected" either.)
- Siphon Pro purchases: the payment is made in Google Play's own purchase screen and handled by Google. The app only
  asks Google Play on the phone whether this Google account owns `siphon_pro` and keeps a yes/no on the phone; it sends
  nothing to the developer or anyone else. Google's definition of "collected" is data sent off the device, and
  on-device processing doesn't count, so the answer stays No. Not verified against Google's current help text (it
  couldn't be fetched when this was written): if Play Console's form asks about it, the safe fallback is to declare
  Financial info → Purchase history: collected, not shared, required, purpose App functionality.
- Is data encrypted in transit? Not applicable (nothing is sent to the developer).
- Can users request deletion? Uninstalling deletes all data.

## Content rating
Questionnaire category: All Other App Types (utility). Users can purchase digital goods: **Yes** (Siphon Pro, through Google Play). No user-generated content shared with others, no violence, no gambling → Everyone.

## Closed testing (needed before public release on a personal account)
At least 12 testers opted in for 14 days in a row. Add testers by email list (or a Google Group), share the opt-in
link from Testing → Closed testing → Testers.
