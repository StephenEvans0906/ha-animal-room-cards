#!/bin/sh
# R11 part K: runs every part-K script. REPO=<checkout> sh run-all.sh   (from any directory; needs REPO/node_modules; no browser)
set -e
D=$(cd "$(dirname "$0")" && pwd); export REPO="${REPO:-/root/w/r11wK}"
cd "$D"
node kit-fallback.js   > ../out/kit-fallback.txt 2>&1 || true   # BLOCKER: the kit's CSS is lost in the cards' shadow roots on the fallback path (iOS 16.0-16.3)
node overlap.js        > /dev/null                               # → out/overlap.txt: page end padding vs + Log's band / the tab bar; layers
node tokens.js         > ../out/tokens.txt 2>&1                  # → out/hardcoded-*.tsv: every hard-coded color / size / font with file and line
node contrast.js       > /dev/null                               # → out/contrast.txt: each app's --k-* text pairs against WCAG AA
node textsize.js       > /dev/null                               # → out/textsize.txt: text under 13px on the main screens
node bigtext.js        > /dev/null                               # → out/bigtext.txt: text that can't grow at 2x
node navfit.js         > ../out/navfit.txt 2>&1                  # which apps fit the tab labels at big text
node bargap.js         > ../out/bargap.txt 2>&1                  # Leaflitter: the page under its fixed bar
node axe.js            > /dev/null                               # → out/axe.txt: axe-core naming rules on the main screens and sheets
node ioswords.js       > ../out/ioswords.txt 2>&1                # builds the 3 iPhone web folders into ../work, → out/ios-words.tsv (strings, not comments)
node storekit.js       > /dev/null                               # → out/storekit.txt: the App Store kits against Apple's limits
for a in siphon corkbark leaflitter; do node crawl.js $a --deep=12 > ../out/crawl-$a.txt 2>&1; node crawl.js $a --deep=12 --ios > ../out/crawl-$a-ios.txt 2>&1; done
node analyze.js        > /dev/null                               # → out/analysis.txt: names, roles, tap targets per screen; the kit parts side by side
echo done
