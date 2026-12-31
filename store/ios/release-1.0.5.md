# Siphon For iPhone 1.0.5

Written 2026-12-31. Built from `main` (MARKETING_VERSION 1.0.5 in `app/ios/scripts/project.rb` and the Xcode project).
1.0.4 (build 5039, `0fb5573e`) was approved and released on the App Store on Dec 31, so every app change on `main` since
`0fb5573e` is new here. This is the version that turns on iPad (Stephen, Dec 31; `store/ipad.json` siphon is true,
`TARGETED_DEVICE_FAMILY = "1,2"`, docs/launch/ipad.md). The coverage file is `docs/launch/notes/siphon-ios-1.0.5.json`;
`node scripts/notes-check.js siphon ios --version 1.0.5` must say OK (`scripts/ios-submit-siphon.js` runs it too, on this
exact text). The in-app What's New card says the same in three lines (`app/www/whatsnew.json`, an iPhone-only entry: Play
1.0.11 keeps 1.0.4's lines).

## What's New (Paste Into App Store Connect)

```
Thanks for using Siphon! New in this update:

• Now on iPad: Siphon fits the iPad's screen in every orientation, and in Split View and Slide Over. On a wide screen a side bar replaces the tab bar and a tank opens beside your list, and forms open as centred windows.
• Share Siphon in More → Help sends a friend a link to the app.
• Planned tanks line up with Your Tanks and follow your List or Photo Cards choice.
• Long livestock names wrap between words instead of mid-word.
```

(About 520 characters; App Store Connect allows 4,000.) Nothing Android-only (Press Back Again To Leave is Android only),
nothing about other apps.

## Listing Change (Paste With This Version)

None needed for the words. Screenshots: the 13" iPad set (`store/ios/screenshots-v2/ipad-13`, 8 images, 2064x2752) is
required now that the app runs on iPad, and goes up with the 6.9" and 6.5" sets when this is submitted with
`screenshots: true` (`Shots.sizes("siphon")` includes `ipad-13` now that iPad is on). Mac ("Designed for iPad"): Stephen
said turn it off (Dec 31); the PC session does it (docs/launch/handoff-play-batch-dec31.md, part 4). App Review note:
not needed (What's New says what changed); if a reviewer asks, this is the answer:
  > This version adds iPad support. The app adapts to the iPad's width in every orientation and in Split View and Slide
  > Over: wider grids and forms as centred windows. On wide screens a side bar replaces the tab bar, and a tank opens
  > beside the list. No account is needed; all data stays on the device.

## What Else Is In The Build (Not For What's New)

The iPad switch itself, the room apps' changes in shared files (Corkbark and Leaflitter only), Android-only changes
(Press Back Again To Leave), dashboard-only CSS, test and CI fixes. Each app commit is listed with its reason in the
coverage file.

## Steps To Ship

1. Re-run `node scripts/notes-check.js siphon ios --version 1.0.5`: add any newer commit to the coverage file first.
2. Mac availability off: the PC session (handoff-play-batch-dec31.md, part 4).
3. Claude starts `siphon-testflight` on Codemagic from `main` (PRO_FOR_ALL "false").
4. Actions → `siphon-ios-submit` → version 1.0.5, the build number and its commit, **screenshots: true** (so the 13" iPad
   set goes up), dry run first; then the real run. Releases automatically after approval.
5. Look at it once on a real iPad build (TestFlight) if one is at hand: keyboard over sheets, Stage Manager resizing,
   safe areas (docs/launch/ipad.md).
