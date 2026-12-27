#!/bin/sh
# D9 part U: every step 4 and step 5 check. REPO = the main checkout to test (default /root/w/d9wU). The old builds are
# checked out as extra worktrees under this folder's parent (OUT) when they aren't there, with REPO's node_modules linked,
# and removed again at the end:
#   old-sp   e2ac8b8  Siphon Google Play 1.0.8 (versionCode 8), the first and only Play build (docs/launch/releases.json)
#   old-ios  096de95  Siphon iPhone 1.0 (build 5010), released on the App Store 2026-12-26
#   old-room 3541799  the first Play release build of Corkbark and Leaflitter (roomapps-play.yml; never uploaded)
#   old-c0   b728435  Corkbark's first build with screens (Dec 24)
#   old-l0   a56859d  Leaflitter's first version (Dec 24)
#   old-27   8546da2  the previous release named in docs/duet-campaign3.md (Siphon 194, Corkbark 27, Leaflitter 29)
# Usage: REPO=<main checkout> sh run-all.sh
set -u
HERE=$(cd "$(dirname "$0")" && pwd); OUT=$(cd "$HERE/.." && pwd)
REPO=${REPO:-/root/w/d9wU}; export REPO
MADE=""
need() { if [ ! -d "$OUT/$1/app" ]; then git -C "$REPO" worktree add --detach "$OUT/$1" "$2" >/dev/null && ln -s "$REPO/node_modules" "$OUT/$1/node_modules" && MADE="$MADE $1"; fi; }
need old-sp e2ac8b8; need old-ios 096de95; need old-room 3541799; need old-c0 b728435; need old-l0 a56859d; need old-27 8546da2
mkdir -p "$OUT/out"
run() { name=$1; shift; echo "== $name"; env "$@" timeout 1100 node "$HERE/$name.js" > "$OUT/out/$name-$(echo "$@" | tr ' =/' '__-' | tail -c 40).log" 2>&1; echo "exit $?"; }
run sip-upgrade OLD="$OUT/old-sp"
run sip-upgrade OLD="$OUT/old-ios" IOS=1
run cork-upgrade OLD="$OUT/old-room"
run cork-upgrade OLD="$OUT/old-c0"
run leaf-upgrade OLD="$OUT/old-room"
run leaf-upgrade OLD="$OUT/old-l0"
run sip-twophones OLD="$OUT/old-sp"
run cork-twophones OLD="$OUT/old-room"
run leaf-twophones OLD="$OUT/old-room"
# the same two-phone checks with the previous release, and with main on both phones (the control)
run sip-twophones OLD="$OUT/old-27"
run cork-twophones OLD="$OUT/old-27"
run leaf-twophones OLD="$OUT/old-27"
run sip-twophones OLD="$REPO"
run leaf-twophones OLD="$REPO"
grep -H "^FAIL" "$OUT"/out/*.txt
for w in $MADE; do git -C "$REPO" worktree remove --force "$OUT/$w"; done
