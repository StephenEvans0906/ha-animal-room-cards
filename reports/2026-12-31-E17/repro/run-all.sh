#!/bin/sh
# E17: every repro, single process, one after another. REPO=<checkout> sh repro/run-all.sh (about 8 minutes)
set -e
D=$(cd "$(dirname "$0")" && pwd)
: "${REPO:=/root/w/e17w}"; export REPO
mkdir -p "$D/../out"
for f in cork-card-parity cork-import-none cork-card-money targets-hours brief-reptiles sip-dash-parity leaf-dash-parity buttons-confirm static-calls sync-scale; do
  echo "== $f"; node "$D/$f.js" > "$D/../out/$f.log" 2>&1 || echo "   (exit $?)"; tail -1 "$D/../out/$f.log"
done
