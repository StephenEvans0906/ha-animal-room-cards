# Leaflitter: Play Console Answers (App Content, Products, Testing)

Everything Play Console asks for Leaflitter: Isopod Keeper (`app.onemoretank.isopods`), in the order the console asks it. Listing text, screenshots and
graphics: `apps/isopod/store/listing.md`. The order to do things in, with times, for both apps: `docs/launch/roomapps-play-checklist.md`.
Re-derived from the code on `main` on 25 Dec 2026, the same way Siphon's were (`docs/launch/data-safety.md`,
`store/PLAY_CONSOLE.md`). Menu names drift; pick the nearest match.

## 1. Create App

- **App name:** `Leaflitter: Isopod Keeper` · **Default language:** English (United States) – en-US · **App or game:** App ·
  **Free or paid:** Free (an app with in-app purchases is Free; Free can't later become Paid).
- Tick **Developer Program Policies** and **US export laws**. **Create app**. The package `app.onemoretank.isopods` is fixed by the first
  bundle you upload: make sure it comes from the Leaflitter Play bundle build (see the checklist, step 0).

## 2. App Content (Policy And Programs → App Content), In Play's Order

1. **Privacy policy:** `https://stephenevans0906.github.io/ha-animal-room-cards/isopod/privacy.html`
2. **App access:** **All functionality is available without special access.** The app has no Home Assistant link at all (isoapp.js: "No Home Assistant link in this build"); there is no sign-in of any kind.
   - If Play asks how to reach paid features, paste: `Leaflitter Pro is an optional purchase, not a login. Closed-test builds give every tester Leaflitter Pro. In production, Leaflitter Pro is the subscription isopod_pro_sub (base plans monthly and yearly) or the one-time product isopod_pro; license testers can buy them with Google's test card. Pro only removes the limit of 3 active colonies; every other feature is free and nothing is ever locked or deleted.`
   - ⚠️ `proOnSale` is `false` in `apps/isopod/app.config.json`: a store build can't sell Pro until it is turned on. Turn it on before the products are tested (step 3 below) and before production.
3. **Ads:** **No, my app does not contain ads.**
4. **Content rating** (questionnaire; email siphon.app.help@gmail.com; category **All Other App Types**):
   - Violence, blood, fear, sexuality, nudity, crude humor, profanity, drugs, alcohol, tobacco, gambling or simulated
     gambling: **No** to every one. (Feeding and care entries are text; there are no images of feeding.)
   - Do users interact or exchange content with other users (chat, posts, profiles)? **No.** Backups and spreadsheets go
     only to an app the user picks; there is no feed, messaging or in-app sharing between users.
   - Does the app share the user's current location with other users? **No.** The app never reads location.
   - Can users purchase digital goods? **Yes** (Leaflitter Pro, through Google Play). Randomized items or loot boxes? **No.**
   - Unrestricted internet access (a web browser)? **No.**
   - Expected: **Everyone** / ESRB Everyone / PEGI 3, with the "In-App Purchases" note. Submit, then **Apply rating**.
5. **Target audience and content:** tick **13-15, 16-17 and 18 and over** (as Siphon; nothing under 13, which brings in
   the Families program). "Could your store listing unintentionally appeal to children?" **No.** No ads, no data
   collected, no user-to-user features, so the teen policies need nothing more.
6. **News apps:** **No.**
7. **Data safety** (the form's own steps):
   1. *Overview:* read, **Next**.
   2. *Data collection and security:* "Does your app collect or share any of the required user data types?" **No.**
      Everything stays on the phone; backup and CSV files go only where the user saves or sends them, and the app sends
      nothing to the developer or anyone else. (With No, the encryption-in-transit and deletion questions don't appear.)
      The species guide (Compare, Bin Mates, Use These Settings and Recently Viewed) is a file inside the app: nothing is looked up online, and Recently Viewed
      stays on the phone.
      - Account creation, if asked: **My app does not allow users to create an account.** No deletion URL needed;
        uninstalling deletes the app's data from the phone.
      - **Independent security review:** leave unticked. **Next**.
   3. *Data types:* skipped after No.
   4. *Preview:* the listing will say "No data collected" and "No data shared with third parties". **Save**, then submit.
   - Why No is right (code facts, 25 Dec 2026): the only network use is Google Play Billing (`apps/isopod/src/isobilling.js`); no analytics,
     crash reporting, ad SDK or advertising ID. Send Feedback opens the user's own email app with a draft (the user
     sends it, so it isn't collection). Bin photos are picked with the system photo picker, or taken with the phone's own camera app (📷 Take Photo: an intent, no `CAMERA` permission; the camera's original is deleted at the next start), and kept on the phone (no photo permission). Reminders are local notifications (Android 13+ asks for the
     notification permission when the user turns them on).
   - Leaflitter Pro: Google says data the payment service (Google Play's billing system) collects needn't be declared. Fallback
     only if Google pushes back: Financial info → Purchase history, collected, not shared, required, App functionality.
8. **Government apps:** **No.**
9. **Financial features:** **My app doesn't provide any financial features.** (Money only logs the keeper's own
   purchases and sales; selling Pro through Google Play is an in-app purchase, not a financial feature.)
10. **Health apps:** **No** (pet care records are not health features for people).
11. **Advertising ID:** "Does your app use advertising ID?" **No.** Check the merged manifest has no
    `com.google.android.gms.permission.AD_ID` (Play Console's App bundle explorer lists permissions after the upload).
12. **Photo and video permissions, exact alarms, foreground services:** none apply (Leaflitter uses the system photo picker and the phone's camera app through an intent, no `CAMERA` permission,
    an inexact daily reminder with `SCHEDULE_EXACT_ALARM` removed, and no foreground service). If one of these tasks
    appears after an upload, the bundle has a permission it shouldn't: stop and check the manifest.
13. Anything else (COVID-19, etc.): answer for an offline, free utility app with no accounts.

## 3. Leaflitter Pro: Products, Base Plans And The Trial

The app asks Google Play for these exact ids (`apps/isopod/app.config.json` → `products`, used by `apps/isopod/src/isobilling.js`) and shows Play's own prices, never
its own. Make them exactly as below; an id can never be reused or renamed.

| Plan | Play product | Id | US price |
| --- | --- | --- | --- |
| Monthly | Subscription base plan | `isopod_pro_sub` / `monthly` (1 month, auto-renewing) | $2.99 |
| Yearly | Subscription base plan | `isopod_pro_sub` / `yearly` (1 year, auto-renewing) | $19.99, offer `yearly-trial`: 7 days free, new customers |
| Lifetime | One-time product | `isopod_pro` (non-consumable) | $44.99 |

Free tier: 5 active colonies (3 until Dec 30 2026); Pro also adds Claims, Holds and Paid on sales. No other discounts or products: the app ignores anything else.

1. **Payments profile** (once for the developer account; Siphon's may already exist): Settings → Payments profile.
   ⚠️ A personal account that sells shows the developer's legal name and address on the listing (see `store/PLAY_CONSOLE.md` section 0).
2. **Upload a billing bundle first.** Play only lets you create products after a bundle that uses Play Billing is on any
   track: upload the Leaflitter Play bundle (Pro for everyone **off**) to **Internal testing** (no review needed).
3. **Lifetime:** Monetize with Play → Products → **One-time products** → **Create one-time product**.
   - Product ID `isopod_pro` · Name `Leaflitter Pro Lifetime` · Description `Leaflitter Pro for life: unlimited colonies. One payment.`
   - One **Buy** purchase option (id `buy`, backward compatible) · Price **$44.99** (US), let Play convert the rest ·
     Tax category: digital app / software. **Save**, **Activate**.
4. **Subscription:** Monetize with Play → Products → **Subscriptions** → **Create subscription**.
   - Product ID `isopod_pro_sub` · Name `Leaflitter Pro` · Benefits `Unlimited colonies` · `Every feature for every bin` · `Supports an indie keeper app` · Description `Leaflitter Pro for every colony in your collection.` · **Save**.
5. **Base plan `monthly`:** Add base plan → ID `monthly` · **Auto-renewing** · Billing period **1 month** · Grace period
   **7 days** · Account hold **on** (default length) · Resubscribe **allowed** · Price **$2.99** (US) → **Update prices** for
   other countries · **Save**, **Activate**.
6. **Base plan `yearly`:** Add base plan → ID `yearly` · **Auto-renewing** · **1 year** · Grace **7 days** · Account hold
   **on** · Price **$19.99** (US), converted for the rest · **Save**, **Activate**.
7. **Trial offer:** on the `yearly` base plan, **Add offer** → Offer ID `yearly-trial` · Eligibility **New customer
   acquisition → Never had this subscription** · one phase: **Free trial, 7 days** (no other phases; it then renews at
   $19.99) · **Save**, **Activate**. Play only returns the offer to someone who can still have it, and the app shows
   "7-Day Free Trial" only then.
8. No offer on `monthly`. Leave Pause off and Family Library off.
9. **Try a purchase** (license testers on Internal testing only, as for Siphon: `store/PLAY_CONSOLE.md` "Testing a purchase
   without paying"): Yearly shows the trial for a new tester, Monthly, Lifetime; Cancel says nothing was charged;
   Restore Purchase after a reinstall; then confirm adding a 6th active colony asks for Pro again after a refund with Remove entitlement.

## 4. Closed Test (12 Testers, 14 Days)

- **Test and release → Testing → Closed testing.** Countries/regions: **United States** only.
- **Testers:** a Google Group, as Siphon did: make **leaflitter-testers@googlegroups.com** at https://groups.google.com
  (Create group, name `leaflitter-testers`, "Anyone on the web can join", posts visible to members). Join link pattern:
  `https://groups.google.com/g/leaflitter-testers`. Add the group email as the tester list. Feedback email siphon.app.help@gmail.com.
- Upload the closed-test bundle (Pro for everyone **on**), release notes from `listing.md` "What's New", Send for review.
- Opt-in link to share once it's approved: `https://play.google.com/apps/testing/app.onemoretank.isopods` (check it matches the
  **Join on the web** link on the Testers tab). Recruiting post: `apps/isopod/store/testers-post.md`.
- Keep 12 or more opted in for 14 straight days (aim for 15 to 20), then **Apply for production** (Siphon's answers:
  `docs/launch/testers.md` section 7). Production: United States only; upload a **new** bundle with Pro for everyone
  **off** (never promote the closed-test bundle).

## AI-Made Images (Store Listing Question)

**Yes** for the icon and the feature graphic: they were designed with an AI assistant as vector drawings (code). **No** for the
screenshots: real app screens with sample data. (Stephen, 2026-12-28.)
