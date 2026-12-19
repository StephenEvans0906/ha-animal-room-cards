cd /root/w/z1h/run/2026-12-18-R8/tester; export REPO=/root/w/zw2 NODE_PATH=/root/w/zw2/node_modules
M0="log:10,move:2,etank:2,rename:0,rmrow:0,del:3,eentry:3"
base1() { SKIPDEAD=1 MIX="$M0" TZ=America/Phoenix node run13.js 300 300 1000 > r17_base1.txt 2>&1; }
tokyo() { SKIPDEAD=1 MIX="$M0" DASH=1 TZ=Asia/Tokyo node run13.js 300 300 5000 > r17_tokyo.txt 2>&1; }
base2() { SKIPDEAD=1 MIX="$M0" node run13.js 150 300 9000 > r17_base2.txt 2>&1; }
leg2() { SKIPDEAD=1 LEGACY=2 MIX="$M0" TZ=America/Phoenix node run13.js 400 300 2000 > r17_leg2.txt 2>&1; }
leg1() { SKIPDEAD=1 LEGACY=1 MIX="$M0" node run13.js 300 300 6000 > r17_leg1.txt 2>&1; }
sync() { SYNC=1 SKIPDEAD=1 MIX="$M0" TZ=America/Phoenix node run13.js 400 300 3000 > r17_sync.txt 2>&1; }
syncL() { SYNC=1 SKIPDEAD=1 LEGACY=2 MIX="$M0" node run13.js 300 300 7000 > r17_syncL.txt 2>&1; }
rmrow() { SKIPDEAD=1 MIX="log:10,move:2,etank:2,rename:0,rmrow:1,del:3,eentry:3" TZ=America/Phoenix node run13.js 300 300 4000 > r17_rmrow.txt 2>&1; }
full() { MIX="log:10,move:2,etank:2,rename:1,rmrow:1,del:3,eentry:3" node run13.js 200 300 8000 > r17_full.txt 2>&1; }
rmrow_dead() { MIX="log:10,move:2,etank:2,rename:0,rmrow:1,del:3,eentry:3" node run13.js 150 300 8500 > r17_rmrow_dead.txt 2>&1; }
MR="log:10,move:2,etank:2,rename:1,rmrow:1,del:3,eentry:3"
syncR() { SYNC=1 SKIPDEAD=1 MIX="$MR" TZ=America/Phoenix node run13.js 300 300 3000 > r17_syncR.txt 2>&1; }
syncRL() { SYNC=1 SKIPDEAD=1 LEGACY=2 MIX="$MR" node run13.js 300 300 7000 > r17_syncRL.txt 2>&1; }
for x in "$@"; do s=$(date +%s); $x; echo "$x $(( $(date +%s) - s ))s: $(head -1 r17_$x.txt)" | tee -a z1_times.txt /root/w/z1h/out/runlog.txt; done
