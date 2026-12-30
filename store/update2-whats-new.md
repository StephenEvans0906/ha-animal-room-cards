# Siphon Update 2: What's New (25 Dec 2026)

**Refreshed 25 Dec, 9:30 PM AZ** for everything merged since the first draft: the ten features from the gap research (Maintenance Days, Away Dates, Health Log, Cause Of Loss, Cycling Tracker, Automatic Doses, Shopping List, Seasonal Schedules, Room Equipment, graph overlays, time of day, controller and ICP imports), and the Duet campaign 3 fixes. The Play text now leads with those; Test Timer, Same As Another Tank, Loss on the Log sheet, Share Tank's water type, photo backup files and reminder timing moved to the fuller list below (all still in the build).

Second closed-test update on Google Play, and the text for iPhone 1.0.1. Covers everything on `main` since the last Play
bundle (play build 8, from `e2ac8b8`, 24 Dec 15:00 UTC). That bundle is from before Update 1 was merged (24 Dec 18:37 UTC,
`122fdcb`), so Update 1's fixes (`docs/launch/update1.md`) reach testers with this update too. Since the first draft
(24 Dec 22:54 UTC) it adds the speed work (`claude/siphon-perf2` and `claude/siphon-perf3`) and the studio row in More.

## Google Play: What's New (Paste Into Play Console)

```
Thanks for testing Siphon! New:
• Maintenance Days: due dates land on your days
• Away Dates: nothing goes late while you're away
• Health Log, Cause Of Loss and a Cycling Tracker
• Automatic Doses, Shopping List, Room Equipment
• Graph overlays and time of day on water tests
• Import controller logs and ICP lab results
• Much quicker with lots of tanks and photos
• Long-press the icon to log or see what's due
• 3303 fish and 913 plants, with sources
• Lots of fixes from a big test round
```

(491 characters; the limit is 500. Check the count Play Console shows before saving: it counts each bullet and line break.)
If something else has to go, ask Stephen which line (Fold and tablet layouts already went out for Top Off).

Top Off (`claude/topoff`) took the place of "• Fold and tablet layouts." (the two together would be 512 of 500).

In Play Console the release notes box takes the language tags around the text:

```
<en-US>
Thanks for testing Siphon! New:
...the 11 lines above...
</en-US>
```

## App Store: What's New For 1.0.1

The same text is in `store/ios/release-1.0.1.md` (1.0.1 is built from `main`, so it carries all of this). Not mentioned on
iPhone on purpose: Fold and tablet layouts and photo backup files (Android only; the iPhone already kept a file per photo),
TalkBack, and the studio row (App Review tends to flag talk of apps that aren't out yet; the row itself says Coming Soon,
which reviewers sometimes question too: if they do, the row can be hidden on iPhone until Corkbark and Leaflitter are live).

```
Thanks for trying Siphon! New in this update:

• Maintenance Days: pick the days you do tank work, and due dates move onto them.
• Away Dates: nothing shows as late while you're away, and a Pet Sitter Sheet that matches your trip.
• Health Log and Cause Of Loss, and a Cycling Tracker for new tanks.
• Automatic Doses for dosing pumps, a Shopping List, and Room Equipment like RO/DI units.
• Seasonal Schedules for ponds.
• Graph overlays to compare values, and the time of day on water tests.
• Import controller logs (Apex, GHL, Seneye, Hanna) and ICP lab results, free.
• Much quicker in big fish rooms, with lots of tanks and photos.
• Bigger care guides: 3303 fish and invertebrates and 913 plants, each checked against trusted sources.
• Quick Actions and Siri for logging and what's due today.
• A Test Timer on the Water Test form, and Will It Fit? now counts all your fish together.
• Log a Top Off, by the gallon or with no amount. It never counts as a water change.
• Better VoiceOver, clearer large text, and many fixes from a big test round.
```

(1053 characters; App Store Connect allows 4,000.)

## What Landed Since Play Build 8 (Source For The Text Above)

Tester-visible, in the app:
- **Update 1** (update1.md): Share Tank says Saltwater or Brackish; widget and notification ticks stay in time order; no
  + Log button over a tank's own Log form; Move Livestock's empty bar, Just Track, one-card More screens, shorter Platform hint.
- **Speed** (performance.md): 100 tanks and 20,000 entries open in about 2.5 s (was over 2 minutes on a slowed phone); Log
  For Several Tanks saves once. With photos on every tank (Dec 25 passes): opening a tank, a tank page's tabs, the Log sheet,
  search and a save are 2-10x quicker; opening a tank and Today → Tanks are now under 100 ms on a slowed phone.
- **Shortcuts** (shortcuts.md): Android long-press shortcuts (Log Water Change, Log Feeding, Log Water Test, What's Due
  Today); iPhone Quick Actions, Siri and the Shortcuts app ("What's due in Siphon" is free; Mark A Task Done is Pro).
- **Top Off** (topoff-ha.md): its own log kind (🚰 Top Off / +1 / +2 / +5 gal on a tank, the Log sheet, Log For Several
  Tanks), its own Last Top Off and optional Top Off Every (Days) with a Today / widget / reminder row; never a water change.
  A tank with its length and width tops off **in inches** (+½ / +1 / +2 In, or typed with an In / Gal choice), the
  gallons worked out beside them ("Top Off: 1 In (≈2.8 Gal)"; branch `claude/topoff-inches`, test3110-3114). A standard size with no dimensions typed
  (20, 29, 40 Breeder, 75 gal…) assumes its usual footprint, shown in Edit Tank and easy to change (test3115-3116).
