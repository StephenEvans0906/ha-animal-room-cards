#!/bin/sh
# R10 part C: every R9 part C repro (copied unchanged except the default REPO, now /root/w/r11wC; R9's confirm/r9-blockers.js
# and confirm/r8-gearblank.js are byte-identical to r9/r9-blockers.js and r8/r8-gearblank.js, run once), then the new R10
# ones in r10/. Outputs in ../out (earlier names kept; R10 ones are r10-*.txt). One process at a time.
# REPO=<checkout> sh run-all-r10.sh      (about 12 minutes)
D=$(cd "$(dirname "$0")" && pwd)
sh "$D/run-all-r9.sh"
for f in r10-oldlong r10-makeanimals r10-gear r10-script r10-temps r10-misc r10-samples; do
  echo "== $f"; node "$D/r10/$f.js" > /dev/null 2>&1 || echo "   $f exited non-zero"
done
