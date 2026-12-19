cd /root/w/h9; export REPO=/root/w/repo
M0="log:10,move:2,etank:2,rename:0,rmrow:0,del:3,eentry:3"
base1() { SKIPDEAD=1 MIX="$M0" TZ=America/Phoenix node run14.js 300 300 1000 > r18b_base1.txt 2>&1; }
tokyo() { SKIPDEAD=1 MIX="$M0" DASH=1 TZ=Asia/Tokyo node run14.js 300 300 5000 > r18b_tokyo.txt 2>&1; }
base2() { SKIPDEAD=1 MIX="$M0" node run14.js 150 300 9000 > r18b_base2.txt 2>&1; }
leg2() { SKIPDEAD=1 LEGACY=2 MIX="$M0" TZ=America/Phoenix node run14.js 400 300 2000 > r18b_leg2.txt 2>&1; }
leg1() { SKIPDEAD=1 LEGACY=1 MIX="$M0" node run14.js 300 300 6000 > r18b_leg1.txt 2>&1; }
sync() { SYNC=1 SKIPDEAD=1 MIX="$M0" TZ=America/Phoenix node run14.js 400 300 3000 > r18b_sync.txt 2>&1; }
syncL() { SYNC=1 SKIPDEAD=1 LEGACY=2 MIX="$M0" node run14.js 300 300 7000 > r18b_syncL.txt 2>&1; }
rmrow() { SKIPDEAD=1 MIX="log:10,move:2,etank:2,rename:0,rmrow:1,del:3,eentry:3" TZ=America/Phoenix node run14.js 300 300 4000 > r18b_rmrow.txt 2>&1; }
full() { MIX="log:10,move:2,etank:2,rename:1,rmrow:1,del:3,eentry:3" node run14.js 200 300 8000 > r18b_full.txt 2>&1; }
rmrow_dead() { MIX="log:10,move:2,etank:2,rename:0,rmrow:1,del:3,eentry:3" node run14.js 150 300 8500 > r18b_rmrow_dead.txt 2>&1; }
MR="log:10,move:2,etank:2,rename:1,rmrow:1,del:3,eentry:3"
syncR() { SYNC=1 SKIPDEAD=1 MIX="$MR" TZ=America/Phoenix node run14.js 300 300 3000 > r18b_syncR.txt 2>&1; }
syncRL() { SYNC=1 SKIPDEAD=1 LEGACY=2 MIX="$MR" node run14.js 300 300 7000 > r18b_syncRL.txt 2>&1; }
# R9 extras (new): "lots" typed in Edit Tank (text:1), so base.textHist is exercised
MT="log:10,move:2,etank:2,rename:0,rmrow:0,text:1,del:3,eentry:3"
textP() { SKIPDEAD=1 MIX="$MT" TZ=America/Phoenix node run14.js 300 300 1000 > r18b_textP.txt 2>&1; }
textL() { SKIPDEAD=1 LEGACY=2 MIX="$MT" TZ=America/Phoenix node run14.js 300 300 2000 > r18b_textL.txt 2>&1; }
syncRLT() { SYNC=1 SKIPDEAD=1 LEGACY=2 MIX="log:10,move:2,etank:2,rename:1,rmrow:1,text:1,del:3,eentry:3" node run14.js 300 300 7000 > r18b_syncRLT.txt 2>&1; }
for x in "$@"; do s=$(date +%s); $x; echo "$x $(( $(date +%s) - s ))s: $(head -1 r18b_$x.txt)" >> r18b_times.txt; done
