#!/bin/sh
# Runs every D1 check. REPO = the checkout to test (default /root/w/r5wA). The previous release (8546da2) is checked out
# into OLD (default <this folder>/../old) if it isn't there, with REPO's node_modules linked in, and removed again after.
set -u
HERE=$(cd "$(dirname "$0")" && pwd)
REPO=${REPO:-/root/w/r5wA}; export REPO
OLD=${OLD:-$HERE/../old}; export OLD
MADE=0
if [ ! -d "$OLD/app" ]; then git -C "$REPO" worktree add --detach "$OLD" 8546da2 >/dev/null && ln -s "$REPO/node_modules" "$OLD/node_modules" && MADE=1; fi
mkdir -p "$HERE/../out"
for f in siphon-rt siphon-sync siphon-older siphon-csv siphon-undo-twice siphon-case-photo leaf-rt leaf-sync-edit leaf-sync-line cork-rt; do
  echo "== $f"; timeout 900 node "$HERE/$f.js" > "$HERE/../out/$f.log" 2>&1; echo "exit $?"; grep -E '^FAIL' "$HERE/../out/$f.log" | head -12
done
[ $MADE = 1 ] && git -C "$REPO" worktree remove --force "$OLD"
