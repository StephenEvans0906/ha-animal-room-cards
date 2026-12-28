#!/bin/sh
# R11 part S: run every jsdom test that boots the Siphon app through test/app-boot.js, twice: as the repo has it (no
# shared kit, NOKIT=1) and with apps/shared/appkit.js loaded first, as app/www/index.html loads it on a phone.
# Usage: REPO=<checkout> sh kit-suite.sh  (makes OUT/kt: links to REPO's folders and a copy of test/ with that one change)
HERE=$(cd "$(dirname "$0")" && pwd); OUT=$(cd "$HERE/.." && pwd); REPO=${REPO:-/root/w/r12wS}
KT="$OUT/kt"; mkdir -p "$KT" "$OUT/out"
for d in "$REPO"/*; do b=$(basename "$d"); [ "$b" = test ] || ln -sfn "$d" "$KT/$b"; done
rm -rf "$KT/test"; cp -r "$REPO/test" "$KT/test"
sed -i 's#const list = \["cards/shared.js"#const list = [...(process.env.NOKIT ? [] : ["apps/shared/appkit.js"]), "cards/shared.js"#' "$KT/test/app-boot.js"
cd "$KT"
for t in $(grep -l "app-boot" test/test*.js | sort -V); do
  n=$(basename $t .js)
  NOKIT=1 timeout 300 node $t > "$OUT/out/kit-$n-nokit.txt" 2>&1; a=$?
  timeout 300 node $t > "$OUT/out/kit-$n-kit.txt" 2>&1; b=$?
  echo "$n nokit=$a kit=$b"
done
