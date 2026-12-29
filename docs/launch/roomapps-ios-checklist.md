# Corkbark And Leaflitter On iPhone: What Stephen Taps Once

Everything on our side is ready on the `claude/roomapps-ios` branch: the Codemagic workflows (`corkbark-check`,
`corkbark-testflight`, `leaflitter-check`, `leaflitter-testflight` in `codemagic.yaml`), the build scripts
(`scripts/roomapp-ios/`) and the App Store kits (`store/ios-corkbark/`, `store/ios-leaflitter/`). These steps are the Apple
side. Do them on a computer, in order; one tap or one field per step. About 45 minutes for both apps.

**Already done for Siphon, so skip:** the Developer Program, the Free and Paid Apps agreements, bank, tax and DSA, the
Small Business Program, and the API key (the Codemagic `apple` group works for every app on the team).

**Never paste a key, a password or a key file into a chat.**

Below, the Corkbark values come first and the Leaflitter ones in brackets: do the whole list once for Corkbark, then
once for Leaflitter (or each step for both). The ids must be typed exactly: they are already in the apps.

| | Corkbark | Leaflitter |
|---|---|---|
| App ID | `app.onemoretank.reptiles` | `app.onemoretank.isopods` |
| Widget App ID | `app.onemoretank.reptiles.widget` | `app.onemoretank.isopods.widget` |
| App Group | `group.app.onemoretank.reptiles` | `group.app.onemoretank.isopods` |

## A. Register The Ids (developer.apple.com)
Open https://developer.apple.com/account → **Certificates, Identifiers & Profiles** → **Identifiers**.
1. Tap **+** → **App Groups** → **Continue**.
2. Description `Corkbark` (`Leaflitter`), identifier `group.app.onemoretank.reptiles` (`group.app.onemoretank.isopods`) → **Continue** → **Register**.
3. Tap **+** → **App IDs** → **App** → **Continue**.
4. Description `Corkbark` (`Leaflitter`), Bundle ID **Explicit** `app.onemoretank.reptiles` (`app.onemoretank.isopods`).
5. In Capabilities tick **App Groups** (In-App Purchase is already on) → **Continue** → **Register**.
6. Tap **+** → **App IDs** → **App** → **Continue** again, for the widget.
7. Description `Corkbark Widget` (`Leaflitter Widget`), Bundle ID **Explicit** `app.onemoretank.reptiles.widget` (`app.onemoretank.isopods.widget`).
8. Tick **App Groups** → **Continue** → **Register**.
9. Open the app's App ID → **Configure** beside App Groups → tick `Corkbark` (`Leaflitter`) → **Continue** → **Save**.
10. Open the widget's App ID → **Configure** beside App Groups → tick the same group → **Continue** → **Save**.

## B. Make The App Records (appstoreconnect.apple.com)
11. **Apps** → **+** → **New App**.
12. Platform **iOS**, Name `Corkbark: Reptile Keeper` (`Leaflitter: Isopod Keeper`), Primary Language **English (U.S.)**.
13. Bundle ID: pick `app.onemoretank.reptiles` (`app.onemoretank.isopods`). SKU `corkbark` (`leaflitter`). User Access **Full Access** → **Create**.
    (If the name is taken, add a word; the name under the icon stays Corkbark / Leaflitter.)
14. **Pricing And Availability**: Price **Free (USD 0)**; Availability **United States** only.
15. In the same page, Apple silicon Mac and Apple Vision Pro: **off** (not checked there).
16. **App Privacy** → **Get Started** → "Do you or your third-party partners collect data from this app?" **No** → **Save**, then **Publish**.
17. **App Privacy** → Privacy Policy URL from the kit (`store/ios-corkbark/listing.md` / `store/ios-leaflitter/listing.md`) → **Save**.
    Corkbark only: first OK the iPhone wording in `store/ios-corkbark/privacy-iphone.md` (tell Claude "publish the Corkbark iPhone privacy wording").
18. **App Information** → **Age Rating** → **Edit**: every answer None / No, as in the kit → result **4+** → **Done**.
19. **App Information**: Category **Lifestyle**, Secondary **Utilities**; Content Rights "does not contain third-party content" → **Save**.

