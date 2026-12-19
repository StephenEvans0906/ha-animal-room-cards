while pgrep -f batch5.sh >/dev/null; do sleep 20; done
for n in 14 15 16 17; do bash /root/w/z1h/batch$n-z1.sh base1 full; done
./gen.sh /root/w/z1h/run/2026-12-18-R6/tester probe11.js probe11b.js
./gen.sh /root/w/z1h/run/2026-12-18-R7/tester probe12.js probe12b.js
./gen.sh /root/w/z1h/run/2026-12-18-R8/tester probe13.js
./gen.sh /root/w/z1h/run/2026-12-18-R9/tester probe14.js
echo BATCH6DONE
