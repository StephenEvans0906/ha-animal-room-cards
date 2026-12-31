#!/bin/sh
# E1: the Corkbark and Leaflitter upgrade repros for every released store build (cork-lib.js now loads every file
# configure.js copies; iso-kit.js works with main's rig). Usage: REPO=<main checkout> sh e1-run-room-upgrades.sh
HERE=$(cd "$(dirname "$0")" && pwd); OUT=$(cd "$HERE/.." && pwd); REPO=${REPO:-/root/w/e1w}; export REPO
B="$OUT/builds"
for t in room-p56 room-ios100 room-ios101 room-p25 room-ios102; do
  OLD="$B/$t" timeout 1100 node "$HERE/cork-upgrade.js" > "$OUT/out/cork-upgrade-$t.log" 2>&1; echo "cork-upgrade $t exit $?"
  OLD="$B/$t" timeout 1100 node "$HERE/leaf-upgrade.js" > "$OUT/out/leaf-upgrade-$t.log" 2>&1; echo "leaf-upgrade $t exit $?"
done
for f in "$OUT"/out/cork-upgrade-*.txt "$OUT"/out/leaf-upgrade-*.txt; do printf "%s: %s ok, %s FAIL\n" "$(basename "$f")" "$(grep -c '^ok' "$f")" "$(grep -c '^FAIL ' "$f")"; done
