#!/bin/sh
# R5: the D8 walks only (single process at a time). REPO=<checkout> sh walks.sh
D=$(cd "$(dirname "$0")" && pwd); cd "$D"; O=../../out/d8; mkdir -p $O
for s in "css-insets.js" "siphon-walk.js both" "room-walk.js corkbark" "room-walk.js leaflitter" "today-stack.js" "bigtext.js"; do
  n=$(echo $s | sed 's/\.js//; s/ /-/'); S=$(date +%s); node $s > $O/$n.log 2>&1; echo "$s exit $? $(( $(date +%s)-S ))s"; done
