#!/bin/sh
# R7 part U, the new checks (no old builds needed): Due first parity in the three apps, Maintenance Days (on purpose),
# schedule text readers, more two readers, and the R6 Leaflitter supply no-change check. Usage: REPO=<main checkout> sh run-r7.sh
# (the Corkbark / Leaflitter Due first checks on old phones' data take STATE=<out/state-*.json>, written by run-all.sh / run-r6.sh)
HERE=$(cd "$(dirname "$0")" && pwd); OUT=$(cd "$HERE/.." && pwd); REPO=${REPO:-/root/w/r11wU}; export REPO
mkdir -p "$OUT/out"
for x in cork-duefirst leaf-duefirst sip-duefirst maint-duefirst sched-text cork-two-readers2 leaf-everytext leaf-supply-nochange; do echo "== $x"; timeout 600 node "$HERE/$x.js" > "$OUT/out/$x.txt" 2>&1; echo "exit $?"; done
for t in old-room old-c0 old-27 old-r6 old-r7 old-r8 old-r9 old-r10 old-fix; do [ -f "$OUT/out/state-cork-$t.json" ] && STATE="$OUT/out/state-cork-$t.json" timeout 600 node "$HERE/cork-duefirst.js" > "$OUT/out/cork-duefirst-$t.txt" 2>&1; done
for t in old-room old-l0 old-27 old-r6 old-r7 old-r8 old-r9 old-r10 old-fix; do [ -f "$OUT/out/state-leaf-$t.json" ] && STATE="$OUT/out/state-leaf-$t.json" timeout 600 node "$HERE/leaf-duefirst.js" > "$OUT/out/leaf-duefirst-$t.txt" 2>&1; done
grep -H "DIFF rows" "$OUT"/out/*duefirst*.txt "$OUT"/out/leaf-everytext.txt
