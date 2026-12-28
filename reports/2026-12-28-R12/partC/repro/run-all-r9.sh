#!/bin/sh
# R9 part C: every R8 part C repro (copied unchanged except the default REPO, now /root/w/r12wC; R8's confirm/r8-gearblank.js
# and confirm/r8-lights.js are byte-identical to r8/r8-gearblank.js and r8/r8-lights.js, run once), then the new R9 ones.
# Outputs in ../out (R8 names kept; R9 ones are r9-*.txt). One process at a time.
# REPO=<checkout> sh run-all-r9.sh      (about 8 minutes)
D=$(cd "$(dirname "$0")" && pwd)
sh "$D/run-all-r8.sh"
for f in r9-blockers r9-temps r9-handover r9-import r9-script r9-renames r9-readers r9-oldnames r9-supplies; do
  echo "== $f"; node "$D/r9/$f.js" > /dev/null 2>&1 || echo "   $f exited non-zero"
done
