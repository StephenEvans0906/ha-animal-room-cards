# Siphon For iPhone 1.0.3

Written 2026-12-30. Stephen asked for it the same day, for the Apple Ads results: the ads send people to the App Store
page, and Apple keeps screenshots per version, so the v2 set (`store/ios/screenshots-v2`, `store/ios/screenshots.md`) can
only go on with a new version. iPhone only (the iPad switch stays off).

Built from branch `siphon-ios-1.0.3`: commit `10eecbe9` = the approved 1.0.2 code (`7ea6f9c`, build 5034) with only the
version number raised to 1.0.3 (`app/ios/scripts/project.rb`, the Xcode project, and the two tests that read it). No app
change, so the review risk is the same as 1.0.2's. Every v2 screenshot was made from exactly this app code
(`scripts/store-shots-v2.js` at `f2094ded` reads `app/www`, unchanged since `7ea6f9c`): Quick menus with Water Change %,
Add A Job, Will It Fit with 3,303 species, Money, the share card and Free For 3 Tanks are all in the build. Keep the branch:
`docs/launch/releases.json` points at its commit.

The app changes on `main` after `7ea6f9c` (639f6021 closing a More page goes back to More, 44fcdf21 iPad words and the
two-column Tanks grid, 66c13083 the iPad switch) are not in 1.0.3; they go in the next iPhone version (1.0.4 or later,
so `main`'s MARKETING_VERSION must be raised past 1.0.3 before its next iPhone build). The in-app What's New
(`app/www/whatsnew.json`) is unchanged: nothing new to show.

## What's New (Paste Into App Store Connect)

```
Thanks for using Siphon! This is a small maintenance update. Everything works the same as before, and your tanks, logs and reminders are right where you left them.
```

## Listing Change (Paste With This Version)

None needed for the words. The screenshots change: the siphon-ios-submit workflow with `screenshots` ticked replaces
1.0.3's 6.9" and 6.5" sets with `store/ios/screenshots-v2`.

## Steps To Ship

1. Codemagic `siphon-testflight` from branch `siphon-ios-1.0.3` (PRO_FOR_ALL "false").
2. siphon-ios-submit: version 1.0.3, screenshots on, build = that build, commit 10eecbe9; dry run first, then the real run.
   Releases automatically after approval (as 1.0.2).
3. After release: `site/app-versions.json` siphon ios `latest` 1.0.3, `docs/launch/releases.json`, the Log.
