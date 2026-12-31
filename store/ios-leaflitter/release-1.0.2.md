# Leaflitter For iPhone 1.0.2

Written 2026-12-31: the last update before a one to two week pause, so it carries everything merged since 1.0.1 (build
5037, from `ab24e9ea`; live since Dec 31). Covers every user-facing change on `main` since that build; the coverage file
is `docs/launch/notes/leaflitter-ios-1.0.2.json` and `node scripts/notes-check.js leaflitter ios --version 1.0.2` must
say OK before the build is submitted (`scripts/roomapp-ios/submit.js` runs it too, on this exact text). The in-app What's
New card says the same in three lines (`apps/isopod/src/whatsnew.json`).

## What's New (Paste Into App Store Connect)

```
Thanks for using Leaflitter! New in this update:

• Share Leaflitter with a friend from More.
• Forms and the keyboard: a short sheet keeps its place when the keyboard closes, and full-screen forms keep their title and Save clear of the fields.
• With large text, the colony page's tabs stay in view under the top bar.
• Plus smaller fixes.
```

(About 330 characters; App Store Connect allows 4,000.) Nothing Android-only (Press Back Again To Leave and Back twice to
leave are Android only, so they aren't named here), nothing about other apps.

## What Else Is In The Build (Not For What's New)

A shared look tweak for animal photo cards (Corkbark's screens only), the test builds' Home Assistant link helper (left
out of App Store builds), test and CI fixes. Each is listed with its reason in the coverage file.

## Steps To Ship

1. Done: the marketing version is 1.0.2 (`apps/isopod/scripts/ios.js` writes it into the generated project, app and
   widget) and `scripts/roomapp-ios/submit.js` sends 1.0.2 (`VERSIONS.leaflitter`).
2. Re-run `node scripts/notes-check.js leaflitter ios --version 1.0.2`: add any newer commit to the coverage file first.
3. Claude starts `leaflitter-testflight` on Codemagic from `main` (PRO_FOR_ALL "false"); Stephen checks it on TestFlight.
4. Actions → `roomapps-submit` → app leaflitter, version 1.0.2 (the default), screenshots unticked unless new ones are in
   `store/ios-leaflitter/screenshots-v2`, dry run first; then again with dry run unticked. It makes 1.0.2 (released
   automatically after approval), puts the What's New above on it, the newest 5000+ build, and submits.
5. After approval: it releases automatically (no button to press). Then `docs/launch/releases.json`,
   `site/app-versions.json` and the Log.
