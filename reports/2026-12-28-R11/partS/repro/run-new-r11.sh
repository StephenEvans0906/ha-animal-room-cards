#!/bin/sh
# R11 part S: the new repros (s-walk, r11s-*). Usage: REPO=<checkout> sh run-new-r11.sh  (outputs to OUT/out; SUF=-on-x adds a suffix)
# For R10's build: REPO=<594b96e checkout> NOKIT=1 SUF=-on-594b96e sh run-new-r11.sh
HERE=$(cd "$(dirname "$0")" && pwd); OUT=$(cd "$HERE/.." && pwd); REPO=${REPO:-/root/w/r11wS}; export REPO; export TZ=America/Phoenix
SUF=${SUF:-}; mkdir -p "$OUT/out"
run() { name=$1; shift; echo "== $name"; timeout 1200 "$@" > "$OUT/out/$name$SUF.txt" 2>&1; echo "exit $?"; }
for x in s-walk r11s-today-empty r11s-today-after r11s-kit-style-fallback r11s-user-emoji r11s-x-reset r11s-hostile-kit r11s-strip-trip r11s-iphone-words; do run $x node "$HERE/$x.js"; done
