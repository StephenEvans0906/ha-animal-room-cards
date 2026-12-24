// Reminders you can trust (test872): what only a phone can run, checked in the source. Android: the alarm survives Doze
// (an allow-while-idle alarm), a restart (BOOT_COMPLETED and the fast-boot actions some phones send instead), an app
// update (MY_PACKAGE_REPLACED) and a clock or time-zone change, all set again from the saved plan; the exact-alarm
// permission is left out (Play's policy: a reminder app that isn't an alarm clock), so it's exact only where Android
// already allows it; notifications are asked for (Android 13+). iPhone: at most 60 booked (iOS keeps 64), the nearest
// first; booked again on every plan, Log It, snooze, and a time change while running (a trip, daylight saving); the same
// time-zone and quiet-night rules as Android, with an XCTest for them.
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const read = (p) => fs.readFileSync(path.join(__dirname, "..", p), "utf8");
const JAVA = "app/android/app/src/main/java/io/github/stephenevans0906/fishroom/";

// ---- Android ----
const man = read("app/android/app/src/main/AndroidManifest.xml");
const boot = man.slice(man.indexOf('android:name=".ReminderBootReceiver"'), man.indexOf("</receiver>", man.indexOf('android:name=".ReminderBootReceiver"')));
for (const a of ["android.intent.action.BOOT_COMPLETED", "android.intent.action.MY_PACKAGE_REPLACED", "android.intent.action.QUICKBOOT_POWERON", "com.htc.intent.action.QUICKBOOT_POWERON", "android.intent.action.TIME_SET", "android.intent.action.TIMEZONE_CHANGED"]) {
  assert.ok(boot.includes(`<action android:name="${a}" />`), `the boot receiver hears ${a}`);
}
assert.ok(/<uses-permission android:name="android\.permission\.RECEIVE_BOOT_COMPLETED" \/>/.test(man), "may hear the restart");
assert.ok(/<uses-permission android:name="android\.permission\.POST_NOTIFICATIONS" \/>/.test(man), "asks for notifications (Android 13+)");
assert.ok(/<uses-permission android:name="android\.permission\.SCHEDULE_EXACT_ALARM" tools:node="remove" \/>/.test(man), "the exact-alarm permission is taken out (a plugin's manifest can't add it back)");
assert.ok(!/USE_EXACT_ALARM/.test(man), "never USE_EXACT_ALARM (Play allows it only for alarm clocks and calendars)");
const br = read(JAVA + "ReminderBootReceiver.java");
for (const a of ["Intent.ACTION_BOOT_COMPLETED", "Intent.ACTION_MY_PACKAGE_REPLACED", "Intent.ACTION_TIME_CHANGED", "Intent.ACTION_TIMEZONE_CHANGED", '"android.intent.action.QUICKBOOT_POWERON"', '"com.htc.intent.action.QUICKBOOT_POWERON"']) assert.ok(br.includes(`case ${a}:`), `ReminderBootReceiver handles ${a}`);
assert.ok(/SiphonReminders\.fire\(ctx\)/.test(br), "and posts what's due / sets the alarm again");
const rem = read(JAVA + "SiphonReminders.java");
assert.ok(/if \(exactOk\(am\)\) am\.setExactAndAllowWhileIdle\(AlarmManager\.RTC_WAKEUP, next, pi\);\s*else am\.setAndAllowWhileIdle\(AlarmManager\.RTC_WAKEUP, next, pi\);/.test(rem), "an alarm that goes off in Doze, exact only when allowed");
assert.ok(/Build\.VERSION\.SDK_INT < Build\.VERSION_CODES\.S \|\| am\.canScheduleExactAlarms\(\)/.test(rem), "exact asked of Android 12+ first");
assert.ok(/if \(next < now \+ 1000\) next = now \+ 1000;/.test(rem), "a reminder missed while the phone was off still comes");
assert.ok(/setGroupAlertBehavior\(alert \? Notification\.GROUP_ALERT_SUMMARY/.test(rem) && /\.setGroup\(GROUP\)\.setGroupAlertBehavior\(alert \? Notification\.GROUP_ALERT_ALL : Notification\.GROUP_ALERT_SUMMARY\)/.test(rem), "many tasks: one bundle, one sound");
assert.ok(/PendingIntent\.FLAG_IMMUTABLE/.test(rem), "immutable PendingIntents");
const plug = read(JAVA + "SiphonRemindersPlugin.java");
assert.ok(/areNotificationsEnabled\(\)/.test(plug) && /IMPORTANCE_NONE/.test(plug), "notifications off (or the channel off) is reported to the app");

// ---- iPhone ----
const sched = read("app/ios/App/Shared/SiphonReminders.swift"), notes = read("app/ios/App/App/SiphonNotifications.swift");
const lim = +(sched.match(/static let limit = (\d+)/) || [])[1];
assert.ok(lim > 0 && lim <= 64, `at most 64 booked (iOS's own limit): ${lim}`);
assert.ok(/\.sorted \{ \$0\.at < \$1\.at \}/.test(sched), "the nearest days first");
assert.ok(/tasks\.count \+ 1 > room - after/.test(sched), "a later day that doesn't fit still gets its summary (a room kept per day)");
assert.ok(/PlanDay\(d, plan: plan\)/.test(sched) && /PlanDay\(\$0, plan: state\.plan\)/.test(sched), "each day's time read with the plan's time and zone");
assert.ok(/static func dayAt\(date: String, time: String\?, sent: Date, zone: String\?, tz: TimeZone\) -> Date/.test(sched), "the time-zone trip rule");
assert.ok(/static let nightFrom = 22, nightTo = 7/.test(sched), "the quiet night, as Android");
assert.ok(/significantTimeChangeNotification[\s\S]{0,120}ReminderSchedule\.rebuild\(\)/.test(notes), "a time change while running books everything again");
assert.ok((notes.match(/await ReminderSchedule\.rebuild\(\)/g) || []).length >= 3, "Log It, Undo and snooze book again");
const xc = read("app/ios/App/Tests/StoreTests.swift");
assert.ok(/func testTimeZoneTripAndNightSnooze\(\)/.test(xc), "an XCTest for both rules");
const jc = read(JAVA + "ReminderClock.java");
assert.ok(/NIGHT_FROM = 22, NIGHT_TO = 7/.test(jc), "the same night on Android");

// ---- the app: the plan carries the zone; a resume hands over a fresh plan (refills iOS's 64) ----
const app = read("app/www/app.js");
assert.ok(/Intl\.DateTimeFormat\(\)\.resolvedOptions\(\)\.timeZone/.test(app) && /time: p\.time, zone, made: now/.test(app), "the plan names its time zone");
console.log("test872 ok");
