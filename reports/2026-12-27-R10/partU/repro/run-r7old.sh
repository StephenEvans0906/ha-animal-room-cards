#!/bin/sh
# R8 part U: the same upgrade, two-phone and no-change checks with the previous release, 9839512 (the R7 build), as OUT/old-r7.
# Usage: REPO=<main checkout> sh run-r7old.sh   (adds OUT/old-r7 when missing; removes it at the end unless KEEP=1)
set -u
HERE=$(cd "$(dirname "$0")" && pwd); OUT=$(cd "$HERE/.." && pwd)
REPO=${REPO:-/root/w/r10wU}; export REPO
MADE=""
if [ ! -d "$OUT/old-r7/app" ]; then git -C "$REPO" worktree add --detach "$OUT/old-r7" 9839512 >/dev/null && ln -s "$REPO/node_modules" "$OUT/old-r7/node_modules" && MADE=1; fi
mkdir -p "$OUT/out"
run() { name=$1; shift; echo "== $name $*"; env "$@" timeout 1100 node "$HERE/$name.js" > "$OUT/out/$name-r7-$(echo "$@" | tr ' =/' '__-' | tail -c 30).log" 2>&1; echo "exit $?"; }
run sip-upgrade OLD="$OUT/old-r7" TAG=old-r7
run cork-upgrade OLD="$OUT/old-r7"
run leaf-upgrade OLD="$OUT/old-r7"
run sip-twophones OLD="$OUT/old-r7"
run cork-twophones OLD="$OUT/old-r7"
run leaf-twophones OLD="$OUT/old-r7"
run nochange-sip TAGS=old-r7
run nochange-cork TAGS=old-r7
run nochange-leaf TAGS=old-r7
grep -H "^FAIL" "$OUT"/out/*old-r7*.txt
[ "${KEEP:-0}" = 1 ] || [ -z "$MADE" ] || git -C "$REPO" worktree remove --force "$OUT/old-r7"
