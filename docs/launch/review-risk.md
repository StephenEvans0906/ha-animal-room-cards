# Siphon: App Store And Google Play Review Risk (2026-12-24)

What was checked: iPhone 1.0 (build 5010, Pro paid, in App Review) as `app/www` + `app/www/ios.js` + `app/ios` run it, and
`store/ios/listing.md`. Apple's guidelines were read on 2026-12-24 (the page says "Last Updated: October 16, 2026") with
Apple's "Clearly describing subscriptions" page. Android: the Play production build (`store: "play"`, `pro_for_all` off).
Branch `claude/launch-review-proofing`, test `test/test700.js` (in `test/run.js`).

**Bottom line:** no blocker found. Four small risks fixed (below). Build 5010 is already with Apple. Fixes 1 and 4 change
web pages the app opens: they take effect for the reviewer once the site is on `main`, with no new build. Fix 2 changes the
app, so it ships in the next build.

## Fixes Made

| # | Risk | Fix |
|---|---|---|
| 1 | Terms Of Use said "Cloud Backup with Siphon Pro" (not on iPhone) and didn't name Apple's license. The footer said "for Android" on the two pages the iPhone app opens. (2.3, 2.3.10, 3.1.2) | `site/terms.html`: backup sentence names iCloud Backup on iPhone. New line: Apple's standard EULA applies to App Store copies, with a link. Footer on terms and privacy: "for Android and iPhone". |
| 2 | Disclosure under Buy on iPhone said only "Cancel anytime in Settings › your name › Subscriptions." Apple's old required wording ("charged to your Apple Account", "24 hours before") is gone from the rules, but reviewers still ask for it. (3.1.2) | `ios.js` swap now reads: "Payment is charged to your Apple Account. Cancel at least 24 hours before it renews, in Settings › your name › Subscriptions." Android is unchanged. |
| 3 | Listing said "Today" widget. The iPhone widget is called "Due Today". (2.3) | `store/ios/listing.md` fixed. **Stephen: paste the changed line into App Store Connect with the next version.** It's too small to change while 1.0 is in review. |
| 4 | Nothing stopped an iPhone word swap from going stale. If someone edits an Android sentence in app.js, Google Play would show on an iPhone. | test700 checks that every `ios.js` swap still finds its source text. |

## Apple Guidelines, One By One

| Guideline | Verdict | Evidence |
|---|---|---|
| 2.1 completeness, IAP visible | Pass | Pro sheet from More › Siphon Pro and at the 4th tank. Buy is enabled on a paid build. Prices come from StoreKit. Sample tank on the first screen. No login. "Beta" and "test build" wording only shows when `proForAll` / test builds; 5010 is paid. |
| 2.1 placeholder text | Pass | Placeholders are field hints only. No lorem ipsum or "coming soon". |
| 2.2 beta wording | Pass | Only on test or `proForAll` builds, never `store: "ios"` paid. |
| 2.3 / 2.3.1 accuracy | Pass after fix 3 | Checked: 554 species, 167 plants, Log It / In 2 Hours / Tomorrow (`SiphonNotifications.swift`), widget logging gated to iOS 17, iCloud Backup wording (`ios.js`), prices match App Store Connect. test700 checks these. |
| 2.3.1 hidden features | Pass | Home Assistant on iOS: `loadOwner` ignores `owner.json`, `setOwner` does nothing, the 7 taps return early (`playBuild` is true), `canSignIn` excludes iOS, and the More row needs `owner`. test530 covers this. Cloud Backup never shows: the card needs the Android `SiphonBackup` plugin, and the Pro feature line is removed. The GitHub update check is off (`playBuild`). The HA code files are still in the bundle, but nothing on iOS can reach them. I chose not to strip them: app.js reads `HAAuth.AUTH_FILE` outside the sign-in gate, so removing them would need an iPhone run to prove it safe. Worth doing after launch. |
| 2.3.10 other platforms | Pass | All Android and Google Play words on screen are swapped (`ios.js`, test530 + test700). The Rate card stays hidden until the listing exists. The Privacy page names Android but has an "On An iPhone" section. Footer fixed. |
| 3.1.1 IAP, restore | Pass | StoreKit only. Restore Purchase shows on the sheet unless Lifetime is owned. No external purchase links. |
| 3.1.2 subscription screen | Pass | Name (Siphon Pro, Monthly / Yearly / Lifetime). Price per period on each plan and under Buy. Trial: "Free for 7 days, then $39.99 per year unless you cancel before the trial ends", shown only when StoreKit says the account is eligible. Renewal, cancel path, Terms and Privacy links all present. The billed price is the plan's big text. The trial is the small subtitle. |
| 4.0 design, safe areas | Pass | `--sat`… insets from `CapacitorView.swift`. ios.yml screenshots in `docs/design/ios/`. |
| 4.2 minimum functionality | Pass | Native widgets, notifications with actions, StoreKit, photos, Files export. |
| 5.1.1 privacy | Pass | No account. Privacy link in app (Phone Data footer + Pro sheet) and in metadata. "Data Not Collected" matches: no network calls on iOS except StoreKit and the pages the user opens. Feedback and Report A Problem go through the user's own Mail app. |
| 5.1.1(v) account deletion | N/A | No accounts. |

