#!/bin/sh
# Runs every part L repro one after another.
#   REPO=<checkout> sh repro/run-all.sh                 (iso-boot, as D9-R10 ran them; output in out/)
#   KIT=1 OUTDIR=out-kit REPO=<checkout> sh repro/run-all.sh   (the same repros on the new look: every script the built app
#                                                          loads, apps/shared/appkit.js included; output in out-kit/)
# d9L-fields.js is long (~13 min): set SKIP_FIELDS=1 to skip it.
D=$(cd "$(dirname "$0")" && pwd)
: "${REPO:=/root/w/r11wL}"; export REPO
: "${OUTDIR:=out}"; export OUTDIR
mkdir -p "$D/../$OUTDIR"
for f in "$D"/*.js; do
  b=$(basename "$f" .js); case $b in lib|oldseed|kitboot|kithook|probe|cascade-lib|r11L-*) continue;; esac
  [ "$b" = d9L-fields ] && [ -n "$SKIP_FIELDS" ] && continue
  s=$(date +%s); timeout 1200 node "$f" > "$D/../$OUTDIR/$b.stdout" 2>&1; rc=$?; echo "$b rc=$rc $(( $(date +%s)-s ))s"
done
