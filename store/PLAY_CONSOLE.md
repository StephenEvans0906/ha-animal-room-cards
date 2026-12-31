# Siphon: Google Play Console Walkthrough (Closed Testing)

The ordered click-by-click list for launch is `docs/launch/checklist.md`; this page explains each step. Everything below is done on a computer at https://play.google.com/console. Menu names change now and then; if one differs slightly, look for the nearest match. Texts to paste come from `store/listing.md`.

Key facts: app "Siphon: Aquarium & Fish Tank" (shows as "Siphon" on phones), package `app.siphon.tanks` (permanent), free to download with optional in-app purchases (Siphon Pro: subscription `siphon_pro_sub` with base plans `monthly` and `yearly`, or the one-time Lifetime `siphon_pro`), no ads, no accounts, all data stays on the phone.

## 0. Before You Start

1. **Developer account.** You need a Google Play developer account (one-time fee, identity verification). A personal account created after November 2023 must run a closed test first (see section 6). Google also asks for these before you can publish; do them early, as each can take a few days:
   - **Contact email and phone verification:** Play Console sends a code to the developer email and the phone number on the account.
   - **Android device verification:** install the **Google Play Console** app on an Android phone, sign in with the developer account, and follow its prompt (it proves you have a real Android device).
   - **EU trader status (Digital Services Act):** under **Settings**, then **Developer account**, declare whether you are a trader. Selling Siphon Pro counts as trading. A trader's name, address, email and phone are shown to people in the EU on the listing.
   - ⚠️ **Your address goes public.** A personal developer account that earns money (Siphon Pro, through the payments profile in section 3b) shows the developer's full legal name and address on the Play listing for everyone. Decide on that before you set up the payments profile (a business address or a registered organization account are the usual ways round it).
2. **Upload key.** ✅ Done 2026-12-22 with the **make-upload-key** workflow (Actions tab; no computer needed). Otherwise: run `bash scripts/make-upload-key.sh` once. It stores the upload key as three GitHub secrets (`UPLOAD_KEYSTORE_B64`, `UPLOAD_KEYSTORE_PASSWORD`, `UPLOAD_KEY_ALIAS`) and never shows it. You can keep a private copy with `KEEP_COPY=1`; never commit it.
3. **Bundle.** On GitHub open the repo, then Actions, then **play**, then **Run workflow**. For the closed test, tick **Pro for everyone** (testers get Pro free). When it goes green, download `siphon.aab` from https://github.com/StephenEvans0906/ha-animal-room-cards/releases/tag/play-latest (under Assets).
4. **Graphics.** Open the repo's `store/` folder: `icon-512.png`, `feature-graphic.png`, and the eight phone screenshots in `store/screenshots/` (1-tanks, 2-tank, 3-widget, 4-today, 5-log-several, 6-share, 7-guide, 8-money; 3-widget is drawn from the app's widget rows, or is the real widget from the emulator, see TESTING.md; the tank photos are Stephen's own, store/photos). To remake them after the app changes, run `node scripts/store-shots.js` (made-up data, fixed date, Pro on).
5. Play App Signing is used. Google keeps the real app signing key; your upload key only proves uploads are yours. Accept Play App Signing when asked.

## 1. Create The App

