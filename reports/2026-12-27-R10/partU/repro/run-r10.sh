#!/bin/sh
# R10 part U: every R9 part U runner and repro, in order, on REPO (default /root/w/r10wU), keeping the old worktrees
# (OUT/old-*) until the end, then removing them (unless KEEP=1). The previous release is now 558c103 (R9) as OUT/old-r9.
# Usage: REPO=<main checkout> sh run-r10.sh
HERE=$(cd "$(dirname "$0")" && pwd); OUT=$(cd "$HERE/.." && pwd); REPO=${REPO:-/root/w/r10wU}; export REPO
mkdir -p "$OUT/out"
for s in run-all run-r6 run-r7old run-r8old run-r9old run-r7 run-r8; do echo "##### $s $(date -u +%T)"; KEEP=1 sh "$HERE/$s.sh"; done
echo "##### R9 additions $(date -u +%T)"
node "$HERE/data/cork-r9-shapes.js"; node "$HERE/data/leaf-r9-shapes.js"
STATE="$OUT/out/state-cork-r9shapes.json" timeout 600 node "$HERE/cork-duefirst.js" > "$OUT/out/cork-duefirst-r9shapes.txt" 2>&1; echo "cork-duefirst r9shapes exit $?"
STATE="$OUT/out/state-leaf-r9shapes.json" timeout 600 node "$HERE/leaf-duefirst.js" > "$OUT/out/leaf-duefirst-r9shapes.txt" 2>&1; echo "leaf-duefirst r9shapes exit $?"
for t in old-27 old-c0 old-r6 old-r7 old-r8 old-r9 r9shapes; do [ -f "$OUT/out/state-cork-$t.json" ] && TAG=$t timeout 600 node "$HERE/cards-nochange.js" > "$OUT/out/cards-nochange-$t.log" 2>&1; echo "cards-nochange $t exit $?"; done
TAGS=r9shapes timeout 600 node "$HERE/nochange-cork.js" > "$OUT/out/nochange-cork-r9shapes.log" 2>&1; echo "nochange-cork r9shapes exit $?"
for x in cork-gear-old cork-gear-text cork-card-rename-last cork-card-newgear; do echo "== $x"; timeout 1100 node "$HERE/$x.js" > "$OUT/out/$x.log" 2>&1; echo "exit $?"; done
timeout 600 node "$HERE/c8/confirm/r8-gearblank.js" > "$OUT/out/r8-gearblank.log" 2>&1; echo "r8-gearblank exit $?"
echo "##### done $(date -u +%T)"
[ "${KEEP:-0}" = 1 ] || for w in "$OUT"/old-*; do [ -d "$w" ] && git -C "$REPO" worktree remove --force "$w"; done
