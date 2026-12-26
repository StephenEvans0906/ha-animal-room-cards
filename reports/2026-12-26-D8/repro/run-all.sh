#!/bin/sh
# D8: every script, one after another (single process at a time).  REPO=<checkout> sh run-all.sh   (from any directory)
D=$(cd "$(dirname "$0")" && pwd); cd "$D"
node menu-check.js   > ../out/menu-check.log 2>&1      # the Siphon tank page's ⋮ menu → out/menu-check.txt
node css-insets.js   > ../out/css-insets.log 2>&1      # fixed/sticky rules and insets, nowrap rules → out/css-insets.txt
node siphon-walk.js both > ../out/siphon-walk.log 2>&1 # every Siphon screen, keeper + beginner → out/siphon-*.json, out/siphon-outlines/
node room-walk.js corkbark > ../out/corkbark-walk.log 2>&1
node room-walk.js leaflitter > ../out/leaflitter-walk.log 2>&1
node today-stack.js  > ../out/today-stack.log 2>&1     # busy-morning Today in Leaflitter / Corkbark → out/today-stack.txt
node bigtext.js      > ../out/bigtext.log 2>&1         # 200% text estimate → out/bigtext.txt
node findings.js     > ../out/findings.txt 2>&1        # the repro checks for each finding
node quick-chips.js  > ../out/quick-chips.txt 2>&1     # Siphon tank page: where Fed sits in the sideways chip row
node money-tab.js    > ../out/money-tab.txt 2>&1       # Siphon Money tab: focus and the inert card
node iso-popup.js    > ../out/iso-popup.txt 2>&1       # Leaflitter colony popup: the page behind is inert (a clean check)
echo done
