#!/bin/sh
# D2 Corkbark run: 3 batches of 12 sessions x 300 steps (10,800 steps), one process at a time, each under 20 minutes.
# REPO=<checkout> sh bigrun.sh   (output in ../../out/corkbark-batch-<first seed>.txt; failing traces ../../out/corkbark/fail-<seed>.json)
D=$(cd "$(dirname "$0")" && pwd)
for first in ${SEEDS:-41000 42000 43000}; do
  OUT="$D/../../out/corkbark" timeout 1190 node "$D/fuzz.js" batch $first 12 300 > "$D/../../out/corkbark-batch-$first.txt" 2>&1
done
