#!/bin/sh
# E12: every repro, one after another (about 6 minutes). REPO=<checkout> sh run-all.sh; outputs go to ../out/
set -u
D=$(cd "$(dirname "$0")" && pwd); O="$D/../out"; mkdir -p "$O"
export TZ="${TZ:-America/Phoenix}"
for s in s-native s-lapse s-dupe s-free s-supply s-zone s-snooze-quiet s-paused c-rem c-restore c-trip l-rem; do echo "== $s"; node "$D/$s.js" 2>&1 | grep -v JAVA_TOOL_OPTIONS > "$O/$s.txt"; grep -c "✗" "$O/$s.txt"; done
COLD=1 node "$D/s-lapse.js" 2>&1 | grep -v JAVA_TOOL_OPTIONS > "$O/s-lapse-cold.txt"
