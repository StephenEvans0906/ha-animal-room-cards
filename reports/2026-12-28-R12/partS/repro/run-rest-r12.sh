#!/bin/sh
# R12 part S: the tail of run-all-r10.sh (the three form fuzzers after "log", and part U's three harnesses), run on its own
# so each run stays under the helpers' ~20 minute limit. Usage: REPO=<checkout> sh run-rest-r12.sh  (outputs to OUT/out; FUZZ="edit" picks fuzzers, NOU=1 skips part U's three)
HERE=$(cd "$(dirname "$0")" && pwd); OUT=$(cd "$HERE/.." && pwd); REPO=${REPO:-/root/w/r12wS}; export REPO; export TZ=America/Phoenix
mkdir -p "$OUT/out"
run() { name=$1; shift; echo "== $name"; timeout 1200 "$@" > "$OUT/out/$name.txt" 2>&1; echo "exit $?"; }
for c in ${FUZZ:-edit several money}; do run d9s-fuzz-$c node "$HERE/d9s-fuzz-forms.js" $c; done
[ -n "$NOU" ] || for x in sip-sync-clean sip-clean-table css-cascade; do run u-$x node "$HERE/u/$x.js"; done