- **Test Timer** on the Water Test form, 1 / 3 / 5 Min (competitor-gaps.md).
- **Will It Fit?** adds up every fish in the tank and warns about a heavy load or overcrowding.
- **Same As Another Tank** in Edit Tank → Water Preset copies another tank's water values and targets.
- **Usability fixes** (usability.md): Loss on the Log sheet, Upcoming looks 7 days ahead, the Saltwater preset tracks Phosphate,
  Add Equipment opens an empty row, a tub sheet imports one tank per tub, clearer Pro and reminder wording.
- **Photos and backups** (photos-backup.md): on Android every photo also gets its own file; Google's phone backup leaves photos
  out so it stays under 25 MB; Export shows each backup's size and offers Backup Without Photos.
- **Data safety** (data-safety-stress-test.md): Replace Everything and Undo Last Import keep the phone's earlier data even when
  storage fails part-way; long log lines restore whole.
- **Reminders** (reminders.md): right time after a time-zone trip; a 2-hour snooze never rings between 10 PM and 7 AM;
  fast-boot Android phones; changes handed over the moment Siphon closes.
- **Fold and tablet** (fold-tablet.md): navigation rail when unfolded, centered dialogs, 3 columns on the Fold.
- **Accessibility** (accessibility.md): TalkBack and VoiceOver read each widget row in full; 48px tap areas; heading levels.
- **iPhone sweep**: bottom sheets (Log, Sort, Find Species) sit above the keyboard.
- **More → More From One More Tank Studio**: Corkbark and Leaflitter (Coming Soon, no store links) and Visit One More Tank
  Studio (test1090).
- **Billing wording** (Android, Pro-paid builds only): Play's pending purchase state, an honest subscription line, a payment
  hint when Pro lapses (test720). Not in What's New: closed testers have Pro for everyone.

Not in What's New (no tester-visible change): the security hardening (security-review.md), the Home Assistant card's size
work (card-size.md), dashboard cards, the room apps (Corkbark, Leaflitter: separate apps), emulator and CI fixes.

## Version Numbers

The play workflow sets both from its own run number (`app/android/app/build.gradle`): `versionCode` = the run number,
`versionName` = `1.0.<run number>`. The last run was 8, so Update 2's first run will be **versionCode 9, versionName 1.0.9**
(Play shows the release as "9 (1.0.9)"); any later run is higher. Play refuses a version code it has already seen, so
always start a new run: **Re-run jobs** on an old run reuses its number. (The iPhone version, 1.0.1, is separate and set in
the Xcode project.)

## Uploading Update 2 To Closed Testing (Stephen)

1. **Wait for the go-ahead:** the parent session has merged everything into `main` and the test workflow is green.
2. **Build the bundle.** GitHub → the repo → **Actions** → **play** → **Run workflow**. Branch: `main`. Tick **Pro for
   everyone** (closed test only: testers keep getting Pro free, as `docs/launch/checklist.md` says; the last bundle, build 8, was made with it
   unticked). Choose **Run workflow**. It takes about 10 minutes.
3. **Check the bundle.** When the run is green, open https://github.com/StephenEvans0906/ha-animal-room-cards/releases/tag/play-latest.
   The notes must say "Play build 9 from ..." (or higher) and "PRO FOR EVERYONE: closed test only". Download
   `siphon.aab` under Assets (it's also on the run's page, artifact `siphon-aab`).
4. **Permission check** (checklist C1): this update has new native parts (shortcuts, reminders, photo files). Ask a chat to
   "re-run the permission check in docs/launch/data-safety.md section 5 on the latest APK" before sending it for review.
   Expected: INTERNET, ACCESS_NETWORK_STATE, BILLING, POST_NOTIFICATIONS, RECEIVE_BOOT_COMPLETED, WAKE_LOCK and AndroidX's
   internal one. Anything else: stop and ask.
5. **Play Console** (https://play.google.com/console) → Siphon → **Test and release** → **Testing** → **Closed testing** →
   the track ("Closed testing - Alpha") → **Create new release**.
6. **App bundles:** Upload `siphon.aab` and wait for it to process. Release name: leave the automatic one ("9 (1.0.9)").
7. **Release notes:** paste the Google Play block above inside `<en-US>` … `</en-US>`.
8. **Next**, fix any errors (warnings can wait), **Save**, then **Publishing overview** → **Send changes for review**.
   Review usually takes hours, sometimes a few days. Once approved, testers get it as a normal Play update.
9. **Don't** promote this bundle to production, and don't upload it to Internal testing: it has Pro for everyone, and a phone
   on both lists takes whichever bundle has the higher version code.

## For Testers To Try (Internal)

1. **Data:** on Android, open an existing install with photos, wait 10 s, then Export: sizes show, photos are still there;
   try Replace Everything, then Undo Last Import, and check nothing from before is missing (photo migration and import safety are new code).
2. **Reminders:** snooze In 2 Hours after 8 PM (should move to the morning), change the phone's time zone, and swipe Siphon away
   right after logging; tonight's reminder should follow (the native schedulers changed on both phones).
3. **Shortcuts and big lists:** long-press the icon on a real phone (compile-checked only so far, never run on one), and scroll,
   log and search in a room with many tanks and photos (page drawing was reworked for speed: cards off screen are drawn as
   they come into view, and Tanks and Today are kept while you switch between them).
