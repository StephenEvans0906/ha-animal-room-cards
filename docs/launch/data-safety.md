# Siphon: Data Safety Form (Re-Derived From The Code)

Checked against `main` at `044be2d` (2026-12-23, includes Cloud Backup, the new widgets, Share Tank, the guided first tank,
spreadsheet import, the species guide, reminders with Log It, and calculators), the Play build (`build.json` stamped `store: "play"` by
`.github/workflows/play.yml`). Google's rules were checked 2026-12-23 (see "Sources" at the end; `support.google.com`
couldn't be opened from here, so the help-page wording is from Google search excerpts and `developer.android.com`).

**Bottom line: the answers don't change.** "Does your app collect or share any of the required user data types?" stays
**No**. One thing is new and worth knowing (the Play Billing Library's own logging, section 3); the reasoning for keeping
No is written down there, with the fallback answer if Google pushes back.

## 1. The Form, Question By Question

| # | Play Console question | Answer | Same as `store/listing.md`? |
|---|---|---|---|
| 1 | Does your app collect or share any of the required user data types? | **No** | Same |
| 2 | Is all of the user data collected by your app encrypted in transit? | Not shown once you answer No to 1. If it is shown: **Yes** (the only network traffic is Google Play Billing, over Google's own TLS) | Same (listing said "not applicable") |
| 3 | Do you provide a way for users to request that their data is deleted? | Not shown once you answer No to 1. If shown: **No account exists**; uninstalling deletes everything; in-app "Replace Everything" / delete tank clears data | Same |
| 4 | Account creation | **My app does not allow users to create an account** | New line, same meaning |
| 5 | Independent security review | Leave unticked | Same |
| 6 | Data deletion URL | Not needed (no account, nothing collected) | Same |

Google's definitions used (Data safety help page): *collect* = data sent off the device by the app; data processed only on
the device needn't be disclosed; *share* = data transferred to a third party, except when the user initiates a specific
transfer they expect (for example sharing a document with another person). Payment data the payment service (Google Play's
billing system) collects needn't be declared.

## 2. Every Feature, What Leaves The Phone, And The Evidence

| Feature | What leaves the phone | Collected / shared? | Code evidence |
|---|---|---|---|
| Tanks, log, livestock, money, supplies | Nothing. Kept in the app's private storage (`fishroom/*.json` via `@capacitor/filesystem`, `store.js`) | No | `app/www/store.js`; no `fetch`/XHR in `app/www/*.js` except the local `build.json` (`app.js:523`) |
| Photos | Nothing. Kept in IndexedDB `siphon-photos` on the phone; added with the system picker (`<input type=file accept=image/*>`), so no media permission | No | `cards/shared.js:2146`, `cards/animal-room-cards.js:2662` |
| Export / Full Backup / CSV / Share Automatic Backup | Only where the user sends it, through Android's share sheet (file written to the app cache, shared with `@capacitor/share`) | No (user-initiated transfer) | `app/www/app.js:286-290`, `app.js:1474` |
| Share Tank (picture of a tank) | Drawn on the phone; leaves only when the user taps Share (share sheet) or Save To Photos (`MediaStore` Pictures/Siphon, on the phone; Android 10+ needs no permission, older phones are told to use Share) | No (user-initiated) | `cards/share-card.js`, `SiphonPhotosPlugin.java:19-44`, `app.js` `window.ARC.sharePng` |
| Import From A Spreadsheet Or App | Reads a CSV / TSV / xlsx file the user picks (`<input type=file id=sheetfile>`) and parses it on the phone; nothing is sent | No | `app/www/importer.js` (no network calls), `app/www/index.html:265` |
| Species guide (289 species) | Nothing. The data is bundled in the app (`species-data.js`) and matched on the phone | No | `app/www/species-data.js`, `app/www/species.js` (no network calls) |
| Guided first tank, sample tank | Nothing. On the phone; the sample tank is kept out of Cloud Backup and the widgets | No | `cards/animal-room-cards.js` `_welcomeHtml`, `drivebackup.js` |
| Calculators (water change, dosing, medication, volume, units) | Nothing. Worked out on the phone | No | `cards/calculators.js` (no network calls) |
| Restore / Import a backup | Reads a file the user picks (`<input type=file accept=application/json>`); nothing is sent | No | `app/www/index.html:151`, `app.js:448-470` |
| Weekly automatic backup | Written to the app's own storage (`auto-backup.json`); leaves only if the user taps Share | No | `app.js:1396-1440` |
| Phone Reminders (Pro), with Log It / In 2 Hours / Tomorrow / Open on each notification | Nothing. Notifications are scheduled on the phone by `AlarmManager` (exact only if Android already allows it; Siphon doesn't ask for the exact-alarm permission) and the buttons write to the app's own storage | No | `SiphonReminders.java:114-150`, `ReminderReceiver`, `ReminderBootReceiver` in `AndroidManifest.xml`; `app.js` |
| Home screen widgets (Due Today, Next Up, Tank, Water Tests) | Nothing. The app writes `widget/widget.json` in its own storage; the widgets read it | No | `app.js` (`widget.json` v2), `SiphonWidget.java`, `SiphonNextUpWidget`, `SiphonTankWidget`, `SiphonWaterWidget` |
| Cloud Backup (Pro): nightly and after changes, to Google Drive or a folder | Only to the one file or folder the user picks in Android's own picker (Storage Access Framework: `ACTION_CREATE_DOCUMENT` / `ACTION_OPEN_DOCUMENT` / `ACTION_OPEN_DOCUMENT_TREE`, with a persisted URI permission). No Google sign-in, no Drive API, no network code of Siphon's own; if the place is Google Drive, Drive's app uploads it to the user's own account | No. The user chooses the destination and the developer never receives it; Google's help says an app that lets users save to their own cloud storage and never itself collects the data needn't declare it | `SiphonBackupPlugin.java:38,65`, `SiphonBackupCore.java:43-49,425-447`, `app/www/drivebackup.js`; staged copy and folder permission excluded from Android backup (`data_extraction_rules.xml`) |
| Copy text | Clipboard on the phone | No | `app.js:528` |
| Send Feedback | Opens the user's own email app (`mailto:`) with a draft the user can read and edit; nothing is sent unless they send it | No (user-initiated) | `app.js:752-770` |
| Privacy Policy button | Opens the website in a browser tab; no data in the URL | No | `app.js:772-776` |
| Siphon Pro (Play Billing) | The Billing Library asks Google Play on the phone which products the account owns, and buys through Play's own screen. Siphon sends nothing of its own; the yes/no is cached in `localStorage` | No (payment-service exemption; see section 3) | `app/www/billing.js:1-10`, `app.js:56-60` |
| Play review card (In-App Review, Play builds only) and Settings → About "Rate Siphon On Google Play" | Nothing from Siphon. `com.google.android.play:review:2.0.2` asks the Play Store app on the phone to show its own review card; a review the user writes goes from Play's card to Google Play, never to the developer, and Siphon isn't told whether it showed. The trigger counters (open days, asks) stay in `localStorage` (`siphon/review`). The About row opens the Play listing (`market://`, else the https page; no data in the URL) | No (Google Play is the service; the developer receives nothing). Adds no permission | `SiphonReviewPlugin.java`, `app.js` "Play review" block |
| GitHub update check | **Not in Play builds**: `checkUpdate()` returns at once when `playBuild` is true | n/a | `app.js:788` |
| Home Assistant sign-in and sync | **Not reachable in Play builds** (section 4). In test builds it sends tank data only to the user's own server | n/a for Play | `app.js:1150-1175`, `app.js:1088` |
| Android Auto Backup (`allowBackup="true"`) | Android, not Siphon, may back up the app's files to the user's own Google account (end-to-end encrypted on Android 9+). Sign-in and sync files are excluded | No (done by the OS for the user, not collected by the developer). Already explained on the privacy page | `AndroidManifest.xml`, `res/xml/data_extraction_rules.xml`, `res/xml/backup_rules.xml` |

### Features Other Chats Were Building

All shipped by the time this was finished and are in the table above. Re-check (checklist C1) only if a new plugin,
native file or permission lands before the bundle is built.

## 3. The One Grey Area: Play Billing Library Logging

The merged manifest contains Google's `com.google.android.datatransport` services, pulled in by
`com.android.billingclient:billing:9.1.0` (from `@capgo/native-purchases@9.0.1`). That is Google's own logging for the
Billing Library: it sends billing diagnostics to Google, not to us, and Siphon can't read or change it.

- Google's payment-service text: "If your app uses a payment service such as … Google Play's billing system … you don't need
  to declare collection of the data that the payment service collects." This is Google's billing system collecting for
  itself, so **No** stays.
- Siphon itself never sends purchase data anywhere: no server, no account (`billing.js` header).
- **Fallback, only if Play review or the form asks:** Financial info → **Purchase history**: Collected (not shared),
  processed ephemerally: No, Required, purpose **App functionality**. Nothing else.
- Decision recorded in `docs/playbook/DECISIONS.md` (2026-12-23).

## 4. The Hidden Owner Sync Is Off In Play Builds

How it is kept off, and how to check it:

1. `play.yml` stamps `www/build.json` with `"store": "play"`; `app.js:523` sets `playBuild = b.store === "play"`.
2. The only way to show the Home Assistant link is 7 taps on the build line, and that handler starts with
   `if (playBuild && !owner) return;` (`app.js:1165`). A fresh Play install has `owner = false` (`owner.json` doesn't
   exist), so the taps do nothing.
3. The sign-in callback ignores links while the link is hidden: `if (!owner) return;` (`app.js:1088`), so an
   `app.siphon.tanks://auth-callback` link from outside does nothing.
4. Sync only runs with `canSignIn && owner` (`app.js:1182`) and a saved sign-in.
5. Test builds are a different app (`app.siphon.tanks.test`, `applicationIdSuffix ".test"` in `app/android/app/build.gradle`),
   so their `owner.json` can never reach a Play install, even through Android backup.

Only exception: a phone that was linked **before** a Play build replaced it keeps its link (`app.js:1277`). That's only
Stephen's phone, and only if he ever installs a Play build over a linked one with the same package; no tester or customer
can get there.

**Test to run before each Play release** (checklist step C2): install the Play build from the closed-test track, open
Backup & Phone Data, tap the build line 10 times quickly. Nothing should appear (no "Home Assistant Link Shown" toast, no
Home Assistant card).

## 5. Every Android Permission In The Merged Manifest

Read from the CI-built APK (`app-latest`, test build 136 from `c15e2b0`, the current `main`; the Play bundle uses the same
manifest with package `app.siphon.tanks`). Target SDK 37, min SDK 26.

| Permission | Comes from | Why Siphon needs it | Keep? |
|---|---|---|---|
| `INTERNET` | Capacitor / app manifest | Google Play Billing talks to Play; the privacy link; test builds' sync | Keep (needed for billing) |
| `ACCESS_NETWORK_STATE` | Play Billing Library / datatransport | Billing and Google's logging check the connection before sending | Keep (comes with billing; normal permission, no prompt) |
| `com.android.vending.BILLING` | App manifest and Billing Library | Siphon Pro purchase | Keep |
| `POST_NOTIFICATIONS` | App manifest and local-notifications plugin | Phone Reminders (asked only when the user turns them on) | Keep |
| `RECEIVE_BOOT_COMPLETED` | App manifest (`ReminderBootReceiver`), `@capacitor/local-notifications`, WorkManager | Puts scheduled reminders and the nightly Cloud Backup job back after the phone restarts | Keep |
| `WAKE_LOCK` | `@capacitor/local-notifications`, WorkManager | Lets a reminder or the nightly backup run while the phone sleeps | Keep |
| `FOREGROUND_SERVICE` | WorkManager 2.10.1 (`androidx.work:work-runtime`, added for Cloud Backup), with its `SystemForegroundService` | Only used by WorkManager when a worker calls `setForeground()`. `SiphonBackupWorker` never does | **Looks unnecessary**: see below |
| `app.siphon.tanks.DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION` | AndroidX Core (added to every modern app) | Protects the app's own internal broadcasts; not a user permission | Keep (automatic) |

Removed on purpose: `SCHEDULE_EXACT_ALARM` (`tools:node="remove"` in `AndroidManifest.xml`), so there is no exact-alarm
declaration to make.

Not present (good, nothing to declare): `AD_ID`, `READ_MEDIA_IMAGES` / `READ_EXTERNAL_STORAGE`, camera, location,
contacts, foreground service types, `USE_EXACT_ALARM`, `MANAGE_EXTERNAL_STORAGE`.

**One looks unnecessary: `FOREGROUND_SERVICE`.** WorkManager merges it in (with `SystemForegroundService`, no
`foregroundServiceType`), but Siphon's backup worker never runs as a foreground service. It's a normal permission (no
prompt) and with no `FOREGROUND_SERVICE_<TYPE>` permission Play Console shouldn't ask for a foreground-service declaration,
so it doesn't block launch. Cleaner: remove both in `app/android/app/src/main/AndroidManifest.xml`
(`<uses-permission android:name="android.permission.FOREGROUND_SERVICE" tools:node="remove" />` and
`<service android:name="androidx.work.impl.foreground.SystemForegroundService" tools:node="remove" />`). Not done here:
`app/` belongs to the Cloud Backup chat; it's in the checklist (section B). If Play Console ever shows a "Foreground service
permissions" task, do that removal rather than filling the declaration in.

`ACCESS_NETWORK_STATE` and the `datatransport` services only exist because of the Billing Library (and WorkManager);
removing them would risk breaking purchases, so leave them.

**Checked:** Cloud Backup uses the picker and added no storage permission. **Watch when the rest land:** actionable
reminders checked too: no `USE_EXACT_ALARM`, no foreground service, `SCHEDULE_EXACT_ALARM` still removed. Share Tank checked: it added no permission.
Re-run the permission check (checklist C1) after they merge.

## Sources (Checked 2026-12-23)

- Data safety help: https://support.google.com/googleplay/android-developer/answer/10787469 (definitions, on-device
  exemption, user-initiated transfer, payment services; read through Google search excerpts)
- Declare data use (fetched): https://developer.android.com/privacy-and-security/declare-data-use (SDK data is the
  developer's responsibility; Billing Library listed as an indicator under Financial info)
- Auto Backup (fetched): https://developer.android.com/identity/data/autobackup (backup goes to the user's Google Drive,
  end-to-end encrypted on Android 9+)
- Exact alarms (fetched): https://developer.android.com/about/versions/14/changes/schedule-exact-alarms
- Photo and video permissions: https://support.google.com/googleplay/android-developer/answer/15800983
