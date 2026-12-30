#!/bin/bash
# The web side of a Corkbark or Leaflitter iPhone build, stamped store "ios" and cut down like the Google Play one
# (scripts/roomapp-store.js: no test switches, no owner-only Home Assistant link, the release name), then the iOS project.
#   web.sh <corkbark|leaflitter> <build number> <commit> <pro for everyone: true|false>
# The room apps' copy of Siphon's app/ios/scripts/web.sh (left as it is). Used by codemagic.yaml's corkbark-* / leaflitter-*.
set -euo pipefail
APP="$1" BUILD="$2" COMMIT="$3" PRO="$4"
case "$PRO" in true|false) ;; *) echo "pro for everyone must be true or false"; exit 1;; esac
case "$BUILD" in ''|*[!0-9]*) echo "build number must be digits"; exit 1;; esac
cd "$(dirname "$0")/../.."
case "$APP" in
  corkbark) DIR=apps/reptile ;;
  leaflitter) DIR=apps/isopod ;;
  *) echo "app must be corkbark or leaflitter"; exit 1;;
esac
cd "$DIR"
NAME=$(node -p "require('./app.config.json').appName"); ID=$(node -p "require('./app.config.json').appId")
npm ci --no-audit --no-fund
if [ "$APP" = corkbark ]; then
  REPTILE_RELEASE=1 node scripts/configure.js # leaves out www/link.js (the owner-only Home Assistant link)
  printf '{"number": %s, "commit": "%s", "date": "%s", "store": "ios", "proForAll": %s}\n' "$BUILD" "$COMMIT" "$(date -u +%Y-%m-%d)" "$PRO" | tee www/build.json
  node ../../scripts/roomapp-store.js www --name "$NAME" --id "$ID"
  npx cap sync ios
  node ../../scripts/ipad-family.js corkbark # iPhone only, or iPhone and iPad: store/ipad.json (docs/launch/ipad.md)
  [ -f ios/App/Reptile.xcconfig ] || { echo "::error::ios/App/Reptile.xcconfig wasn't made"; exit 1; }
else
  [ "$(node -p "require('./app.config.json').proOnSale")" = "true" ] || { echo "::error::apps/isopod/app.config.json has proOnSale false: a store build couldn't sell Pro"; exit 1; }
  # the widget target is added with Ruby's xcodeproj gem (it comes with CocoaPods on Codemagic's Macs)
  ruby -e 'require "xcodeproj"' 2>/dev/null || gem install xcodeproj --no-document || sudo gem install xcodeproj --no-document
  P=0; [ "$PRO" = true ] && P=1
  BUILD_NUMBER="$BUILD" GITHUB_SHA="$COMMIT" ISO_RELEASE=1 ISO_STORE=ios ISO_PRO_FOR_ALL="$P" node scripts/build.js
  node ../../scripts/roomapp-store.js www --name "$NAME" --id "$ID"
  node scripts/ios.js # cap add ios, the IsoWidget extension, App Group, icon, Info.plist, then cap sync ios
  grep -q "IsoWidget.appex" ios/App/App.xcodeproj/project.pbxproj || { echo "::error::the IsoWidget extension isn't in the Xcode project"; exit 1; }
fi
# never the owner-only link in an iPhone build, in www or in the copy inside the app
if [ -e www/link.js ] || [ -e ios/App/App/public/link.js ]; then echo "::error::link.js (the Home Assistant link) is in an iPhone build"; exit 1; fi
grep -q '"store": *"ios"' www/build.json www/appconfig.js 2>/dev/null || { echo "::error::the build isn't stamped store ios"; exit 1; }
echo "$NAME ($ID) build $BUILD: web files and iOS project ready"
