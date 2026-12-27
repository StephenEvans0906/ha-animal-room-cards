# Corkbark (The Reptile Room App) For iPhone

The same web app as Android (`apps/reptile/www`) in Capacitor 9's iOS shell (Swift Package Manager, no CocoaPods), plus a
"Due Today" home screen widget. Nothing here has been built yet: it was written and checked by reading it (`test/test907.js`),
because there's no Mac on the Home Assistant box and Codemagic was out of minutes.

## Where things are (`App/`)
- `App/`: the app. `CapacitorView.swift` (`ReptileViewController`: registers the app's plugins, dark background),
  `ReptileWidgetPlugin.swift` (`window.Capacitor.Plugins.ReptileWidget.update({ data })`, the same as Android's),
  `Reptile.entitlements` (the App Group).
- `Shared/ReptileWidgetStore.swift`: in both targets. Where the app leaves the widget's JSON (the App Group's UserDefaults).
- `ReptileWidget/`: the widget extension (small and medium), its `Info.plist` and entitlements.
- `Reptile.xcconfig`: **made by `../scripts/configure.js`, never committed.** It holds the identity from
  `../app.config.json` (the one place for it):

  | Build setting | Value |
  |---|---|
  | `REPTILE_BUNDLE_ID` | `appId` from app.config.json |
  | `REPTILE_APP_NAME` | `appName` (the name under the icon, and in "Open … To Load") |
  | `REPTILE_APP_GROUP` | `group.$(REPTILE_BUNDLE_ID)` |

  The project uses them: app bundle ID `$(REPTILE_BUNDLE_ID)`, widget bundle ID `$(REPTILE_BUNDLE_ID).widget`, both
  entitlements and both Info.plists `$(REPTILE_APP_GROUP)`. Without the file, Xcode stops with "unable to open
  configuration settings file": run `node scripts/configure.js` first.

## Every build (Mac or Codemagic), from `apps/reptile`
```
npm ci
REPTILE_RELEASE=1 node scripts/configure.js   # writes capacitor.config.json, www/config.js, ios/App/Reptile.xcconfig;
                                              # REPTILE_RELEASE=1 leaves out www/link.js (the owner-only Home Assistant
                                              # link): an iPhone build never has it (docs/launch/roomapps-sync.md)
npx cap sync ios               # copies www into the app, makes CapApp-SPM/symlinks, refreshes Package.swift
```
Then open `ios/App/App.xcodeproj` (there is no .xcworkspace with SPM) and build the `App` scheme. Xcode makes the scheme
on first open; for Codemagic, open it once on a Mac and commit `App.xcodeproj/xcshareddata/xcschemes/App.xcscheme`
(tick "Shared"), or let `xcodebuild -scheme App` use the automatic one.

## Once, on developer.apple.com (Certificates, Identifiers & Profiles)
Use the real values from app.config.json (`appId`); below, `<appId>` stands for it.
1. **App Group**: Identifiers › App Groups › +, ID `group.<appId>`.
2. **App ID for the app**: Identifiers › App IDs › +, explicit, `<appId>`. Capabilities: **App Groups** (select
   `group.<appId>`). Add Push Notifications only if it's ever needed (local reminders don't need it).
3. **App ID for the widget**: `<appId>.widget`, capability **App Groups** with the same `group.<appId>`.
4. **App Store Connect**: My Apps › + New App, bundle ID `<appId>`, name from `appName`. In-app purchases: the
   `products.iosMonthly` / `products.iosYearly` IDs from app.config.json, in one subscription group.

## Signing
- **On a Mac (Xcode):** select the project › each of the two targets (App, ReptileWidget) › Signing & Capabilities ›
  your Team, "Automatically manage signing" on. Check that **App Groups** shows `group.<appId>` ticked in both targets
  (Xcode reads it from the entitlements files; if it shows red, press the refresh button there). Don't type the ID into
  Xcode's General tab: it would write the literal ID into the project and test902/test907 fail. Change it in
  app.config.json instead.
- **On Codemagic:** `corkbark-check` (simulator build and start, no Apple account) and `corkbark-testflight` in
  `codemagic.yaml`, through `scripts/roomapp-ios/` (web.sh, check.sh, testflight.sh, apple.js): Siphon's signing, the same
  Apple key (group `apple`). The archive is unsigned; testflight.sh signs app and widget with `group.<appId>` and Xcode makes
  the App Store profiles while exporting. Do steps 1–3 above first (owner steps: `docs/launch/roomapps-ios-checklist.md`).
- Signing files (`*.p12`, `*.p8`, `*.mobileprovision`) never go in the repo (gitignored here).

## What hasn't been checked (needs a Mac)
- That it compiles: Swift was written for Xcode 16+ / iOS 16 (widget: `containerBackground` on iOS 17, a plain
  background on 16).
- The widget on a real home screen: colors, how many rows fit (small 3, medium 4, "+N More"), and that a tap opens the app.
- That `ReptileWidget.update` reaches the widget (App Group set up on both IDs, same group in both profiles).
- The splash is still Capacitor's default (`App/Assets.xcassets/Splash.imageset`); the app icon comes from `scripts/make-icons.js`.
- iPhone only (`TARGETED_DEVICE_FAMILY = 1`, as Siphon), arm64, `ITSAppUsesNonExemptEncryption` false (test3521).
