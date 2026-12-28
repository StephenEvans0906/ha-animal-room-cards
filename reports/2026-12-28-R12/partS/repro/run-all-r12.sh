#!/bin/sh
# R12 part S: everything this part ran, in order. Usage: REPO=<checkout> sh run-all-r12.sh   (outputs to OUT/out)
# About 4 min (blockers, walk, kit) + 6 min (app-boot suite) + 19 min (R10's set, D9-R9) + 6 min (the rest): run the four
# lines on their own if a run must stay under 20 minutes.
HERE=$(cd "$(dirname "$0")" && pwd); OUT=$(cd "$HERE/.." && pwd); REPO=${REPO:-/root/w/r12wS}; export REPO; export TZ=America/Phoenix
mkdir -p "$OUT/out"
run() { name=$1; shift; echo "== $name"; timeout 1200 "$@" > "$OUT/out/$name.txt" 2>&1; echo "exit $?"; }
# 1. the blockers, R11 part K's kit checks, the walk and the other r11s-* repros (r11s-today-after.js expects the R11 failure;
#    r12s-today-after.js is its copy for a working Today)
run r12s-today-after node "$HERE/r12s-today-after.js"; run r12s-kit-redraws node "$HERE/r12s-kit-redraws.js"
run K-kit-fallback node "$OUT/partK/repro/kit-fallback.js"; run K-kit-fallback-impact node "$OUT/partK/confirm/kit-fallback-impact.js"
sh "$HERE/run-new-r11.sh"
# 2. the repo's own app-boot tests, as the repo has them (they load the kit now)
sh "$HERE/kit-suite-r12.sh" > "$OUT/out/kit-suite-r12.txt" 2>&1
# 3. R10's set (D9-R9 and part U's Siphon harnesses, then the r10s-* repros)
sh "$HERE/run-new-r10.sh"; sh "$HERE/run-all-r10.sh"
