#!/bin/sh
# R6 part C: the D9 part C repros (d9/, outputs in ../out/d9) and the new R6 ones (outputs in ../out). Single process each.
# REPO=<checkout> sh run-all.sh
D=$(cd "$(dirname "$0")" && pwd)
sh "$D/d9/run-all.sh"
for f in r6-confirm r6-readers r6-nochange r6-card r6-junk; do
  echo "== $f"; node "$D/$f.js" > /dev/null 2>&1 || echo "   $f exited non-zero"
done
