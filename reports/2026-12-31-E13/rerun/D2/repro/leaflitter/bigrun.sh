#!/bin/sh
# D2 Leaflitter run: 3 batches of 12 sessions x 300 steps (10,800 steps), one process at a time, each under 20 minutes.
# REPO=<checkout> sh bigrun.sh   (output in ../../out/leaflitter-batch-<first seed>.txt; failing traces ../../out/leaflitter/fail-<seed>.json)
D=$(cd "$(dirname "$0")" && pwd)
for first in ${SEEDS:-51000 52000 53000}; do
  OUT="$D/../../out/leaflitter" timeout 1190 node "$D/fuzz.js" batch $first 12 300 > "$D/../../out/leaflitter-batch-$first.txt" 2>&1
done
