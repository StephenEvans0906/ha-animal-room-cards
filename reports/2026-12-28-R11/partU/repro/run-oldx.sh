#!/bin/sh
# R11 part U: the upgrade, two-phone and no-change checks with one more earlier build as OUT/<tag>.
# Usage: REPO=<main checkout> sh run-oldx.sh <tag> <sha>   e.g. old-r10 2dc9f773 (the R10 build), old-fix f0e16d0a (the R10 blocker-fix build)
# (adds OUT/<tag> when missing; removes it at the end unless KEEP=1)
set -u
HERE=$(cd "$(dirname "$0")" && pwd); OUT=$(cd "$HERE/.." && pwd)
REPO=${REPO:-/root/w/r11wU}; export REPO
T=$1; SHA=$2; MADE=""
if [ ! -d "$OUT/$T/app" ]; then git -C "$REPO" worktree add --detach "$OUT/$T" "$SHA" >/dev/null && ln -s "$REPO/node_modules" "$OUT/$T/node_modules" && MADE=1; fi
mkdir -p "$OUT/out"
run() { name=$1; shift; echo "== $name $*"; env "$@" timeout 1100 node "$HERE/$name.js" > "$OUT/out/$name-$T-$(echo "$@" | tr ' =/' '__-' | tail -c 30).log" 2>&1; echo "exit $?"; }
run sip-upgrade OLD="$OUT/$T" TAG=$T
run cork-upgrade OLD="$OUT/$T"
run leaf-upgrade OLD="$OUT/$T"
run sip-twophones OLD="$OUT/$T"
run cork-twophones OLD="$OUT/$T"
run leaf-twophones OLD="$OUT/$T"
run nochange-sip TAGS=$T
run nochange-cork TAGS=$T
run nochange-leaf TAGS=$T
grep -H "^FAIL" "$OUT"/out/*$T*.txt
[ "${KEEP:-0}" = 1 ] || [ -z "$MADE" ] || git -C "$REPO" worktree remove --force "$OUT/$T"
