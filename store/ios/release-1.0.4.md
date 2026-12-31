# Siphon For iPhone 1.0.4

Written 2026-12-31. Built from `main` (MARKETING_VERSION 1.0.4 in `app/ios/scripts/project.rb` and the Xcode project).
1.0.3 (build 5035, `10eecbe9` on branch `siphon-ios-1.0.3`) is the 1.0.2 code with only the version raised and is in App
Review, so every app change on `main` since 1.0.2 (`7ea6f9c`) is new here. Submit only once 1.0.3 is live (Stephen,
Dec 30: no real-device round before it). The coverage file is `docs/launch/notes/siphon-ios-1.0.4.json`;
`node scripts/notes-check.js siphon ios --version 1.0.4` must say OK (`scripts/ios-submit-siphon.js` runs it too, on this
exact text). The in-app What's New card says the same in three lines (`app/www/whatsnew.json`). iPhone only (the iPad
switch for Siphon stays off).

## What's New (Paste Into App Store Connect)

```
Thanks for using Siphon! New in this update:

• Phone Reminders are now free as one daily summary at the time you pick, like "3 Jobs Due Today". Siphon Pro keeps a reminder for each task with Log It and Snooze, and more than 5 due at once come as one summary.
• Reminders follow every change right away, and if Pro ends, the daily summary carries on.
• On These Days: a Regular Dose or one of your own jobs can repeat on any mix of days, Sun to Sat.
• Log All on Today saves every tank in one go, says how many it logged, and Undo takes them all back.
• More → Siphon Pro shows your plan, its renewal date and Manage Subscription.
• A Loss button on each livestock row, and a tank with no water change logged says Water Change Never Logged.
• A water test outside its target says so when you log it, and Today marks it Out Of Range.
• Top Off keeps the unit you picked, and water test values you've typed are kept when you switch tabs.
• The Cycling Tracker gives fish-in advice, and tankmate suggestions are more careful with bettas and long-finned fish.
• Search for "snail", "shrimp" or "isopod" to list that group's species.
• Number boxes take fractions like 1/2 or 1 1/2.
• Quick-log tiles stay in the same order, and closing a page opened from More goes back to More.
• A ‹ Back button on a form opened from the Log sheet, for when you picked the wrong one.
• Money: a category of Other you picked no longer shows in Needs A Look.
• Easier screen reader and keyboard use, Reduce Motion, tabs and + Log that fit at large text, and many smaller fixes.
```

(About 1,550 characters; App Store Connect allows 4,000.) Nothing Android-only, nothing about other apps.

## Listing Change (Paste With This Version)

None needed for the words. The description's reminder line already changed in `store/ios/listing.md` (the free daily
summary, docs/launch/notes/days.md): paste it into App Store Connect with this version by hand if wanted. Screenshots: 1.0.3
already carries the v2 set; leave `screenshots` unticked unless the set changes.

## What Else Is In The Build (Not For What's New)

The room apps' changes in shared files (Corkbark and Leaflitter only), dashboard-only card fixes, the iPad words and
switch (they show only on an iPad, and Siphon's iPad switch is off), test and CI fixes. Each is listed with its reason in
the coverage file.

## Steps To Ship

1. Wait for Apple to approve 1.0.3 (it releases automatically). Record it in `docs/launch/releases.json`, the Log and
   `site/app-versions.json`, and start `siphon-ios-1.0.4.json` from 1.0.3's commit if the checker asks (`since`).
2. Re-run `node scripts/notes-check.js siphon ios --version 1.0.4`: add any newer commit to the coverage file first.
3. Claude starts `siphon-testflight` on Codemagic from `main` (PRO_FOR_ALL "false").
4. Actions → `siphon-ios-submit` → version 1.0.4, the build number and its commit, dry run first; then the real run.
   Releases automatically after approval (as 1.0.2 and 1.0.3).
