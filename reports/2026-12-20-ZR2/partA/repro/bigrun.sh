#!/bin/sh
# The Z2 long run (SEEDS="1000 2000 3000" by default; the first run used 100 200 300): 3 batches of 12 sessions × 300 steps (10,800 steps), one process at a time, each under 20 minutes.
# REPO=<checkout> sh bigrun.sh   (output in ../out/batch-<first seed>.txt)
D=$(dirname "$0")
for first in ${SEEDS:-1000 2000 3000}; do
  timeout 1180 node "$D/fuzz.js" batch $first 12 300 > "$D/../out/batch-$first.txt" 2>&1
done
