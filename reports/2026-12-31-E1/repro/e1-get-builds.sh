#!/bin/sh
# E1: every released store build's code, read from git history (git archive, no worktree, nothing written in REPO),
# into OUT/builds/<tag>, with a COMMIT file and node_modules linked to REPO's. Usage: REPO=<main checkout> sh e1-get-builds.sh
HERE=$(cd "$(dirname "$0")" && pwd); OUT=$(cd "$HERE/.." && pwd); REPO=${REPO:-/root/w/e1w}
mkdir -p "$OUT/builds"
while read tag sha what; do
  [ -z "$tag" ] && continue
  d="$OUT/builds/$tag"
  if [ ! -f "$d/COMMIT" ]; then
    mkdir -p "$d" && git -C "$REPO" archive "$sha" $(for x in app apps cards test build scripts package.json; do git -C "$REPO" cat-file -e "$sha:$x" 2>/dev/null && echo $x; done) | tar -x -C "$d" && ln -sfn "$REPO/node_modules" "$d/node_modules" && echo "$sha $what" > "$d/COMMIT"
  fi
  echo "$tag $(cat "$d/COMMIT")"
done <<LIST
sip-ios100 096de95 Siphon iPhone 1.0 (build 5010)
sip-ios101 42ce1fd Siphon iPhone 1.0.1 (5021)
sip-ios102 7ea6f9c Siphon iPhone 1.0.2 (5034)
sip-ios103 7ea6f9c Siphon iPhone 1.0.3 (5035 = 10eecbe9, not in this clone: the Log says it is 1.0.2 code 7ea6f9c + version bump)
sip-ios104 0fb5573e Siphon iPhone 1.0.4 (5039)
sip-ios105 072a186f Siphon iPhone 1.0.5 (5040, in App Review)
sip-p108 e2ac8b8 Siphon Play 1.0.8 (8)
sip-p109 9211d25 Siphon Play 1.0.9 (9)
sip-p110 237256f Siphon Play 1.0.10 (10)
room-p25 25463a7 Siphon Play 1.0.12 (12), Corkbark Play 9, Leaflitter Play 10
room-ios100 e22d587 Corkbark and Leaflitter iPhone 1.0 (5030, 5031)
room-ios101 ab24e9ea Corkbark and Leaflitter iPhone 1.0.1 (5036, 5037)
room-ios102 55097aa9 Leaflitter iPhone 1.0.2 (5042, in review), Corkbark 1.0.2 (built)
room-p56 f87bdf5 Corkbark Play 5, Leaflitter Play 6
LIST
