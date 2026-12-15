# Fish Room Android app

Capacitor wrapper that will run the Fish Room card on a phone with two-way sync to Home Assistant.

- `www/`: the app's web content (now a placeholder screen; the card comes in a later step).
- `android/`: the native project. `npx cap sync android` copies `www/` into it.
- Builds run on GitHub (`.github/workflows/apk.yml`): every push to `main` that touches `app/` or `dist/`
  publishes `fish-room.apk` to the `app-latest` release.
- Test builds are signed with `android/app/debug.keystore` (Android's standard debug key, password `android`)
  so each new APK installs over the last. Play Store releases will use a separate private upload key.
- The Capacitor CLI needs Node 24+.
