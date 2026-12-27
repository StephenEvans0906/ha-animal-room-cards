#!/bin/sh
# R10 part S: the new repros (r10s-*). Usage: REPO=<checkout> sh run-new-r10.sh   (outputs go to OUT/out; SUF=-on-x adds a suffix)
HERE=$(cd "$(dirname "$0")" && pwd); OUT=$(cd "$HERE/.." && pwd); REPO=${REPO:-/root/w/r10wS}; export REPO
SUF=${SUF:-}
mkdir -p "$OUT/out"
run() { name=$1; shift; echo "== $name"; timeout 1200 "$@" > "$OUT/out/$name$SUF.txt" 2>&1; echo "exit $?"; }
for x in r10s-sync-ranges r10s-voice-r10 r10s-olddate r10s-import-compete2; do run $x node "$HERE/$x.js"; done
for x in r10s-rename-gone r10s-custom-onesave r10s-summary-kept r10s-dose-twice-old r10s-unit-spaces; do run $x node "$HERE/$x.js"; run $x-dashboard env DASH=1 node "$HERE/$x.js"; done
