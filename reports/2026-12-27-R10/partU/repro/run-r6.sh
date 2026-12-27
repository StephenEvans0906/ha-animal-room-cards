#!/bin/sh
# R7 part U: the same upgrade, two-phone and no-change checks with the previous release, 9061e60 (the R6 build), as OUT/old-r6.
# Usage: REPO=<main checkout> sh run-r6.sh   (adds OUT/old-r6 when missing; removes it at the end unless KEEP=1)
set -u
HERE=$(cd "$(dirname "$0")" && pwd); OUT=$(cd "$HERE/.." && pwd)
REPO=${REPO:-/root/w/r10wU}; export REPO
MADE=""
if [ ! -d "$OUT/old-r6/app" ]; then git -C "$REPO" worktree add --detach "$OUT/old-r6" 9061e60 >/dev/null && ln -s "$REPO/node_modules" "$OUT/old-r6/node_modules" && MADE=1; fi
mkdir -p "$OUT/out"
run() { name=$1; shift; echo "== $name $*"; env "$@" timeout 1100 node "$HERE/$name.js" > "$OUT/out/$name-r6-$(echo "$@" | tr ' =/' '__-' | tail -c 30).log" 2>&1; echo "exit $?"; }
run sip-upgrade OLD="$OUT/old-r6" TAG=old-r6
run cork-upgrade OLD="$OUT/old-r6"
run leaf-upgrade OLD="$OUT/old-r6"
run sip-twophones OLD="$OUT/old-r6"
run cork-twophones OLD="$OUT/old-r6"
run leaf-twophones OLD="$OUT/old-r6"
run nochange-sip TAGS=old-r6
run nochange-cork TAGS=old-r6
run nochange-leaf TAGS=old-r6
grep -H "^FAIL" "$OUT"/out/*old-r6*.txt
[ "${KEEP:-0}" = 1 ] || [ -z "$MADE" ] || git -C "$REPO" worktree remove --force "$OUT/old-r6"
