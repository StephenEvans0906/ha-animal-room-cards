#!/usr/bin/env bash
# Reminders in real life, on an Android emulator or a test phone over adb (docs/playbook/device-checks.md).
# Not run in CI (each step needs an installed app with reminders turned on, and minutes of waiting); run it by hand:
#   scripts/device/reminders-adb.sh <package>     e.g. app.siphon.tanks, app.onemoretank.reptiles, app.onemoretank.isopods
# Turn Phone Reminders on in the app first. Each step prints the app's pending alarms so you can see the reminder is still
# set (and set once): after a restart, in Doze, after a time-zone change, after a clock change, after an app update.
set -u
PKG="${1:?usage: reminders-adb.sh <package>}"
alarms() { echo "--- alarms for $PKG ($1)"; adb shell dumpsys alarm | grep -A3 "$PKG" | grep -E "type=|when|origWhen|tag=" | head -20; }
wait_boot() { adb wait-for-device; until [ "$(adb shell getprop sys.boot_completed | tr -d '\r')" = "1" ]; do sleep 2; done; sleep 20; }
alarms "now"
echo "== 1. exact alarms not allowed (Android 12+): the app must not ask, and the alarm is still set (inexact)"
adb shell appops get "$PKG" SCHEDULE_EXACT_ALARM
echo "== 2. restart"
adb reboot; wait_boot; alarms "after restart (BOOT_COMPLETED: Siphon ReminderBootReceiver, plugin LocalNotificationRestoreReceiver)"
echo "== 3. Doze: the alarm is allowWhileIdle, so it still goes off"
adb shell dumpsys battery unplug; adb shell dumpsys deviceidle force-idle; adb shell dumpsys deviceidle get deep; alarms "in Doze"
adb shell dumpsys deviceidle unforce; adb shell dumpsys battery reset
echo "== 4. battery saver"
adb shell settings put global low_power 1; alarms "battery saver on"; adb shell settings put global low_power 0
echo "== 5. time zone change (travel): Siphon moves its reminder to the same clock time; Corkbark / Leaflitter on next open"
ZONE=$(adb shell getprop persist.sys.timezone | tr -d '\r')
adb shell service call alarm 3 s16 America/New_York >/dev/null; sleep 5; alarms "in New York"
adb shell service call alarm 3 s16 "$ZONE" >/dev/null; sleep 5; alarms "back in $ZONE"
echo "== 6. swiped away from Recents: alarms stay (a Force Stop in Settings clears them until the app opens again)"
adb shell am kill "$PKG"; alarms "after the app was killed"
echo "== 7. many reminders: Android caps an app at 500 pending alarms; each app keeps one (Siphon) or up to 7/14 (Corkbark/Leaflitter)"
adb shell dumpsys alarm | grep -c "$PKG" || true
echo "Done. Each step should list the reminder alarm once, at the time picked in the app."
