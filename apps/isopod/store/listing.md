# Leaflitter: Google Play Listing (Final For 1.0)

Checked against the app on `main` (`apps/isopod/src` plus the Isopod Grove card it runs, 25 Dec 2026): every feature
line below is in the app. Character counts are in brackets and were counted by script. Paste the text between the
rules; never paste the notes.

Pro: `apps/isopod/app.config.json` has `"proOnSale": true`, so a store build without `pro_for_all` sells Leaflitter Pro
through Google Play Billing; the closed test's `pro_for_all` builds give every tester Pro.

| Field | Value |
| --- | --- |
| App name (title, max 30) | `Leaflitter: Isopod Keeper` (25) |
| Package (permanent) | `app.onemoretank.isopods` (`apps/isopod/app.config.json`; can never change after the first upload) |
| Developer | One More Tank Studio |
| Default language | English (United States) – en-US |
| Countries | United States only |
| App or game / Free or paid | App / Free (in-app purchases are still "Free") |
| Category | Lifestyle |
| Tags (Store settings; Play's list is fixed) | Pets first, then the nearest of hobby, insects that Play offers |
| Contact email | siphon.app.help@gmail.com |
| Website | optional; leave blank or use https://stephenevans0906.github.io/ha-animal-room-cards/ |
| Privacy policy | https://stephenevans0906.github.io/ha-animal-room-cards/isopod/privacy.html (`site/isopod/privacy.html`; it has `noindex` until release, which Play doesn't mind) |
| Contains ads | No |
| In-app purchases | Yes: Leaflitter Pro (optional), through Google Play Billing |

## Short Description (Max 80)

---
Track isopod colonies: counts, misting, feeding, splits, sales and a care guide.
---
(80 of 80)

## Full Description (Max 4000)

---
Leaflitter keeps your isopod and springtail colonies in one place: every bin, what lives in it, what you did to it and what's due next.

Colonies, Today, Log, Money
• Colonies: a card for each bin, with its count, its care and anything that needs attention, as cards or a compact list
• Today: everything due across your bins in one list, with Done on each line and Log All Due for the lot
• Log: what you did and saw, newest first, with search
• Misted and fed, protein, calcium, counts, mancae, problems and notes in a few taps, with Undo after every save

Bins And Counts
• An exact count, or a range like 20-30 when you can't count them all
• A colony size graph to see each bin grow
• Note when you spot mancae
• Springtail cultures get their own bins
• Photos for each bin, kept on your phone

Species Guide For 201 Species And Morphs
• Moisture, temperature, ventilation, substrate, diet, protein and calcium for each species and morph, from Dairy Cow and Rubber Ducky to Zebra and Magic Potion, plus 7 springtail cultures
• Difficulty, breeding speed, adult size, temperament and whether springtails get along
• Bin Mates: which springtail cultures suit each species' bin, and why each species and morph line keeps its own bin
• Compare any two side by side, with every difference and the shared temperatures marked
• Use These Settings: give a colony a species' care targets, seeing each change first, with Undo
• Your Colonies and Recently Viewed at the top of the guide
• Add a species and Leaflitter offers its care card and care targets; change any of it

Care On Schedule
• Schedules for misting and feeding, protein, calcium and leaf litter or substrate top-ups
• Mold and mite problems, treatment courses with a day count, and quarantine
• An optional daily reminder on days something is due, at the time you pick
• Maintenance Days: due dates move onto the weekdays you do your care
• A home screen widget with what's due today

Breeder Tools
• Add several numbered bins of one species or line at once
• Split a colony into new bins, or into a bin you already have
• Cull or sell out a bin in one step
• Sales log: every sale and trade, totals, best sellers and top buyers

Buying And Selling
• Online orders: mark them arrived and record any that were dead on arrival
• Purchases and sales, with platform and fees
• Money: in, spent and net for the month and the year, and profit by year
• Supplies with low-stock flags

Your Data Stays Yours
• Everything is kept on your phone. No account, no ads, no tracking
• Works offline (bin labels open the app directly; labels printed before Dec 26, 2026 open a web page first)
• Search your colonies and notes
• Export spreadsheets (CSV) and save a full backup you can restore

Free, With An Optional Leaflitter Pro
• Leaflitter Free keeps up to 5 active colonies (springtail cultures don't count), with the guide, breeder tools, Today, reminders, Money and backups
• Leaflitter Pro adds unlimited colonies, claims and holds on sales, Shipping Charged and Postage Paid, and Cloud Backup to Google Drive: $2.99 a month, or $19.99 a year with a 7-day free trial for new subscribers, or a one-time $44.99 lifetime unlock
• Subscriptions renew until you cancel, anytime in Google Play. If Pro ends, nothing is deleted

From One More Tank Studio, the makers of Siphon for fish keepers.
---
(3341 of 4000)

## What's New (1.0, Max 500)

---
The first release of Leaflitter: colonies and bins, a species guide for 201 species and morphs with Bin Mates and Compare, care schedules, a Today list, reminders and a widget, splits and breeder tools, orders, sales and Money, supplies, photos, CSV export and backup. Everything stays on your phone.
---
(300 of 500)

## Free And Pro (For Your Own Reference)

| | Leaflitter Free | Leaflitter Pro |
| --- | --- | --- |
| Active colonies | 5 (`freeColonies` in `app.config.json`; 3 until Dec 30 2026) | Unlimited |
| Claims, Holds and Paid on sales (Available List › Claims And Holds) | No (a Pro prompt) | Yes |
| Shipping Charged / Postage Paid on a sale | No (a Pro prompt) | Yes |
| Cloud Backup to Google Drive (Android; restoring stays free) | No | Yes |
| Every other feature (guide, breeder tools, Today, widget, reminders, Money, search, CSV, backup) | Yes | Yes |
| Price | Free | $2.99/month · $19.99/year (7-day free trial, new subscribers) · $44.99 lifetime |
| When Pro ends | Nothing deleted | |

## Graphics (In This Folder)

Made from the real app by `node apps/isopod/scripts/build.js && node apps/isopod/store/make-store.js`; re-run after UI
changes and look at every image before uploading.
- `icon-512.png` (512×512, `docs/design/icons/leaflitter.svg` = `apps/isopod/native/icon/leaflitter.svg`) and
  `feature-graphic.png` (1024×500). Both are 24-bit RGB with no transparency.
- Phone screenshots (1080×1920) in `screenshots/`: five made-up colonies (Dairy Cow, Rubber Ducky, Zebra, Powder Orange,
  Magic Potion) linked to the guide, five months of log made in date order, fixed clock Sun Dec 20 2026. Every screen
  is the real app (the earlier drawn widget picture is gone). No photos, so nothing is cropped.

## Screenshot Captions (Upload In This Order)

1. `1-colonies.png`: Every Colony At A Glance
2. `2-bin.png`: Counts, Care And History For Each Bin
3. `3-today.png`: See What's Due Today
4. `4-log.png`: Misting, Feeding And Notes In A Few Taps
5. `5-guide.png`: Which Springtails Suit Each Of 201 Species And Morphs (the species guide's Bin Mates, on Dairy Cow)
6. `6-split.png`: Split A Colony Into New Bins
7. `7-sales.png`: Every Sale And Trade, With Top Buyers
8. `8-money.png`: Sales, Purchases And Profit By Year

The rest of the Play Console answers (Data safety, content rating, products) are in `play-console.md` in this folder.
