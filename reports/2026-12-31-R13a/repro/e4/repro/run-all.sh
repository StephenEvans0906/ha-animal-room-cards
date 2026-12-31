#!/bin/sh
# E4: every repro and persona run, one after another (single process each). REPO=<checkout> sh run-all.sh
# The focused repros (r-*) take about 1-3 minutes each; the personas (p*) 1-6 minutes, p7 about 6.
cd "$(dirname "$0")"
for f in r-govee r-breeding r-import r-weight r-lapse r-free r-polish r-scale; do echo "== $f"; node $f.js > ../out/$f.console.txt 2>&1; grep -E "^(✓|✗)" ../out/$f.txt; done
for f in p1-leopard p2-breeder p3-chameleon p4-frogs p5-free p6-lapse p7-import p8-household; do echo "== $f"; node $f.js > ../out/$f.console.txt 2>&1; tail -1 ../out/$f.txt; done
