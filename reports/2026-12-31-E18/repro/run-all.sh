#!/bin/sh
# E18: every repro, one after another. REPO=<checkout> sh run-all.sh   (outputs in ../out/)
D=$(cd "$(dirname "$0")" && pwd)
for f in odds-check genetics-findings hets-read incubation flow flow2; do echo "== $f"; node "$D/$f.js" > /dev/null 2>&1 && echo ok || echo "exit $?"; done
node "$D/probe1.js" rm > "$D/../out/probe1-readmorph.txt"; node "$D/probe1.js" pair > "$D/../out/probe1-pairs.txt"
