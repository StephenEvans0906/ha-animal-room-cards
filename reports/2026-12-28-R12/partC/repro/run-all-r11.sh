#!/bin/sh
# R11 part C: every R10 part C repro (copied unchanged except the default REPO, now /root/w/r12wC; d5/ outputs go to OUTD),
# then the new R11 ones in r11/. Outputs in ../out. One process at a time.
#   REPO=<checkout> sh run-all-r11.sh            (about 9 minutes)
#   OLD=<594b96e checkout> also runs the R11 walks on that build for the diff (out/*-r10.txt)
D=$(cd "$(dirname "$0")" && pwd)
sh "$D/run-all-r10.sh"
echo "== r8-cascade is replaced by r11/r11-cascade (styles.css no longer parses as one sheet in jsdom)"
node "$D/r11/r11-cascade.js" > /dev/null 2>&1 || echo "   r11-cascade exited non-zero"
mkdir -p "$D/../out/d5-new"; OUTD="$D/../out/d5-new" sh "$D/d5/run-all.sh"
for f in r11-walk r11-sitter r11-fsect r11-hunt r11-perf; do echo "== $f"; TAG=new node "$D/r11/$f.js" > /dev/null 2>&1 || echo "   $f exited non-zero"; done
for f in r11-blue r11-tiles; do echo "== $f"; node "$D/r11/$f.js" > /dev/null 2>&1 || echo "   $f exited non-zero"; done
if [ -n "$OLD" ]; then
  mkdir -p "$D/../out/d5-r10"; REPO="$OLD" OUTD="$D/../out/d5-r10" sh "$D/d5/run-all.sh"
  for f in r11-walk r11-sitter r11-fsect r11-hunt r11-perf; do echo "== $f (old)"; REPO="$OLD" TAG=r10 node "$D/r11/$f.js" > /dev/null 2>&1 || echo "   $f exited non-zero"; done
fi
