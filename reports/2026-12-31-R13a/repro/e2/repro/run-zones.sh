#!/bin/sh
# runs one E2 script in each zone: REPO=<checkout> sh run-zones.sh <script.js> [zones...]; outputs in ../out/<script>-<zone>.txt
D=$(cd "$(dirname "$0")" && pwd); S=$1; shift
Z=${*:-"America/Phoenix Australia/Sydney Europe/London America/New_York"}
for z in $Z; do f="$D/../out/$(basename "$S" .js)-$(echo $z | tr / _).txt"; TZ=$z timeout 900 node "$D/$S" > "$f" 2>&1; echo "$z: $(tail -1 "$f")"; done
