#!/bin/sh
# Z4: every step in order. REPO=<checkout> sh OUT/repro/run-all.sh   (outputs in OUT/out/*.txt)
D=$(cd "$(dirname "$0")" && pwd); O="$D/../out"; mkdir -p "$O"
for n in 82 83 84 85 new; do node "$D/make.js" $n > /dev/null 2>&1 || echo "make $n FAILED"; done
for n in 82 83 84 85; do node "$D/upgrade.js" $n > /dev/null 2>&1 || echo "upgrade $n FAILED"; done
node "$D/upgrade-old.js" > /dev/null 2>&1 || echo "upgrade-old FAILED"
node "$D/downgrade.js" > /dev/null 2>&1 || echo "downgrade FAILED"
node "$D/review-sync.js" > /dev/null 2>&1 || echo "review-sync FAILED"
node "$D/mixed.js" > /dev/null 2>&1 || echo "mixed FAILED"
node "$D/free-import.js" > /dev/null 2>&1 || echo "free-import FAILED"
node "$D/cutoff.js" > /dev/null 2>&1 || echo "cutoff FAILED"
node "$D/photo-undo.js" > /dev/null 2>&1 || echo "photo-undo FAILED"
node "$D/tiles-old.js" > /dev/null 2>&1 || echo "tiles-old FAILED"
for n in 82 83; do node "$D/reminders.js" $n > /dev/null 2>&1 || echo "reminders $n FAILED"; done
grep -H "^flagged" -A6 "$O"/*.txt | grep -v "^--$"
