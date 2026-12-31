#!/bin/bash
# Signs the iPhone app with the App Store Connect key and sends it to TestFlight: testflight.sh <build number>
# Needs KEY_ID, ISSUER, KEY_P8 and TEAM in the environment. Nothing secret is printed, and the key file is removed at the end.
# Xcode makes the App Store certificate and profiles itself while exporting (-allowProvisioningUpdates), so the key must be an Admin one.
set -euo pipefail
BUILD="$1"
for v in KEY_ID ISSUER TEAM; do printf -v "$v" %s "$(printf %s "${!v}" | tr -d "[:space:]")"; done # a stray space or line break from pasting
WORK="${RUNNER_TEMP:-/tmp}/siphon-tf"
mkdir -p "$WORK"; chmod 700 "$WORK"
KEY="$WORK/AuthKey_${KEY_ID}.p8"
trap 'rm -rf "$WORK"' EXIT
cd "$(dirname "$0")/../../.."
export KEY_ID ISSUER KEY_P8 TEAM
node app/ios/scripts/apple.js key "$KEY"
node app/ios/scripts/apple.js check # stops here, in seconds, if something is missing on Apple's side
AUTH=(-allowProvisioningUpdates -authenticationKeyPath "$KEY" -authenticationKeyID "$KEY_ID" -authenticationKeyIssuerID "$ISSUER")
show() { grep -E "error:|error |rror:|ITMS|fatal" "$1" | sort -u | head -40 || true; tail -15 "$1"; }

echo "Archiving build $BUILD"
# Archived unsigned: signing here would want a development profile, and Apple makes none for a team with no registered iPhone.
# The export below signs for the App Store and reads what each part may do (the App Group) from its signature, so a local one goes on first.
xcodebuild archive -project app/ios/App/App.xcodeproj -scheme Siphon -configuration Release -destination "generic/platform=iOS" -archivePath "$WORK/Siphon.xcarchive" -derivedDataPath "$WORK/dd" \
  DEVELOPMENT_TEAM="$TEAM" CODE_SIGNING_ALLOWED=NO CURRENT_PROJECT_VERSION="$BUILD" SIPHON_APP_STORE_ID="${STORE_APP_ID:-6851736963}" > "$WORK/archive.log" 2>&1 || { show "$WORK/archive.log"; exit 1; }
BUILT=$(ls -d "$WORK"/Siphon.xcarchive/Products/Applications/*.app)
sign() { codesign --force --sign - --timestamp=none "$@"; }
for f in "$BUILT"/Frameworks/* "$BUILT"/PlugIns/*.appex/Frameworks/*; do if [ -e "$f" ]; then sign "$f"; fi; done
for w in "$BUILT"/PlugIns/*.appex; do sign --entitlements app/ios/App/Widgets/SiphonWidgets.entitlements "$w"; done
sign --entitlements app/ios/App/App/Siphon.entitlements "$BUILT"
for b in "$BUILT" "$BUILT"/PlugIns/*.appex; do
  codesign -d --entitlements - --xml "$b" 2>/dev/null | grep -q "group.app.siphon.tanks" || { echo "::error::$(basename "$b") lost its App Group"; exit 1; }
done

cat > "$WORK/export.plist" <<PLIST
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
  <key>method</key><string>app-store-connect</string>
  <key>destination</key><string>upload</string>
  <key>teamID</key><string>$TEAM</string>
  <key>signingStyle</key><string>automatic</string>
  <key>manageAppVersionAndBuildNumber</key><false/>
  <key>uploadSymbols</key><true/>
</dict></plist>
PLIST
echo "Signing and uploading to App Store Connect"
xcodebuild -exportArchive -archivePath "$WORK/Siphon.xcarchive" -exportOptionsPlist "$WORK/export.plist" -exportPath "$WORK/out" "${AUTH[@]}" > "$WORK/export.log" 2>&1 || { show "$WORK/export.log"; exit 1; }
echo "Build $BUILD is with App Store Connect. Apple now processes it (usually 5 to 30 minutes)."
node app/ios/scripts/apple.js wait "$BUILD"
# A Pro For Everyone build (the shipped build.json says so) is marked in TestFlight's What to Test, so
# scripts/ios-submit-siphon.js refuses to send it to App Review (E9 #3). If it can't be marked, this job fails.
if grep -qE '"proForAll": *true' "$BUILT/public/build.json" 2>/dev/null; then
  echo "::warning::build $BUILD is Pro For Everyone: TestFlight testers only, never App Review"
  node app/ios/scripts/apple.js mark "$BUILD"
fi
