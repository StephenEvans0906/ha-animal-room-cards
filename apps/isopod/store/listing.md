# Leaflitter: Google Play Listing

Draft for 1.0. Name: Leaflitter (Stephen, 24 Dec 2026; store title "Leaflitter: Isopod Keeper"). The app is still being built: **check every feature below against the finished build before pasting this into Play Console** (see "Before Upload").

**App name (title, max 30):** Leaflitter: Isopod Keeper (25 characters)
**Developer:** One More Tank Studio
**Package (permanent):** app.onemoretank.isopods (placeholder until Stephen confirms)
**Category:** Lifestyle (recommended: it is a pet keeping app, the same shelf as Siphon; Productivity would put it among to-do and office apps) · **Tags:** pets, isopods, hobby
**Contains ads:** No · **In-app purchases:** No until a product is active (`proOnSale` is false). Then: Pro, optional, through Google Play Billing; proposed like Siphon: $4.99/month, $39.99/year with a 7-day free trial for new customers, or $99.99 lifetime (not decided)
**Contact email:** siphon.app.help@gmail.com
**Privacy policy:** `site/isopod/privacy.html`, published by the Pages workflow at https://stephenevans0906.github.io/ha-animal-room-cards/isopod/privacy.html once merged to main (marked noindex until release; rename it with the app).

## Short Description (Max 80)
Track isopod colonies, misting, feeding, splits and sales. Works offline.

(73 characters)

## Full Description (Max 4000)
Leaflitter keeps your isopod and springtail colonies in one place: every bin, what lives in it, and what you did to it.

Colonies, Today, Money
• Colonies: a bin for each culture, by species, with its count and anything that needs attention
• Today: everything due across your bins, in one list
• Log: what you did and saw, without hunting for the right bin's notes

Bins And Counts
• An exact count, or a range like 20-30 when you can't count them all
• Split a colony into a new bin or an existing one
• Note when you spot mancae
• Springtail cultures get their own bins
• Photos for each bin, to see a colony change over time

Care On Schedule
• Misting and feeding logs
• Schedules for misting, protein, calcium and leaf litter or substrate top-ups
• A home screen widget with what's due
• Mold and mite problems, treatment courses and quarantine countdowns

Buying And Selling
• Online orders: mark them arrived and record any that were dead on arrival
• Purchases and sales, with platform and fees
• Money totals, including profit by year
• Supplies with low-stock flags

Your Data Stays Yours
• Everything is kept on your phone. No account, no ads, no tracking
• Works fully offline
• Search your colonies and notes
• Export spreadsheets (CSV) and make a full backup you can restore

Free, With An Optional Pro
• Free covers up to 3 active colonies
• Pro unlocks unlimited colonies: $4.99/month or $39.99/year, with a 7-day free trial on yearly for new customers, or a one-time $99.99 lifetime unlock
• Subscriptions renew until you cancel, anytime in Google Play. If one ends, nothing is deleted

From One More Tank Studio, the makers of Siphon for aquariums.

## What's New (1.0, Max 500)
The first release of Leaflitter: colonies and bins, care schedules, a Today list and widget, splits, orders, sales and Money totals, supplies, photos, CSV export and backup. Everything stays on your phone.

## Screenshot Captions
1. **Colonies:** Every Colony At A Glance
2. **A Bin Page:** Counts, Care And History For Each Bin
3. **Today:** See What's Due Today
4. **Log:** Misting, Feeding And Notes In A Few Taps
5. **Money:** Sales, Purchases And Profit By Year
6. **Split:** Split A Colony Into A New Bin
7. **Widget:** What's Due, On Your Home Screen

## Data Safety Form (Answers)
To be re-checked against the built app's code, permissions and libraries, as was done for Siphon (`docs/launch/data-safety.md`).
- Does the app collect or share any of the required user data types? **No.** Everything stays on the phone. Exports and backups go only where the user sends them.
- Send Feedback (optional): opens the user's own email app with a draft; nothing is sent unless they send it.
- Pro, once on sale: Google Play's billing system handles payment; data the payment service collects isn't declared.
- Account creation: **My app does not allow users to create an account.** No data deletion URL. Uninstalling removes the app's data from the phone (copies the user exported, or Android's own device backup, are separate).
- Independent security review: leave unticked.

## Content Rating
- Questionnaire category: All Other App Types (utility).
- Violence, sexual content, profanity, controlled substances, gambling: **No**.
- Users interact or share content with other users: **No**. Shares the user's location: **No**.
- Users can purchase digital goods: **No** until Pro is on sale, then **Yes**. (Logging the user's own sales of isopods is record keeping; nothing is bought or sold inside the app.)
- Expected rating: Everyone.

## Before Upload
- [ ] Each feature in the description works in the build (photos, search, orders, supplies, quarantine, widget, backup restore in particular).
- [x] Name: Leaflitter. App ID `app.onemoretank.isopods` kept.
- [ ] Free limit confirmed (3 is the placeholder in `app.config.json`).
- [ ] Price decided. If Pro is not on sale at release, delete the "Free, With An Optional Pro" block.
- [x] Privacy policy written (`site/isopod/privacy.html`); published when main deploys the site.
- [x] Icon (512×512), feature graphic (1024×500) and the seven screenshots made: `apps/isopod/store/` (`make-store.js` makes them again from the real app; run it after a rename).
