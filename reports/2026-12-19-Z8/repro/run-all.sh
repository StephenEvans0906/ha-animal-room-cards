#!/bin/sh
# Z8: runs every Z8 script in order. REPO=<checkout> sh run-all.sh   (from any directory; needs REPO/node_modules)
set -e
D=$(cd "$(dirname "$0")" && pwd); export REPO="${REPO:-/root/w/zw8}"; export NODE_PATH="$REPO/node_modules"
cd "$D"
node wrap-census.js walk1        > ../out/w1-walk1.txt 2>&1   # fresh phone-only user, first hour (W1's walk) + census; writes out/walk1-state.json
node wrap-census.js walk2        > ../out/w1-walk2.txt 2>&1   # every screen of that room (W1's walk) + census
node wrap-census.js extra-screens > ../out/extra-screens.txt 2>&1 # rest of day one: welcome, samples, sales, Money, Search, limits, reminders, clock
node ha-user.js                  > ../out/ha-user.txt 2>&1    # long-time Home Assistant user: dashboard card + phone signed in to a fake HA
node census-report.js            > /dev/null                   # → out/census.txt, out/census-all.tsv
node a11y-z8.js                  > /dev/null                   # → out/a11y-z8.txt
node a11y-walk.js                > ../out/O-a11y-walk.log 2>&1 # O's walk on this commit → out/a11y-walk.txt
node focus-loss.js               > ../out/O-focus-loss.log 2>&1 # O's focus check → out/focus-loss.txt
node text-scale.js               > ../out/O-text-scale.log 2>&1 # O's 200% CSS list → out/text-scale.txt
node contrast-z8.js              > /dev/null                   # → out/contrast-z8.txt (worst case: both glows stacked)
node contrast-spots.js           > /dev/null                   # → out/contrast-spots.txt (one glow at a time)
python3 widths.py                > /dev/null                   # → out/widths.txt
node store-check.js              > /dev/null                   # → out/store-check.txt
node w1-recheck.js               > /dev/null                   # → out/w1-recheck.txt
echo done
