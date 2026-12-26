#!/bin/sh
# D2 Siphon screen run: batches of 12 sessions x 300 steps (3,600 steps each), one process at a time, each under 20 minutes.
# REPO=<checkout> sh bigrun.sh   (output in ../../out/siphon-batch-<first seed>.txt; failing traces ../../out/siphon/fail-<seed>.json)
D=$(cd "$(dirname "$0")" && pwd)
mkdir -p "$D/../../out/siphon"
for first in ${SEEDS:-21000 22000 23000}; do
  OUT="$D/../../out/siphon" timeout 1190 node "$D/fuzz.js" batch $first 12 300 > "$D/../../out/siphon-batch-$first.txt" 2>&1
done
