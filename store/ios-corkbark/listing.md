# Corkbark: App Store Kit (iPhone, Version 1.0)

Paste-ready. US only, English (U.S.). Written 2026-12-27 from `store/reptile/listing.md` (the Google Play listing, checked
against the app on `main`) and adapted for the iPhone build: App Store wording, Apple's subscription terms, no Google Play.
The same layout as Siphon's `store/ios/listing.md`. `test/test3522.js` checks every limit below; counts are in brackets.
Paste only the text inside the code blocks or after the bold labels; never paste the notes.

| | |
|---|---|
| Bundle ID (permanent) | `app.onemoretank.reptiles` (`apps/reptile/app.config.json`) |
| Widget bundle ID | `app.onemoretank.reptiles.widget` |
| App Group | `group.app.onemoretank.reptiles` |
| SKU | `corkbark` |
| Seller / developer name | as on Siphon's account (One More Tank Studio is the brand in the app and on the site) |

## App Information
- **Name (30):** Corkbark: Reptile Keeper (24)
- **Subtitle (30):** Feeding, Shed And Weight Log (28)
- **Primary category:** Lifestyle · **Secondary:** Utilities
- **Content rights:** "No, it does not contain, show, or access third-party content"
- **Age rating:** answer **None** / **No** to every question (see Age Rating below). Result should be **4+**.

## Version 1.0
- **Promotional text (170):**
  Every snake, lizard and frog in one place: feedings, sheds, weights, the freezer and what's due today, plus a care guide for 333 species. No account, no ads.
