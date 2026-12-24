#!/bin/bash
# Signs the iPhone app with the App Store Connect key and sends it to TestFlight: testflight.sh <build number>
# Needs KEY_ID, ISSUER, KEY_P8 and TEAM in the environment. Nothing secret is printed, and the key file is removed at the end.
# Xcode makes the signing certificate and the profiles itself (-allowProvisioningUpdates), App Group included.
set -euo pipefail
BUILD="$1"
WORK="${RUNNER_TEMP:-/tmp}/siphon-tf"
mkdir -p "$WORK"; chmod 700 "$WORK"
KEY="$WORK/AuthKey_${KEY_ID}.p8"
trap 'rm -rf "$WORK"' EXIT
( umask 077; printf '%s\n' "$KEY_P8" > "$KEY" )
grep -q "BEGIN PRIVATE KEY" "$KEY" || { echo "::error::APP_STORE_CONNECT_KEY_P8 isn't a whole .p8 file: it starts with -----BEGIN PRIVATE KEY-----. Copy all of the file's text into the secret."; exit 1; }
AUTH=(-allowProvisioningUpdates -authenticationKeyPath "$KEY" -authenticationKeyID "$KEY_ID" -authenticationKeyIssuerID "$ISSUER")
show() { grep -E "error:|error |rror:|ITMS|fatal" "$1" | sort -u | head -40 || true; tail -15 "$1"; }

echo "Archiving build $BUILD"
xcodebuild archive -project app/ios/App/App.xcodeproj -scheme Siphon -configuration Release -destination "generic/platform=iOS" -archivePath "$WORK/Siphon.xcarchive" -derivedDataPath "$WORK/dd" \
  DEVELOPMENT_TEAM="$TEAM" CODE_SIGN_STYLE=Automatic CURRENT_PROJECT_VERSION="$BUILD" SIPHON_APP_STORE_ID="${STORE_APP_ID:-}" "${AUTH[@]}" > "$WORK/archive.log" 2>&1 || { show "$WORK/archive.log"; exit 1; }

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
echo "Build $BUILD is with App Store Connect. It shows in TestFlight after Apple has processed it (usually 5 to 30 minutes)."
