#!/bin/sh
# R5 part D: every repro, one at a time.  REPO=<checkout> sh run-r5D.sh   (from any directory; REPO defaults to /root/w/r5wD)
D=$(cd "$(dirname "$0")" && pwd); O="$D/../out"; export REPO="${REPO:-/root/w/r5wD}"; mkdir -p "$O/d8"
for f in "$D"/d7/*.js; do node "$f" > "$O/$(basename "$f" .js).txt" 2>&1; done          # D7 repros (copies; see report for changes)
node "$D/r5/leaf-label-text.js" > "$O/r5-leaf-label-text.txt" 2>&1
cd "$D/d8"
for s in findings menu-check quick-chips money-tab iso-popup r5-checks axe-sanity axe-sanity-rooms; do node $s.js > "$O/d8/$s.txt" 2>&1; done
node axe-siphon.js > "$O/d8/axe-siphon.log" 2>&1; node axe-rooms.js corkbark > "$O/d8/axe-corkbark.log" 2>&1; node axe-rooms.js leaflitter > "$O/d8/axe-leaflitter.log" 2>&1
sh walks.sh > "$O/d8/walks.log" 2>&1   # the D8 walks (about 17 minutes)
echo done
