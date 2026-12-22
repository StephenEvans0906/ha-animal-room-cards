# Siphon: Google Play Console Walkthrough (Closed Testing)

Everything below is done on a computer at https://play.google.com/console. Menu names change now and then; if one differs slightly, look for the nearest match. Texts to paste come from `store/listing.md`.

Key facts: app "Siphon: Aquarium & Fish Tank" (shows as "Siphon" on phones), package `app.siphon.tanks` (permanent), free, no ads, no purchases, no accounts, all data stays on the phone.

## 0. Before You Start

1. **Developer account.** You need a Google Play developer account (one-time fee, identity verification). A personal account created after November 2023 must run a closed test first (see section 6).
2. **Upload key.** Run `bash scripts/make-upload-key.sh` once. It stores the upload key as three GitHub secrets (`UPLOAD_KEYSTORE_B64`, `UPLOAD_KEYSTORE_PASSWORD`, `UPLOAD_KEY_ALIAS`) and never shows it. You can keep a private copy with `KEEP_COPY=1`; never commit it.
3. **Bundle.** On GitHub open the repo, then Actions, then **play**, then **Run workflow**. For the closed test, tick **Pro for everyone** (testers get Pro free). When it goes green, download `siphon.aab` from https://github.com/StephenEvans0906/ha-animal-room-cards/releases/tag/play-latest (under Assets).
4. **Graphics.** Open the repo's `store/` folder: `icon-512.png`, `feature-graphic.png`, and the eight phone screenshots in `store/screenshots/` (1-tanks, 2-water-change, 3-water-tests, 4-livestock, 5-treatments, 6-maintenance, 7-search, 8-money). To remake them after the app changes, run `node scripts/store-shots.js` (made-up data, fixed date, Pro on).
5. Play App Signing is used. Google keeps the real app signing key; your upload key only proves uploads are yours. Accept Play App Signing when asked.

## 1. Create The App

1. In Play Console choose **Create app**.
2. **App name:** `Siphon: Aquarium & Fish Tank`
3. **Default language:** English (United States).
4. **App or game:** App. **Free or paid:** Free.
5. Tick the declarations (Developer Program Policies, US export laws).
6. Choose **Create app**. The package name `app.siphon.tanks` is fixed later by your first upload, so make sure the bundle comes from the play workflow.

## 2. Set Up Your App (App Content)

The dashboard shows a "Set up your app" task list (also under Policy and programs, then **App content**). Do each task:

