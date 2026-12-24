# Siphon Update 2: What's New (Draft, 24 Dec 2026)

Second closed-test update on Google Play, and the text for iPhone 1.0.1. Based on `main` since Update 1 was merged
(2026-12-24 18:37 UTC, `122fdcb`) and the reports in `docs/launch/` (accessibility, data safety, photos backup, fold-tablet,
usability, performance, reminders, shortcuts, competitor gaps, security, card size). Update 1's own text is in
`docs/launch/update1.md`.

## Google Play: What's New (Paste Into Play Console)

```
Thank you for testing Siphon! New in this update:
• Shortcuts: long-press the icon for Log Water Change, Log Feeding, Log Water Test or What's Due Today.
• Test Timer (1, 3 or 5 Min) on the Water Test form.
• Will It Fit? counts all your fish together.
• Same As Another Tank copies water targets.
• Loss is on the Log sheet.
• Photos get their own backup files.
• Reminders keep time after a trip.
• Big fish rooms open much faster.
• Fold and tablet layouts, clearer TalkBack.
```

(478 characters; the limit is 500. Check the count Play Console shows before saving: it counts each bullet and line break.)

If something has to go to make room, drop "Fold and tablet layouts, clearer TalkBack." first.

## App Store: What's New For 1.0.1

`store/ios/release-1.0.1.md` was written before this batch merged. Its step 2 builds 1.0.1 from `main`, so the iPhone build
will carry this update too. Use this instead of the text there (it keeps that text's points, shortened, and adds the new
iPhone ones). If 1.0.1 is built from an earlier commit, keep the text in `release-1.0.1.md` as it is.

```
Thanks for trying Siphon! New in this update:

• Quick Actions and Siri for logging and what's due today.
• A Test Timer on the Water Test form, and Will It Fit? now counts all your fish together.
• Share Tank says Saltwater or Brackish for reef and brackish tanks.
• Reminders keep the right time after a trip, and widget ticks stay in time order.
• Better VoiceOver, clearer large text, and bottom sheets stay above the keyboard.
```

(431 characters; App Store Connect allows 4,000.) Not mentioned on iPhone on purpose: Fold and tablet layouts and
photo backup files (Android only; the iPhone already kept a file per photo), TalkBack.

## What Landed Since Update 1 (Source For The Text Above)

Tester-visible, in the app:
- **Shortcuts** (docs/launch/shortcuts.md): Android long-press shortcuts (Log Water Change, Log Feeding, Log Water Test,
  What's Due Today); iPhone Quick Actions, Siri and the Shortcuts app ("What's due in Siphon" is free; Mark A Task Done is Pro).
- **Test Timer** on the Water Test form, 1 / 3 / 5 Min, buzzes at Time's Up (runs while Siphon is open) (competitor-gaps.md).
- **Will It Fit?** adds up every fish in the tank and warns about a heavy load or overcrowding (competitor-gaps.md).
- **Same As Another Tank** in Edit Tank → Water Preset copies another tank's water values and targets.
- **Usability fixes** (usability.md): Loss on the Log sheet, Upcoming looks 7 days ahead, the Saltwater preset tracks Phosphate,
  Add Equipment opens an empty row, a tub sheet imports one tank per tub, "Moved, Sold Or Lost", clearer Pro and reminder wording.
- **Photos and backups** (photos-backup.md): on Android every photo also gets its own file; Google's phone backup leaves photos
  out so it stays under 25 MB; Export shows each backup's size and offers Backup Without Photos.
- **Data safety** (data-safety-stress-test.md): Replace Everything and Undo Last Import keep the phone's earlier data even when
  storage fails part-way; long log lines restore whole.
- **Reminders** (reminders.md): right time after a time-zone trip; a 2-hour snooze never rings between 10 PM and 7 AM;
  fast-boot Android phones; changes handed over the moment Siphon closes.
- **Performance** (performance.md): 100 tanks and 20,000 entries open in about 2.5 s (was over 2 minutes on a slowed phone);
  Log For Several Tanks saves once.
- **Fold and tablet** (fold-tablet.md): navigation rail when unfolded, centered dialogs, 3 columns on the Fold.
- **Accessibility** (accessibility.md): TalkBack and VoiceOver read each widget row in full; 48px tap areas; heading levels.
- **iPhone sweep**: bottom sheets (Log, Sort, Find Species) sit above the keyboard.

Not in What's New (no tester-visible change): the security hardening (security-review.md), the Home Assistant card's size work
(card-size.md), dashboard cards, emulator and CI fixes.

## For Testers To Try (Internal)

1. **Data:** on Android, open an existing install with photos, wait 10 s, then Export: sizes show, photos are still there;
   try Replace Everything, then Undo Last Import, and check nothing from before is missing (photo migration and import safety are new code).
2. **Reminders:** snooze In 2 Hours after 8 PM (should move to the morning), change the phone's time zone, and swipe Siphon away
   right after logging; tonight's reminder should follow (the native schedulers changed on both phones).
3. **Shortcuts and big lists:** long-press the icon on a real phone (compile-checked only so far, never run on one), and scroll,
   log and search in a room with many tanks (list drawing was reworked for speed).
