#!/bin/sh
# R11 part S: re-run every R10 part S repro (copied; only the default REPO changed) on REPO, then the r10s-* repros.
# Usage: REPO=<checkout> sh run-all-r11.sh   (outputs go to OUT/out, OUT = this folder's parent; SUF=-on-x adds a suffix)
HERE=$(cd "$(dirname "$0")" && pwd); REPO=${REPO:-/root/w/r12wS}; export REPO
sh "$HERE/run-all-r10.sh"; sh "$HERE/run-new-r10.sh"
