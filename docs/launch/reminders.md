# Reminders you can trust: audit and fixes (24 Dec 2026)

Branch `claude/launch-reminders`. Tests 870-872 (plus the existing 65, 120, 310-312, 480-489).

## How reminders work (short)
- The app (`app/www/app.js` `remPlan` / `remApply`) builds a 14-day plan: for each day with something due, the time
  to remind (`at`), the summary lines (`card.dueSchedule`) and up to 20 tasks (`card.widgetRows(date)`). It sends the
  plan to the native `SiphonReminders` plugin on every data change (`local.notify` → `changedOnPhone` → `remLater`,
  2 s debounce), at app start, on resume, and when Pro, the time or the options change.
- **Android** (`SiphonReminders.java`): one alarm for the next thing to post (a day or a snooze), set with
  `setAndAllowWhileIdle` (Doze-safe), exact only where `canScheduleExactAlarms()` already says yes. The exact-alarm
  permission is removed from the manifest, as Play's policy wants for an app that isn't an alarm clock. Each task is
  its own notification with Log It / In 2 Hours / Tomorrow (or Open), bundled under the day's summary with one sound
  (`GROUP_ALERT_SUMMARY`). `ReminderBootReceiver` sets the alarm again after a restart, an app update, a clock change
  and a time-zone change.
- **iPhone** (`ReminderSchedule` in `Shared/SiphonReminders.swift`): everything is booked ahead with
  `UNCalendarNotificationTrigger`, at most 60 (iOS keeps 64), the nearest days first, and a later day that doesn't fit
  still gets one summary. It's all booked again on every plan from the app (start, resume, any change), every
  Log It / Undo / snooze, and now on a time change while Siphon is running.

## What was checked and is fine (no change)
| Case | Android | iPhone |
|---|---|---|
| Phone asleep / Doze | allow-while-idle alarm | booked with iOS |
| Battery saver | inexact alarms can drift some minutes; fine for a daily reminder | not affected |
| App swiped away | alarms and the plan stay (prefs) | booked with iOS |
| Restart | BOOT_COMPLETED → `fire()`; missed while off: still comes that day (`armed`) | iOS keeps them |
| App update | MY_PACKAGE_REPLACED | iOS keeps them |
| Notifications refused | explained, ⚙️ Open Notification Settings, turns on by itself once allowed (test311); channel off counts as off | same text with iPhone wording (ios.js) |
| Exact alarm refused (Android 12+) | inexact instead; nothing to tell the person | n/a |
| Daylight saving | JS works each day out with local `Date`, so every day is 9:00 local | same, booked as wall-clock time |
| Clock changed by hand | TIME_SET → `fire()`; `posted` stops a second one the same day | wall-clock triggers; now rebooked too |
| Many tanks due at once | one bundle, one sound, at most 20 task notifications a day, every tank named in the summary lines | one thread a day, same cap; budget keeps a slot per later day |
| 100 tanks (test871) | 20 tasks, 1 line "Water Changes Due: T0, T1, T2 +97" | fits in 60 |
| Log It / snooze update widget and log | Log It goes on the widget's queue and redraws it; logged once with one Undo toast (test312) | same |
| Reschedule after log, interval edit, archive, delete, restore, import | all go through `local.notify` (test871 runs the first four in the harness and checks the rest in the source) | same plan |

## What was wrong and is fixed
1. **Time-zone trip (both phones).** The plan's `at` was the instant worked out in the old zone, so after flying
   Phoenix → Los Angeles a 9:00 AM reminder came at 8:00 AM until Siphon was opened; on the iPhone a Log It from a
   notification rebooked from the stale instant too. Now the plan carries `zone`, and when the phone is in another
   zone the native side reads the date at the person's time in the new zone (`ReminderClock.dayAt` /
   `ReminderSchedule.dayAt`). Same zone: unchanged behavior (so DST stays exactly as before).
2. **In 2 Hours at night (both phones).** A snooze at 9 PM rang at 11 PM; at 11:30 PM it rang at 1:30 AM. Now a
   2-hour snooze landing at 10 PM or later, or before 7 AM, moves to the next reminder time (that morning's when it's
   just after midnight). Tomorrow is unchanged. (Night hours are fixed, not a setting; say if Stephen wants a setting.)
