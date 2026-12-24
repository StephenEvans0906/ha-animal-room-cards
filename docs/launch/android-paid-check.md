# Android Paid Path Check (Play Build, Pro Paid)

Checked 2026-12-24 on branch `claude/launch-android-paid`. Scope: the production Play build (`play.yml` with
Pro for everyone unticked), Google Play Billing through `app/www/billing.js` and `@capgo/native-purchases` 9.0.1.

## How it was checked

Real Google Play Billing can't run in CI, so I read the plugin's own Android source (`NativePurchasesPlugin.java`,
`ProductPayloadMapper.java`) to see exactly what it hands to JavaScript, then faked that layer in a new test,
**test720**. The fake purchases have the plugin's real Android fields, which are not what its README says.

What the Android plugin really sends:
- `purchaseState` is `String.valueOf(Purchase.getPurchaseState())`: **"1" purchased, "2" pending**, "0" unspecified.
  (The plugin's docs say "0" is pending. That's wrong.)
- `willCancel` is always `null`. There is **no** `expirationDate`, base plan, grace flag or subscription state on a
  purchase, from `getPurchases` or from `purchaseProduct`.
- Products: one entry per base plan or offer, with `identifier` = base plan id, `offerId`, `offerToken`, and
  `priceString` = the recurring price, even on the trial offer. billing.js reads this correctly.
- A subscription is listed only while it gives access: active, cancelled but still running, or in its grace period.
  On account hold, paused, expired or refunded, it isn't listed.

## Results (test720, plus the existing test116)

| State | Result |
|---|---|
| First purchase: Yearly with trial / Monthly / Lifetime | ✅ Right plan and offer token, acknowledged by the app, thank-you toast |
| Trial running, renewals, cancelled but running to the period end | ✅ Pro stays and nothing is said |
| Lapse (period over, or account hold) | ✅ Back to Free, said once. **Fixed:** the toast now adds the payment hint |
| 3 tanks stay active, the rest pause read-only, 30-day swap rule | ✅ (test116 with 12 tanks, test720 with 5) |
| Resubscribe | ✅ Every tank active again, the 30 days cleared, nothing lost, no trial shown again |
| Grace period | ✅ Pro stays (Play keeps listing it). The app can't show a "payment problem" line on Android because Play gives it no grace flag. Play warns the user itself. |
| Account hold | Same as a lapse. The payment hint says to fix the payment, then tap Restore Purchase |
| Pending purchase | **Bug, fixed:** see below |
| Refund or revoke | ✅ Free on the next check, said once, without the payment hint |
| Restore on a fresh install | ✅ "⭐ Siphon Pro Restored: Your Subscription Is Active". **Fixed:** the sheet's wording |
| Lifetime bought after a subscription | ✅ Pro for life. When the subscription ends later, nothing happens |
| Offline launch | ✅ Pro is remembered, and a failed check keeps it |
| Free tier at exactly 3 tanks | ✅ 2 tanks: Add Tank works. 3 tanks: the 4th opens the limit box, and ⭐ Get Siphon Pro opens the sheet with 3 plans |

## Fixes (commit ff1e3c3)

1. **A pending purchase was dropped at the next check.** billing.js treated only "0" as pending. Play's "2" was
   read as "none", so after Buy → "Purchase Pending", the next resume cleared the pending state: the Buy button came
   back and Restore said "No Siphon Pro Found". Now "2" (and "0") count as pending, and never as Pro.
2. **The sheet claimed "Renews automatically until you cancel."** on Android even after a cancel, because Play
   gives no renewal date or cancel flag. With no date, Android now shows "Cancel anytime in Google Play:
   Subscriptions." iPhone is unchanged.
3. **The lapse toast for a subscription** now ends with: "If A Payment Failed, Update Your Payment Method, Then Tap
   Restore Purchase". This covers account hold. The Lifetime refund toast is unchanged.
4. `store/PLAY_CONSOLE.md`: the reviewer note now names the subscription. The test list no longer expects a renewal
   date on the sheet.

## Production build config

