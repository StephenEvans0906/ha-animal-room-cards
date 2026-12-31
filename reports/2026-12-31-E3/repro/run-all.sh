#!/bin/sh
# E3: every persona, two at a time (REPO=<checkout> sh run-all.sh); outputs in OUT (default ../out)
D=$(cd "$(dirname "$0")" && pwd); export OUT=${OUT:-$D/../out}; mkdir -p "$OUT"
run() { node --expose-gc "$D/e3-sim.js" "$1" > "$OUT/run-$1.log" 2>&1; }
(run planted; run shrimp; run weekend) &
(run fishroom; run lapsed; run free3; run reef; run betta) &
wait
