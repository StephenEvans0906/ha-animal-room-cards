#!/bin/bash
# older testers (R5 run10, R6 run11, R7 run12, R8 run13) on 6c8ebce: base1's mix, 50 seeds; probes
while pgrep -f stress14-w1/batch18-z1.sh >/dev/null; do sleep 20; done
export REPO=/root/w/zw2 NODE_PATH=/root/w/zw2/node_modules; M0="log:10,move:2,etank:2,rename:0,rmrow:0,del:3,eentry:3"; mkdir -p /root/w/z1h/out/older
for p in R5:run10 R6:run11 R7:run12 R8:run13; do R=${p%:*}; s=${p#*:}; cd /root/w/z1h/run/2026-12-18-$R/tester; t0=$(date +%s); SKIPDEAD=1 MIX="$M0" TZ=America/Phoenix timeout 600 node $s.js 50 300 1000 > /root/w/z1h/out/older/$R-$s-base1-50.txt 2>&1; echo "$R $s exit=$? $(( $(date +%s)-t0 ))s $(head -1 /root/w/z1h/out/older/$R-$s-base1-50.txt)" | tee -a /root/w/z1h/out/runlog.txt; done
cd /root/w/z1h; R=/root/w/z1h/run
./gen.sh $R/2026-12-18-R6/tester probe11.js probe11b.js
./gen.sh $R/2026-12-18-R7/tester probe12.js probe12b.js
./gen.sh $R/2026-12-18-R8/tester probe13.js
./gen.sh $R/2026-12-18-R9/tester probe14.js
echo OLDERDONE
