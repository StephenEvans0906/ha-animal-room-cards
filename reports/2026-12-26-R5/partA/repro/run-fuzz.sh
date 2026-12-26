#!/bin/sh
# R5 part A: the three D2 fuzzers on the seeds D2 used plus fresh seeds, in batches of 6 sessions x 300 steps (each batch
# one process, well under 20 minutes). REPO=<checkout> sh run-fuzz.sh siphon|corkbark|leaflitter
# Output: ../out/fuzz/<app>-<first seed>.txt ; failing traces ../out/fuzz/<app>/fail-<seed>.json
set -u
D=$(cd "$(dirname "$0")" && pwd); REPO=${REPO:-/root/w/r5wA}; export REPO
app=$1
case $app in
  siphon) S="31000 31006 32000 32006 33000 33006 61000 61006 62000 62006 63000 63006";;
  corkbark) S="41000 41006 42000 42006 43000 43006 71000 71006 72000 72006 73000 73006";;
  leaflitter) S="51000 51006 52000 52006 53000 53006 54000 54006 81000 81006 82000 82006 83000 83006";;
esac
mkdir -p "$D/../out/fuzz/$app"
for first in ${SEEDS:-$S}; do
  OUT="$D/../out/fuzz/$app" timeout 1190 node "$D/d2/$app/fuzz.js" batch $first 6 300 > "$D/../out/fuzz/$app-$first.txt" 2>&1
  echo "$app $first exit $? $(grep TOTAL "$D/../out/fuzz/$app-$first.txt")"
done
