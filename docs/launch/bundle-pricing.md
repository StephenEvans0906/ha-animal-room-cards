# Bundle Pricing: One Pro For All Three Apps? (Draft, 24 Dec 2026)

Siphon (fish) is live in testing with Siphon Pro at **$4.99 / month, $39.99 / year (7-day trial on yearly), $99.99 lifetime**,
free for 3 active tanks, US only. Corkbark (reptiles and amphibians, draft free limit 5 animals) and Leaflitter (isopods,
draft free limit 3 colonies) come next from One More Tank Studio. The question: should one purchase unlock all three?

All three apps are offline-first, with no server and no login, and each store purchase belongs to one app. That limits what
works today more than anything else.

## Short Answer

**Launch Corkbark and Leaflitter with their own Pro, priced below Siphon. Don't build a cross-app pass now.**
Revisit when Apple's Suites are live and widely installed (iOS 27, later in 2027), or if the studio ever adds accounts.

Suggested prices:

| App | Monthly | Yearly | Lifetime | Free tier |
|---|---|---|---|---|
| Siphon Pro (today) | $4.99 | $39.99 (7-day trial) | $99.99 | 3 tanks |
| **Corkbark Pro** | **$3.99** | **$29.99 (7-day trial)** | **$69.99** | 5 animals |
| **Leaflitter Pro** | **$2.99** | **$19.99 (7-day trial)** | **$44.99** | 5 colonies (3 until Dec 30 2026) |

Reasoning in "Prices", below.

## What The Stores Allow

