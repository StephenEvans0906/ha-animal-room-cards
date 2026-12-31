#!/bin/sh
# E1: R11 part U's upgrade repros (made data on the old build through its own screens, then main opens the same phone)
# for every released store build. Needs e1-get-builds.sh first.  Usage: REPO=<main checkout> sh e1-run-upgrades.sh
HERE=$(cd "$(dirname "$0")" && pwd); OUT=$(cd "$HERE/.." && pwd); REPO=${REPO:-/root/w/e1w}; export REPO
B="$OUT/builds"; mkdir -p "$OUT/out"
for t in sip-ios100 sip-ios101 sip-ios102 sip-ios104 sip-ios105; do OLD="$B/$t" IOS=1 TAG=$t timeout 1100 node "$HERE/sip-upgrade.js" > "$OUT/out/sip-upgrade-$t.log" 2>&1; echo "sip-upgrade $t exit $?"; done
for t in sip-p108 sip-p109 sip-p110 room-p25; do OLD="$B/$t" TAG=$t timeout 1100 node "$HERE/sip-upgrade.js" > "$OUT/out/sip-upgrade-$t.log" 2>&1; echo "sip-upgrade $t exit $?"; done
for t in room-p56 room-ios100 room-ios101 room-p25 room-ios102; do
  OLD="$B/$t" timeout 1100 node "$HERE/cork-upgrade.js" > "$OUT/out/cork-upgrade-$t.log" 2>&1; echo "cork-upgrade $t exit $?"
  OLD="$B/$t" timeout 1100 node "$HERE/leaf-upgrade.js" > "$OUT/out/leaf-upgrade-$t.log" 2>&1; echo "leaf-upgrade $t exit $?"
done
for f in "$OUT"/out/*-upgrade-*.txt; do printf "%s: %s ok, %s FAIL\n" "$(basename "$f")" "$(grep -c '^ok' "$f")" "$(grep -c '^FAIL' "$f")"; done
