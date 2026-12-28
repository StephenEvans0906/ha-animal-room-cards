#!/bin/sh
# R12 part C: every R11 part C repro (copied from reports/2026-12-28-R11/partC/repro, unchanged except the default REPO,
# now /root/w/r12wC; r11/r11-tiles.js is also the R11 blocker 7 confirmation, confirm/C/r11-tiles.txt), then the R12 ones.
# Outputs in ../out. One process at a time.   REPO=<checkout> sh run-all-r12.sh   (about 11 minutes)
D=$(cd "$(dirname "$0")" && pwd)
sh "$D/run-all-r11.sh"
for f in r12-tiles r12-delete-contrast; do echo "== $f"; node "$D/r12/$f.js" > /dev/null 2>&1 || echo "   $f exited non-zero"; done