1. **Privacy policy:** paste `https://stephenevans0906.github.io/ha-animal-room-cards/privacy.html`
2. **App access:** choose "All functionality is available without special access". (The optional Home Assistant sync is hidden and only for people who run their own Home Assistant server; if Google asks, say it connects to the user's own server and the app works fully without it.)
3. **Ads:** choose "No, my app does not contain ads".
4. **Content rating:** start the questionnaire. Email: siphon.app.help@gmail.com. Category: utility / reference (not a game, not social). Answer No to violence, sexual content, gambling, drugs, and user-generated content shared with others. Expected result: Everyone.
5. **Target audience and content:** choose 18 and over (safest for an app not made for children; the app is not aimed at kids). Answer No to "appeals to children".
6. **Data safety:**
   - Does your app collect or share any of the required user data types? **No.**
   - Notes from listing.md: all data stays on the device; the optional Home Assistant sign-in sends data only to the user's own server, chosen by the user, not to you.
   - Encryption in transit: not applicable (nothing is sent to you).
   - Deletion: uninstalling deletes all data.
   - Save, then submit.
7. **Government apps:** No.
8. **Financial features:** choose "My app doesn't provide any financial features" (the Money line only logs the user's own sales).
9. **Health:** choose "No" / my app has no health features.
10. **News apps:** No (not a news app). Also answer No to any other tasks that appear (COVID-19, advertising ID: choose that the app does not use advertising ID, social features, etc.).

If a task asks for something not listed here, answer for an offline, free utility app with no accounts.

## 3. Main Store Listing

Open **Grow users**, then **Store presence**, then **Main store listing**.

- **App name:** `Siphon: Aquarium & Fish Tank`
- **Short description (80):** `Log water changes, tests, livestock and sales for every tank in your fish room.`
- **Full description (4000):** paste the whole "Full Description" block from `store/listing.md`, starting "Siphon keeps the whole fish room in one place..." through "...for anyone with more than one tank."
- **App icon:** upload `icon-512.png`.
- **Feature graphic:** upload `feature-graphic.png` (1024x500).
- **Phone screenshots:** upload all eight from `store/screenshots/`, in order 1 to 8 (at least 2 are required, up to 8 allowed).
- Tablet screenshots are optional; skip for now.
- Under **Store settings** (or in the listing page): **Category:** Lifestyle (Tools is also fine); **Tags:** aquarium, fish, pets. **Contact details:** siphon.app.help@gmail.com (required), website optional.
- Choose **Save**.

## 4. Closed Testing Track

1. Go to **Test and release**, then **Testing**, then **Closed testing**. (Older layouts: Release, Testing.)
2. Use the default track ("Closed testing - Alpha") or **Create track**. One track is plenty.
3. **Countries/regions:** open the **Countries/regions** tab, choose Add countries, and tick where testers live (or all). Save.
4. **Testers tab:** choose **Create email list**, name it "Siphon testers", and add Gmail addresses (12 or more; add 15 to be safe). Alternatively enter a Google Group email, which is easier to grow later. Tick the list and set the feedback email or URL (siphon.app.help@gmail.com). Save.
5. Choose **Create new release** (on the Releases tab).
6. **Play App Signing:** accept if prompted.
7. **App bundles:** choose Upload and select `siphon.aab`. Wait for it to process.
8. **Release name:** leave the automatic one.
9. **Release notes:** use something like:
   ```
   <en-US>
   First test build of Siphon. Please open it daily, add a tank, log a water change and a water test, and tell me what feels confusing.
   </en-US>
   ```
10. Choose **Next**, fix any errors (warnings can wait), then **Save**, then go to **Publishing overview** (or Review release) and send the changes for review. Review can take from hours to several days; the first review is usually the longest.
11. Once approved, the release goes live to testers (no extra roll-out step if you used Send for review).

## 5. Share The Opt-In Link With Testers

1. On the Closed testing page, Testers tab, copy the **Join on the web** link (or "Copy link").
2. Send it to your testers. Each tester must be signed into the Google account whose email you listed.
3. The tester opens the link, taps **Become a tester**, then **Download it on Google Play**, and installs Siphon like any app. Opting in on the web is what counts.
4. Ask them to keep it installed, stay opted in, and open the app now and then for the full 14 days.

## 6. The 14-Day, 12-Tester Rule

- A new personal account needs at least 12 testers opted in continuously for 14 days before applying for production access.
- If a tester opts out, the count can drop below 12; add spare testers so you keep 12 or more throughout.
- After 14 days: Dashboard, then **Apply for production** (under the production access task). Answer the questions about your testing (how many testers, how you recruited them, feedback received, what you changed). Google says review usually takes up to 7 days.
- When approved, **don't promote the closed-test bundle**: it has Pro for everyone, and Pro can't be taken back from public users later. Production needs Play Billing first (ask Claude to add it). Then run the **play** workflow with **Pro for everyone unticked**, and upload that new bundle under **Test and release**, then **Production**, **Create new release**, with release notes, then send it for review.
- Keep the closed test running while you apply.

## 7. Updating Later

1. Make your code changes, push, then in GitHub run Actions, **play**, **Run workflow**. Every run gets a higher version code automatically.
2. Download the new `siphon.aab` from the play-latest release.
3. In Play Console open Closed testing (or Production once live), choose **Create new release**, upload the new `siphon.aab`, write release notes, then Next, Save, and send for review.
4. Never lose the upload key (GitHub secrets). If it is lost, you can request an upload key reset in Play Console (Test and release, App integrity, App signing).

## Notes On Accuracy

Menu names and order are from Google's support pages as found in a search (Prepare your app for review; App testing requirements for new personal developer accounts; Data safety; Content rating). Wording may drift slightly. Steps marked "Older layouts" or phrased as "or" are where the current labels could not be verified.
