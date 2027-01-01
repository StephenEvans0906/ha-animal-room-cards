# Leaflitter: App Store Kit (iPhone, Version 1.0)

Paste-ready. US only, English (U.S.). Written 2026-12-27 from `apps/isopod/store/listing.md` (the Google Play listing,
checked against the app on `main`) and adapted for the iPhone build: App Store wording, Apple's subscription terms, no
Google Play. The same layout as Siphon's `store/ios/listing.md`. `test/test3522.js` checks every limit below; counts are in
brackets. Paste only the text inside the code blocks or after the bold labels; never paste the notes.

| | |
|---|---|
| Bundle ID (permanent) | `app.onemoretank.isopods` (`apps/isopod/app.config.json`) |
| Widget bundle ID | `app.onemoretank.isopods.widget` |
| App Group | `group.app.onemoretank.isopods` |
| SKU | `leaflitter` |
| Seller / developer name | as on Siphon's account (One More Tank Studio is the brand in the app and on the site) |

## App Information
- **Name (30):** Leaflitter: Isopod Keeper (25)
- **Subtitle (30):** Springtail And Colony Tracker (29)
- **Primary category:** Lifestyle · **Secondary:** Utilities
- **Content rights:** "No, it does not contain, show, or access third-party content"
- **Age rating:** answer **None** / **No** to every question (see Age Rating below). Result should be **4+**.

## Version 1.0
- **Promotional text (170):**
  Every isopod and springtail bin in one place: counts, misting, feeding, splits and sales, plus a guide to 201 species and morphs. No account, no ads.