1. In Play Console choose **Create app**.
2. **App name:** `Siphon: Aquarium & Fish Tank`
3. **Default language:** English (United States).
4. **App or game:** App. **Free or paid:** Free. (An app with in-app purchases is still Free here. Free can't later be changed to Paid.)
5. Tick the declarations (Developer Program Policies, US export laws).
6. Choose **Create app**. The package name `app.siphon.tanks` is fixed later by your first upload, so make sure the bundle comes from the play workflow.

## 2. Set Up Your App (App Content)

The dashboard shows a "Set up your app" task list (also under Policy and programs, then **App content**). Do each task:

1. **Privacy policy:** paste `https://stephenevans0906.github.io/ha-animal-room-cards/privacy.html`
2. **App access:** choose "All functionality is available without special access". There is no sign-in anywhere in a Play build. Checked in the code 2026-12-23 (`docs/launch/data-safety.md` section 4): the Home Assistant link is hidden behind 7 taps on the build line, and that tap handler returns at once in a build stamped `store: "play"` (`app/www/app.js`, `if (playBuild && !owner) return;`); the sign-in callback also ignores links while the link is hidden. Test builds are a different app id (`app.siphon.tanks.test`), so nothing from them carries over. Before each Play release, check it on a phone: tap the build line 10 times; nothing should appear.
   - Siphon Pro is a purchase, not a restricted login, so no credentials are needed. If Google asks how to reach Pro features anyway, paste: `Closed-test builds unlock Siphon Pro for every tester. In a production build, Pro is the subscription siphon_pro_sub (base plans monthly and yearly) or the one-time in-app product siphon_pro; license testers can buy them with Google's test card. Pro adds unlimited tanks (Free: 3 active), Cloud Backup, logging from the widget, water insights, a reminder for each task with Log It and Snooze, the Tank Journal, hiding the Share Tank mark and past years in Money. Free never locks or hides existing data.`
3. **Ads:** choose "No, my app does not contain ads".
4. **Content rating:** start the questionnaire (refreshed 2026-12-23). Email: siphon.app.help@gmail.com. Category: **All Other App Types** (not a game, not social, not a reference/news app). Answers:
   - Violence, fear, sexuality, nudity, crude humor, language, drugs, alcohol, tobacco, gambling or simulated gambling: **No** to every one.
   - Does the app let users interact or exchange content with other users (chat, posting, user profiles)? **No.** The share sheet (exports, and the shareable tank card when it ships) hands a file to another app the user picks; Siphon has no in-app sharing between users, no feed and no messaging.
   - Does the app share the user's location with other users? **No.** (Siphon never reads location.)
   - Can users purchase digital goods? **Yes** (Siphon Pro: a subscription or a Lifetime unlock, through Google Play). Randomized items / loot boxes: **No**.
   - Unrestricted internet access (a web browser)? **No.** (The privacy link opens one fixed page.)
   - Expected result: **Everyone** / ESRB Everyone / PEGI 3, with the "In-App Purchases" note. Redo the questionnaire if a later feature adds user-to-user content.
5. **Target audience and content:** tick **13-15, 16-17 and 18 and over** (decided 2026-12-24: 18+ only can limit who sees the app, and teens keep fish; nothing under 13, which would bring in the Families program). Answer No to "appeals to children". No ads, no data collected and no user-to-user features, so the teen policies need nothing extra.
6. **Data safety:** answers, code evidence and the full permission list are in `docs/launch/data-safety.md` (re-derived from the code 2026-12-23; unchanged from before).
   - Does your app collect or share any of the required user data types? **No.**
   - Account creation: **My app does not allow users to create an account.**
   - Siphon Pro: Google's help says data the payment service (Google Play's billing system) collects needn't be declared, and Siphon sends nothing of its own. Fallback only if Google pushes back: Financial info → Purchase history, collected, not shared, required, App functionality.
   - Encryption in transit and deletion questions disappear after answering No. Deletion: uninstalling deletes all data.
   - Save, then submit.
