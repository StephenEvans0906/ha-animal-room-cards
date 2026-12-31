#!/bin/sh
# E15: crawl one app on the new build (REPO_NEW) and the old one (REPO_OLD), phone and iPad. Usage: run-crawls.sh <app> [deep]
D=$(dirname "$0"); APP=$1; DEEP=${2:-22}
NEW=${REPO_NEW:-/root/w/e15w}; OLD=${REPO_OLD:-/root/w/e15/old-9be7746}
for SIZE in phone ipad; do
  REPO=$NEW node "$D/e15-crawl.js" $APP $SIZE --deep=$DEEP --label=new
  REPO=$OLD node "$D/e15-crawl.js" $APP $SIZE --deep=$DEEP --label=old
done
