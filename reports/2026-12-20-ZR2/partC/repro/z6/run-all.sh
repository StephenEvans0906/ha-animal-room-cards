#!/bin/sh
# Runs every Z6 repro and saves its output next to this folder (out/). REPO=<checkout> picks the code (default /root/w/zr2wC).
D=$(cd "$(dirname "$0")" && pwd); mkdir -p "$D/../../out"
for f in z6-build z6-limit z6-features z6-probes; do REPO=${REPO:-/root/w/zr2wC} node "$D/$f.js" > "$D/../../out/$f.txt" 2>&1; echo "$f: $(tail -1 "$D/../../out/$f.txt")"; done
