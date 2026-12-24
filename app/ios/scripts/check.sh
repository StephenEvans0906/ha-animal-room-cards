#!/bin/bash
# Everything on the simulator, in one go (codemagic.yaml): pick an iPhone, build, draw every widget, drive the app.
# Works with the bash 3.2 that macOS has. Pictures land in shots/, contact sheets in sheets/, logs in *.log.
set -euo pipefail
app/ios/scripts/sim.sh > sim.env
export SIM="$(sed -n 's/^SIM=//p' sim.env)"
grep SIM_NAME sim.env
[ -n "$SIM" ] || { echo "no simulator"; exit 1; }
app/ios/scripts/build.sh
node app/ios/scripts/seed.js "$PWD/seed.js"
export TEST_RUNNER_SIPHON_PHOTO="$PWD/store/photos/1-betta-planted.jpg" TEST_RUNNER_SIPHON_SEED="$PWD/scripts/emulator/seed-backup.json" TEST_RUNNER_SIPHON_SEED_JS="$PWD/seed.js"
bad=0
TEST_RUNNER_SHOTS_DIR="$PWD/shots/widgets" app/ios/scripts/test.sh SiphonTests || bad=1
xcrun simctl status_bar "$SIM" override --time 9:41 --batteryState charged --batteryLevel 100 --wifiBars 3 --cellularBars 4 || true
TEST_RUNNER_SHOTS_DIR="$PWD/shots/app" app/ios/scripts/test.sh SiphonUITests || bad=1
{ python3 -m venv .pil && .pil/bin/pip install --quiet pillow && .pil/bin/python app/ios/scripts/sheet.py shots sheets; } || echo "no contact sheets this time"
exit $bad
