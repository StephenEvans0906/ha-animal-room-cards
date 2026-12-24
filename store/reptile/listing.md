# Corkbark: Google Play listing

Name: **Corkbark** (Stephen, 24 Dec 2026; was the working name "Corkbark", which stays the name of the Home
Assistant dashboard card). Items marked **TBD** are still open. Checked against the app (`apps/reptile/www`) on
24 Dec 2026: every feature line below is in the app.

**App name (title, max 30):** Corkbark: Reptile Keeper (24)
**Package (permanent):** `app.onemoretank.reptiles` (from `apps/reptile/app.config.json`; it can never change after the first upload)
**Category:** Lifestyle · **Tags:** reptiles, pets, snakes
**Developer:** One More Tank Studio
**Contains ads:** No · **In-app purchases:** Yes: Corkbark Pro, optional, through Google Play Billing
(`reptile_pro_sub` with monthly and yearly base plans, `reptile_pro` one-time Lifetime; ids from `apps/reptile/www/rbilling.js`).
Prices (Stephen, 24 Dec 2026): $3.99/month, $29.99/year with a 7-day free trial for new customers, $69.99 Lifetime.
**Contact email:** siphon.app.help@gmail.com
**Countries:** United States only · **Language:** English (United States)

**Privacy policy:** https://stephenevans0906.github.io/ha-animal-room-cards/reptile-privacy.html
(`site/reptile-privacy.html`; live once it is on `main` and the Pages workflow has run)

## Short Description (Max 80)
Feedings, sheds, weights and frozen feeders for every snake, gecko and lizard.

## Full Description (Max 4000)
Corkbark keeps your whole collection in one place: every snake, gecko, chameleon and lizard, when it last ate, shed
and was weighed, and how many feeders are left in the freezer.

Animals, Today, Log, Money
• Animals: every animal at a glance, with its next feeding, latest weight and any warning
• Today: everything due across your collection in one list, from feedings and misting to doses, gear and low supplies, each with a one-tap Done
• Log: every entry, newest first, with filters for feeds, sheds, weights, care, health, breeding and the freezer
• Log from anywhere: fed, refused, weight, shed, in blue, care, vet, medication, pairing, clutch or a note in a couple of taps
• Undo after every save, and Edit on any log entry

For Every Animal
• Feeding Schedules: how often each animal eats, who is due or overdue, and a retry date after a refusal
• Pick a feeding day of the week if you feed on one day
• Sheds: log each shed and how it came off, see the usual gap between sheds and when the next one is likely
• In Blue: pause feeding reminders while an animal is in shed
• Weights: grams with ounces beside them, and a weight graph so you spot a drop early
• Care Schedules: misting, fresh water, spot cleans, substrate changes, calcium and vitamins, soaks
• Medication Courses: a dose a day on Today until the course ends
• Quarantine: day count and end date for new arrivals
• Gear: heat mats, UVB tubes and bulbs, with a reminder to replace each one every so many days
• Details: species, morph, hets, sex, enclosure, breeder and date acquired, plus a photo
• Archive an animal that's sold or rehomed: its history stays

The Freezer
• Count your frozen feeders by size (small rats, fuzzy mice, adults and more)
• Logging a feeding takes the feeder out of the count for you
• About how many weeks each size will last, what each one cost, and a warning before you run out

Supplies
• Substrate, calcium, vitamins, feeder insects and anything else that runs out
• Mark each one Plenty, Low or Out, add an expiry date, and see what's low on Today

Money
• What you spent on animals, feeders and gear, and what you sold, with in, spent and net for the month, the year and all time

Search And Spreadsheets
• Search every animal, log entry, note, prey, morph and buyer
• Export your animals, log and money as CSV spreadsheets for Google Sheets or Excel

Reminders And Widget
• An optional daily reminder on days something is due, at the time you pick (never at night)
• A home screen widget with what's due today

