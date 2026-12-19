cd /root/w/h6; export REPO=/root/w/repo
M0="log:10,move:2,etank:2,rename:0,rmrow:0,del:3,eentry:3"
leg2n() { NONAMEADDED=0 SKIPDEAD=1 LEGACY=2 MIX="$M0" TZ=America/Phoenix node run11.js 400 300 2000 > r15x_leg2_noadded.txt 2>&1; }
syncLn() { NONAMEADDED=0 SYNC=1 SKIPDEAD=1 LEGACY=2 MIX="$M0" node run11.js 300 300 7000 > r15x_syncL_noadded.txt 2>&1; }
for x in "$@"; do s=$(date +%s); $x; echo "$x $(( $(date +%s) - s ))s" >> r15x_times.txt; done