- **Keywords (100, commas, no spaces; the name and subtitle are already searched, so they aren't repeated):**
  porcellio,armadillidium,cubaris,roly,poly,pillbug,bioactive,culture,bin,breeder,mancae,care,log
- **Support URL:** https://stephenevans0906.github.io/ha-animal-room-cards/leaflitter/help/
- **Marketing URL:** https://stephenevans0906.github.io/ha-animal-room-cards/leaflitter/
- **Privacy Policy URL (App Privacy page):** https://stephenevans0906.github.io/ha-animal-room-cards/isopod/privacy.html
  (it already covers Android and iPhone)
- **Copyright:** 2026 Stephen Evans
- **Version release:** Automatically release this version (after approval)
- **Build:** the paid one (`leaflitter-testflight` with PRO_FOR_ALL "false"). Never a Pro For Everyone build.
- **In-App Purchases and Subscriptions:** add `isopod_pro`, `isopod_pro_yearly`, `isopod_pro_monthly`

### What's New In This Version (1.0)
Apple doesn't show it for a first version; keep it for TestFlight's "What to Test":
```
The first release of Leaflitter on iPhone: colonies and bins, a species guide for 201 species and morphs with Bin Mates and Compare, care schedules, a Today list, reminders and a widget, splits and breeder tools, orders, sales and Money, supplies, photos, CSV export and backup. Everything stays on your iPhone.
```

## Description (4000)

```
Leaflitter keeps your isopod and springtail colonies in one place: every bin, what lives in it, what you did to it and what's due next.

COLONIES, TODAY, LOG, MONEY
• Colonies: a card for each bin, with its count, its care and anything that needs attention, as cards or a compact list
• Today: everything due across your bins in one list, with Done on each line and Log All Due for the lot
• Log: what you did and saw, newest first, with search
• Misted and fed, protein, calcium, counts, mancae, problems and notes in a few taps, with Undo after every save

BINS AND COUNTS
• An exact count, or a range like 20-30 when you can't count them all
• A colony size graph to see each bin grow
• Note when you spot mancae
• Springtail cultures get their own bins
• Photos for each bin, kept on your iPhone

SPECIES GUIDE FOR 201 SPECIES AND MORPHS
• Moisture, temperature, ventilation, substrate, diet, protein and calcium for each species and morph, from Dairy Cow and Rubber Ducky to Zebra and Magic Potion, plus 7 springtail cultures
• Difficulty, breeding speed, adult size, temperament and whether springtails get along
• Bin Mates: which springtail cultures suit each species' bin, and why each species and morph line keeps its own bin
• Compare any two side by side, with every difference and the shared temperatures marked
• Use These Settings: give a colony a species' care targets, seeing each change first, with Undo
• Your Colonies and Recently Viewed at the top of the guide
• Add a species and Leaflitter offers its care card and care targets; change any of it

CARE ON SCHEDULE
• Schedules for misting and feeding, protein, calcium and leaf litter or substrate top-ups
• Mold and mite problems, treatment courses with a day count, and quarantine
• An optional daily reminder on days something is due, at the time you pick
• Maintenance Days: due dates move onto the weekdays you do your care
• A Due Today widget for your Home Screen

BREEDER TOOLS
• Add several numbered bins of one species or line at once
• Split a colony into new bins, or into a bin you already have
• Cull or sell out a bin in one step
• Sales log: every sale and trade, totals, best sellers and top buyers
• Bin labels with a QR code that opens the bin in the app

BUYING AND SELLING
• Online orders: mark them arrived and record any that were dead on arrival
• Purchases and sales, with platform and fees
• Money: in, spent and net for the month and the year, and profit by year
• Supplies with low-stock flags

FREE, WITH AN OPTIONAL LEAFLITTER PRO
• Leaflitter Free keeps up to 5 active colonies (springtail cultures don't count), with the guide, breeder tools, Today, reminders, Money and backups
• Leaflitter Pro adds unlimited colonies, claims and holds on sales, and Shipping Charged and Postage Paid: Monthly ($2.99), Yearly ($19.99, 7-day free trial for new subscribers) or Lifetime ($44.99, one payment)
• Payment is charged to your Apple Account. Subscriptions renew automatically unless canceled at least 24 hours before the end of the current period; manage or cancel in Settings › your name › Subscriptions. If Pro ends, nothing is deleted

YOUR DATA STAYS YOURS
• Everything is kept on your iPhone. No account, no ads, no tracking
• Works offline
• Search your colonies and notes
• Export spreadsheets (CSV) and save a full backup you can restore

Terms of Use: https://www.apple.com/legal/internet-services/itunes/dev/stdeula/
Privacy Policy: https://stephenevans0906.github.io/ha-animal-room-cards/isopod/privacy.html

From One More Tank Studio, the makers of Siphon for fish keepers.
```

(The Terms of Use link is Apple's standard EULA: `site/terms.html` is Siphon's. If a Leaflitter terms page is made, use it
here and in App Store Connect › App Information › License Agreement instead.)

## Age Rating (App Information › Age Rating › Edit)
Every answer is **None** or **No**:
- Violence (cartoon, realistic, graphic), sexual content or nudity, profanity, horror or fear themes: **None**
- Alcohol, tobacco or drug use: **None**
- Mature or suggestive themes: **None**
- Simulated gambling, real gambling, contests: **None** / **No**
- Medical or treatment information: **None** (treatment courses are for the keeper's colonies, as Siphon's treatment log)
- Unrestricted web access: **No** (no in-app web browsing)
- User-generated content shared with others, messaging or chat: **No** (pictures and files leave only through the iPhone's share sheet)
- Parental controls, age assurance: **No** · Advertising: **No**
- Guns or other weapons: **None** · Loot boxes: **No** · Social media: **No** · Health or wellness topics: **No** (care logs for the keeper's animals, not human health)
- In-app purchases: Yes (declared by the products, not the rating)

## App Privacy (App Store Connect › App Privacy)
**Data Not Collected**, the same as Siphon. What the code does (`apps/isopod/src` and the shared files it copies, read 2026-12-27):
- No analytics, crash reporting, advertising or tracking code; no account; no server. The Capacitor plugins are App,
  Browser, Filesystem, Local Notifications, Share and Native Purchases (StoreKit), all on the iPhone.
- Network: the App Store (StoreKit, Apple's own) and one GET of the public `app-versions.json` on GitHub Pages (the
  "update available" check; nothing is sent with it). The owner-only Home Assistant link is not in an iPhone build
  (`ISO_RELEASE=1`, and `scripts/ios.js` removes `www/link.js`; checked by `scripts/roomapp-ios/web.sh`, `testflight.sh`
  and `test/test3521.js`).
- Send Feedback opens an email the person reads and sends themselves (not "collected" by Apple's definition).
- Purchases: handled by Apple; the app only asks StoreKit whether Pro is owned and keeps the answer on the iPhone.
- Tracking: **No**. Privacy Policy URL: as above.

## In-App Purchases And The Subscription Group
Ids must match `apps/isopod/app.config.json` (`products`) exactly; they can't be changed or reused later. Prices are set only
in App Store Connect: the app shows whatever Apple has. The app offers the trial only when StoreKit says the person can have
it, and only if it is a free 7-day offer (`src/isobilling.js`).

| Type | Reference name | Product ID | Duration | Price | Display name |
|---|---|---|---|---|---|
| Non-Consumable | Leaflitter Pro Lifetime | `isopod_pro` | (one payment) | $44.99 | Leaflitter Pro Lifetime |
| Auto-Renewable (group `Leaflitter Pro`, level 1) | Leaflitter Pro Yearly | `isopod_pro_yearly` | 1 Year | $19.99 | Yearly |
| Auto-Renewable (group `Leaflitter Pro`, level 2) | Leaflitter Pro Monthly | `isopod_pro_monthly` | 1 Month | $2.99 | Monthly |

- Subscription group: reference name `Leaflitter Pro`, localization display name `Leaflitter Pro`.
- Introductory offer on Yearly only: **Free**, **1 Week**, all countries, no end date (new subscribers only; Apple applies it once).
- Billing Grace Period: on, 16 days, all renewals, production and sandbox (as Siphon).
- Family Sharing: off (as Siphon).
- Descriptions (55): Lifetime `Unlimited active colonies, one payment` · Yearly `Unlimited active colonies, billed yearly` ·
  Monthly `Unlimited active colonies, billed monthly`.
- Review screenshot for each product: the iPhone Leaflitter Pro sheet (`pro-sheet.png`, see `screenshots.md`).

## App Review Information
- **Sign-in required:** No (uncheck "Sign-in required")
- **Contact:** Stephen Evans, siphon.app.help@gmail.com, your phone number (only Apple sees it)
- **Notes:**

```
No account or sign-in. To try the app quickly, tap Try With Sample Colonies on the first screen: sample colonies with a few months of log (they don't count toward the free limit and can be removed in one tap).
Leaflitter Pro (Monthly, Yearly with a 7-day free trial, or Lifetime) is offered in More > Leaflitter Pro, and appears when adding a 6th active colony. Free keeps up to 5 active colonies (springtail cultures don't count). Pro adds unlimited colonies, Claims and Holds on sales (Money › Sales Log › Claims And Holds, or a line on the Available List), and Shipping Charged and Postage Paid on a sale, nothing else.
Restore Purchase is on the same Leaflitter Pro screen.
Widget: touch and hold the Home Screen > Edit > Add Widget > Leaflitter (Due Today).
All data stays on the device; the app makes no network requests of its own besides the App Store and a public version check.
```

## Before Submitting
Done in commit 0500b934 (Dec 28 2026): an iPhone build says App Store, never Google Play, in every Pro toast, price error and
check error (`src/isobilling.js`, `src/isolayout.js` and `src/isoapp.js`, one shared word list), and the Siphon row on More opens Siphon's App Store page. Tests 3530-3534 check it.
Still to do: check the store build once more for "Google Play" and "Android" in the iPhone's text, and make the screenshots
(`screenshots.md`; App Review needs them, TestFlight doesn't).
