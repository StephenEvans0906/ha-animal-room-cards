#!/bin/bash
# Signs Corkbark or Leaflitter with the App Store Connect key and sends it to TestFlight: testflight.sh <corkbark|leaflitter> <build number>
# The room apps' copy of Siphon's app/ios/scripts/testflight.sh (left as it is): the same signing, run after web.sh.
# Needs KEY_ID, ISSUER, KEY_P8 and TEAM in the environment. Nothing secret is printed, and the key file is removed at the end.
# Xcode makes the App Store certificate and profiles itself while exporting (-allowProvisioningUpdates), so the key must be an Admin one.
set -euo pipefail
APP="$1" BUILD="$2"
case "$BUILD" in ''|*[!0-9]*) echo "build number must be digits"; exit 1;; esac
for v in KEY_ID ISSUER TEAM; do printf -v "$v" %s "$(printf %s "${!v}" | tr -d "[:space:]")"; done # a stray space or line break from pasting
cd "$(dirname "$0")/../.."
case "$APP" in
  corkbark) DIR=apps/reptile; WIDGET=ReptileWidget ;;
  leaflitter) DIR=apps/isopod; WIDGET=IsoWidget ;;
  *) echo "app must be corkbark or leaflitter"; exit 1;;
esac
ID=$(node -p "require('./$DIR/app.config.json').appId"); GROUP="group.$ID"
WORK="${RUNNER_TEMP:-/tmp}/$APP-tf"
mkdir -p "$WORK"; chmod 700 "$WORK"
KEY="$WORK/AuthKey_${KEY_ID}.p8"
trap 'rm -rf "$WORK"' EXIT
export KEY_ID ISSUER KEY_P8 TEAM
node scripts/roomapp-ios/apple.js "$ID" key "$KEY"
node scripts/roomapp-ios/apple.js "$ID" check # stops here, in seconds, if something is missing on Apple's side
AUTH=(-allowProvisioningUpdates -authenticationKeyPath "$KEY" -authenticationKeyID "$KEY_ID" -authenticationKeyIssuerID "$ISSUER")
show() { grep -E "error:|error |rror:|ITMS|fatal" "$1" | sort -u | head -40 || true; tail -15 "$1"; }

echo "Archiving $APP build $BUILD"
# Archived unsigned: signing here would want a development profile, and Apple makes none for a team with no registered iPhone.
# The export below signs for the App Store and reads what each part may do (the App Group) from its signature, so a local one goes on first.
xcodebuild archive -project "$DIR/ios/App/App.xcodeproj" -scheme App -configuration Release -destination "generic/platform=iOS" -archivePath "$WORK/App.xcarchive" -derivedDataPath "$WORK/dd" \
  DEVELOPMENT_TEAM="$TEAM" CODE_SIGNING_ALLOWED=NO CURRENT_PROJECT_VERSION="$BUILD" > "$WORK/archive.log" 2>&1 || { show "$WORK/archive.log"; exit 1; }
BUILT=$(ls -d "$WORK"/App.xcarchive/Products/Applications/*.app)
[ -d "$BUILT/PlugIns/$WIDGET.appex" ] || { echo "::error::the $WIDGET widget isn't in the archive"; ls "$BUILT/PlugIns" 2>/dev/null || true; exit 1; }
# The entitlements files in the project hold $(REPTILE_APP_GROUP) / __GROUP__ until Xcode fills them in; codesign reads files as
# they are, so the App Group is written out here, for the app and the widget alike
cat > "$WORK/group.entitlements" <<PLIST
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
  <key>com.apple.security.application-groups</key><array><string>$GROUP</string></array>
</dict></plist>
PLIST
sign() { codesign --force --sign - --timestamp=none "$@"; }
for f in "$BUILT"/Frameworks/* "$BUILT"/PlugIns/*.appex/Frameworks/*; do if [ -e "$f" ]; then sign "$f"; fi; done
for w in "$BUILT"/PlugIns/*.appex; do sign --entitlements "$WORK/group.entitlements" "$w"; done
sign --entitlements "$WORK/group.entitlements" "$BUILT"
for b in "$BUILT" "$BUILT"/PlugIns/*.appex; do
  codesign -d --entitlements - --xml "$b" 2>/dev/null | grep -q "$GROUP" || { echo "::error::$(basename "$b") lost its App Group"; exit 1; }
done
for b in "$BUILT" "$BUILT/PlugIns/$WIDGET.appex"; do
  got=$(/usr/libexec/PlistBuddy -c "Print CFBundleIdentifier" "$b/Info.plist")
  want="$ID"; [ "$b" = "$BUILT" ] || want="$ID.widget"
  [ "$got" = "$want" ] || { echo "::error::$(basename "$b") is $got, not $want"; exit 1; }
done
[ ! -e "$BUILT/public/link.js" ] || { echo "::error::link.js (the Home Assistant link) is in the app"; exit 1; }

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
xcodebuild -exportArchive -archivePath "$WORK/App.xcarchive" -exportOptionsPlist "$WORK/export.plist" -exportPath "$WORK/out" "${AUTH[@]}" > "$WORK/export.log" 2>&1 || { show "$WORK/export.log"; exit 1; }
echo "$APP build $BUILD is with App Store Connect. Apple now processes it (usually 5 to 30 minutes)."
node scripts/roomapp-ios/apple.js "$ID" wait "$BUILD"
# A Pro For Everyone build (the shipped build.json or appconfig.js says so) is marked in TestFlight's What to Test, so
# scripts/roomapp-ios/submit.js refuses to send it to App Review (E9 #3). If it can't be marked, this job fails.
if grep -qsE '"proForAll": *true' "$BUILT/public/build.json" "$BUILT/public/appconfig.js"; then
  echo "::warning::$APP build $BUILD is Pro For Everyone: TestFlight testers only, never App Review"
  node scripts/roomapp-ios/apple.js "$ID" mark "$BUILD"
fi
