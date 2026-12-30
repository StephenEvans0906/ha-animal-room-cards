# Siphon For iPhone 1.0.2

Written 2026-12-28 on branch `claude/r11-siphon` (Duet R11 finding 9). Ships with Siphon's Google Play beta update (Play
1.0.9), from the same build, once Duet's re-run of R11 says GO (docs/launch/RELEASES.md: Jan 2, 2027 at the earliest).
Marketing version 1.0.2 is set in `app/ios/App/App.xcodeproj` (and `app/ios/scripts/project.rb`, which writes it). The build
number stays automatic: 5000 + Codemagic's counter. The iOS minimum stays 16.0: on iOS 16.0-16.3 (no adoptedStyleSheets)
the shared look's `<style>` is put back after every redraw of the card (apps/shared/appkit.js `mount`, test3601).

## What's New (Paste Into App Store Connect)

Only what is new since 1.0.1 (released 2026-12-27 from `42ce1fd`); Maintenance Days, Away Dates and Top Offs by the inch
were in 1.0.1 and are not repeated. The in-app What's New card says the same in three lines (`app/www/whatsnew.json`).

```
Thanks for using Siphon! New in this update:

• A fresh new look: one tab bar at the bottom, a cleaner header, and the same buttons, lists and sheets on every screen.
• A much bigger species guide: 3,303 fish, shrimp, snails and other animals (up from 747), including hundreds of catfish, plecos, killifish, wild bettas and dwarf cichlids, plus 913 plants (up from 303).
• A few rarely kept species have care based on close relatives. They're clearly marked, so check before you buy.
• Add your own species when something isn't in the guide. It shows up in search like any other.
• Quick menus: tap Water Change, Top Off or Feed and pick the amount. No more scrolling sideways.
• Your own jobs: add any job to a tank, repeating or just once, like cleaning the filter or replacing a bulb. It shows on Today when it's due.
• Tap a reminder to open that tank's page.
• A Log tab with everything you've logged, newest first, one card per day.
• Money shows each month's In, Spent and Net next to last month, with Purchase and Sale right on the page.
• Show your tanks as a list or as big photo cards.
• Each tank's page has its photo, quick actions and status tiles up top, with tabs below.
• Today and every schedule line put what's due first, and say it the same way everywhere.
• Many fixes from two big test rounds: saves that keep what you didn't change, clearer messages, and better VoiceOver.
```

(About 700 characters; App Store Connect allows 4,000.) Before pasting, run `node scripts/since-release.js` and read the App
Store section of `docs/launch/SINCE-RELEASE.md`: if the build is made from a commit that lacks any of these, drop that bullet.

## Listing Change (Paste With This Version)

None needed for the words. The screenshots show the old look: new ones can follow in a later version (they don't block
review). If they are re-made first, upload them to the 6.9" iPhone media.

## Steps To Ship

1. **Wait for GO.** Duet's R11 re-run says GO for Siphon iPhone 1.0.2 (blockers 1 and 2 fixed on this branch).
2. **Parent merges main.** The parent session merges every helper branch into `main`, runs `npm run build && npm test`, and
   pushes once it's green.
3. **Build it.** The parent starts `siphon-testflight` on Codemagic from `main` with `PRO_FOR_ALL` = `false` (the workflow's
   default; never `true` for the App Store). It uploads build 5000 + counter, version 1.0.2, to TestFlight.
4. **Stephen tests on his iPhone** (TestFlight, once the build shows "Ready to Test"): Today with nothing due (All Caught Up,
   no error), the Log tab, Money's month switcher, Tanks as List and as Photo Cards, a tank page, the Due Today widget, and
   More → Siphon Pro shows the prices.
5. **Create the version.** App Store Connect → Siphon → iOS App → "+" next to the version list → 1.0.2.
6. **Pick the build** under Build (the one just tested).
7. **Paste What's New** from above.
8. **Submit for Review.** Releases automatically after approval (Stephen, Dec 29: "Auto"); submitted 2026-12-29 10:06 PM AZ as build 5033, pulled back and resubmitted 10:22 PM AZ as build 5034 with the corrected notes. The in-app purchases are already approved.
9. After release: set `site/app-versions.json` siphon ios `latest` to 1.0.2, record it in `docs/launch/releases.json`, tag
   the commit (`ios-1.0.2`) and note the date in `docs/launch/ios-setup.md`.
