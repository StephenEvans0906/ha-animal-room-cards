#!/bin/sh
# Z3: the full random run (about 10 minutes) and the 5,000-entry log run (about 7 minutes). REPO=<checkout> sh runall.sh
D=$(cd "$(dirname "$0")" && pwd); O="$D/../out"
REPO=${REPO:-/root/w/zw3} node "$D/z3.js" 300 pair,two,three,skew,cut,kill,lists,race,late,chaos,imports 1 150 2>&1 | grep -v "tanks .* stale" > "$O/run-final.txt"
REPO=${REPO:-/root/w/zw3} node "$D/z3.js" 25 big 1 80 2>&1 | grep -v "tanks .* stale" > "$O/run-big.txt"
REPO=${REPO:-/root/w/zw3} node "$D/z3-repros.js" > "$O/repros-output.txt" 2>&1
REPO=${REPO:-/root/w/zw3} node "$D/z3-big.js" > "$O/big-timings.txt" 2>&1
