#!/bin/sh
# E1: everything, in order (about 25 minutes single-process). Usage: REPO=<main checkout> sh e1-run-all.sh
# The store builds' code comes from git history (git archive, no worktree) into OUT/builds; KEEP=1 keeps that folder.
HERE=$(cd "$(dirname "$0")" && pwd); OUT=$(cd "$HERE/.." && pwd); REPO=${REPO:-/root/w/e1w}; export REPO
mkdir -p "$OUT/out"
sh "$HERE/e1-get-builds.sh"
sh "$HERE/e1-run-upgrades.sh"            # R11 part U's upgrade repros, Siphon side (sip-upgrade.js) for every store build
sh "$HERE/e1-run-room-upgrades.sh"       # cork-upgrade.js / leaf-upgrade.js for every room-app store build
for t in sip-ios102 sip-p110 sip-ios104 sip-ios105 room-p25; do OLD="$OUT/builds/$t" TAG=$t timeout 400 node "$HERE/e1-sip-jobs-upgrade.js" > "$OUT/out/e1-sip-jobs-$t.log" 2>&1; echo "e1-sip-jobs $t exit $?"; done
for t in room-ios101 room-p25 room-ios102; do OLD="$OUT/builds/$t" timeout 500 node "$HERE/e1-room-newfields-upgrade.js" > "$OUT/out/e1-room-newfields-$t.log" 2>&1; echo "e1-room-newfields $t exit $?"; done
TAGS=sip-ios100,sip-ios101,sip-ios102,sip-ios104,sip-ios105,sip-p108,sip-p109,sip-p110,room-p25,room-p56,room-ios100,room-ios101,room-ios102 timeout 1150 node "$HERE/prefs-upgrade.js" > "$OUT/out/prefs-upgrade.log" 2>&1; echo "prefs-upgrade exit $?"
for x in e1-sip e1-cork e1-leaf e1-whatsnew; do timeout 900 node "$HERE/$x.js" > "$OUT/out/$x.log" 2>&1; echo "$x exit $?"; done
grep -H "^FAIL " "$OUT"/out/*.txt
[ "${KEEP:-0}" = 1 ] || rm -rf "$OUT/builds"
