#!/bin/bash
# tr.sh : N1R treatment scripts, every (boot, TZ) combination N1R saved, stdout -> out/final/<same name>
WT=${WT:-/root/w/zw2}; export REPO=$WT NODE_PATH=$WT/node_modules
D=/root/w/z1h/run/2026-12-19-N1R/treatment/repro; REF=/root/w/dr/reports/2026-12-19-N1R/treatment/repro/out/final
cd $D; mkdir -p out/final
for js in t*.js smoke.js; do s=${js%.js}; for f in $(ls $REF | grep "^${s}_"); do rest=${f#${s}_}; rest=${rest%.txt}; boot=""; case $rest in app_*) boot=app; tz=${rest#app_};; dash_*) boot=dash; tz=${rest#dash_};; *) tz=$rest;; esac; tzz=$(echo $tz | sed 's#_#/#'); [ "$tz" = America_New_York ] && tzz=America/New_York
  s0=$(date +%s); if [ -n "$boot" ]; then TZ=$tzz BOOT=$boot timeout 600 node $js > out/final/$f 2>&1; else TZ=$tzz timeout 600 node $js > out/final/$f 2>&1; fi; ec=$?
  echo "$D/$js $boot $tzz exit=$ec $(( $(date +%s)-s0 ))s" | tee -a /root/w/z1h/out/runlog.txt; done; done
