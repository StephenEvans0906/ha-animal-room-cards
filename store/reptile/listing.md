# Corkbark: Google Play Listing (Final For 1.0)

Checked against the app on `main` (`apps/reptile/www`, 25 Dec 2026): every feature line below is in the app. Re-check
after any feature is removed. Character counts are in brackets and were counted by script (Play counts characters,
emoji and bullets as one each). Paste the text between the rules; never paste the notes.

| Field | Value |
| --- | --- |
| App name (title, max 30) | `Corkbark: Reptile Keeper` (24) |
| Package (permanent) | `app.onemoretank.reptiles` (`apps/reptile/app.config.json`; can never change after the first upload) |
| Developer | One More Tank Studio |
| Default language | English (United States) – en-US |
| Countries | United States only |
| App or game / Free or paid | App / Free (in-app purchases are still "Free") |
| Category | Lifestyle |
| Tags (Store settings; Play's list is fixed) | Pets first, then the nearest of reptiles, snakes, hobby that Play offers |
| Contact email | siphon.app.help@gmail.com |
| Website | optional; leave blank or use https://stephenevans0906.github.io/ha-animal-room-cards/ |
| Privacy policy | https://stephenevans0906.github.io/ha-animal-room-cards/reptile-privacy.html (`site/reptile-privacy.html`) |
| Contains ads | No |
| In-app purchases | Yes: Corkbark Pro (optional), through Google Play Billing |

## Short Description (Max 80)

---
Feedings, sheds, weights, freezer and care guide for snakes, lizards and frogs.
---
(79)

## Full Description (Max 4000)

---
Corkbark keeps your whole collection in one place: every snake, lizard, gecko, chameleon and frog, when it last ate, shed and was weighed, and how many feeders are left in the freezer.

Animals, Today, Log, Money
• Animals: every animal at a glance, grouped by snakes, lizards, amphibians and more, with its next feeding, latest weight and what needs a look
• Today: everything due in one list, from feedings and misting to doses, gear and low supplies, each with a one-tap Done
• Log: every entry, newest first, with filters for feeds, sheds, weights, care, health and more
• Log a feeding, refusal, weight, shed, care, vet visit, medication, pairing, clutch, reading or note in a couple of taps
• Undo after every save, and Edit on any log entry

Care Guide For 1466 Species
• Temperatures, basking spot, day and night humidity, UVB, enclosure size, lifespan and diet for 1466 reptiles and amphibians
• How often to feed hatchlings, juveniles and adults, and prey size for snakes
• Can Share An Enclosure? Whether each species lives alone, in pairs or in groups, and why
• Compare two species side by side, with every difference marked
• Use These Settings: give an animal its species' temperatures, humidity and feeding, seeing each change first

Snake Keeper Tools
• Prey size: the last prey as a percentage of body weight, with Time To Size Up or Prey Too Big
• Weight graph in grams and ounces: up, steady or down
• Sheds: how each one came off (complete, in pieces, stuck, eye caps), the usual gap and when the next is likely
• In Blue: pauses feeding reminders while an animal is in shed
• A retry date after a refusal, a feeding day of the week, or the weekend after payday

For Every Animal
• Feeding schedules: who is due or overdue, or log-only feeding for animals you don't schedule
• Temperature and humidity targets, with a warning when a reading is off
• Care schedules: misting, fresh water, spot cleans, substrate changes, calcium and vitamins, soaks
• Medication courses: a dose a day on Today until the course ends
• Quarantine: day count, end date and a reminder to service it last
• Gear: heat mats, UVB tubes and bulbs, with a reminder to replace each one
• Details: species, morph, hets, sex, life stage, enclosure and breeder, plus a photo
• Breeding log: pairings and clutches in each animal's history
• Archive an animal that's sold or rehomed: its history stays

The Freezer
• Count frozen feeders by size, with each size's weight
• Logging a feeding takes the feeder out of the count
• About how many weeks each size lasts, what it cost and a warning before you run out

Supplies
• Substrate, calcium, vitamins, feeders and anything else that runs out
• Mark each Plenty, Low or Out, add an expiry date and see what's low on Today

Money
• What you spend on animals, feeders and gear and what you sell: in, spent and net for the month, year and all time

Search And Spreadsheets
• Search every animal, entry, note, prey, morph and buyer
• Export your animals, log and money as CSV spreadsheets for Google Sheets or Excel

Reminders And Widget
• An optional daily reminder on days something is due, at the time you pick (never at night)
• A home screen widget with what's due today

Free, With An Optional Corkbark Pro
• Corkbark Free: up to 5 active animals (archived ones don't count)
• Corkbark Pro removes the limit and adds Genetics (ball pythons and leopard geckos), Cloud Backup and Govee sensors: $3.99 a month, or $29.99 a year with a 7-day free trial for new subscribers, or a one-time $69.99 lifetime unlock
• Subscriptions renew until you cancel, anytime in Google Play. If Pro ends, nothing is deleted or locked; adding past 5 active animals asks for Pro

Your Data Stays Yours
• Everything is kept on your phone. No account, no ads, no tracking
• Works offline
• Back up and restore with one file (photos included) you save wherever you like

Made by a keeper with a room full of animals. From One More Tank Studio, the makers of Siphon for fish keepers.
---
(3996 of 4000)

## What's New (1.0, Max 500)

---
The first release of Corkbark: animals, feedings, sheds and weights, a care guide for 1466 species with Compare and Can Share An Enclosure?, prey size and growth for snakes, the freezer, supplies, Today and a home screen widget, Money, search, spreadsheets and backup. Everything stays on your phone.
---
(300 of 500)

## Free And Pro (For Your Own Reference)

| | Corkbark Free | Corkbark Pro |
| --- | --- | --- |
| Active animals | 5 (archived don't count) | Unlimited |
| Every other feature (guide, freezer, Today, widget, reminders, Money, search, CSV, backup) | Yes | Yes |
| Price | Free | $3.99/month · $29.99/year (7-day free trial, new subscribers) · $69.99 lifetime |
| When Pro ends | Nothing deleted or locked; adding past 5 active asks for Pro | |

## Graphics (In This Folder)

Made from the real app by scripts in the repo; re-run after UI changes and look at every image before uploading.
- `icon-512.png` (512×512, the chameleon icon `docs/design/icons/corkbark.svg` = `apps/reptile/icon/corkbark.svg`) and
  `feature-graphic.png` (1024×500): `node scripts/reptile-feature-graphic.js`. Both are 24-bit RGB with no transparency.
- Phone screenshots (1080×1920) in `screenshots/`: `node apps/reptile/scripts/configure.js && node scripts/reptile-store-shots.js`
  (made-up collection like a real keeper's, fixed clock Sun Dec 20 2026, Pro on; no photos, so nothing is cropped).

## Screenshot Captions (Upload In This Order)

1. `1-animals.png`: Every Snake, Lizard And Frog At A Glance
2. `2-animal.png`: Feedings, Sheds And Weights In One Place
3. `3-prey-size.png`: Know When It's Time To Size Up
4. `4-today.png`: Everything Due Today, In One List
5. `5-log.png`: Log A Feeding In A Couple Of Taps
6. `6-care-guide.png`: Compare Any 2 Of 1466 Species (the Care Guide's Compare: Ball Python vs Green Tree Python)
7. `7-freezer.png`: Know How Many Feeders Are Left
8. `8-money.png`: Track What You Spend And Sell

The rest of the Play Console answers (Data safety, content rating, products) are in `play-console.md` in this folder.
