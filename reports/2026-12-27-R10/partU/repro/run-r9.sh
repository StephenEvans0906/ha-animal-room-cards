#!/bin/sh
# R9 part U: every R8 part U runner in order, keeping the old worktrees until the end, then removing them.
# Usage: REPO=<main checkout> sh run-r9.sh
HERE=$(cd "$(dirname "$0")" && pwd); OUT=$(cd "$HERE/.." && pwd); REPO=${REPO:-/root/w/r10wU}; export REPO
mkdir -p "$OUT/out"
for s in run-all run-r6 run-r7old run-r8old run-r7 run-r8; do echo "##### $s $(date -u +%T)"; KEEP=1 sh "$HERE/$s.sh"; done
echo "##### done $(date -u +%T)"
