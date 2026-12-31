#!/bin/sh
# E15: crawls of the store builds (docs/launch/releases.json) to compare with main's (run-crawls.sh "new" files)
D=$(dirname "$0"); O=${OLDROOT:-/root/w/e15}
REPO=$O/old-25463a7 node "$D/e15-crawl.js" corkbark phone --label=play25463a7
REPO=$O/old-25463a7 node "$D/e15-crawl.js" leaflitter phone --label=play25463a7
REPO=$O/old-55097aa9 node "$D/e15-crawl.js" leaflitter ipad --label=ios55097aa9
REPO=$O/old-25463a7 node "$D/e15-crawl.js" siphon phone --label=play25463a7
REPO=$O/old-072a186f node "$D/e15-crawl.js" siphon ipad --label=ios072a186f
