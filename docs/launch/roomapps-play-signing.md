# Corkbark And Leaflitter: Upload Keys And The Google Play Bundle

How to make the Google Play bundle (.aab) for **Corkbark** (`app.onemoretank.reptiles`, apps/reptile) and **Leaflitter**
(`app.onemoretank.isopods`, apps/isopod). It works the same way as Siphon's `play` workflow. One workflow builds both:
**roomapps-play** (`.github/workflows/roomapps-play.yml`). It never uploads to Google Play. You upload the .aab yourself.

Each app needs its **own** upload key. Don't reuse Siphon's key, and don't use one key for both apps.

## How Signing Works (Play App Signing)

- Google Play keeps the **app signing key** (the key phones check). You never see or hold it. Play App Signing is the
  default for new apps, so leave it on when Play Console asks.
- You sign each upload with an **upload key**. Only you and this repo's secrets hold it. Google only checks that an
  upload comes from you.
- If the upload key is lost or leaks, it can be replaced: Play Console → the app → **Test and release → Setup → App
  signing → Request upload key reset**. The app and its users aren't affected.
- Still, keep a copy of each `.jks` file and its password somewhere safe, such as a password manager. Never commit it,
  email it or paste it into a chat.

## 1. Make Each Upload Key On Your PC (Once Per App)

`keytool` comes with Java. Android Studio has one at
`C:\Program Files\Android\Android Studio\jbr\bin\keytool.exe` (Windows) or install a JDK (Temurin 21).

Pick a long, random password for each key (a password manager can make one). Replace `<PASSWORD>` with it. Type it
yourself; don't save it in a file next to the key.

**Corkbark:**

```
keytool -genkeypair -keystore corkbark-upload.jks -storetype PKCS12 -alias upload -keyalg RSA -keysize 4096 -validity 10000 -storepass "<PASSWORD>" -keypass "<PASSWORD>" -dname "CN=Corkbark Upload, O=One More Tank Studio"
```

**Leaflitter** (a different password):

```
keytool -genkeypair -keystore leaflitter-upload.jks -storetype PKCS12 -alias upload -keyalg RSA -keysize 4096 -validity 10000 -storepass "<PASSWORD>" -keypass "<PASSWORD>" -dname "CN=Leaflitter Upload, O=One More Tank Studio"
```

A PKCS12 keystore uses one password for the store and the key, so the keystore password and the key password are the
same. The alias is `upload`.

## 2. Turn Each Key Into Base64 Text

Windows (PowerShell, in the folder with the .jks):

```
[Convert]::ToBase64String([IO.File]::ReadAllBytes("$PWD\corkbark-upload.jks")) | Set-Content -NoNewline corkbark-upload.b64.txt
[Convert]::ToBase64String([IO.File]::ReadAllBytes("$PWD\leaflitter-upload.jks")) | Set-Content -NoNewline leaflitter-upload.b64.txt
```

Mac or Linux: `base64 < corkbark-upload.jks | tr -d '\n' > corkbark-upload.b64.txt` (the same for leaflitter).

Don't use `certutil -encode`. It adds header lines that break the key.

## 3. Add The Four Secrets Per App On GitHub

GitHub → the repo → **Settings → Secrets and variables → Actions → New repository secret**. Add each one:

| Secret | Value |
|---|---|
| `CORKBARK_UPLOAD_KEYSTORE_B64` | everything in `corkbark-upload.b64.txt` |
| `CORKBARK_UPLOAD_KEYSTORE_PASSWORD` | Corkbark's password |
| `CORKBARK_UPLOAD_KEY_ALIAS` | `upload` |
| `CORKBARK_UPLOAD_KEY_PASSWORD` | Corkbark's password (the same one) |
| `LEAFLITTER_UPLOAD_KEYSTORE_B64` | everything in `leaflitter-upload.b64.txt` |
| `LEAFLITTER_UPLOAD_KEYSTORE_PASSWORD` | Leaflitter's password |
| `LEAFLITTER_UPLOAD_KEY_ALIAS` | `upload` |
| `LEAFLITTER_UPLOAD_KEY_PASSWORD` | Leaflitter's password (the same one) |

Then delete the two `.b64.txt` files. Keep the `.jks` files and passwords in your safe place.

If a secret is missing, the workflow stops at its first step and names the missing secrets.

## 4. Run The Workflow

GitHub → **Actions → roomapps-play → Run workflow**:

- **Which app:** `corkbark` or `leaflitter`.
- **Pro for everyone:** tick it **only** for a closed-test bundle. Then every tester has Pro and Google Play Billing is
  never asked, as Siphon's closed test did. **Never** upload a ticked bundle to production: Pro can't be taken back
  from people later. Leave it unticked for production: Pro is then sold through Google Play Billing with the product
  ids in the app's `app.config.json`.

A store build:

- has the release name ("Corkbark" or "Leaflitter", not the Test name) and the real app id (no `.test`),
- has no test-only code: no Unlock (Test Build), no Preview Free, no owner link, no "Home Assistant" anywhere it shows.
  `scripts/roomapp-store.js` cuts that code out and fails the run if any is left,
- uses versionName `1.0` and versionCode = the workflow's run number. The run number only goes up, and both apps share
  it, so each new bundle always has a higher versionCode. Don't rename or re-create `roomapps-play.yml`: the number
  would start again at 1 and Play refuses a versionCode it has already had.

The run checks the result before publishing it: signed with your upload key (not the debug key), the right id, name and
version, not debuggable, and the BILLING permission present.

## 5. Download The Bundle

Either:

- the run's page → **Artifacts** → `corkbark-aab` or `leaflitter-aab` (a zip with the .aab and a check APK), or
- **Releases** → the **draft** release `corkbark-play` or `leaflitter-play` (only you see drafts). Its notes say the build
  number and whether it is a Pro-for-everyone bundle.

`corkbark.aab` / `leaflitter.aab` goes to Google Play. `corkbark-play-check.apk` / `leaflitter-play-check.apk` is the
same build as an installable APK signed with the upload key, to try on a phone first. It won't install over a copy from
Google Play (different signature): uninstall that first. Billing only works in a copy installed from Google Play.

## 6. Upload It In Play Console

1. Play Console → **Create app** (once per app). Use the exact name and choose App, Free (Pro is an in-app purchase).
2. The app → **Test and release → Testing → Closed testing** → create the track and add testers (a Google Group or emails).
3. **Create new release** → if asked, choose **Use Google-generated key** (Play App Signing) → upload the `.aab` →
   release notes → **Next → Save → Send for review**.
4. The first upload fixes the app id for good, so check it says `app.onemoretank.reptiles` / `app.onemoretank.isopods`.
5. Once a bundle is uploaded, make the Pro products under **Monetize with Play → Products** with the ids from
   `app.config.json` → `products`:
   - Corkbark: one-time product `reptile_pro`; subscription `reptile_pro_sub` with base plans `monthly` and `yearly`
     (offer `yearly-trial` on yearly).
   - Leaflitter: one-time product `isopod_pro`; subscription `isopod_pro_sub` with base plans `monthly` and `yearly`
     (offer `yearly-trial` on yearly).
6. For production, run the workflow again with **Pro for everyone** unticked, and upload that bundle to the production
   track (or promote a paid closed-test release). Never promote a Pro-for-everyone release.

Siphon's longer Play Console walk-through (listing, data safety, testers) is in `store/PLAY_CONSOLE.md` and
`docs/launch/checklist.md`. The same steps apply to each new app.
