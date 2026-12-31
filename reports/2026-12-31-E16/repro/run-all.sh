#!/bin/sh
# E16: every repro, one after another (about 12 minutes). REPO=<main checkout> sh run-all.sh   (outputs in OUT/out/)
# old-new-*.js need the store builds as worktrees in OUT (git -C $REPO worktree add --detach OUT/old-<sha> <sha> for
# 25463a7 e22d587 ab24e9ea 0fb5573e), or OLDS=<dir>,<dir>.
D=$(cd "$(dirname "$0")" && pwd)
export REPO="${REPO:-/root/w/e16w}" TZ=America/Phoenix
for f in cork-cloud leaf-cloud sip-cloud sip-ha pro-two old-new-cork old-new-leaf old-new-sip; do
  echo "== $f"; node "$D/$f.js" > "$D/../out/$f.log" 2>&1; echo "exit $?"; grep -c '^FAIL' "$D/../out/$f.txt"
done
