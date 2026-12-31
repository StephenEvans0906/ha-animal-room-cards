#!/bin/sh
# E8: the three crawls, one after another (each under ~17 minutes)
cd "$(dirname "$0")"
for a in siphon corkbark leaflitter; do node crawl.js $a --deep=24 --depth=2 "$@"; done
