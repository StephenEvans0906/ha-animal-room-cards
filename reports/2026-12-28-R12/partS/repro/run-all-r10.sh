#!/bin/sh
# R10 part S: re-run every R9 part S repro (copied; only the default REPO changed) on REPO.
# Usage: REPO=<checkout> sh run-all-r10.sh   (outputs go to OUT/out, OUT = this folder's parent)
HERE=$(cd "$(dirname "$0")" && pwd); OUT=$(cd "$HERE/.." && pwd); REPO=${REPO:-/root/w/r12wS}; export REPO
SUF=${SUF:-}
mkdir -p "$OUT/out"
run() { name=$1; shift; echo "== $name"; timeout 1200 "$@" > "$OUT/out/$name$SUF.txt" 2>&1; echo "exit $?"; }
for x in d9s-import-junk d9s-noid d9s-old-fields d9s-several-dose d9s-topoff-old d9s-voice \
  r6s-calc-comma r6s-import-cols r6s-readers r6s-topoff-edit r6s-voice-more \
  r7s-editentry-more r7s-import-comma r7s-schednote r7s-voice-more2 \
  r8s-away-nochange r8s-duefirst-away r8s-edittank-rowchange r8s-import-junk r8s-probe-readers r8s-rg-junk r8s-started r8s-supnote r8s-voice-ha \
  r9s-away-long r9s-dose-shapes r9s-entry-compete r9s-import-compete r9s-import-more r9s-sitter-dates r9s-started-day r9s-supplies-kept r9s-sync-kept r9s-voice-r9; do
  run $x node "$HERE/$x.js"; done
for x in d9s-old-sizes r6s-edit-others r6s-editentry-old r7s-autodose-nochange r7s-duefirst r7s-editentry-orphan r7s-edittank-shapes r7s-readers2 r8s-edittank-more \
  r9s-kept-onechange r9s-rename-more; do
  run $x node "$HERE/$x.js"; run $x-dashboard env DASH=1 node "$HERE/$x.js"; done
run r8s-cascade-app node "$HERE/r8s-cascade.js"; run r8s-cascade-dashboard env DASH=1 node "$HERE/r8s-cascade.js"
for c in log edit several money; do run d9s-fuzz-$c node "$HERE/d9s-fuzz-forms.js" $c; done
for x in sip-sync-clean sip-clean-table css-cascade; do run u-$x node "$HERE/u/$x.js"; done
