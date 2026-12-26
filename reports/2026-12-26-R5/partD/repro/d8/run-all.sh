#!/bin/sh
# D8: every script, one after another (single process at a time).  REPO=<checkout> sh run-all.sh   (from any directory)
D=$(cd "$(dirname "$0")" && pwd); cd "$D"
node menu-check.js   > ../../out/d8/menu-check.log 2>&1      # the Siphon tank page's ⋮ menu → out/menu-check.txt
node css-insets.js   > ../../out/d8/css-insets.log 2>&1      # fixed/sticky rules and insets, nowrap rules → out/css-insets.txt
node siphon-walk.js both > ../../out/d8/siphon-walk.log 2>&1 # every Siphon screen, keeper + beginner → out/siphon-*.json, out/siphon-outlines/
node room-walk.js corkbark > ../../out/d8/corkbark-walk.log 2>&1
node room-walk.js leaflitter > ../../out/d8/leaflitter-walk.log 2>&1
node today-stack.js  > ../../out/d8/today-stack.log 2>&1     # busy-morning Today in Leaflitter / Corkbark → out/today-stack.txt
node bigtext.js      > ../../out/d8/bigtext.log 2>&1         # 200% text estimate → out/bigtext.txt
node findings.js     > ../../out/d8/findings.txt 2>&1        # the repro checks for each finding
node quick-chips.js  > ../../out/d8/quick-chips.txt 2>&1     # Siphon tank page: where Fed sits in the sideways chip row
node money-tab.js    > ../../out/d8/money-tab.txt 2>&1       # Siphon Money tab: focus and the inert card
node iso-popup.js    > ../../out/d8/iso-popup.txt 2>&1       # Leaflitter colony popup: the page behind is inert (a clean check)
echo done
