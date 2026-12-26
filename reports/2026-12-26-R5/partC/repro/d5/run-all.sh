#!/bin/sh
# Runs every D5 repro one after another. REPO=<checkout> sh run-all.sh   (outputs in ../out/)
D=$(cd "$(dirname "$0")" && pwd)
for f in d5-fresh d5-limit d5-feed d5-care d5-breed d5-docs d5-pro d5-dust d5-firstfeed d5-qrids d5-dupid r5-inc; do
  echo "== $f"; node "$D/$f.js" | grep -E "FAIL \/"
done
