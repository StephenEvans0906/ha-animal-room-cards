#!/bin/sh
# Runs every D6 repro plus the R5 part C probes, one after another. REPO=<checkout> sh run-all.sh  (outputs in ../../out/d6/)
D=$(cd "$(dirname "$0")" && pwd); O="$D/../../out/d6"; mkdir -p "$O"
for f in d6-lines d6-dupname d6-sync-samename d6-counts d6-avail d6-backdate d6-script-backdate d6-noid-label d6-qr d6-free d6-fresh r5-newpaths r5-buywhat r5-qr2 r5-onelines r5-sync-rename r5-sync-dup2; do
  echo "== $f"; node "$D/$f.js" > "$O/$f.txt" 2>&1; grep -E "^(MIXED|FAIL|PASS)" "$O/$f.txt" | head -20
done