## C. Pro (App Store Connect, In The App)
20. **Monetization** → **In-App Purchases** → **+** → **Non-Consumable**: Reference Name `Corkbark Pro Lifetime` (`Leaflitter Pro Lifetime`), Product ID `reptile_pro` (`isopod_pro`) → **Create**.
21. In it: Price **$69.99** (**$44.99**), Family Sharing **off**, localization display name `Corkbark Pro Lifetime` (`Leaflitter Pro Lifetime`) and the description from the kit → **Save**.
22. **Monetization** → **Subscriptions** → **+** beside Subscription Groups: Reference Name `Corkbark Pro` (`Leaflitter Pro`) → **Create**.
23. In the group: **App Store Localization** → **+** → English (U.S.), display name `Corkbark Pro` (`Leaflitter Pro`) → **Create**.
24. In the group: **Create** → Reference Name `Corkbark Pro Yearly` (`Leaflitter Pro Yearly`), Product ID `reptile_pro_yearly` (`isopod_pro_yearly`) → **Create**.
25. In it: Duration **1 Year**, Price **$29.99** (**$19.99**), display name `Yearly` and the description from the kit → **Save**.
26. Still in Yearly: **Subscription Prices** → **+** → **Create Introductory Offer**: all countries, no end date, **Free**, **1 Week** → **Confirm**.
27. In the group: **Create** → Reference Name `Corkbark Pro Monthly` (`Leaflitter Pro Monthly`), Product ID `reptile_pro_monthly` (`isopod_pro_monthly`) → **Create**.
28. In it: Duration **1 Month**, Price **$3.99** (**$2.99**), display name `Monthly` and the description → **Save**.
29. Group page: drag Yearly to **Level 1** and Monthly to **Level 2** (Monthly → Yearly is then an upgrade).
30. **Subscriptions** page: **Billing Grace Period** → on, **16 days**, all renewals, production **and** sandbox → **Save**.
(Each product's review screenshot comes later, with the store screenshots: `store/ios-*/screenshots.md`.)

## D. Tell Claude
Until `claude/roomapps-ios` is merged, Claude starts these on that branch (Codemagic reads `codemagic.yaml` from the branch it builds).
31. Say: **"Start the Corkbark and Leaflitter iPhone checks."** Claude starts `corkbark-check` and `leaflitter-check` on
    Codemagic (no Apple account needed, about 15 Mac minutes each) and tells you what it saw. Do this even before A to C.
32. When A to C are done, say: **"Send Corkbark to TestFlight"** (and **"Send Leaflitter to TestFlight"**). Claude starts
    `corkbark-testflight` / `leaflitter-testflight` (Pro is paid, about 15 Mac minutes each; tell Claude "Pro for everyone" only
    for a tester build) and says the build number when it is in TestFlight.
    Codemagic minutes: 250 a month for every app together. One check plus one TestFlight build for both apps is about 60.

## E. Get Them On Your iPhone
33. App Store Connect → the app → **TestFlight** → **Internal Testing** → **+**: group `Me`, automatic distribution on → **Create**.
34. **Testers** → **+** → tick yourself → **Add**. Open TestFlight on the iPhone → **Install**.
35. Add the widget: hold the Home Screen → **Edit** → **Add Widget** → Corkbark (Leaflitter) → Due Today.

## F. Later: The Listing And Review (After The New Look Lands)
36. Screenshots and the Pro sheet picture: Claude makes them (`store/ios-*/screenshots.md`) and sends them for you to look at.
37. Paste the listing from the kit, add the three products to the version, pick the paid build → **Add For Review**.
Before step 37, Claude fixes what the kits list under "Before Submitting" in its report (store words on iPhone).

## TODO: The Two Apps' App Store Ids (Cross-Links On iPhone)
Recorded Dec 28 2026 (App Store Connect records created by Stephen; App IDs, widget IDs and App Groups registered):
**Corkbark 6853262620** (`https://apps.apple.com/app/id6853262620`), **Leaflitter 6853262657** (`https://apps.apple.com/app/id6853262657`).
TestFlight uploads find the app by bundle ID, so they need nothing more. Turn the cross-links and `site/app-versions.json` `ios.id` on only when each app is live on the App Store (a link before then opens a dead page).
The store words on iPhone are fixed (`claude/ios-words`, test3530-3534): both apps name the App Store, not Google Play, and
Siphon's row opens its App Store page (`https://apps.apple.com/app/id6851736963`). Corkbark and Leaflitter have no App Store
ids yet, so on an iPhone each app's row for the other stays **Coming Soon** with no link.
- TODO: when App Store Connect shows Leaflitter's Apple ID (App Information › Apple ID), record it here and set `iosUrl` on
  Leaflitter's row in `apps/reptile/www/rapp.js` (`STUDIO`).
- TODO: when Corkbark's Apple ID is known, record it here and give Leaflitter's Corkbark row an iPhone link in
  `apps/isopod/src/isolayout.js` (beside `SIPHON_IOS_URL`).

## Log
- 2026-12-28: steps 33-34 (internal TestFlight group "Me" with Stephen) done by `.github/workflows/testflight-me.yml` for both apps.
- 2026-12-28: both 1.0 builds got Guideline 2.1 "Information Needed" (screen recording + 7 answers). Replied with Stephen's TestFlight recordings and the answers (also saved in each app's App Review notes), resubmitted the same evening with the subscription group, Yearly, Monthly and Lifetime. The sent text is the PC copy's `handoff-6-apple-reply.md` adjusted to match the videos (Corkbark: refused feeding instead of adding an animal; Leaflitter: calcium and protein instead of adding a colony, count and note; purchase described as a TestFlight test purchase).
- Next new app: put the 7 answers in App Review notes before the first submission, and have Stephen record a TestFlight video first.

