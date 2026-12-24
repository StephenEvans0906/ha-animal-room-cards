#!/bin/bash
# Runs one test bundle on the simulator already built by ios.yml: test.sh SiphonTests | SiphonUITests
set -uo pipefail
xcodebuild test-without-building -project app/ios/App/App.xcodeproj -scheme Siphon -destination "id=$SIM" -derivedDataPath dd -only-testing:"$1" -resultBundlePath "$1.xcresult" > "$1.log" 2>&1
code=$?
grep -E "Test Case .*(passed|failed|skipped)|error:|Executed [0-9]+ test" "$1.log" | sed "s#$PWD/##" | cut -c1-9000 | sort -u | head -150
[ $code -eq 0 ] || tail -25 "$1.log"
exit $code
