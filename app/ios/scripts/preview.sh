#!/bin/bash
# The App Store app preview (codemagic.yaml, siphon-store-preview): the real app on the biggest iPhone simulator, with the same
# made-up tanks and tank photos as the pictures, walked through by preview-page.js and SiphonUITests/test7StorePreview while
# this records the screen. The raw recording lands in shots/preview/raw.mov; scripts/store-preview-ios.sh makes the upload files.
set -euo pipefail
SIM_KIND=max app/ios/scripts/sim.sh > sim.env
export SIM="$(sed -n 's/^SIM=//p' sim.env)"
grep SIM_NAME sim.env
app/ios/scripts/build.sh &
B=$!
xcrun simctl bootstatus "$SIM" -b > /dev/null
xcrun simctl spawn "$SIM" defaults write -g AppleLocale -string en_US
xcrun simctl spawn "$SIM" defaults write -g AppleLanguages -array en-US
xcrun simctl spawn "$SIM" defaults write -g AppleICUForce12HourTime -bool YES
wait $B
xcrun simctl shutdown "$SIM"; xcrun simctl boot "$SIM"; xcrun simctl bootstatus "$SIM" -b > /dev/null
xcrun simctl status_bar "$SIM" override --time 9:41 --dataNetwork wifi --wifiMode active --wifiBars 3 --cellularMode active --cellularBars 4 --batteryState discharging --batteryLevel 100
D="$PWD/shots/preview"; rm -rf "$D"; mkdir -p "$D"
node app/ios/scripts/seed.js seed.js
{ cat seed.js; printf '\nwindow.__shotGo = "%s";\n' "$D"; cat app/ios/scripts/preview-page.js; } > preview.js
# the recorder: started and stopped by the test through files (rec-start, rec-stop); "recording" tells it the first frame is in
(
  while [ ! -f "$D/rec-start" ]; do sleep 0.2; done
  xcrun simctl io "$SIM" recordVideo --codec h264 --force "$D/raw.mov" > "$D/rec.log" 2>&1 &
  R=$!
  for _ in $(seq 1 100); do grep -qi "started" "$D/rec.log" 2>/dev/null && break; sleep 0.1; done
  date +%s > "$D/recording"
  for _ in $(seq 1 900); do [ -f "$D/rec-stop" ] && break; sleep 0.2; done
  kill -INT $R; wait $R || true
  echo "recorder stopped"
) &
W=$!
export TEST_RUNNER_SIPHON_PREVIEW=1 TEST_RUNNER_SHOTS_DIR="$D" TEST_RUNNER_SIPHON_SEED="$PWD/scripts/emulator/seed-backup.json" TEST_RUNNER_SIPHON_SEED_JS="$PWD/preview.js"
set +e
app/ios/scripts/test.sh SiphonUITests/SiphonUITests/test7StorePreview; code=$?
set -e
touch "$D/rec-start" "$D/rec-stop"; wait $W || true
ls -la "$D"; cat "$D/rec.log" || true
[ -s "$D/raw.mov" ] || { echo "no recording"; exit 1; }
exit $code
