#!/bin/bash
# run.sh <dir> <script...>: runs each with node, stdout -> out/<name>.stdout, stderr -> out/<name>.err
export J_OUT=/root/w/r7-J/repro/out
d=$1; shift
cd /root/w/r7-J/$d
for s in "$@"; do b=${s%.js}; s0=$(date +%s); timeout 300 node $s > out/$b.stdout 2> out/$b.err; echo "$d/$s exit=$? $(( $(date +%s)-s0 ))s"; done
