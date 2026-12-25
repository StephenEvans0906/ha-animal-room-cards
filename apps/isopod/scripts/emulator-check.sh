#!/usr/bin/env bash
# The Isopod APK on a running Android emulator: install, open, wait, screenshot; fails on a crash, a stopped app or an
# uncaught page error. Usage: emulator-check.sh <folder with the apk> <out dir>   (run by .github/workflows/isopod-apk.yml)
set -u
APK=$(ls "$1"/*.apk | head -1); OUT="$2"; mkdir -p "$OUT"
adb install -r "$APK" || exit 1
PKG=$(adb shell pm list packages | tr -d '\r' | sed -n 's/^package://p' | grep -E 'isopod' | head -1)
echo "package: $PKG"; [ -n "$PKG" ] || exit 1
adb logcat -c
adb shell monkey -p "$PKG" 1 >/dev/null
sleep 25
adb exec-out screencap -p > "$OUT/1-start.png"
# the bottom bar's Today tab (about 30% across, near the bottom of a 1080x2400 screen), then More
adb shell input tap 324 2300; sleep 3; adb exec-out screencap -p > "$OUT/2-today.png"
adb shell input tap 970 2300; sleep 3; adb exec-out screencap -p > "$OUT/3-more.png"
adb logcat -d > "$OUT/logcat.txt"
if grep -E "FATAL EXCEPTION|AndroidRuntime: Process: $PKG" "$OUT/logcat.txt"; then echo "the app crashed"; exit 1; fi
adb shell pidof "$PKG" >/dev/null || { echo "the app isn't running"; exit 1; }
if grep -E "Capacitor/Console.*Uncaught" "$OUT/logcat.txt"; then echo "page errors (see above)"; exit 1; fi
echo "started fine"
