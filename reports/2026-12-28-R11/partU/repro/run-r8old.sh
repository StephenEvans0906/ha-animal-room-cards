#!/bin/sh
# R9 part U: the same upgrade, two-phone and no-change checks with the previous release, e743c5c (the R8 build), as OUT/old-r8.
# Usage: REPO=<main checkout> sh run-r8old.sh   (adds OUT/old-r8 when missing; removes it at the end unless KEEP=1)
set -u
HERE=$(cd "$(dirname "$0")" && pwd); OUT=$(cd "$HERE/.." && pwd)
REPO=${REPO:-/root/w/r11wU}; export REPO
MADE=""
if [ ! -d "$OUT/old-r8/app" ]; then git -C "$REPO" worktree add --detach "$OUT/old-r8" e743c5c >/dev/null && ln -s "$REPO/node_modules" "$OUT/old-r8/node_modules" && MADE=1; fi
mkdir -p "$OUT/out"
run() { name=$1; shift; echo "== $name $*"; env "$@" timeout 1100 node "$HERE/$name.js" > "$OUT/out/$name-r8-$(echo "$@" | tr ' =/' '__-' | tail -c 30).log" 2>&1; echo "exit $?"; }
run sip-upgrade OLD="$OUT/old-r8" TAG=old-r8
run cork-upgrade OLD="$OUT/old-r8"
run leaf-upgrade OLD="$OUT/old-r8"
run sip-twophones OLD="$OUT/old-r8"
run cork-twophones OLD="$OUT/old-r8"
run leaf-twophones OLD="$OUT/old-r8"
run nochange-sip TAGS=old-r8
run nochange-cork TAGS=old-r8
run nochange-leaf TAGS=old-r8
grep -H "^FAIL" "$OUT"/out/*old-r8*.txt
[ "${KEEP:-0}" = 1 ] || [ -z "$MADE" ] || git -C "$REPO" worktree remove --force "$OUT/old-r8"
