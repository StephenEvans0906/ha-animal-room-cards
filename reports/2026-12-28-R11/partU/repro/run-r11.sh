#!/bin/sh
# R11 part U: every R10 part U runner and repro, in order, on REPO (default /root/w/r11wU), now with the shared look loaded
# in every boot (lib.js, cork-lib.js, iso-kit.js), plus the two builds new here: 2dc9f773 (the R10 build, = 594b96e's code)
# as OUT/old-r10 and f0e16d0a (the R10 blocker-fix build, before the new look) as OUT/old-fix. Then the R11 additions.
# Old worktrees are kept until the end, then removed (unless KEEP=1).   Usage: REPO=<main checkout> sh run-r11.sh
HERE=$(cd "$(dirname "$0")" && pwd); OUT=$(cd "$HERE/.." && pwd); REPO=${REPO:-/root/w/r11wU}; export REPO
mkdir -p "$OUT/out"
for s in run-all run-r6 run-r7old run-r8old run-r9old; do echo "##### $s $(date -u +%T)"; KEEP=1 sh "$HERE/$s.sh"; done
echo "##### run-oldx old-r10 $(date -u +%T)"; KEEP=1 sh "$HERE/run-oldx.sh" old-r10 2dc9f773
echo "##### run-oldx old-fix $(date -u +%T)"; KEEP=1 sh "$HERE/run-oldx.sh" old-fix f0e16d0a
echo "##### Siphon iPhone 1.0.1 (42ce1fd, on the App Store since Dec 27) as OUT/old-ios101 $(date -u +%T)"
if [ ! -d "$OUT/old-ios101/app" ]; then git -C "$REPO" worktree add --detach "$OUT/old-ios101" 42ce1fd >/dev/null && ln -s "$REPO/node_modules" "$OUT/old-ios101/node_modules"; fi
OLD="$OUT/old-ios101" IOS=1 TAG=ios101 timeout 1100 node "$HERE/sip-upgrade.js" > "$OUT/out/sip-upgrade-ios101.log" 2>&1; echo "sip-upgrade ios101 exit $?"
OLD="$OUT/old-ios101" timeout 1100 node "$HERE/sip-twophones.js" > "$OUT/out/sip-twophones-ios101.log" 2>&1; echo "sip-twophones ios101 exit $?"
TAGS=ios101 timeout 1100 node "$HERE/nochange-sip.js" > "$OUT/out/nochange-sip-ios101.log" 2>&1; echo "nochange-sip ios101 exit $?"
for s in run-r7 run-r8; do echo "##### $s $(date -u +%T)"; KEEP=1 sh "$HERE/$s.sh"; done
echo "##### R9 / R10 additions $(date -u +%T)"
node "$HERE/data/cork-r9-shapes.js"; node "$HERE/data/leaf-r9-shapes.js"
STATE="$OUT/out/state-cork-r9shapes.json" timeout 600 node "$HERE/cork-duefirst.js" > "$OUT/out/cork-duefirst-r9shapes.txt" 2>&1; echo "cork-duefirst r9shapes exit $?"
STATE="$OUT/out/state-leaf-r9shapes.json" timeout 600 node "$HERE/leaf-duefirst.js" > "$OUT/out/leaf-duefirst-r9shapes.txt" 2>&1; echo "leaf-duefirst r9shapes exit $?"
for t in old-27 old-c0 old-r6 old-r7 old-r8 old-r9 old-r10 old-fix r9shapes; do [ -f "$OUT/out/state-cork-$t.json" ] && TAG=$t timeout 600 node "$HERE/cards-nochange.js" > "$OUT/out/cards-nochange-$t.log" 2>&1; echo "cards-nochange $t exit $?"; done
TAGS=r9shapes timeout 600 node "$HERE/nochange-cork.js" > "$OUT/out/nochange-cork-r9shapes.log" 2>&1; echo "nochange-cork r9shapes exit $?"
for x in cork-gear-old cork-gear-text cork-card-rename-last cork-card-newgear card-gear-sync gear-rotate cork-trip-later leaf-trip-later leaf-cat-readers; do echo "== $x"; timeout 1100 node "$HERE/$x.js" > "$OUT/out/$x.log" 2>&1; echo "exit $?"; done
for p in old-r9 old-r10 old-fix; do [ -d "$OUT/$p/apps/reptile" ] && { PHONE="$OUT/$p" timeout 1100 node "$HERE/card-gear-sync.js" > "$OUT/out/card-gear-sync-$p.log" 2>&1; echo "card-gear-sync PHONE=$p exit $?"; }; done
timeout 600 node "$HERE/c8/confirm/r8-gearblank.js" > "$OUT/out/r8-gearblank.log" 2>&1; echo "r8-gearblank exit $?"
echo "##### R11 additions $(date -u +%T)"
for x in kit-smoke prefs-upgrade css-kit cork-blue-readers leaf-row-level; do [ -f "$HERE/$x.js" ] && { echo "== $x"; timeout 1100 node "$HERE/$x.js" > "$OUT/out/$x.log" 2>&1; echo "exit $?"; }; done
echo "##### done $(date -u +%T)"
[ "${KEEP:-0}" = 1 ] || for w in "$OUT"/old-*; do [ -d "$w" ] && git -C "$REPO" worktree remove --force "$w"; done
