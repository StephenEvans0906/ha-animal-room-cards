#!/bin/bash
# The App Store's iPhone pictures (codemagic.yaml, siphon-store-pictures): the real app on the biggest iPhone simulator, with the
# made-up tanks and Stephen's own tank photos. Raw screens land in shots/store; scripts/store-shots-ios.js puts them in store/ios.
set -euo pipefail
SIM_KIND=max app/ios/scripts/sim.sh > sim.env
export SIM="$(sed -n 's/^SIM=//p' sim.env)"
grep SIM_NAME sim.env
app/ios/scripts/build.sh &
B=$!
# US English, so the clock and the dates read as they do here
xcrun simctl bootstatus "$SIM" -b > /dev/null
xcrun simctl spawn "$SIM" defaults write -g AppleLocale -string en_US
xcrun simctl spawn "$SIM" defaults write -g AppleLanguages -array en-US
xcrun simctl spawn "$SIM" defaults write -g AppleICUForce12HourTime -bool YES
wait $B
xcrun simctl shutdown "$SIM"; xcrun simctl boot "$SIM"; xcrun simctl bootstatus "$SIM" -b > /dev/null
xcrun simctl status_bar "$SIM" override --time 9:41 --dataNetwork wifi --wifiMode active --wifiBars 3 --cellularMode active --cellularBars 4 --batteryState discharging --batteryLevel 100
TEST_RUNNER_SHOTS_DIR="$PWD/shots/widgets" TEST_RUNNER_SIPHON_PHOTO="$PWD/store/photos/1-betta-planted.jpg" app/ios/scripts/test.sh SiphonTests/WidgetSnapshots # (for the home screen picture)
D="$PWD/shots/store"; mkdir -p "$D"
node app/ios/scripts/seed.js seed.js
{ cat seed.js; printf '\nwindow.__shotGo = "%s"; window.__shotHold = 30000;\n' "$D"; cat app/ios/scripts/store-page.js; } > store.js
export TEST_RUNNER_SIPHON_STORE=1 TEST_RUNNER_SHOTS_DIR="$D" TEST_RUNNER_SIPHON_SEED="$PWD/scripts/emulator/seed-backup.json" TEST_RUNNER_SIPHON_SEED_JS="$PWD/store.js"
app/ios/scripts/test.sh SiphonUITests/SiphonUITests/test6StorePictures
