# Siphon: Launch Checklist (Play Console, In Order)

Everything Stephen clicks, in order, with what to paste. Background for each step is in `store/PLAY_CONSOLE.md`; texts come
from `store/listing.md`, `docs/launch/data-safety.md`, `docs/launch/release-notes.md` and `docs/launch/testers.md`.
Written 2026-12-23. Tick each box as you go. Steps already done are marked ✅.

## A. Account (Once; Each Can Take Days, So Start Early)

- [x] ✅ Upload key made (2026-12-22, make-upload-key workflow).
- [x] ✅ Google Group made: siphon-testers@googlegroups.com.
- [ ] Play Console → **Settings → Developer account**: verify the contact email and phone (codes are sent to both).
- [ ] Install the **Google Play Console** app on your Android phone, sign in, and follow its device-verification prompt.
- [ ] **Settings → Payments profile**: set it up (bank, tax). ⚠️ For a personal account that sells something, Google shows
      your legal name and address on the listing. Decide first (`store/PLAY_CONSOLE.md` section 0).
- [ ] Settings → Developer account → **EU trader status**: you sell Siphon Pro, so you're a trader (shown only in the EU;
      Siphon is US-only, but Google asks everyone).

## B. Before Building: Fix What Only Code Can Fix

- [ ] **Privacy policy must mention Cloud Backup and Share Tank** before the Data safety form is submitted (Google compares
      them). `site/privacy.html` (the website chat's file) doesn't yet. Ask a chat to add these two paragraphs, or paste
      them yourself:
      > *Cloud Backup (Siphon Pro, optional).* If you turn it on, Siphon writes a backup of your tanks, log and photos to
      > the one file or folder you pick in Android's file picker, for example in your own Google Drive, every night and
      > after changes. Siphon doesn't sign in to Google and can only use that one file or folder. The copy is yours and goes
      > nowhere else; turning Cloud Backup off stops it, and the copies already there stay until you delete them.
      >
      > *Share Tank.* The picture of a tank is drawn on your phone. It leaves the phone only when you share it or save it to
      > your Photos.
- [ ] Optional cleanup (doesn't block launch): remove WorkManager's unused `FOREGROUND_SERVICE` permission and
      `SystemForegroundService` in `app/android/app/src/main/AndroidManifest.xml` with `tools:node="remove"` (exact lines in
      `docs/launch/data-safety.md` section 5). Do it if Play Console ever shows a "Foreground service permissions" task.

## C. Build And Check The Bundle

- [ ] GitHub → Actions → **play** → Run workflow, **tick Pro for everyone** (closed test only). Wait for green.
- [ ] Download `siphon.aab` from the `play-latest` release.
- [ ] **C1. Re-check Data safety and permissions** if anything merged after 2026-12-23 that adds a plugin, a native file
      or a `<uses-permission>` (ask a chat: "re-run the permission check in docs/launch/data-safety.md section 5 on the latest
      APK"). Expected permissions today: INTERNET, ACCESS_NETWORK_STATE, BILLING, POST_NOTIFICATIONS, RECEIVE_BOOT_COMPLETED,
      WAKE_LOCK, FOREGROUND_SERVICE (unused, from WorkManager) and AndroidX's internal one. Anything else: stop and check.
- [ ] **C2. Owner sync is off:** after the first install from the test track, open Backup & Phone Data and tap the build
      line 10 times. Nothing should appear. (Why it's off: `docs/launch/data-safety.md` section 4.)

## D. Create The App And App Content (Policy And Programs → App Content)

- [ ] **Create app:** name `Siphon: Aquarium & Fish Tank`, English (United States), App, Free, tick both declarations.
- [ ] **Privacy policy:** `https://stephenevans0906.github.io/ha-animal-room-cards/privacy.html` (after step B).
- [ ] **App access:** "All functionality is available without special access". If there's an instructions box, paste the
      Pro note from `store/PLAY_CONSOLE.md` section 2, item 2.
- [ ] **Ads:** No.
- [ ] **Content rating:** All Other App Types; every content question No; users interact or exchange content: **No**;
      digital purchases: **Yes**; location sharing: No; unrestricted internet: No. Expect Everyone / PEGI 3 with "In-App
      Purchases". (`store/PLAY_CONSOLE.md` section 2, item 4.)
- [ ] **Target audience:** 18 and over; appeals to children: No.
- [ ] **Data safety:** Collect or share: **No**. Account creation: "My app does not allow users to create an account".
      Save, then submit. (Fallback, only if Google asks: Financial info → Purchase history, collected, not shared,
      required, App functionality. See `docs/launch/data-safety.md` section 3.)
- [ ] **Advertising ID:** No.
- [ ] **Government apps:** No. **Financial features:** "My app doesn't provide any financial features". **Health:** No
      health features. **News:** No.

## E. Main Store Listing (Grow Users → Store Presence → Main Store Listing)

- [ ] **App name:** `Siphon: Aquarium & Fish Tank`
- [ ] **Short description:** `Log water changes, tests, livestock and sales for every tank in your fish room.`
- [ ] **Full description:** the whole "Full Description" block from `store/listing.md` (from "Siphon keeps the whole fish
      room…" to "…more than one tank."). About 3,000 of 4,000 characters.
- [ ] **App icon:** `store/icon-512.png`.
- [ ] **Feature graphic:** `store/feature-graphic.png` (new, 1024×500; the old one is `feature-graphic-old.png` for
      comparison, don't upload it).
- [ ] **Phone screenshots:** the eight in `store/screenshots/`, in order 1 to 8.
- [ ] **Video:** leave empty until the promo is made (`docs/launch/promo-video.md`), then paste the YouTube link.
- [ ] **Store settings:** Category Lifestyle; tags aquarium, fish, pets; email siphon.app.help@gmail.com; website
      `https://stephenevans0906.github.io/ha-animal-room-cards/`.
- [ ] Save.

**When a pending feature ships** (only once it's on `main` and in the bundle you upload), add its line to the matching
section of the full description:
- Spreadsheet and app import → "Your Data Stays Yours": `• Bring your log over from a spreadsheet (CSV) or another app`
- Actionable reminders (Pro) → "For Every Tank": `• Reminders you can act on: mark it done or snooze it from the notification (Siphon Pro)`
- Calculators → "For Every Tank": `• Calculators for tank volume, water changes and dosing` (name only the calculators that exist)
- Species info → "Livestock That Stays Right": `• Species notes for common fish, shrimp and snails` (match what's bundled)
- Guided first tank → the intro paragraph: replace the Try Sample Tanks sentence if the onboarding changes it.
Keep under 4,000 characters, and change only what the code backs.

## F. Siphon Pro Product (Monetize With Play → Products → One-Time Products)

- [ ] Needs a billing bundle uploaded first: upload a **Pro-for-everyone-unticked** bundle to **Internal testing** (it
      doesn't need review).
- [ ] Create one-time product: ID `siphon_pro`, name `Siphon Pro`, description `Unlimited tanks, Cloud Backup, logging from
      the widget, water insights, phone reminders and past years in Money. One payment, no subscription.` (80 characters
      or fewer if Play limits it; shorten "past years in Money" first), price **$6.99**, Buy option, backward compatible.
- [ ] **Activate** it.
- [ ] Settings → **License testing**: add your Gmail; try Buy / Cancel / Restore (`store/PLAY_CONSOLE.md` section 3b).

## G. Closed Test (Test And Release → Testing → Closed Testing)

- [ ] Countries/regions: **United States** only.
- [ ] Testers: Google Group `siphon-testers@googlegroups.com`; feedback email siphon.app.help@gmail.com. Save.
- [ ] Create new release → upload the **Pro-for-everyone** `siphon.aab` → release notes: the "What's New" block from
      `docs/launch/release-notes.md` inside `<en-US>…</en-US>` → Next → Save → send for review.
- [ ] When approved: copy the **Join on the web** link; if it isn't `https://play.google.com/apps/testing/app.siphon.tanks`,
      replace that link in `docs/launch/testers.md` before posting.
- [ ] Make the Google Form from `docs/launch/testers.md` section 5; put its link in posts C and G.
- [ ] Post the welcome and opt-in posts (testers.md sections 1–2), then follow the 14-day plan (section 6).
- [ ] Check the tester count every few days: 12 or more, continuously, for 14 days. Aim for 15.

## H. Production (After 14 Days)

- [ ] Dashboard → **Apply for production**. Answer from your notes (testers.md section 7). Keep the closed test running.
- [ ] Test and release → Production → Countries/regions: **United States** only.
- [ ] Post J (testers.md) to tell testers they become Siphon Free.
- [ ] Run **play** with Pro for everyone **unticked**. Never promote the closed-test bundle.
- [ ] Production → Create new release → upload → release notes → send for review.
- [ ] When live: set `site/config.json` to `{"playLive": true}` and push (the website switches to the Get It On Google
      Play button).