3. **Fast-boot phones (Android).** Some HTC / Xiaomi / OnePlus phones send `QUICKBOOT_POWERON` instead of
   BOOT_COMPLETED; the alarm wasn't set again until Siphon opened. Both actions added.
4. **iPhone time change while running.** Rebooks on `UIApplication.significantTimeChangeNotification` (time zone,
   clock, DST, midnight).
5. **Closing Siphon right after a change.** The new plan was sent 2 s after the change (the widget 1.5 s); swiping
   Siphon away inside that window left tonight's reminder for something already logged. Both are now handed over the
   moment Siphon goes to the background.

## Chosen not to change
- No `USE_EXACT_ALARM` / `SCHEDULE_EXACT_ALARM`: Play rejects them for this kind of app and a daily reminder doesn't
  need the minute. Android may post it a few minutes late in Doze or battery saver.
- No iOS background refresh (BGTaskScheduler): the 14-day plan is booked whole at every open and every action, so
  60 slots cover it; adding a background task now would mean a new capability and Info.plist entry during App Review.
- The 20-task cap per day stays (one bundle; the summary still names everything due).
- Force stop (Settings › Force Stop, or some phones' "clean up" that force-stops) clears Android alarms until Siphon
  is opened again. No app can avoid that.

## What each reminder offers (29 Dec 2026, branches `claude/notif-actions` then `claude/notif-per-item`, tests 4500-4530)
Corkbark and Leaflitter post **one notification per animal / colony per day** (Stephen's choice), so nearly every
reminder carries a button. A button only ever logs one job for one animal or colony.

| App | Reminder | Buttons | Tap opens |
|---|---|---|---|
| Siphon (native `SiphonReminders`, unchanged buttons) | one notification per task, bundled under the day's summary | Log It · In 2 Hours · Tomorrow (a water test, treatment or quarantine: Open) | **that tank's page**; Open still goes to the test form |
| Siphon | the day's summary (or One Summary A Day) | none | Today |
| Siphon (older shell, LocalNotifications only) | one daily summary | none | Today |
| Corkbark | an animal with a feed due (other jobs listed in the text) | **Fed** · **Refused** | that animal's page |
| Corkbark | an animal with exactly one care job (misting etc.) | **Done** | that animal's page |
| Corkbark | an animal with several non-feed jobs, or only a dose, gear, bulb or weigh-in | none | that animal's page |
| Corkbark | used-up feeders | none | Today |
| Leaflitter | a colony with misting due (other jobs listed) | **Misted + Fed** | that colony's page |
| Leaflitter | a colony with exactly one Protein / Calcium / Top-Up | **Done** | that colony's page |
| Leaflitter | a colony with several other jobs, or Quarantine Done | none | that colony's page |
| Both | the day's summary (Android, 2+ due): "Corkbark · 9 Animals Due", "Leaflitter · 5 Colonies To Tend" | none | Today |

The stack: every reminder has `group` (Android) and `threadIdentifier` (iPhone) `corkbark.reminders` /
`leaflitter.reminders`. On Android a `groupSummary` notification per day (2+ due) heads the stack, with an inbox list of
each animal's first job; on iPhone the thread stacks them and no summary is posted (it would be one more notification).
At most 30 per day, most overdue first; the summary then says "Showing The First 30, N More In The App" and its last line
"+N More: Open Today". At most 60 scheduled in all (iPhone keeps 64), nearest days first; a later day that doesn't fit
gets one notification for the whole day (no buttons), and is planned in full at the next open.

Ids: a number from "a|&lt;animal id&gt;|&lt;day&gt;" ("c|&lt;colony id&gt;|&lt;day&gt;", "sum|&lt;day&gt;"; FNV-1a), stable, so a new plan
replaces the old one. Every schedule first cancels the old one-a-day ids (Corkbark 7100-7106, Leaflitter 9100-9113:
an updating phone never gets both), the ids it set last time (kept on the phone: `corkbark/pref.remids`,
`isopod/remids`) and any pending reminder the plugin lists with `extra.rem` "cb" / "lf". Reminder time, quiet hours and
the on/off setting are as before.

How it works (Corkbark `rapp.js` `reminderPlan` / `reminderAction`, Leaflitter `isoapp.js` `remPlan` / `remAction`):
- The action types (`cb-feed`, `cb-care`, `lf-mist`, `lf-done`) are registered with `LocalNotifications.registerActionTypes`
  before the first schedule. Each notification carries `actionTypeId` only when it is about one job, and `extra.animal` /
  `extra.bin` + `extra.binId` when it is about one animal or colony (`extra.tab: "today"` and `extra.wall` are kept).
- Every button opens the app: Capacitor's Android plugin always starts the activity for an action, and the actions are
  `foreground` on iPhone (they show on a long press). The app then logs through Today's own button code: Corkbark
  `feedNow` (Fed) and `careDone` (Done) inside `run()`; Leaflitter `card._tendBin` / `card._quickLog`. Same entry, same
  checks, same sync, then the reminders are planned again. Refused opens Today's Refused form (Today's Refused is a form too).
- **Confirmation: the app's own toast with Undo** ("✅ Logged: Noodle Fed", "✅ Logged: Dec 24 · Rubber Ducky · Misted &
  Fed"), on the animal's or colony's page. Chosen over a follow-up notification because the app is in front anyway on both
  phones, and the toast is the one that carries Undo. Siphon keeps its "Logged ✓ · Tap To Undo" notification and its
  open toast now says "✅ Logged From Reminder: …".
- Twice delivered (Android cold start, the page reloaded): each press is kept on the phone by notification id + day (+ the
  animal or colony and job), so it logs once. A job that isn't due any more (logged in the app meanwhile) logs nothing
  and says "✅ Nothing To Log: …". A gone animal or colony: "⚠️ Not Logged: … Isn't On This Phone", and Today.

Phone checks (only a real phone can prove these):
1. Corkbark, one animal due tomorrow: set the reminder hour, wait for it, tap Fed with the app swiped away: it opens on the
   animal, "✅ Logged: … Fed" with Undo, one feed in History. Same with the phone locked (Android asks to unlock first).
2. iPhone: long-press the same reminder: Fed and Refused show; Fed opens the app and logs once.
3. Leaflitter, one colony due: Misted + Fed from the shade, app closed and app open.
4. A day with two animals due: two notifications stacked under "Corkbark · 2 Animals Due" (Android) or one stack
   (iPhone), each with Fed; a tap on the summary opens Today. 30+ animals: the summary says how many more.
5. Siphon: tap a task notification (not a button): the tank's page; tap the summary: Today.

## Phone check list for Stephen (only a real phone can prove these)
Android (Pro, reminders on):
1. Set the reminder 3 minutes ahead, lock the phone, leave it on the table: it comes (Doze).
2. Same with Battery Saver on.
3. Swipe Siphon away from Recents, wait for the time: it comes.
4. Set the time 5 minutes ahead, restart the phone before then: it comes.
5. Time-zone trip: about 10 minutes before a round time (say 9:50 AM in Arizona) set the reminder to 10:00 AM, close
   Siphon, then Settings › System › Date & Time: automatic time zone off, pick Pacific (the clock now shows 8:50).
   Don't open Siphon. Expected: no reminder at 9:00 Pacific; it comes at 10:00 Pacific. Switch the zone back after.
6. Tap In 2 Hours after 8 PM: it doesn't come at night; it's back with the next morning's reminder.
7. Log a water change and swipe Siphon away at once: no reminder for that tank tonight.
8. Settings › Apps › Siphon › Notifications off: Siphon's Phone Reminders card says so; turn back on: next reminder shown.

iPhone (Pro, reminders on):
1. Steps 1, 3 and 6 above.
2. With 20+ tanks due the same day: one stack, one sound.
3. Android step 5 with Settings › General › Date & Time › Set Automatically off (a Log It from a notification in
   between must not move it to 9:00).
4. Settings › Notifications › Siphon off, open Siphon: the card says notifications are off.