**Not verified here (no Mac):** Send Feedback / Report A Problem on a real iPhone. They use `mailto:`, which Capacitor hands
to Mail. If no mail account is set up, the address shows under the button. **Stephen: tap Send Feedback once on the
TestFlight build.**
**Also:** `ios-setup.md` says the products' review screenshot was the Android Pro sheet resized. If it wasn't replaced
before submitting, upload `store/ios/pro-sheet.png` (or an iPhone screenshot) to each of the three products. An Android
picture there is a 2.3.10 risk.

## Google Play (Production, Pro Paid)

| Policy | Verdict | Evidence |
|---|---|---|
| Payments | Pass | Google Play Billing only, no other payment links. |
| Subscription disclosure | Pass | Price per month or year, "Renews automatically until you cancel", cancel in Google Play: Subscriptions. The trial gives its length and the price after. Manage Subscription and Restore Purchase are present. |
| Data safety "No data collected" | Pass | The permissions (INTERNET, POST_NOTIFICATIONS, BOOT_COMPLETED, BILLING) and dependencies (no analytics or crash SDK) match `docs/launch/data-safety.md` from 2026-12-23. Nothing new has been added since. HA sync is off on Play unless `owner.json` exists, and the 7 taps are ignored. |
| Hidden features | Pass | Same owner gate, and Play ignores the taps. |

## Ready-To-Paste Replies (Resolution Center)

**1. Guideline 2.1: "We were unable to locate the in-app purchases"**
```
Thank you for reviewing Siphon. The in-app purchases are on the Siphon Pro screen: open the More tab (bottom right) and tap
Siphon Pro at the top. It also opens when adding a 4th tank (Siphon Free covers 3). To get there quickly: tap Explore With A
Sample Tank on the first screen, then More > Siphon Pro. The screen lists Yearly (with a 7-day free trial for new
subscribers), Monthly and Lifetime with prices from the App Store, plus Restore Purchase, Terms Of Use and Privacy Policy.
If the prices don't show, the sandbox may not have loaded the products yet; closing and reopening the screen fetches them again.
```

**2. Guideline 3.1.2: "missing information about the auto-renewable subscription / Terms of Use link"**
```
Thank you. The Siphon Pro screen (More > Siphon Pro) shows the subscription name and length (Monthly or Yearly), the price per
period, and the trial terms ("Free for 7 days, then $39.99 per year unless you cancel before the trial ends"). It also says
that payment is charged to the Apple Account and renews unless canceled at least 24 hours before the period ends, and how to
cancel. Terms Of Use and Privacy Policy links are on the same screen. Both are also in the App Description:
Terms of Use: https://stephenevans0906.github.io/ha-animal-room-cards/terms.html
Privacy Policy: https://stephenevans0906.github.io/ha-animal-room-cards/privacy.html
```
(If they insist on the EULA field: App Store Connect › App Information › License Agreement › keep Apple's standard EULA, and reply that it applies. The Terms page also links it.)

**3. Guideline 2.3.10 / 2.3: "your app or metadata mentions another platform" or "features not in the app"**
```
Thank you. The iPhone app shows no other platform's name: every store and settings message uses App Store and iOS wording,
and backup is described as the iPhone's own iCloud Backup. The Terms of Use and Privacy Policy web pages cover both the
iPhone and Android versions of Siphon, so they mention both stores; each has a section for iPhone. Every feature in the
description is in this build. Widget logging needs iOS 17 and Siphon Pro, as the description says. If you can tell us the
screen where you saw it, we will fix it right away.
```