- **Keywords (100, commas, no spaces; the name and subtitle are already searched, so they aren't repeated):**
  snake,gecko,lizard,python,boa,chameleon,frog,amphibian,tortoise,husbandry,morph,feeder,tracker,care
- **Support URL:** https://stephenevans0906.github.io/ha-animal-room-cards/corkbark/help/
- **Marketing URL:** https://stephenevans0906.github.io/ha-animal-room-cards/corkbark/
- **Privacy Policy URL (App Privacy page):** https://stephenevans0906.github.io/ha-animal-room-cards/reptile-privacy.html
  (it says "a phone app" and names Android's backup only: add the iPhone wording in `privacy-iphone.md` first)
- **Copyright:** 2026 Stephen Evans
- **Version release:** Manually release this version
- **Build:** the paid one (`corkbark-testflight` with PRO_FOR_ALL "false"). Never a Pro For Everyone build.
- **In-App Purchases and Subscriptions:** add `reptile_pro`, `reptile_pro_yearly`, `reptile_pro_monthly`

### What's New In This Version (1.0)
Apple doesn't show it for a first version; keep it for TestFlight's "What to Test":
```
The first release of Corkbark on iPhone: animals, feedings, sheds and weights, a care guide for 333 species with Compare and Can Share An Enclosure?, prey size and growth for snakes, the freezer, supplies, Today and a home screen widget, Money, search, spreadsheets and backup. Everything stays on your iPhone.
```

## Description (4000)

```
Corkbark keeps your whole collection in one place: every snake, lizard, gecko, chameleon and frog, when it last ate, shed and was weighed, and how many feeders are left in the freezer.

ANIMALS, TODAY, LOG, MONEY
• Animals: every animal at a glance, grouped by snakes, lizards, amphibians and more, with its next feeding, latest weight and anything that needs a look
• Today: everything due in one list, from feedings and misting to doses, gear and low supplies, each with a one-tap Done
• Log: every entry, newest first, with filters
• Log a feeding, refusal, weight, shed, care, vet visit, medication, pairing, clutch, reading or note in a couple of taps

CARE GUIDE FOR 333 SPECIES
• Temperatures, basking spot, day and night humidity, UVB, enclosure size, lifespan and diet for 333 commonly kept reptiles and amphibians
• How often to feed hatchlings, juveniles and adults, and prey size for snakes
• Can Share An Enclosure? Whether each species lives alone, in pairs or in groups, and why
• Compare two species side by side, with every difference marked
• Use These Settings: give an animal its species' temperatures, humidity and feeding, seeing each change first

SNAKE KEEPER TOOLS
• Prey size: the last prey as a percentage of body weight, with Time To Size Up or Prey Too Big
• Weight graph in grams and ounces: up, steady or down
• Sheds: how each one came off (complete, in pieces, stuck, eye caps), the usual gap and when the next is likely
• In Blue: pauses feeding reminders while an animal is in shed

FOR EVERY ANIMAL
• Feeding schedules: who is due or overdue, or log-only feeding for animals you don't schedule
• Temperature and humidity targets, with a warning when a reading is off
• Care schedules: misting, fresh water, spot cleans, substrate changes, calcium and vitamins, soaks
• Medication courses: a dose a day on Today until the course ends
• Quarantine: day count, end date and a reminder to service it last
• Gear: heat mats, UVB tubes and bulbs, with a reminder to replace each one
• Details: species, morph, hets, sex, life stage, enclosure and breeder, plus a photo

THE FREEZER
• Count frozen feeders by size, with each size's weight
• Logging a feeding takes the feeder out of the count for you
• About how many weeks each size will last, what each one cost and a warning before you run out

SUPPLIES
• Substrate, calcium, vitamins, feeders and anything else that runs out
• Mark each one Plenty, Low or Out, add an expiry date and see what's low on Today

MONEY
• What you spend on animals, feeders and gear and what you sell: in, spent and net for the month, year and all time

SEARCH AND SPREADSHEETS
• Search every animal, entry, note, prey, morph and buyer
• Export your animals, log and money as CSV spreadsheets for Numbers, Excel or Google Sheets

REMINDERS AND WIDGET
• An optional daily reminder on days something is due, at the time you pick (never at night)
• A Due Today widget for your Home Screen

FREE, WITH AN OPTIONAL CORKBARK PRO
• Corkbark Free has every feature for up to 5 active animals (archived animals don't count)
• Corkbark Pro removes the limit: Monthly ($3.99), Yearly ($29.99, 7-day free trial for new subscribers) or Lifetime ($69.99, one payment)
• Payment is charged to your Apple Account. Subscriptions renew automatically unless canceled at least 24 hours before the end of the current period; manage or cancel in Settings › your name › Subscriptions. If Pro ends, nothing is deleted or locked; adding past 5 active animals asks for Pro

YOUR DATA STAYS YOURS
• Everything is kept on your iPhone. No account, no ads, no tracking
• Works offline
• Back up and restore with one file (photos included) you save wherever you like

Terms of Use: https://www.apple.com/legal/internet-services/itunes/dev/stdeula/
Privacy Policy: https://stephenevans0906.github.io/ha-animal-room-cards/reptile-privacy.html

From One More Tank Studio, the makers of Siphon for fish keepers.
```

(The Terms of Use link is Apple's standard EULA: `site/terms.html` is Siphon's. If a Corkbark terms page is made, use it here
and in App Store Connect › App Information › License Agreement instead.)

## Age Rating (App Information › Age Rating › Edit)
Every answer is **None** or **No**:
- Violence (cartoon, realistic, graphic), sexual content or nudity, profanity, horror or fear themes: **None**
- Alcohol, tobacco or drug use: **None**
- Mature or suggestive themes: **None**
- Simulated gambling, real gambling, contests: **None** / **No**
- Medical or treatment information: **None** (the medication log and vet sheet are for the keeper's animals, as Siphon's treatment log)
- Unrestricted web access: **No** (no in-app web browsing)
- User-generated content shared with others, messaging or chat: **No** (Share pictures leave only through the iPhone's share sheet)
- Parental controls, age assurance: **No** · Advertising: **No**
- In-app purchases: Yes (declared by the products, not the rating)

## App Privacy (App Store Connect › App Privacy)
**Data Not Collected**, the same as Siphon. What the code does (`apps/reptile/www`, read 2026-12-27):
- No analytics, crash reporting, advertising or tracking code; no account; no server. The Capacitor plugins are App,
  Browser, Filesystem, Local Notifications, Share and Native Purchases (StoreKit), all on the iPhone.
- Network: the App Store (StoreKit, Apple's own) and one GET of the public `app-versions.json` on GitHub Pages (the
  "update available" check; nothing is sent with it). The owner-only Home Assistant link is not in an iPhone build
  (`REPTILE_RELEASE=1`, checked by `scripts/roomapp-ios/web.sh`, `testflight.sh` and `test/test3521.js`).
- Send Feedback opens an email the person reads and sends themselves (not "collected" by Apple's definition).
- Purchases: handled by Apple; the app only asks StoreKit whether Pro is owned and keeps the answer on the iPhone.
- Tracking: **No**. Privacy Policy URL: as above.

## In-App Purchases And The Subscription Group
Ids must match `apps/reptile/app.config.json` (`products`) exactly; they can't be changed or reused later. Prices are set
only in App Store Connect: the app shows whatever Apple has. The app offers the trial only when StoreKit says the person can
have it, and only if it is a free 7-day offer (`www/rbilling.js`).

| Type | Reference name | Product ID | Duration | Price | Display name |
|---|---|---|---|---|---|
| Non-Consumable | Corkbark Pro Lifetime | `reptile_pro` | (one payment) | $69.99 | Corkbark Pro Lifetime |
| Auto-Renewable (group `Corkbark Pro`, level 1) | Corkbark Pro Yearly | `reptile_pro_yearly` | 1 Year | $29.99 | Yearly |
| Auto-Renewable (group `Corkbark Pro`, level 2) | Corkbark Pro Monthly | `reptile_pro_monthly` | 1 Month | $3.99 | Monthly |

- Subscription group: reference name `Corkbark Pro`, localization display name `Corkbark Pro`.
- Introductory offer on Yearly only: **Free**, **1 Week**, all countries, no end date (new subscribers only; Apple applies it once).
- Billing Grace Period: on, 16 days, all renewals, production and sandbox (as Siphon).
- Family Sharing: off (as Siphon).
- Descriptions (55): Lifetime `Unlimited active animals, one payment` · Yearly `Unlimited active animals, billed yearly` ·
  Monthly `Unlimited active animals, billed monthly`.
- Review screenshot for each product: the iPhone Corkbark Pro sheet (`pro-sheet.png`, see `screenshots.md`).

## App Review Information
- **Sign-in required:** No (uncheck "Sign-in required")
- **Contact:** Stephen Evans, siphon.app.help@gmail.com, your phone number (only Apple sees it)
- **Notes:**

```
No account or sign-in. To try the app quickly, tap Try With Sample Animals on the first screen: sample animals with a few months of feedings, sheds and weights (they don't count toward the free limit and can be removed in one tap).
Corkbark Pro (Monthly, Yearly with a 7-day free trial, or Lifetime) is offered in More > Corkbark Pro, and appears when adding a 6th active animal. Free covers every feature for up to 5 active animals; Pro removes the limit and adds nothing else.
Restore Purchase is on the same Corkbark Pro screen.
Widget: touch and hold the Home Screen > Edit > Add Widget > Corkbark (Due Today).
All data stays on the device; the app makes no network requests of its own besides the App Store and a public version check.
```

## Before Submitting (Fixes Still To Make In The App, Not In This Kit)
App Review turns down an iPhone app that names another platform. Siphon's iPhone build swaps these words in `app/www/ios.js`;
Corkbark has no such step yet, so these show "Google Play" on an iPhone (UI files, left for a separate job):
- `www/rbilling.js`: Purchase Pending, Couldn't Reach Google Play, "isn't listed in Google Play yet", Couldn't Buy … Google Play
  Didn't Confirm, Google Play Billing Isn't Available (the Pro sheet already says The App Store). A reviewer sees the "isn't
  listed" one if the products aren't approved together with the app.
- `www/rapp.js` More › The Studio's Other Apps: Siphon opens its Google Play page with "Opening Siphon On Google Play…"; on an
  iPhone it should open Siphon's App Store page (`https://apps.apple.com/app/id6851736963`) and say App Store.
Then check the store build once more for "Google Play" and "Android" in the iPhone's text.
