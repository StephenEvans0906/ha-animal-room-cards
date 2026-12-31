# Corkbark For iPhone 1.0.2

Written 2026-12-31: the last update before a one to two week pause, so it carries everything merged since 1.0.1 (build
5036, from `ab24e9ea`; submitted Dec 30, releases by itself after approval). Covers every user-facing change on `main`
since that build; the coverage file is `docs/launch/notes/corkbark-ios-1.0.2.json` and
`node scripts/notes-check.js corkbark ios --version 1.0.2` must say OK before the build is submitted
(`scripts/roomapp-ios/submit.js` runs it too, on this exact text). The in-app What's New card says the same in three
lines (`apps/reptile/www/whatsnew.json`).

## What's New (Paste Into App Store Connect)

```
Thanks for using Corkbark! New in this update:

• Govee sensors (Pro): live temperature and humidity, and charts that fill in. Add a Govee thermo-hygrometer to an enclosure over Bluetooth (no hub needed) or Govee Cloud, see its reading on the animal page next to your targets, and Log It in one tap. Its readings fill in the Temperature and Humidity charts on Growth.
• No sensor yet? Tap the temperature tile to Add A Govee Sensor.
• Share Corkbark with a friend from More.
• Forms and the keyboard: a short sheet keeps its place when the keyboard closes, and full-screen forms keep their title and Save clear of the fields.
• With large text, the animal page's tabs stay in view under the top bar.
• Popup buttons wrap instead of running off the screen.
• Plus many smaller fixes.
```

(About 800 characters; App Store Connect allows 4,000.) Nothing Android-only (Press Back Again To Leave and Back twice to
leave are Android only, so they aren't named here), nothing about other apps. Govee over Bluetooth asks for Bluetooth
the first time (`NSBluetoothAlwaysUsageDescription` in `apps/reptile/ios/App/App/Info.plist`; the plugin,
`@capacitor-community/bluetooth-le`, goes into the Xcode project through `npx cap sync ios` in `scripts/roomapp-ios/web.sh`).

## What Else Is In The Build (Not For What's New)

The test builds' live readings from Home Assistant sensors (left out of App Store builds with the rest of the Home
Assistant link), the App Store sales summary and purchase notices (server side), test and CI fixes. Each is listed with
its reason in the coverage file.

## Steps To Ship

1. Done: the marketing version is 1.0.2 (`apps/reptile/ios/App/App.xcodeproj`, `MARKETING_VERSION`, app and widget) and
   `scripts/roomapp-ios/submit.js` sends 1.0.2 (`VERSIONS.corkbark`).
2. Wait until 1.0.1 is out of review (App Store Connect takes one version in review at a time; `roomapps-submit` refuses
   while 1.0.1 is waiting or in review).
3. Re-run `node scripts/notes-check.js corkbark ios --version 1.0.2`: add any newer commit to the coverage file first.
4. Claude starts `corkbark-testflight` on Codemagic from `main` (PRO_FOR_ALL "false"); Stephen checks it on TestFlight,
   including Add A Govee Sensor over Bluetooth (the Bluetooth question appears, a nearby sensor is listed).
5. Actions → `roomapps-submit` → app corkbark, version 1.0.2 (the default), screenshots unticked unless new ones are in
   `store/ios-corkbark/screenshots-v2`, dry run first; then again with dry run unticked. It makes 1.0.2 (released
   automatically after approval), puts the What's New above on it, the newest 5000+ build, and submits.
6. After approval: it releases automatically (no button to press). Then `docs/launch/releases.json`,
   `site/app-versions.json` and the Log.