Free, With An Optional Corkbark Pro
• Corkbark Free has every feature for up to 5 active animals (archived animals don't count)
• Corkbark Pro is optional and removes the limit: $3.99/month or $29.99/year, with a 7-day free trial on yearly for new customers, or a one-time $69.99 lifetime unlock
• If Pro ends, nothing is deleted or locked: you just can't add animals past 5 active until you upgrade again

Your Data Stays Yours
• Everything is kept on your phone. No account, no ads, no tracking
• Works offline, in the reptile room or anywhere else
• Back up and restore with one file (photos included) you save wherever you like

Made by a keeper with a room full of animals, for anyone with more than one enclosure. From One More Tank Studio, the
makers of Siphon for fish keepers.

## Graphics
Made by scripts in the repo; re-run after UI changes and look at every image.
- `icon-512.png` (512×512): **PLACEHOLDER** gecko mark (accent on dark). Replace with the real app icon before launch,
  and keep it in step with the launcher icon in `apps/reptile/android`. `node scripts/reptile-feature-graphic.js`
- `feature-graphic.png` (1024×500): same script (`scripts/reptile-feature-graphic.html`; shows the app name)
- Phone screenshots (1080×1920) in `store/reptile/screenshots/`: `node scripts/reptile-store-shots.js` (made-up
  animals, fixed clock Sun Dec 20 2026, no photos: animals show the app's placeholder emoji)

## Screenshot Captions
1. `1-animals.png`: Every Snake, Gecko And Lizard At A Glance
2. `2-animal.png`: Feedings, Sheds And Weights In One Place
3. `3-today.png`: Everything Due Today, In One List
4. `4-log.png`: Log A Feeding In A Couple Of Taps
5. `5-freezer.png`: Know How Many Feeders Are Left
6. `6-money.png`: Track What You Spend And Sell
7. `7-supplies.png`: Know When Supplies Run Low

(No widget screenshot yet: it needs the emulator, like Siphon's `3-widget.png`.)

## Data Safety Form (Answers)
Re-derive from the code before submitting, the way Siphon's were (`docs/launch/data-safety.md`). As of 24 Dec 2026 the
app's only network use is Google Play Billing; it has no analytics, crash reporting or ad SDKs.
- Does the app collect or share any of the required user data types? **No.** Everything stays on the phone. Backup and
  CSV files go only where the user saves or sends them; the app sends nothing to the developer or anyone else.
- No ads, no analytics, no crash reporting SDKs, no advertising ID, no location.
- Send Feedback opens the user's own email app; nothing is sent unless they send it (user-initiated, not collection).
- Corkbark Pro: Google Play's billing system handles the payment; data the payment service collects isn't declared.
  Fallback only if Google asks: Financial info → Purchase history, collected, not shared, required, App functionality.
- Account creation: **My app does not allow users to create an account.**
- Encryption in transit and deletion questions disappear after answering No. Deletion: uninstalling deletes all data.
- Photos: picked with the system picker and kept in the app's own storage (no photo permission needed).
- Notifications: the daily reminder is a local notification (Android 13+ asks for notification permission when it's turned on).

## Content Rating
Questionnaire category: All Other App Types (utility). Email: siphon.app.help@gmail.com.
- Violence, fear, sexuality, nudity, crude humor, language, drugs, alcohol, tobacco, gambling or simulated gambling:
  **No** to every one. (Feeding logs name feeder mice and rats as text only; there are no images of feeding.)
- Do users interact or exchange content with other users? **No.** Exports and backups go to an app the user picks;
  there is no in-app sharing, feed or messaging.
- Does the app share the user's location? **No.** It never reads location.
- Can users purchase digital goods? **Yes** (Corkbark Pro, through Google Play). Randomized items or loot boxes: **No**.
- Unrestricted internet access (a web browser)? **No.**
- Expected result: **Everyone** / ESRB Everyone / PEGI 3, with the "In-App Purchases" note.

## Other App Content Answers
- App access: all functionality is available without special access (no sign-in).
- Ads: No. Advertising ID: No.
- Target audience: 13-15, 16-17 and 18 and over (as Siphon); not appealing to children.
- Financial features: none (the Money tab only logs the user's own purchases and sales).
- Health: No. Government: No. News: No.
