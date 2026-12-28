#!/bin/sh
# R11 part L: the repo's Leaflitter jsdom tests (out/iso-tests.list: every test that boots the app or the Isopod Grove card
# and needs no browser), run twice: as written (iso-boot.js, no app kit) and on the new look (kithook.js: the same boot with
# apps/shared/appkit.js and every other script index.html loads).
#   REPO=<checkout> sh repro/r11L-tests.sh [list]   → out/tests-plain.txt, out/tests-kit.txt, out/tests-kit/<test>.txt (failures)
D=$(cd "$(dirname "$0")" && pwd); O="$D/../out"
: "${REPO:=/root/w/r11wL}"; export REPO
L=${1:-$O/iso-tests.list}
mkdir -p "$O/tests-kit" "$O/tests-plain"
: > "$O/tests-plain.txt"; : > "$O/tests-kit.txt"
for t in $(cat "$L"); do
  if [ -z "$KIT_ONLY" ]; then
    timeout 300 node "$REPO/test/$t.js" > "$O/tests-plain/$t.txt" 2>&1; rc=$?
    echo "$t rc=$rc" >> "$O/tests-plain.txt"; [ $rc = 0 ] && rm -f "$O/tests-plain/$t.txt"
  fi
  timeout 300 node -r "$D/kithook.js" "$REPO/test/$t.js" > "$O/tests-kit/$t.txt" 2>&1; rc=$?
  echo "$t rc=$rc" >> "$O/tests-kit.txt"; [ $rc = 0 ] && rm -f "$O/tests-kit/$t.txt"
done
