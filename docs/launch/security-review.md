# Siphon Security And Privacy Review (2026-12-24)

Branch `claude/launch-security`, from `claude/launch-integrate` at `10e0ace`. Tests test860–test861.

Inspected: the Play bundle `siphon.aab` (play-latest, Play build 8, `e2ac8b8`), the test APK `fish-room.apk`
(app-latest, build 187, `181d061`), both unzipped (web assets, merged manifest), plus the sources in `app/`, `cards/`,
`app/ios`, `docs/launch/data-safety.md` and `site/privacy.html`.

**Bottom line:** I found no secrets in either build. I found nothing critical or high. I fixed two medium-low issues and one
low issue, each with a test. Data Safety (**No**) and the privacy page still match what the app does.

## Findings, By Severity

### Medium-Low (Fixed): The Owner Taps Could Beat `build.json`
- **Cause:** `playBuild` started `false` on Android and turned true only once `fetch("build.json")` answered. Seven taps on the
  build line before that answer opened the hidden Home Assistant link in a Play build. The same happened if the read
  failed.
- **Real-world risk:** small, because the read is local and fast. But the gate's safety rested on timing.
- **Fix (`app/www/app.js`):** `buildRead` is set when the read ends, whether it succeeds or fails. Taps before then count
  for nothing: `if ((playBuild || !buildRead) && !owner) return;`. A failed read still counts as a test build, as before.
  The test rigs rely on that, and a Play build always ships `build.json`. (test860)
- **Password:** I confirmed that no owner password exists anywhere, in any form. That covers the web bundle, the Java and
  Swift code and the docs; there is no hash either. The gate is 7 taps in test builds only, then the owner's own Home
  Assistant login. The sign-in callback ignores links while the link is hidden, and it checks `state`.

### Low (Fixed): The Exported Widget Tank Picker Took Any Widget Id
- `WidgetConfigActivity` is exported, because the launcher starts it. Any app could start it with a made-up widget id and
  save a tank choice for it.
- The only effect was harmless junk in prefs.
- **Fix:** it now finishes unless the id belongs to one of Siphon's own widget providers (same package). (test860)

### Low (Fixed, Hardening): The Emoji Re-Draw Re-Parsed Serialised Markup
- `cards/applayout.js` `iconize()` (run by a MutationObserver inside popups) rebuilds `innerHTML` from `outerHTML`.
- Older Android WebViews write `<` and `>` raw inside attribute values. A name from a shared backup that sits in an
  attribute could then turn into live markup when the string is re-parsed.
- **Fix:** `iconize` leaves any element alone if its markup has `<` or `>` inside a quoted attribute. (test861)
- I didn't reproduce this on a device; it's theoretical.
- A separate sweep found no direct XSS. `esc()` escapes `& < > " '`, every attribute checked is quoted, photo `src` is
  limited to base64 `data:image/*`, and no `href` or `src` is built from stored data.

### Low (Not Changed): No Content-Security-Policy
- `app/www/index.html` has no CSP.
- A strict one would need the inline `<script>` moved out, plus checks against Capacitor's injected bridge, blob and data
  photo URLs and the Share Tank canvas.
- That is too risky the day before launch with iOS 1.0 in review. Suggested for 1.1: a `default-src 'self'` policy with
  `img-src 'self' data: blob:` and `connect-src 'self'`. CapacitorHttp calls are native, so CSP doesn't cover them.

### Low (Not Changed): Android's Public Debug Keystore Is In The Repo
- `app/android/app/debug.keystore` uses the standard public password. It signs test APKs only (`app.siphon.tanks.test`).
- Anyone could sign an APK that installs over a sideloaded test build. Play builds use the private upload key from CI
  secrets, and Play App Signing re-signs them.
- No action is needed before launch. If test APKs ever go to strangers, move this key to a CI secret.

### Info (Not Changed): The Home Assistant Code Still Ships In The Play Bundle
- `haauth.js` and `sync.js` are in `siphon.aab`, but nothing can reach them (see above).
- Leaving them out of Play builds, as iOS already does, would be cleaner. That belongs with the iOS 1.0.1 helper's work,
  so I didn't do it here.

### Info: The Widget Row PendingIntent Is `FLAG_MUTABLE`
- `SiphonWidget.java:205` needs `FLAG_MUTABLE` for collection fill-ins.
- The intent is explicit (`WidgetTapActivity`), so a fill-in can't redirect it, and the activity only reads keys it finds
  in its own `widget.json`. This is fine.

## Checked And Fine
- **Secrets in the shipped web assets:** none (GitHub, Google, AWS, Slack and OpenAI key patterns, JWTs, private keys,
  private IPs). Only public URLs appear: the GitHub Pages site, the GitHub release API (test builds only), the
  raw.githubusercontent client_id page and Play links. `xxxx.ui.nabu.casa` appears only as a placeholder. There are no
  source maps. test861 now guards this on every run.
- **AAB manifest:** not debuggable; no cleartext or network security config; `allowBackup` with extraction rules that
  exclude `ha-auth*.json`, `sync-state.json`, `recount-owed.json`, `problems/` and the folder-backup staging.
- **Permissions:** INTERNET, POST_NOTIFICATIONS, RECEIVE_BOOT_COMPLETED, BILLING, WAKE_LOCK, ACCESS_NETWORK_STATE.
  `SCHEDULE_EXACT_ALARM` and `FOREGROUND_SERVICE` are removed. There are no storage, camera or location permissions.
- **Exported components:**
  - `MainActivity` (launcher and the `auth-callback` deep link, ignored unless owner)
  - `WidgetConfigActivity` (now validated)
  - `WidgetClock` (only redraws widgets)
  - `ReminderBootReceiver` (acts only on protected system broadcasts)
  - Library ones that are permission-guarded: WorkManager's `SystemJobService` (BIND_JOB_SERVICE), and the diagnostics
    and profile-install receivers (DUMP)
- **FileProvider:** not exported; shares the cache only.
- **WebView:** `allowMixedContent: false`. Debugging is left at Capacitor's default, so it's on only in debuggable (test)
  builds. The test APK is a debug build on purpose; the Play bundle is not.
- **iOS:**
  - No ATS exceptions and no `CFBundleURLTypes`.
  - Widget URLs use a private scheme, which `Goto(url:)` validates (only today, pro, or tank with an id).
  - Entitlements are the app group `group.app.siphon.tanks` only.
  - Usage strings exist for camera and photo-add only, matching the features.
  - `ITSAppUsesNonExemptEncryption` is false, which is right (HTTPS only).
- **Data Safety (`docs/launch/data-safety.md`) and `site/privacy.html` match the code:**
  - Feedback and Report A Problem are `mailto:` or share drafts the person sends. Their contents match the privacy text,
    and the problem log is scrubbed.
  - Cloud Backup goes through the system file picker, with no network code of Siphon's own.
  - Billing goes through Google Play or the App Store only.
  - The GitHub update check doesn't run in Play builds.
  - The only network code is billing, the test-build update check and the owner-only Home Assistant sync.
  - The answer stays **No**.

## Nothing For Stephen To Rotate
I found no secret in any build or tracked file.
