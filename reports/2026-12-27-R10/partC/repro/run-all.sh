#!/bin/sh
# R7 part C: the R6 part C repros (d9/ and r6-*.js, copied from reports/2026-12-27-R6/partC/repro; confirm/r6-nochange.js
# is the same file as r6-nochange.js) and the new R7 ones. Outputs in ../out. Single process each.
# REPO=<checkout> sh run-all.sh
D=$(cd "$(dirname "$0")" && pwd)
sh "$D/d9/run-all.sh"
for f in r6-confirm r6-readers r6-nochange r6-card r6-junk r7-duefirst r7-script r7-corkbark r7-import r7-card r7-ckedit r7-sitter; do
  echo "== $f"; node "$D/$f.js" > /dev/null 2>&1 || echo "   $f exited non-zero"
done
