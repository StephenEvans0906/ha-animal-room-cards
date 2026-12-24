#!/bin/bash
# Runs one test bundle (or one test in it) on the simulator already built by build.sh: test.sh SiphonTests | SiphonUITests | SiphonUITests/SiphonUITests/<test>
set -uo pipefail
N="${1##*/}"
xcodebuild test-without-building -project app/ios/App/App.xcodeproj -scheme Siphon -destination "id=$SIM" -derivedDataPath dd -only-testing:"$1" -resultBundlePath "$N.xcresult" > "$N.log" 2>&1
code=$?
grep -E "Test Case .*(passed|failed|skipped)|error:|Executed [0-9]+ test" "$N.log" | sed "s#$PWD/##" | cut -c1-9000 | sort -u | head -150
[ $code -eq 0 ] || tail -25 "$N.log"
exit $code
