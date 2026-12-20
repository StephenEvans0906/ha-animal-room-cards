#!/bin/sh
# ZR2 part C: every repro, output to ../out. REPO=<checkout> (default /root/w/zr2wC).
D=$(cd "$(dirname "$0")" && pwd); O="$D/../out"; mkdir -p "$O"
export REPO=${REPO:-/root/w/zr2wC}; export NODE_PATH=${NODE_PATH:-$REPO/node_modules}
node "$D/zr-free-import.js" > "$O/zr-free-import.txt" 2>&1
node "$D/zr2-free-limit.js" > "$O/zr2-free-limit.txt" 2>&1
node "$D/zr-dash-addtank.js" > "$O/zr-dash-addtank.txt" 2>&1
node "$D/zr-constructor-id.js" > "$O/zr-constructor-id.txt" 2>&1
STAMPED=1 node "$D/zr-constructor-id.js" > "$O/zr-constructor-id-stamped.txt" 2>&1
sh "$D/z6/run-all.sh"
for f in z5-builtin-names z5-proto-keys z5-deep-nesting z5-thresholds; do node "$D/z5/$f.js" > "$O/$f.txt" 2>&1; done
ONLY=C node "$D/z5/z5-untrusted.js" > "$O/z5-untrusted-C.txt" 2>&1
grep -H "passed\|all pass" "$O"/*.txt
