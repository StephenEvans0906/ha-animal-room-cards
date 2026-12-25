# Siphon: Launch Checklist (Play Console, In Order)

Everything Stephen clicks, in order, with what to paste. Background for each step is in `store/PLAY_CONSOLE.md`; texts come
from `store/listing.md`, `docs/launch/data-safety.md`, `docs/launch/release-notes.md` and `docs/launch/testers.md`.
Written 2026-12-23, refreshed 2026-12-24 for build 178 (Tanks / Today / Money / More layout, US units only). Tick each box as you go. Steps already done are marked ✅.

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

- [x] ✅ Privacy policy covers Cloud Backup (website chat, `d13e783`). Google compares it with the Data safety answers.
- [x] ✅ Website, help page, press kit, listing and store screenshots match build 178 (2026-12-24): no Backup & Phone Data or
      main page paths, 554 species, Plant Guide (167), Will It Fit?, US units, Pro list same as the app's Pro sheet.
      The privacy policy's Report A Problem point now says the log is cleared from More → Help & Feedback → Report A Problem.
- [ ] Nice to have: one line on Share Tank in `site/privacy.html` (the website chat's file), e.g. *"Share Tank draws the
      picture of a tank on your phone; it leaves the phone only when you share it or save it to your Photos."* Its general
      "exports leave the phone only when you tap Share" already covers it, so this doesn't block launch.
- [x] Done (in the manifest; checked in the pre-launch audit 2026-12-23): remove WorkManager's unused `FOREGROUND_SERVICE` permission and
      `SystemForegroundService` in `app/android/app/src/main/AndroidManifest.xml` with `tools:node="remove"` (exact lines in
      `docs/launch/data-safety.md` section 5). Do it if Play Console ever shows a "Foreground service permissions" task.

## C. Build And Check The Bundle

- [ ] GitHub → Actions → **play** → Run workflow, **tick Pro for everyone** (closed test only). Wait for green.
- [ ] Download `siphon.aab` from the `play-latest` release.
- [ ] **C1. Re-check Data safety and permissions** if anything merged after 2026-12-23 that adds a plugin, a native file
      or a `<uses-permission>` (ask a chat: "re-run the permission check in docs/launch/data-safety.md section 5 on the latest
      APK"). Expected permissions today: INTERNET, ACCESS_NETWORK_STATE, BILLING, POST_NOTIFICATIONS, RECEIVE_BOOT_COMPLETED,
      WAKE_LOCK and AndroidX's internal one (FOREGROUND_SERVICE is removed in the manifest). Anything else: stop and check.
- [ ] **C2. Owner sync is off:** after the first install from the test track, open More → About and tap the build line
      (at the bottom) 10 times. Nothing should appear. (Why it's off: `docs/launch/data-safety.md` section 4.)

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
      room…" to "…more than one tank."). 3,924 of 4,000 characters (2026-12-24); short description 79 of 80.
- [ ] **App icon:** `store/icon-512.png`.
- [ ] **Feature graphic:** `store/feature-graphic.png` (new, 1024×500; the old one is `feature-graphic-old.png` for
      comparison, don't upload it).
- [ ] **Phone screenshots:** the eight in `store/screenshots/`, in order 1 to 8: 1-tanks, 2-tank, 3-widget, 4-today,
      5-log-several, 6-share, 7-guide, 8-money (remade 2026-12-24 from build 178; 7-guide, the Species & Plant Guide, from
      Update 2 on 2026-12-25, so upload it with the Update 2 bundle; one-page view:
      `docs/launch/store-screenshots-contact-sheet.png`).
- [ ] **Video:** leave empty until the promo is made (`docs/launch/promo-video.md`), then paste the YouTube link.
- [ ] **Store settings:** Category Lifestyle; tags aquarium, fish, pets; email siphon.app.help@gmail.com; website
      `https://stephenevans0906.github.io/ha-animal-room-cards/`.
- [ ] Save.

**If a new feature ships later**, add one line for it to the matching section of the full description (only once it's on
`main` and in the bundle you upload). Keep under 4,000 characters, and claim only what the code does.

## F. Siphon Pro Products (Monetize With Play → Products)

Click by click with every field: `store/PLAY_CONSOLE.md` section 3b. Prices decided 2026-12-24: Monthly $4.99, Yearly $39.99
(7-day free trial, new customers only), Lifetime $99.99; no other discount; Free stays 3 active tanks.

- [ ] Needs a billing bundle uploaded first: upload a **Pro-for-everyone-unticked** bundle to **Internal testing** (it
      doesn't need review).
- [ ] **One-time products** → `siphon_pro` (keep it if it exists), name `Siphon Pro Lifetime`, Buy option, backward
      compatible, price **$99.99**. **Activate**.
- [ ] **Subscriptions** → **Create subscription** `siphon_pro_sub`, name `Siphon Pro`, 4 benefits (Unlimited tanks, Cloud
      Backup, Phone reminders, Past years in Money).
- [ ] Base plan **`monthly`**: auto-renewing, 1 month, **$4.99**, grace period **7 days**, account hold **on**. **Activate**.
- [ ] Base plan **`yearly`**: auto-renewing, 1 year, **$39.99**, grace period **7 days**, account hold **on**. **Activate**.
- [ ] Offer **`yearly-trial`** on `yearly`: new customers who never had the subscription, one free-trial phase of **7 days**.
      **Activate**.
- [ ] Settings → **License testing**: add your Gmail; try each plan, Cancel, Restore, Manage Subscription, and a lapse
      (test subscriptions renew every few minutes and stop after 6: "Siphon Pro Ended" asks for 3 tanks)
      (`store/PLAY_CONSOLE.md` section 3b).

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

## Before The Production Release: App Access (Added 2026-12-24)
- Play Console's App access ("Sign in details") now lists subscriptions under "restricted". The closed test answered **No**
  because that bundle gives every tester Pro. For the production bundle (Pro behind a subscription), revisit: answer **Yes**
  and give reviewers a way to reach the Pro features (they can't buy or use free trials), or confirm with Google that a free
  core app with an optional subscription can stay **No**. Decide before sending the first production release for review.
