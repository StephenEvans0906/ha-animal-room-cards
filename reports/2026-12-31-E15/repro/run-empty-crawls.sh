#!/bin/sh
# E15: first-run crawls (no sample data), new and old, phone. Usage: run-empty-crawls.sh
D=$(dirname "$0"); NEW=${REPO_NEW:-/root/w/e15w}; OLD=${REPO_OLD:-/root/w/e15/old-9be7746}
for APP in siphon corkbark leaflitter; do
  REPO=$NEW node "$D/e15-crawl.js" $APP phone --empty --deep=15 --label=new
  REPO=$OLD node "$D/e15-crawl.js" $APP phone --empty --deep=15 --label=old
done
