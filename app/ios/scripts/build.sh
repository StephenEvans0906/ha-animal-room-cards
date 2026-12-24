#!/bin/bash
# Builds the app, its widgets and the tests for the simulator $SIM, unsigned. The whole log is in build.log.
set -uo pipefail
P=app/ios/App
xcodebuild build-for-testing -project $P/App.xcodeproj -scheme Siphon -destination "id=$SIM" -derivedDataPath dd -IDEBuildingContinueBuildingAfterErrors=YES CODE_SIGN_IDENTITY=- CODE_SIGNING_REQUIRED=NO DEVELOPMENT_TEAM="" > build.log 2>&1
code=$?
if [ $code -ne 0 ]; then grep -E "error:|error |fatal" build.log | sort -u | head -150; tail -30 build.log; exit $code; fi
grep -E "\.swift:[0-9]+:[0-9]+: warning" build.log | grep "$P" | sort -u | head -30 || true
