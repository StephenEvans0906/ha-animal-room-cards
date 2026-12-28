#!/bin/sh
# R12 part S: run every jsdom test that boots the Siphon app through the repo's own test/app-boot.js, unchanged
# (on 9ed1663 app-boot.js loads apps/shared/appkit.js itself, R11 finding 8), and record pass/fail.
# Usage: REPO=<checkout> sh kit-suite-r12.sh   (runs from REPO; outputs to OUT/out/kit12-<test>.txt)
HERE=$(cd "$(dirname "$0")" && pwd); OUT=$(cd "$HERE/.." && pwd); REPO=${REPO:-/root/w/r12wS}; mkdir -p "$OUT/out"
cd "$REPO"; pass=0; fail=0
for t in $(grep -l "app-boot" test/test*.js | sort -V); do
  n=$(basename $t .js); timeout 300 node $t > "$OUT/out/kit12-$n.txt" 2>&1; a=$?
  if [ $a = 0 ]; then pass=$((pass+1)); rm -f "$OUT/out/kit12-$n.txt"; else fail=$((fail+1)); echo "$n FAIL exit $a"; fi
done
echo "app-boot tests: $pass pass, $fail fail"
