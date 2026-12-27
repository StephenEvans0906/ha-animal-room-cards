#!/bin/sh
# Runs every part L repro one after another. REPO=<checkout> sh repro/run-all.sh  (d9L-fields.js is long: ~13 min; set SKIP_FIELDS=1 to skip it)
D=$(cd "$(dirname "$0")" && pwd)
: "${REPO:=/root/w/r10wL}"; export REPO
for f in "$D"/*.js; do
  b=$(basename "$f" .js); case $b in lib|oldseed) continue;; esac
  [ "$b" = d9L-fields ] && [ -n "$SKIP_FIELDS" ] && continue
  s=$(date +%s); timeout 1200 node "$f" > "$D/../out/$b.stdout" 2>&1; rc=$?; echo "$b rc=$rc $(( $(date +%s)-s ))s"
done
