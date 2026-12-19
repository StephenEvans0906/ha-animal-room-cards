#!/bin/bash
# jk.sh <base> <dir> <script...>: like R9 J-K/run.sh; stdout -> <dir>/out/<name>.stdout, stderr -> .err
WT=/root/w/zw2
export REPO=$WT REPO_NEW=$WT NODE_PATH=$WT/node_modules
base=$1; d=$2; shift 2
export J_OUT=$base/repro/out
cd $base/$d; mkdir -p out
for s in "$@"; do b=${s%.js}; s0=$(date +%s); timeout 600 node $s > out/$b.stdout 2> out/$b.err; ec=$?; echo "$base/$d/$s exit=$ec $(( $(date +%s)-s0 ))s" | tee -a /root/w/z1h/out/runlog.txt; done
