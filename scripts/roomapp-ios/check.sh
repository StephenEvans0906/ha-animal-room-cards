#!/bin/bash
# The cheap iPhone check for Corkbark or Leaflitter (no Apple account needed): after web.sh, build the app and its widget for
# the simulator unsigned, start it on the newest iPhone simulator and keep a screenshot (shots/<app>/). check.sh <corkbark|leaflitter>
# The same steps as .github/workflows/isopod-ios.yml, on Codemagic's Mac.
set -euo pipefail
APP="$1"
cd "$(dirname "$0")/../.."
ROOT=$(pwd)
case "$APP" in
  corkbark) DIR=apps/reptile; WIDGET=ReptileWidget ;;
  leaflitter) DIR=apps/isopod; WIDGET=IsoWidget ;;
  *) echo "app must be corkbark or leaflitter"; exit 1;;
esac
mkdir -p "shots/$APP"
SIM=$(xcrun simctl list devices available -j | python3 -c "import json,sys,re; d=json.load(sys.stdin)['devices']; c=[(tuple(map(int,re.findall(r'iOS-(\d+)-(\d+)',k)[0])),x['udid']) for k,v in d.items() if re.search(r'iOS-\d+-\d+',k) for x in v if re.fullmatch(r'iPhone \d+( Pro)?( Max)?',x['name'])]; print(sorted(c)[-1][1])")
xcrun simctl boot "$SIM" || true
echo "Building $APP and $WIDGET for the simulator"
xcodebuild build -project "$DIR/ios/App/App.xcodeproj" -scheme App -destination "id=$SIM" -derivedDataPath "$ROOT/dd-$APP" CODE_SIGNING_ALLOWED=NO CODE_SIGN_IDENTITY="" > "$ROOT/$APP-build.log" 2>&1 || { grep -E "error:|fatal" "$ROOT/$APP-build.log" | sort -u | head -80; tail -40 "$ROOT/$APP-build.log"; exit 1; }
APPP=$(ls -d "$ROOT/dd-$APP"/Build/Products/Debug-iphonesimulator/App.app)
[ -d "$APPP/PlugIns/$WIDGET.appex" ] || { echo "::error::the $WIDGET widget isn't embedded"; ls "$APPP/PlugIns" 2>/dev/null || true; exit 1; }
[ ! -e "$APPP/public/link.js" ] || { echo "::error::link.js (the Home Assistant link) is in the app"; exit 1; }
xcrun simctl install "$SIM" "$APPP"
ID=$(/usr/libexec/PlistBuddy -c "Print CFBundleIdentifier" "$APPP/Info.plist"); echo "bundle: $ID"
LAUNCH=$(xcrun simctl launch "$SIM" "$ID"); echo "$LAUNCH"; PID=${LAUNCH##* }
sleep 25
xcrun simctl io "$SIM" screenshot "shots/$APP/1-start.png"
# Running check: ask for the app's process a few times (launchctl alone misfired once, Dec 27 2026); if it really
# quit, keep its crash report and the last two minutes of its log next to the screenshot
# simulator apps are ordinary Mac processes, so the pid simctl launch printed is the surest check (Corkbark's launchctl
# check misfired twice while its log showed it alive and its screenshot showed it running, Dec 27 2026)
running() { { [ -n "$PID" ] && ps -p "$PID" >/dev/null 2>&1; } || xcrun simctl spawn "$SIM" launchctl list 2>/dev/null | grep -q "UIKitApplication:$ID"; }
ok=0; for i in 1 2 3; do if running; then ok=1; break; fi; sleep 5; done
sleep 10; xcrun simctl io "$SIM" screenshot "shots/$APP/2-after.png" || true
if [ "$ok" != 1 ] || ! running; then
  echo "::error::the app isn't running"
  xcrun simctl spawn "$SIM" log show --last 2m --style compact --predicate "process == \"App\" OR subsystem == \"$ID\"" > "shots/$APP/app-log.txt" 2>&1 || true
  cp ~/Library/Logs/DiagnosticReports/App*.ips "shots/$APP/" 2>/dev/null || true
  tail -n 60 "shots/$APP/app-log.txt" 2>/dev/null || true
  exit 1
fi
echo "$APP started fine on the simulator"