7. **Government apps:** No.
8. **Financial features:** choose "My app doesn't provide any financial features" (the Money line only logs the user's own sales). Selling Siphon Pro through Google Play is an in-app purchase, not a financial feature (that declaration is about banking, loans, payments services, crypto and the like).
9. **Health:** choose "No" / my app has no health features.
10. **News apps:** No (not a news app). Also answer No to any other tasks that appear (COVID-19, social features, etc.).
11. **Advertising ID:** "Does your app use advertising ID?" **No.** The merged manifest has no `com.google.android.gms.permission.AD_ID` and there are no ads or analytics SDKs (checked 2026-12-23).
12. **Foreground service, exact alarm, photo permissions:** none of these declarations apply; the app has no foreground service, removes `SCHEDULE_EXACT_ALARM`, and uses the system photo picker (no `READ_MEDIA_IMAGES`). If Play Console shows one of these tasks after a new feature lands, check `docs/launch/data-safety.md` section 5 first.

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

## 3b. Siphon Pro (Subscriptions And Lifetime)

Siphon Pro (unlimited tanks, Cloud Backup, logging from the widget and on Today, water insights, a reminder for each task with Log It and Snooze, the Tank Journal, Will It Fit? across all tanks, hiding the Share Tank mark, past years in Money) is sold three ways (Stephen, 24 Dec 2026). The app looks for these exact ids (`app/www/billing.js`), and shows Play's own localized prices, never its own:

| Plan | Play product | Id | Price (US) |
| --- | --- | --- | --- |
| Yearly | Subscription, base plan | `siphon_pro_sub` / `yearly` (P1Y, auto-renewing) | $39.99, with offer `yearly-trial` (7 days free, new customers) |
| Monthly | Subscription, base plan | `siphon_pro_sub` / `monthly` (P1M, auto-renewing) | $4.99 |
| Lifetime | One-time product | `siphon_pro` (non-consumable; anyone who bought it before keeps it) | $99.99 |

No launch or introductory discount besides the yearly trial. Free stays 3 active tanks.

1. **Payments profile first.** ⚠️ Read section 0 first: once a personal account sells something, Google shows your full name and address on the listing. Play Console asks for a payments (merchant) profile before you can sell anything: **Settings** (or **Setup**), then **Payments profile**, and follow the steps.
2. **A bundle with billing must be uploaded first.** Play only lets you create products once a bundle that uses Play Billing is uploaded to any track. Run the **play** workflow (Pro for everyone unticked) and upload it to **Internal testing** (Test and release, Testing, Internal testing, Create new release). It doesn't need review.
3. **Lifetime (one-time product).** **Monetize with Play** → **Products** → **One-time products** → **Create one-time product**.
   - **Product ID:** `siphon_pro` (permanent; an id can never be reused). If it already exists from an earlier setup, keep it and only change the price.
   - **Name:** `Siphon Pro Lifetime` · **Description:** `Siphon Pro for life: unlimited tanks, Cloud Backup, task reminders and more. One payment.`
   - **Purchase option:** one Buy option (for example id `buy`), backward compatible. **Price:** $99.99 (let Play convert it for other countries). Tax category: digital app / software.
   - **Save**, then **Activate**.
4. **The subscription.** **Monetize with Play** → **Products** → **Subscriptions** → **Create subscription**.
   - **Product ID:** `siphon_pro_sub` (permanent) · **Name:** `Siphon Pro`.
   - **Benefits** (shown by Play; up to 4): `Unlimited tanks` · `Cloud Backup` · `Task reminders` · `Past years in Money`. **Description:** `Every Siphon Pro feature for every tank.`
   - **Save**.
5. **Base plan `monthly`.** In the subscription, **Add base plan**: **Base plan ID** `monthly`, type **Auto-renewing**, **Billing period** 1 month, **Grace period** 7 days, **Account hold** on (Play's default length), **Resubscribe** allowed, **Tags** none. **Set prices**: $4.99 (United States), then **Update prices** for other countries from it. **Save**, then **Activate**.
6. **Base plan `yearly`.** **Add base plan** again: **Base plan ID** `yearly`, **Auto-renewing**, **Billing period** 1 year, **Grace period** 7 days, **Account hold** on, price $39.99 (US), converted for the rest. **Save**, **Activate**.
7. **The trial offer.** On the `yearly` base plan, **Add offer**: **Offer ID** `yearly-trial`, **Eligibility** "New customer acquisition" → "Never had this subscription", **Phases**: one **Free trial** phase, **Duration** 7 days. No other phases (it then renews at the base price). **Save**, **Activate**. Play only returns this offer to someone who can still have it, and the app shows "7-Day Free Trial" only then.
8. Don't add an offer on `monthly`, and don't create any other products: the app ignores anything else.
9. **Subscription settings** (Monetize with Play → Subscriptions → settings, older layouts: in each base plan): keep **Grace period 7 days** and **Account hold on** as above; leave **Pause** off.
10. The listing then shows "In-app purchases" by itself. Nothing else in the store listing changes.

### Testing a purchase without paying

- **License testers:** in Play Console go to **Settings** (All apps, not inside Siphon), then **License testing**, add the Gmail addresses (you and anyone testing purchases), set **License response** to RESPOND_NORMALLY, and Save. These accounts get test cards in the purchase screen: "Test card, always approves", "Test card, always declines", and "Slow test card, approves after a few minutes" (that one shows Siphon's Purchase Pending, then unlocks Pro by itself; reopen the app if it was in the background).
- **Internal testing for buying, closed testing for everyone else: keep the lists apart.** Put license testers on the **Internal testing** list only, and the closed testers on the **Closed testing** list only. A phone on both gets whichever bundle has the higher version code, and every play run has a higher one than the last. So when you test buying, upload the Pro-unticked bundle to Internal testing **last** (after any Pro-for-everyone bundle you sent to Closed testing); otherwise the tester gets the Pro-for-everyone build and can't buy.
- **Install from Play, not GitHub.** Purchases only work in a build installed from Google Play (internal or closed test track) whose version is uploaded there. The GitHub test APK (`app.siphon.tanks.test`) never asks Google Play (testers just get Pro), and a play build made with **Pro for everyone** ticked never asks either. To test buying, run **play** with Pro for everyone **unticked** and use the internal testing track, with the tester's account on its testers list.
- **Try:** each plan: Yearly ("Start 7-Day Free Trial" for a new tester, then "⭐ Siphon Pro Unlocked: Thank You!"), Monthly, Lifetime ("⭐ Siphon Pro Unlocked For Life: Thank You!"). Cancel in the purchase screen → "Purchase Cancelled: Nothing Was Charged"; uninstall, reinstall, then More → Siphon Pro → Restore Purchase → "⭐ Siphon Pro Restored". With a subscription: the sheet shows the plan (bought on this phone; after a reinstall just "Siphon Pro", because Google Play's purchase doesn't name the plan) and "Cancel anytime in Google Play: Subscriptions." (Google Play gives the app no renewal date), and Manage Subscription opens Play's subscription page. License testers' subscriptions renew fast (a month is about 5 minutes, a year about 30) and cancel after 6 renewals: watch it lapse to see "Siphon Pro Ended" (pick 3 tanks; the rest are paused). Refund a test order in **Order management** (choose Refund and tick Remove entitlement): the next time the app opens online it goes back to Free.
- Test purchases are free. To buy again with the same account, refund the test order with Remove entitlement in Order management.

### How Pro is checked (and the trade-off)

- The app asks Google Play which products this Google account owns when it starts, when it comes back into view, when the phone comes back online, and on Restore Purchase. It acknowledges each purchase straight away (Play refunds purchases not acknowledged within 3 days; if acknowledging fails it tries again on the next check).
- The last answer is kept on the phone, so Pro keeps working offline. A refund or a removed entitlement takes Pro away at the next check that reaches Google Play.
- There is no server checking purchases (Siphon has no server and no accounts, by design). Someone with a rooted phone could fake the saved answer. That's accepted for a hobby app; Play's own purchase screen and signatures still protect the payment itself.
- A subscription gives Pro while Google Play lists it: active, or in its grace period. On account hold, paused, expired or refunded it isn't listed, and the app goes back to Free (and asks which 3 tanks stay; the rest are paused, read-only, never deleted).
- Family Library: off by default; leave it off.

## 4. Closed Testing Track

1. Go to **Test and release**, then **Testing**, then **Closed testing**. (Older layouts: Release, Testing.)
2. Use the default track ("Closed testing - Alpha") or **Create track**. One track is plenty.
3. **Countries/regions:** open the **Countries/regions** tab, choose Add countries, and tick **United States** only (Siphon launches in the US only; a tester outside the US can't install it). Save.
4. **Testers tab:** choose **Create email list**, name it "Siphon testers", and add Gmail addresses (12 or more; add 15 to be safe). Alternatively enter a Google Group email, which is easier to grow later. ✅ Made 2026-12-23: **siphon-testers@googlegroups.com** (anyone can join; join link https://groups.google.com/g/siphon-testers): use this instead of an email list. Tick the list and set the feedback email or URL (siphon.app.help@gmail.com). Save.
5. Choose **Create new release** (on the Releases tab).
6. **Play App Signing:** accept if prompted.
7. **App bundles:** choose Upload and select `siphon.aab`. Wait for it to process.
8. **Release name:** leave the automatic one.
9. **Release notes:** paste the "What's New" text from `docs/launch/release-notes.md` (500 characters at most), inside `<en-US>` … `</en-US>`.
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
- **Production countries:** under **Test and release**, then **Production**, then **Countries/regions**, add **United States** only (production has its own list; the closed test's doesn't carry over).
- **Tell the closed testers** before the production release: their free Pro came from the closed-test build. When Play updates them to the production build they become Siphon Free (their tanks and log stay; tanks past 3 can be archived, and nothing is deleted) and can buy Siphon Pro.
- When approved, **don't promote the closed-test bundle**: it has Pro for everyone, and Pro can't be taken back from public users later. Play Billing is in the app: make sure the `siphon_pro` product is created and active (section 3b) and you have tried a test purchase, then run the **play** workflow with **Pro for everyone unticked**, and upload that new bundle under **Test and release**, then **Production**, **Create new release**, with release notes, then send it for review.
- Keep the closed test running while you apply.

## 7. Updating Later

1. Make your code changes, push, then in GitHub run Actions, **play**, **Run workflow**. Every run gets a higher version code automatically. Always start a **new** run: **Re-run jobs** on an old run reuses its version code, and Play refuses a version code it has seen.
2. Download the new `siphon.aab` from the play-latest release.
3. In Play Console open Closed testing (or Production once live), choose **Create new release**, upload the new `siphon.aab`, write release notes, then Next, Save, and send for review.
4. Never lose the upload key (GitHub secrets). If it is lost, you can request an upload key reset in Play Console (Test and release, App integrity, App signing).

## Notes On Accuracy

Menu names and order are from Google's support pages as found in a search (Prepare your app for review; App testing requirements for new personal developer accounts; Data safety; Content rating). Wording may drift slightly. Steps marked "Older layouts" or phrased as "or" are where the current labels could not be verified.

Section 3b (Siphon Pro) was written from general knowledge of the Play Console and the Play Billing Library, without access to Google's help pages at the time: the menu names (One-time products / In-app products, License testing, Order management) and the Data safety note are the parts most likely to differ slightly.
