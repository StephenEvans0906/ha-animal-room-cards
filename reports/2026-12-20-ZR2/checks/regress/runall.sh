cd /root/w/repo; export NODE_PATH=./node_modules REPO=/root/w/repo SIPHON_ROOT=/root/w/repo
(node /root/w/r2/duet-B-r1.js > /root/w/zr2/out/duet-B.txt 2>&1; echo EXIT $? >> /root/w/zr2/out/duet-B.txt; node /root/w/r2/duet-C-r1.js > /root/w/zr2/out/duet-C.txt 2>&1; echo EXIT $? >> /root/w/zr2/out/duet-C.txt) &
(node /root/w/r2/duet-D.js > /root/w/zr2/out/duet-D.txt 2>&1) &
(node /root/w/r2/duet-E.js > /root/w/zr2/out/duet-E.txt 2>&1; echo EXIT $? >> /root/w/zr2/out/duet-E.txt; node /root/w/r2/s/E/duet-E-odd-records-r1.js > /root/w/zr2/out/duet-E-odd.txt 2>&1; node /root/w/r2/duet-G-r1.js > /root/w/zr2/out/duet-G.txt 2>&1; echo EXIT $? >> /root/w/zr2/out/duet-G.txt) &
(node /root/w/r2/duet-A.js > /root/w/zr2/out/A-run.txt 2>&1; node /root/w/r2/duet-A-repros.js > /root/w/zr2/out/A-repros.txt 2>&1; node /root/w/r2/r1-phonewins-ok.js > /root/w/zr2/out/r1-phonewins-ok.txt 2>&1; node /root/w/r2/new/r2-phonewins-variants.js > /root/w/zr2/out/r2-phonewins-variants.txt 2>&1; node /root/w/r2/new/r2-left-alone.js > /root/w/zr2/out/r2-left-alone.txt 2>&1; node /root/w/r2/r1-app.js > /root/w/zr2/out/r1-app.txt 2>&1; node /root/w/r2/r1-c5.js > /root/w/zr2/out/r1-c5.txt 2>&1) &
wait
cd /tmp/rt2 && export NODE_PATH=/tmp/rt2/node_modules
for f in duet-round6-repros-updated:c-r6b duet-round7-repros-updated:c-duet-round7-repros duet-round8-repros-updated:c-duet-round8-repros duet-round9-repros:c-duet-round9-repros duet-I-repros:duet-I; do node test/${f%%:*}.js > /root/w/zr2/out/rounds/${f##*:}.txt 2>&1; done
cd ~/w/h && export REPO=/root/w/repo NODE_PATH=/root/w/repo/node_modules
for p in p7b_8_9 p7d_8_9 p7e_8_9 p9atk p9atk2 p9r8a p9r8b p9r8c p9rem legacy; do timeout 600 node $p.js > /root/w/zr2/out/rounds/c-$p.txt 2>&1; done
echo DONE > /root/w/zr2/out/done
