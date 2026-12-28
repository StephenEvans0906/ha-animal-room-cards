#!/bin/sh
# R8 part U, the new checks (no old builds needed): the Due First colors and size by the CSS cascade in every card and app,
# Siphon's sync cleaner against the card's readers, and Corkbark vs the Reptiles card on the schedule texts R7 taught readDays.
# Usage: REPO=<main checkout> sh run-r8.sh
HERE=$(cd "$(dirname "$0")" && pwd); OUT=$(cd "$HERE/.." && pwd); REPO=${REPO:-/root/w/r11wU}; export REPO
mkdir -p "$OUT/out"
for x in css-cascade sip-sync-clean sip-clean-table; do echo "== $x"; timeout 900 node "$HERE/$x.js" > "$OUT/out/$x.log" 2>&1; echo "exit $?"; done
node "$HERE/data/cork-r8-shapes.js" && STATE="$OUT/out/state-cork-r8shapes.json" timeout 600 node "$HERE/cork-duefirst.js" > "$OUT/out/cork-duefirst-r8shapes.txt" 2>&1
grep -H "FAIL" "$OUT/out/css-cascade.txt" "$OUT/out/sip-sync-clean.txt" | grep -v "0 FAIL"; grep -H "DIFF rows" "$OUT"/out/cork-duefirst-r8shapes.txt
