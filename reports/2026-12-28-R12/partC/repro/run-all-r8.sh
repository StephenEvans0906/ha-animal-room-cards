#!/bin/sh
# R8 part C: every R7 part C repro (copied unchanged except the default REPO, now /root/w/r12wC) and the R7 confirm/ ones,
# then the new R8 ones in r8/. Outputs in ../out (R7 names kept; R8 ones are r8-*.txt). One process at a time.
# REPO=<checkout> sh run-all-r8.sh      (about 7 minutes)
D=$(cd "$(dirname "$0")" && pwd)
sh "$D/run-all.sh"
echo "== confirm/css"; node "$D/confirm/css/cascade.js" > "$D/../out/confirm-cascade.txt" 2>&1; node "$D/confirm/css/spec.js" > "$D/../out/confirm-spec.txt" 2>&1
# confirm/r6-nochange.js is byte-identical to r6-nochange.js (run above)
for f in r8-duefirst r8-cascade r8-lights r8-gearblank r8-rows r8-script r8-celsius r8-cultures r8-clutch; do
  echo "== $f"; node "$D/r8/$f.js" > /dev/null 2>&1 || echo "   $f exited non-zero"
done
