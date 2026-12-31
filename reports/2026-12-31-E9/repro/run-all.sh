#!/bin/bash
# E9: every repro, one after another (about 25 minutes on one CPU). REPO=<checkout> (default /root/w/e9w).
# Outputs go to ../out/. The store builds are made in $TMPDIR/e9-builds (e9-build.js), never in REPO.
set -u
cd "$(dirname "$0")"
export REPO="${REPO:-/root/w/e9w}"
for s in e9-static e9-words-static e9-paywall e9-limits-leaf e9-limits-siphon e9-lapse-siphon e9-lapse-rooms e9-network e9-words-runtime; do
  echo "### $s"; timeout 1500 node "$s.js" > /dev/null 2>&1; echo "exit $?"
done
