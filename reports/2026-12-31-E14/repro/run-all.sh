#!/bin/sh
# E14: everything, in order (about 15 minutes, one process at a time). REPO=<checkout> sh run-all.sh
D=$(cd "$(dirname "$0")" && pwd)
for a in siphon leaflitter corkbark; do node "$D/explore.js" $a; done
for m in pro free; do node "$D/sip-jobs.js" $m >/dev/null; node "$D/cork-jobs.js" $m >/dev/null; node "$D/leaf-jobs.js" $m >/dev/null; done
node "$D/strings.js" >/dev/null
node "$D/titlecase.js" >/dev/null
node "$D/findings.js"
