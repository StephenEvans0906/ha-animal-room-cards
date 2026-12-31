#!/bin/sh
# E11: every measurement, one after another (single process each; the big ones take 2-15 minutes on a quiet machine).
#   REPO=<checkout> sh run-all.sh
cd "$(dirname "$0")"
N="node --max-old-space-size=6000"
# Siphon
for s in "5 1" "20 5" "50 10"; do $N s-scale.js $s > ../out/s-scale-$(echo $s | tr ' ' x).txt 2>&1; done
$N s-import.js 1000 > ../out/s-import-50x10.txt 2>&1; $N s-import.js 4000 > ../out/s-import-50x10-big.txt 2>&1; $N s-import.js 16000 >> ../out/s-import-50x10-big.txt 2>&1
$N s-rename.js; $N s-full.js; TORN=1 $N s-full.js
# Corkbark
for s in "50 1 2" "500 1 10" "500 5 10"; do $N c-scale.js $s > ../out/c-scale-$(echo $s | cut -d' ' -f1,2 | tr ' ' x).txt 2>&1; done
$N c-govee.js 50 1 10; $N c-govee.js 500 1 10
$N c-full.js > ../out/c-full.txt 2>&1; TORN=1 $N c-full.js > ../out/c-full-torn.txt 2>&1
# Leaflitter
$N l-scale.js 3 10 14 > ../out/l-scale-30x14.txt 2>&1; NORENAME=1 $N l-scale.js 30 10 56 > ../out/l-scale-300x56.txt 2>&1
$N l-rename.js 3 10 14; ONLYKILL=1 KILL=15 $N l-rename.js 3 10 14 > ../out/l-rename-kill.txt 2>&1
$N l-import.js 25 100 300 > ../out/l-import.txt 2>&1
RSLACK=500000 $N l-full.js > ../out/l-full.txt 2>&1
# profiles (inspector, written as .cpuprofile to the temp folder, summarised into out/prof-*.txt)
for p in siphon-boot siphon-wc cork-boot cork-fed leaf-tab; do $N p-one.js $p > /dev/null 2>&1; done
