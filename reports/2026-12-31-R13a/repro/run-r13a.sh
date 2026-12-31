#!/bin/sh
# R13a: the new repros written for this round (REPO=<checkout>, default /root/w/r13aw); outputs in OUT/out/r13a-*.txt
H=$(cd "$(dirname "$0")" && pwd); export REPO=${REPO:-/root/w/r13aw}; O=$H/../out; T=$(basename "$REPO")
node "$H/r13a/govee-cloud-cold.js"     > "$O/r13a-govee-cloud-cold-$T.txt" 2>&1; echo "govee-cloud-cold: $(tail -1 "$O/r13a-govee-cloud-cold-$T.txt")"
node "$H/r13a/dash-night-targets.js"   > "$O/r13a-dash-night-$T.txt" 2>&1;      echo "dash-night-targets: $(tail -1 "$O/r13a-dash-night-$T.txt")"
node "$H/r13a/leaf-rename-import.js"   > "$O/r13a-leaf-rename-import-$T.txt" 2>&1; echo "leaf-rename-import: done"
node "$H/r13a/cork-import-twice.js"    > "$O/r13a-cork-import-twice-$T.txt" 2>&1; echo "cork-import-twice: done"
node "$H/r13a/sip-fulllog-roundtrip.js" > "$O/r13a-sip-fulllog-$T.txt" 2>&1;    echo "sip-fulllog-roundtrip: $(tail -1 "$O/r13a-sip-fulllog-$T.txt")"
(cd "$H/e4/repro" && node r-lapse2.js > /dev/null 2>&1); echo "r-lapse2: $(grep -c '^✓' "$O/e4/r-lapse2.txt") ✓, $(grep -c '^✗' "$O/e4/r-lapse2.txt") ✗"
