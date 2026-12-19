cd /root/w/z1h/run/2026-12-18-R5/tester; export REPO=/root/w/zw2 NODE_PATH=/root/w/zw2/node_modules
M0="log:10,move:2,etank:2,rename:0,rmrow:0,del:3,eentry:3"
base1() { SKIPDEAD=1 MIX="$M0" TZ=America/Phoenix node run10.js 300 300 1000 > r14_base1.txt 2>&1; }
tokyo() { SKIPDEAD=1 MIX="$M0" DASH=1 TZ=Asia/Tokyo node run10.js 300 300 5000 > r14_tokyo.txt 2>&1; }
base2() { SKIPDEAD=1 MIX="$M0" node run10.js 150 300 9000 > r14_base2.txt 2>&1; }
leg2() { SKIPDEAD=1 LEGACY=2 MIX="$M0" TZ=America/Phoenix node run10.js 400 300 2000 > r14_leg2.txt 2>&1; }
leg1() { SKIPDEAD=1 LEGACY=1 MIX="$M0" node run10.js 300 300 6000 > r14_leg1.txt 2>&1; }
sync() { SYNC=1 SKIPDEAD=1 MIX="$M0" TZ=America/Phoenix node run10.js 400 300 3000 > r14_sync.txt 2>&1; }
syncL() { SYNC=1 SKIPDEAD=1 LEGACY=2 MIX="$M0" node run10.js 300 300 7000 > r14_syncL.txt 2>&1; }
rmrow() { SKIPDEAD=1 MIX="log:10,move:2,etank:2,rename:0,rmrow:1,del:3,eentry:3" TZ=America/Phoenix node run10.js 300 300 4000 > r14_rmrow.txt 2>&1; }
full() { MIX="log:10,move:2,etank:2,rename:1,rmrow:1,del:3,eentry:3" node run10.js 200 300 8000 > r14_full.txt 2>&1; }
rmrow_dead() { MIX="log:10,move:2,etank:2,rename:0,rmrow:1,del:3,eentry:3" node run10.js 150 300 8500 > r14_rmrow_dead.txt 2>&1; }
for x in "$@"; do s=$(date +%s); $x; echo "$x $(( $(date +%s) - s ))s: $(head -1 r14_$x.txt)" | tee -a z1_times.txt /root/w/z1h/out/runlog.txt; done
