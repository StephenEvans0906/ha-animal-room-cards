#!/bin/sh
# ZR part B. Run from anywhere: REPO=<checkout> [BASE=<Z3 checkout 6c8ebce>] sh runall.sh
# About 13 min per chaos run (13 scenarios x 300 sessions), single process.
D=$(cd "$(dirname "$0")" && pwd); O="$D/../out"; R=${REPO:-/root/w/zrwB}
REPO=$R node "$D/z3-repros.js"            > "$O/repros-output.txt" 2>&1   # Z3 fixed cases (findings 1-7)
REPO=$R node "$D/zr-newtank-left.js"      > "$O/newtank-left-output.txt" 2>&1
REPO=$R node "$D/zr-gear-stamp.js"        > "$O/gear-stamp-output.txt" 2>&1
REPO=$R node "$D/zr-loop-replay.js"       > "$O/loop-replay-254.txt" 2>&1
REPO=$R node "$D/zr-loop-replay.js" "$O/loop-fixture-race-35.json" p1-tank > "$O/loop-replay-35.txt" 2>&1
REPO=$R node "$D/zr-dash-addtank.js"      > "$O/dash-addtank-output.txt" 2>&1
REPO=$R node "$D/z3.js" 300 pair,two,three,skew,cut,kill,lists,race,late,chaos,imports,cutw,latew 1 150 > "$O/run-final.txt" 2>&1
REPO=$R node "$D/z3.js" 300 pair,two,three,skew,cut,kill,lists,race,late,chaos,imports,cutw,latew 70001 150 > "$O/run-fresh.txt" 2>&1
REPO=$R node "$D/z3.js" 25 big 1 80 > "$O/run-big.txt" 2>&1
[ -n "$BASE" ] && REPO=$BASE node "$D/z3.js" 300 pair,two,three,skew,cut,kill,lists,race,late,chaos,imports 1 150 > "$O/run-baseline-6c8ebce.txt" 2>&1
