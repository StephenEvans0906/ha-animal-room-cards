#!/bin/bash
# The web side of an iPhone build, stamped store "ios": web.sh <build number> <commit> <pro for everyone: true|false>
set -euo pipefail
case "$3" in true|false) ;; *) echo "pro for everyone must be true or false"; exit 1;; esac
cd "$(dirname "$0")/../.."
npm ci
printf '{"number": %s, "commit": "%s", "date": "%s", "store": "ios", "proForAll": %s}\n' "$1" "$2" "$(date -u +%Y-%m-%d)" "$3" | tee www/build.json
npm run card
npx cap sync ios
node ../scripts/ipad-family.js siphon # iPhone only, or iPhone and iPad: store/ipad.json (docs/launch/ipad.md)
node ios/scripts/strip-ha.js # no Home Assistant sign-in or sync code on an iPhone
