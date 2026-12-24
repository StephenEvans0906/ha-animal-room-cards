# Siphon For iPhone 1.0.1

Written 2026-12-24 on branch `claude/launch-ios-101`. Ships only after Apple approves and releases 1.0 (build 5010).
Marketing version 1.0.1 is set in `app/ios/App/App.xcodeproj` (and `app/ios/scripts/project.rb`, which writes it). The build
number stays automatic: 5000 + Codemagic's counter.

## What's New (Paste Into App Store Connect)

```
Thanks for trying Siphon! This update is all fixes and polish:

• Share Tank now says Saltwater or Brackish for reef and brackish tanks.
• Tasks you log from a widget or a notification stay in time order in your log.
• Widgets and buttons read better with VoiceOver.
• Several screens are clearer at large text sizes, and bottom sheets like Log and Sort stay above the keyboard on smaller iPhones.
• Small wording fixes all around.
```

(Under 500 characters; App Store Connect allows 4,000.) If the iPhone screen sweep's fixes (branch
`claude/launch-iphone-sweep`) aren't merged by the time the build is made, drop the second half of the fourth bullet.

## Listing Change (Paste With This Version)

App Store Connect → Siphon → 1.0.1 → Description, section ON YOUR HOME SCREEN. Replace the line

```
• Today, Next Up, Tank and Water Tests widgets
```

with

```
• Due Today, Next Up, Tank and Water Tests widgets
```

The iPhone widget is called "Due Today" (`docs/launch/review-risk.md`, fix 3). The full text is in `store/ios/listing.md`.
Nothing else in the listing changes. Screenshots stay the same.

## What Else Is In The Build (Not For What's New)

- The owner-only Home Assistant sign-in and sync files (`haauth.js`, `sync.js`) are no longer in the iPhone app at all.
  They were already unreachable; App Review guideline 2.3.1 dislikes code a build doesn't use. `app/ios/scripts/strip-ha.js`
  removes them after `npx cap sync ios` (web.sh runs it) and fails the build if any sign-in or sync code is left. The
  iPhone app no longer reads the old sign-in file at start-up either. Undo Last Import works as before. Android is unchanged.
  Checked by test835.
- The subscription wording under Buy now says "Payment is charged to your Apple Account. Cancel at least 24 hours before it
  renews…" (review-risk fix 2).

## Steps To Ship (After 1.0 Is Approved And Released)

1. **Wait for 1.0.** Apple approves 1.0, Stephen taps Release in App Store Connect (manual release), and it shows on the App
   Store. Don't start a 1.0.1 build before that: a new build can't be added to a version that's in review.
2. **Parent merges main.** The parent session merges every helper branch (this one included) into `main`, runs
   `npm run build && npm test`, and pushes once it's green.
3. **Build it.** The parent starts `siphon-testflight` on Codemagic from `main` with `PRO_FOR_ALL` = `false` (the workflow's
   default; never `true` for the App Store). It uploads build 5000 + counter, version 1.0.1, to TestFlight.
4. **Stephen tests on his iPhone** (TestFlight, once the build shows "Ready to Test", about 10–30 minutes after the upload):
   the app opens with his tanks, the Due Today widget shows and logs, a reminder arrives with the app closed, Share Tank on a
   saltwater tank says Saltwater, More → Siphon Pro shows the prices, and More → Backup & Restore → Undo Last Import still
   shows after an import.
5. **Create the version.** App Store Connect → Siphon → iOS App → "+" next to the version list → 1.0.1.
6. **Pick the build** under Build (the one just tested).
7. **Paste What's New** from above, and paste the Due Today line into the Description.
8. **Preview video**, if it's ready: upload it from `store/ios/preview/` to the 6.9" iPhone media (App Previews). Skip this
   if the folder isn't there; it can go in any later version.
9. **Submit for Review.** Keep Manual release. The in-app purchases are already approved with 1.0, so they don't need to be
   added again.
10. After release: tag the commit (`ios-1.0.1`) and note the date in `docs/launch/ios-setup.md`.
