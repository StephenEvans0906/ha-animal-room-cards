#!/bin/sh
# E10: every repro, one after another (single process each). REPO=<checkout> sh run-all.sh   (outputs in ../out/)
# The three crawls take 10-20 minutes each on a shared 4-CPU machine; the rest a minute or two.
cd "$(dirname "$0")"
export REPO="${REPO:-/root/w/e10w}"
for f in l-undo-import c-label-long-id r-restore r-cloud zw-names ha-copies pdf-svg s-fractions c-govee-hostile c-handover l-import c-import c-bigfiles; do
  echo "== $f"; node --max-old-space-size=3000 "$f.js" > /dev/null 2>&1; echo "exit $?"
done
CAP=600 INNER=6 node --max-old-space-size=2500 s-crawl.js > /dev/null 2>&1
node --max-old-space-size=2500 l-crawl.js > /dev/null 2>&1
node --max-old-space-size=2500 c-crawl.js > /dev/null 2>&1
# D4's hostile-file repros, copied from dr/reports/2026-12-26-D4/repro and re-run on this checkout (outputs in d4rerun/out)
cd d4rerun/repro && for f in d4-hostile-app d4-hostile-siphon d4-variants d4-leaflitter d4-leaflitter-proto-buyer d4-corkbark; do node "$f.js" > "../out/$f.log" 2>&1; done
