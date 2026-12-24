# Siphon for iPhone

The same web app as Android (`app/www`, plus the card), in Capacitor's iOS shell, with native Swift where Android has Java.
Stephen has no Mac: everything is built and checked on GitHub's Macs by `.github/workflows/ios.yml`. How it gets to
TestFlight: `docs/launch/ios-setup.md`. Pictures of the app and every widget: `docs/design/ios/`.

## Where things are (`App/`)
- `App/`: the app. `CapacitorView.swift` (the page, safe areas as `--sat` … and Dynamic Type), `SiphonNotifications.swift`
  (Log It, In 2 Hours, Tomorrow, Undo), `SiphonCrash.swift`, `Plugins/SiphonPlugins.swift` (SiphonWidget, SiphonReminders,
  SiphonPhotos, SiphonReview, SiphonProblems: the same names and answers as the Android plugins). `SiphonSeed.swift` is for the
  simulator checks only (Debug builds).
- `Shared/`: in both the app and the widgets. `SiphonStore.swift` (the App Group folder, widget.json, the tap-twice queue),
  `SiphonReminders.swift` (what to book with iOS), `SiphonIntents.swift` (widget taps, the tank picker), `SiphonLook.swift`
  (colors, icons, text that fits), `SiphonWidgetViews.swift` (Today, Next Up, Tank, Water).
- `Widgets/`: the widget extension (timelines and the list of widgets).
- `../scripts/`: the Mac steps, shared by GitHub (`ios.yml`) and Plan B (`codemagic.yaml`).
- `Tests/`, `UITests/`: rules and snapshots; driving the app and the real home screen.
- After adding, renaming or removing a Swift file: `gem install xcodeproj && ruby app/ios/scripts/project.rb`.

## What an iPhone does differently
- `app/www/ios.js` holds every difference on the web side (`window.SiphonIOS`, undefined on Android). An iPhone build is always
  a store build (`build.json` `store: "ios"`): no Home Assistant link by any route, no GitHub update check, never Pro by mistake.
- **Widgets** can't read the app's files, so `SiphonWidget.refresh` copies `widget/widget.json` and the photos to the App Group.
  They don't scroll: rows logged a while ago move to the end, and "+N More" shows where there's room. iOS 16: read-only, first tank.
- **Reminders** are booked ahead (an iPhone runs no code at reminder time) and booked again after every change; at most 60, nearest
  days first, and a day that doesn't fit gets one summary. Undo is on the "Logged ✓" notification: hold it.
- **Backup:** no Cloud Backup plugin; the page says what the iPhone's own iCloud Backup does. Photos live in the page's storage,
  which iOS may leave out of backups, so `ios.js` keeps a file of each one in the app's folder and puts them back when needed.
- **Purchases:** the same plugin and product (`siphon_pro`) with StoreKit 2 (`billing.js`, `ios: true`).
- Swipe from the left edge is Back.
