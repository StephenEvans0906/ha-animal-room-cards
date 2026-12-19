#!/bin/bash
# gen.sh <dir> <script...>: run each in <dir> (cwd = dir), stdout+stderr -> <dir>/out/<name>.stdout ; log to runlog
WT=${WT:-/root/w/zw2}
export REPO=$WT REPO_NEW=$WT SIPHON_ROOT=$WT NODE_PATH=$WT/node_modules
d=$1; shift; cd $d; mkdir -p out
for s in "$@"; do b=${s%.js}; s0=$(date +%s); timeout 600 node $s > out/$b.stdout 2>&1; ec=$?; echo "$d/$s exit=$ec $(( $(date +%s)-s0 ))s" | tee -a /root/w/z1h/out/runlog.txt; done
