#!/bin/sh
# D9 part C: every repro, one after another (single process each). REPO=<checkout> sh run-all.sh
D=$(cd "$(dirname "$0")" && pwd)
for f in c1-fields c1-table c2-startcrash c2-handover-date c2-old c3-save c4-card c5-import c6-sitter c7-comma c8-gear c9-misc c10-halogic; do
  echo "== $f"; node "$D/$f.js" > /dev/null 2>&1 || echo "   $f exited non-zero"
done