### Apple
- **Each in-app purchase belongs to one app.** StoreKit only shows an app its own transactions, and a subscription group
  lives inside one app. Apple's long-standing way to sell one subscription across apps is "a separate but equivalent
  subscription in each app, with your server granting access across apps"
  ([StoreKit: Offering a subscription across multiple apps](https://developer.apple.com/documentation/storekit/offering-a-subscription-across-multiple-apps);
  [forum thread](https://developer.apple.com/forums/thread/653350)). That needs a server and an account.
- **New: Bundles and Suites.** Apple announced (16 Sep 2026) that a **Suite** is "a single subscription that seamlessly works
  across a set of apps from a single developer", up to 15 apps; Bundles go up to 5 subscriptions and can span developers.
  Customers need **iOS 27 / iPadOS 27 / macOS 27 or later**; "available later this year". Requirements: StoreKit 2, Apple
  in-app purchase, and a request form that Apple's team approves and configures. They cover **auto-renewable subscriptions
  only**: nothing about lifetime (non-consumable) purchases. Neither page says how each app sees the entitlement, so that
  must be checked before planning on it
  ([Bundles and Suites](https://developer.apple.com/app-store/subscriptions/bundles-and-suites/);
  [Get your subscriptions ready for iOS 27](https://developer.apple.com/news/?id=likeohx4)).
- **Own unlock codes are not allowed.** Guideline 3.1.1: apps "may not use their own mechanisms to unlock content or
  functionality, such as license keys, augmented reality markers, QR codes". 3.1.3(b) (multiplatform services) lets an app
  honor a purchase made elsewhere only if the same items are **also** sold as in-app purchases in that app, and forum
  reports show App Review rejecting product keys even then
  ([App Review Guidelines](https://developer.apple.com/app-store/review/guidelines/);
  [3.1.1 vs 3.1.3(b) thread](https://developer.apple.com/forums/thread/740710);
  [product key thread](https://developer.apple.com/forums/thread/713044);
  [another rejection](https://developer.apple.com/forums/thread/811018)).
- **Apple's own Offer Codes** (made in App Store Connect) are the allowed way to hand out a free or discounted purchase.
  Codes would have to be emailed to Siphon buyers by hand, because there is no server to do it.

### Google Play
- **No cross-app bundle or suite exists.** Each product belongs to one app's package. Play's Payments policy requires Play
  Billing for digital goods used in the app ([Payments policy](https://support.google.com/googleplay/android-developer/answer/10281818);
  [Understanding Play's Payments policy](https://support.google.com/googleplay/android-developer/answer/9858738)).
  The policy does not speak to "bought with Play Billing in my other app, honored in this one"; it isn't clearly banned,
  but it isn't clearly blessed either.
- **Play promo codes** exist for in-app products (a quota per quarter), the Android twin of Apple's Offer Codes.

### Shared Entitlements (RevenueCat And Similar)
- RevenueCat shares entitlements between apps in one project, but **only with a custom App User ID from your own sign-in**;
  anonymous IDs don't carry over ([RevenueCat: Projects](https://revenuecat.com/docs/projects);
  [Entitlements](https://www.revenuecat.com/docs/getting-started/entitlements);
  [community: share subscription between apps](https://community.revenuecat.com/general-questions-7/is-it-possible-to-share-subscription-between-apps-241);
  [multiple apps, one subscription](https://community.revenuecat.com/general-questions-7/multiple-apps-one-subscription-how-6390)).
  It also means a third-party service and a monthly fee above a revenue threshold.

### Offline, No Login: What Is Technically Possible
- **iPhone:** apps from the same team can share an **App Group** (shared storage / keychain). Siphon could write "Studio Pass
  owned" there and Corkbark read it. It works offline. It can't be verified (Corkbark can't see Siphon's StoreKit
  transactions), it disappears if Siphon is deleted, and the unlock policy risk under 3.1.1 is real.
- **Android:** apps signed with the same key can share a **signature-protected** ContentProvider or permission. Corkbark could
  ask Siphon "do you own the Studio Pass?". It works offline, needs Siphon installed, and Play policy is unclear.
- **Signed code** (Siphon shows a code signed with a studio key, Corkbark checks the signature): works offline on both, can't
  be revoked on refund, and on iPhone it is exactly the "license key" 3.1.1 names.

## How Others Do It
- **Setapp** (one subscription for many apps) unlocks its iOS apps by **logging in to a Setapp account**, with device limits per
  plan, and has since added single-app plans too ([9to5Mac, 2020](https://9to5mac.com/2020/08/11/setapp-launches-ios-subscription-services-with-seven-apps-included-at-launch/);
  [9to5Mac, 2026](https://9to5mac.com/2026/03/03/setapp-now-lets-users-buy-or-subscribe-to-select-apps-individually/);
  [Setapp: single app vs membership](https://setapp.com/how-to/single-app-subscription-vs-setapp-membership)).
  Cross-app bundles in the wild run on accounts.
- **Pet / hobby keeping apps** price **per app**. None of the reptile or invertebrate apps found sells a multi-app pass.

## What Reptile And Isopod Apps Charge (App Store, December 2026)

Listings change; check before launch. Prices from the store listings' in-app purchase lists as search results showed them.

| App | Free tier | Paid |
|---|---|---|
| [ReptileScan](https://apps.apple.com/us/app/reptile-scan/id501943048) | yes | Standard $2.49 / mo; Professional $5.99 / mo or $59.99 / yr (older listing) |
| [FeedingSnake](https://apps.apple.com/us/app/feedingsnake-reptile-tracker/id6737803411) | yes | $3.99 / mo, $19.99 / yr |
| [HerpVille](https://apps.apple.com/us/app/herpville/id1499428714) | yes | $29.99 / yr |
| [Husbandry.Pro](https://apps.apple.com/us/app/id1550079634) ([site](https://www.husbandry.pro)) | 3 active animals, free forever | tiers $3.99–$49.99, yearly-looking $39.99–$399.99 (breeder / commercial focus) |
| [ReptiManage](https://apps.apple.com/app/id6740241646) | yes | Pro €4.99 / mo, Ultimate €9.99 / mo |
| ReptiTrack ([listing](https://apps.apple.com/app/id6742119956)) | 2 reptiles | Pro $12.99 (period not shown), $1.99 add-on |
| [TerraTrack](https://apps.apple.com/app/id6780231335) | 4 animals | not shown |
| [Reptile Rocket](https://apps.apple.com/us/app/id1558082005) | 1 animal | not shown |
| [LizardBox](https://play.google.com/store/apps/details?id=com.lizardbox) | yes | monthly (a reviewer calls it "a bit expensive"); price not shown |
| [CrabPod: Hermit Crab & Isopod](https://apps.apple.com/app/id6756488972) | yes | premium tier (colony growth charts, molts); price not shown |

Takeaways:
- Reptile apps cluster at **$2.49–$5.99 a month** and **$19.99–$39.99 a year** for hobbyists; breeder tiers go far higher.
- Free tiers of **1–5 animals** are normal, so Corkbark's 5 is generous but in range (Husbandry.Pro gives 3, TerraTrack 4).
- **Isopod tracking is nearly empty**: CrabPod is the only dedicated listing found, folded into hermit crabs. Leaflitter would be
  close to first, but the audience is small and young-skewing, so a low price matters more than squeezing it.

## Options

### A. Separate Pro Per App (Recommended For Launch)
- **Pros:** zero policy risk; reuses Siphon's billing code and review approval pattern as is; each app priced for its market;
  refunds, family sharing and restore all work the stores' way; nothing to support by hand.
- **Cons:** someone keeping fish and geckos pays twice; no "studio" pull between apps.
- **Effort:** none beyond what each app's playbook already has (new product IDs per app).
- **Soften the "pay twice":** a cross-promo card in More ("Also from One More Tank Studio") and, at most, a launch discount on
  Corkbark's yearly via an Apple introductory offer / Play free trial, open to everyone. No cross-app checks.

### B. Per-App Pro Plus A Lifetime "Studio Pass" Honored Offline
Sold in Siphon (and, to meet 3.1.3(b), in each app), unlocking all three via an App Group flag (iPhone), a signature-protected
provider (Android), or a signed code.
- **Pros:** a real reason to buy all three; no server.
- **Cons:** unverifiable on iPhone; refunds don't revoke a code; lost if the first app is deleted (flag variants); confusing
  restore ("I bought it in Siphon, why does Corkbark say Free?"); Apple doesn't do lifetime Suites, so this is the only path for a
  lifetime pass.
- **Store risk:** **high on iPhone** for codes (3.1.1 names license keys), **medium** for the App Group flag; **medium on Play**
  (policy silent). One rejection of Siphon's update over this would cost more than the pass earns.
- **Effort:** about 1–2 days per platform (native bridge on each side, restore, tests, review notes), plus support time.
- **Safer variant:** when a Siphon lifetime buyer emails, send an Apple Offer Code / Play promo code for Corkbark lifetime by hand.
  Allowed, no code in the app, fine at small numbers. Note it in the support replies, don't advertise it.

### C. Accounts And A Shared Entitlement (Later, If Ever)
Sign in with Apple / Google, RevenueCat (or own server) with one entitlement across the three apps, plus Apple Suites for iOS 27+.
- **Pros:** the clean, store-approved way; a single "One More Tank Pro"; works across phones.
- **Cons:** breaks "no account, no server, your data stays on your phone", which is part of Siphon's pitch and its privacy label
  (docs/launch/data-safety.md); a server or third party to run; Apple Suites are subscriptions only and iOS 27+; Play has no
  equivalent, so Android still needs accounts.
- **Store risk:** low (it's the documented pattern), but a sign-in screen adds App Review questions (Sign in with Apple,
  account deletion, 5.1.1(v)).
- **Effort:** weeks, not days: account system, privacy policy and Data Safety rewrite, migration for existing buyers.

### D. Apple Suites Only (Watch)
A "One More Tank Pro" Suite on iPhone with no server, once iOS 27 is common. iPhone-only, subscriptions only, needs Apple's
approval, and it's unconfirmed how each app reads the entitlement. Worth an hour of reading when App Store Connect offers it;
not something to plan the launch around.

## Prices: Why These Numbers
- **Corkbark $3.99 / $29.99 / $69.99.** Middle of the reptile market (FeedingSnake $19.99 / yr, HerpVille $29.99 / yr,
  ReptileScan Pro $59.99 / yr). Below Siphon because the reptile field is crowded with cheap trackers and Corkbark is new.
  Yearly at about 7.5 months of monthly, the same ratio as Siphon. Lifetime at about 2.3 years, as Siphon (2.5).
- **Leaflitter $2.99 / $19.99 / $44.99.** Isopod colonies need less (no water tests, simpler logs), and the buyers are
  hobbyists, often young. $19.99 / yr is the floor of the reptile market and an easy "yes".
- **Keep the same shape as Siphon** (monthly, yearly with a 7-day trial preselected, lifetime) so one paywall component and
  one set of review notes serve all three.
- **US only to start**, like Siphon; let the stores' price tiers fill in other countries later.
- **Don't price a bundle you can't sell.** If Option C ever happens, a "One More Tank Pro" at about $59.99 / yr (vs $89.97 for all
  three yearly) is the natural number; leave it out of any listing until then.

## Recommendation
1. **Ship Option A** for Corkbark and Leaflitter at the prices above.
2. **Hand-made codes for loyal buyers** (Option B's safer variant) if anyone asks; no code in the apps.
3. **Watch Apple Suites** (Option D) in 2027; revisit Option C only if the studio wants accounts for another reason
   (sync between phones, for example).
4. **Don't build** an in-app Studio Pass code or a cross-app flag: the policy risk lands on Siphon's updates.