- ✅ `play.yml`: `pro_for_all` defaults to false and stamps `"store": "play", "proForAll": false`. app.js counts a
  Play build as "beta" only when that is exactly `true`, so a paid build can't unlock Pro by mistake.
- ✅ Product ids match `store/PLAY_CONSOLE.md`: `siphon_pro` (one-time), `siphon_pro_sub` with base plans `monthly`
  and `yearly`, and the offer `yearly-trial`.
- ✅ `versionCode` is play.yml's `run_number`, so it always goes up. If play.yml is ever renamed or re-created, the
  run number starts again at 1 and Play will reject the upload. Don't rename it.
- ✅ Target SDK 37 (Google Play currently requires 36 or higher). `com.android.vending.BILLING` is in the manifest.
  The release is signed with the upload key, not debuggable, and the test key is used only by the debug build type.
- ✅ Nothing debug-only ships. Preview Free is for test builds only. The owner link (7 taps) is ignored on Play builds.
  The emulator's widget host is a separate APK, and the debug source set only renames the app to "Siphon Test".

## Not changed, and why

- **Emulator run (emulator.yml): skipped.** It always tests the newest **main** test APK (`--branch main`), which is
  Pro for testers and never calls billing. The emulator image also has no Play Store or license account. A run on
  this branch would only re-test main. The Pro sheet and the paused-tank screens are covered in the jsdom rigs
  (test116, test720).
- **Offline forever keeps Pro.** The cached answer never expires, so a phone that never reaches Play stays Pro.
  This was accepted in billing.js already (no server). Play's on-phone purchase cache usually answers even offline.
- **No grace or payment-problem banner on Android.** That would need Play's in-app messaging
  (`showInAppMessages`), which this plugin doesn't have, or a server. Play sends its own notification and email.

## Real-phone test script (Play build 8, Pro paid, on Internal testing)

Before you start: your Google account is a **license tester** (Play Console → Settings → License testing), and the 3
products are active (`store/PLAY_CONSOLE.md` 3b). Install from the Internal testing link. The build line in More
should say "Google Play". Test subscriptions renew fast: a month takes about 5 minutes, a year about 30.

1. **Free limit.** On a fresh install, add 3 tanks. Tap Add Tank again: the limit box shows. Tap ⭐ Get Siphon Pro:
   the sheet shows Yearly (with "7-Day Free Trial" and "Save 33%"), Monthly and Lifetime, with real prices.
2. **Buy the trial.** With Yearly picked, tap Start 7-Day Free Trial and pay with a test card. Expect "⭐ Siphon Pro
   Unlocked: Thank You!". Add a 4th tank. More → Siphon Pro shows "Siphon Pro · Yearly".
3. **Cancel.** Tap Manage Subscription, then cancel in Play. Back in Siphon you should still have Pro. Wait for the
   period to end (test trial or year: up to about 30 minutes), then reopen Siphon online. Expect "⚠️ Siphon Pro Has
   Ended …" and the Siphon Pro Ended box with 3 tanks picked. Tap Keep These 3. The 4th tank shows "Paused:
   Read-Only".
4. **Resubscribe.** Buy Monthly: there should be no trial now. Every tank is active again.
5. **Restore.** Uninstall, reinstall, then More → Siphon Pro → Restore Purchase. Expect "⭐ Siphon Pro Restored: Your
   Subscription Is Active".
6. **Lifetime.** With the subscription active, buy Lifetime. Expect "⭐ Siphon Pro Unlocked For Life: Thank You!" and
   the note to cancel the subscription. Cancel it in Play. When it ends, Pro stays and nothing is asked.
7. **Pending (optional).** Buy with the test card "Slow test card, approves after a few minutes". Expect "⏳ Purchase
   Pending". Close and reopen Siphon: it should still say pending, and Buy stays greyed out. Within a few minutes
   Pro unlocks.
8. **Refund (optional).** In Order management, refund the Lifetime order and tick Remove entitlement. Reopen
   Siphon online: you're back to Free and the toast says so once.
