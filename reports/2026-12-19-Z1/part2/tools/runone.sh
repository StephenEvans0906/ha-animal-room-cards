#!/bin/bash
# runone.sh <cwd> <outname> <cmd...> : runs cmd in cwd with WT env, 10 min timeout, output to OUT/out/<outname>.txt
WT=${WT:-/root/w/zw2}; OUT=/root/w/z1h
cwd=$1; name=$2; shift 2
mkdir -p "$OUT/out/$(dirname "$name")"
export REPO=$WT REPO_NEW=$WT SIPHON_ROOT=$WT NODE_PATH=$WT/node_modules
s0=$(date +%s.%N)
( cd "$cwd" && timeout 600 "$@" ) > "$OUT/out/$name.txt" 2>&1
ec=$?
dt=$(echo "$(date +%s.%N) - $s0" | bc)
printf '\nEXIT %s TIME %.1fs\n' $ec $dt >> "$OUT/out/$name.txt"
printf '%s exit=%s %.1fs\n' "$name" $ec $dt | tee -a $OUT/out/runlog.txt
