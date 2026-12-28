#!/bin/sh
# R10 part U: the same upgrade, two-phone and no-change checks with the previous release, 558c103 (the R9 build), as OUT/old-r9.
# Usage: REPO=<main checkout> sh run-r8old.sh   (adds OUT/old-r9 when missing; removes it at the end unless KEEP=1)
set -u
HERE=$(cd "$(dirname "$0")" && pwd); OUT=$(cd "$HERE/.." && pwd)
REPO=${REPO:-/root/w/r11wU}; export REPO
MADE=""
if [ ! -d "$OUT/old-r9/app" ]; then git -C "$REPO" worktree add --detach "$OUT/old-r9" 558c103 >/dev/null && ln -s "$REPO/node_modules" "$OUT/old-r9/node_modules" && MADE=1; fi
mkdir -p "$OUT/out"
run() { name=$1; shift; echo "== $name $*"; env "$@" timeout 1100 node "$HERE/$name.js" > "$OUT/out/$name-r9-$(echo "$@" | tr ' =/' '__-' | tail -c 30).log" 2>&1; echo "exit $?"; }
run sip-upgrade OLD="$OUT/old-r9" TAG=old-r9
run cork-upgrade OLD="$OUT/old-r9"
run leaf-upgrade OLD="$OUT/old-r9"
run sip-twophones OLD="$OUT/old-r9"
run cork-twophones OLD="$OUT/old-r9"
run leaf-twophones OLD="$OUT/old-r9"
run nochange-sip TAGS=old-r9
run nochange-cork TAGS=old-r9
run nochange-leaf TAGS=old-r9
grep -H "^FAIL" "$OUT"/out/*old-r9*.txt
[ "${KEEP:-0}" = 1 ] || [ -z "$MADE" ] || git -C "$REPO" worktree remove --force "$OUT/old-r9"
