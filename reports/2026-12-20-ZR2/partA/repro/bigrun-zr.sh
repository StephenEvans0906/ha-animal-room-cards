#!/bin/sh
# ZR part A screen run (ZR2 part A ran SEEDS="15000 16000 17000", then SEEDS=18000): 3 batches of 12 sessions x 300 steps (10,800 steps), fresh seeds, one process at a time, each under 20 minutes.
# REPO=<checkout> sh bigrun-zr.sh   (output in ../out/batch-<first seed>.txt; failing traces ../out/fail-<seed>.json)
D=$(dirname "$0")
for first in ${SEEDS:-11000 12000 13000}; do
  timeout 1190 node "$D/fuzz.js" batch $first 12 300 > "$D/../out/batch-$first.txt" 2>&1
done
