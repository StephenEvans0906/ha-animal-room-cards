# Leaflitter selling and free limit (leafsell, Dec 30 2026): commits to fold into the next-update coverage files

Stephen approved these on Dec 30 2026 (docs/launch/review-leaflitter.md #4, #6, #8, #9): a waitlist that works, Claims,
Holds and Paid on sales (Pro), the free limit from 3 to 5 colonies, and spreadsheet import. Each line: short sha · app(s) ·
one plain-English user-facing line for the notes. Not yet in any coverage file (leaflitter-play-next.json,
leaflitter-ios-1.0.1.json); the notes helper folds them in.

## Commits

## Store Text To Update

Nothing here was uploaded. Carry these into the next Leaflitter store update (Play Console and App Store Connect), or the
PC handoff. The repo copies are already changed.

### Google Play (apps/isopod/store/listing.md)

- **Full description**, "Free, With An Optional Leaflitter Pro" block, first two bullets, now:
  - `• Leaflitter Free has every feature for up to 5 active colonies, except claims and holds on sales`
  - `• Leaflitter Pro removes the limit and adds claims, holds and paid on sales: $2.99 a month, or $19.99 a year with a 7-day free trial for new subscribers, or a one-time $44.99 lifetime unlock`
- **Phone screenshot 8** (`apps/isopod/store/screenshots-v2/8-free.png`): now "Free For 5 Colonies. No Ads." with "No
  Account Needed. Leaflitter Pro Adds Unlimited Colonies, Claims And Holds." under it.
- **7-inch and 10-inch tablet screenshot 8** (`apps/isopod/store/screenshots-v2/tablet-7/8-free.png`,
  `tablet-10/8-free.png`): the same words.
- Play Console, monetization notes (apps/isopod/store/play-console.md): free tier 5 active colonies; the refund check is
  now "adding a 6th active colony asks for Pro".

### App Store (store/ios-leaflitter/listing.md)

- **Description**, "FREE, WITH AN OPTIONAL LEAFLITTER PRO" block, first two bullets, now:
  - `• Leaflitter Free has every feature for up to 5 active colonies, except claims and holds on sales`
  - `• Leaflitter Pro removes the limit and adds claims, holds and paid on sales: Monthly ($2.99), Yearly ($19.99, 7-day free trial for new subscribers) or Lifetime ($44.99, one payment)`
- **App Review notes**: "appears when adding a 6th active colony. Free covers every feature for up to 5 active colonies,
  except Claims, Holds and Paid on sales; Pro removes the limit and adds those (Money › Sales Log › Claims And Holds, or a
  line on the Available List), nothing else."
- **iPhone screenshot 8**, 6.9" and 6.5" (`store/ios-leaflitter/screenshots-v2/6.9/8-free.png`, `6.5/8-free.png`), and the
  13" iPad set's 8 (`store/ios-leaflitter/screenshots-v2/ipad-13/8-free.png`, for when Leaflitter ships on iPad): the new
  words, as on Play.
- **In-app purchase review screenshot** (`store/ios-leaflitter/pro-sheet.png`) still shows the old Pro sheet ("3 active
  colonies"): retake it from More › Leaflitter Pro on the next App Store build. The three products' descriptions
  ("Unlimited active colonies, …") are still right.

### Site (already changed in the repo; published with the site)

- site/leaflitter (landing page: "Free For 5 Colonies", the pricing block and compare table with a Claims, Holds And Paid
  row; Help: Is Leaflitter Free?; Press Kit: price line and long description), and the 8-free.webp screenshot copy.
