#!/bin/sh
# E7: every E7 script, outputs in ../out. REPO=<checkout> sh run-all.sh  (needs REPO/node_modules; no browser; ~15 min)
set -e
D=$(cd "$(dirname "$0")" && pwd); export REPO="${REPO:-/root/w/e7w}"
cd "$D"
node mq-inventory.js > /dev/null     # every width / height @media rule, which sizes turn it on, Siphon's WIDE x3, phones held sideways
node wide-forms.js   > /dev/null     # finding 1: Corkbark / Leaflitter full-screen forms at 840+ wide: nothing scrolls
node kit840.js       > /dev/null     # findings 5, 6: the kit's 840 block on bottom sheets; Leaflitter's 420px forms
node keyboard.js     > /dev/null     # findings 2, 3: the iOS keyboard over sheets (Siphon on iPad; Corkbark / Leaflitter)
node resize.js       > /dev/null     # fold / unfold / turn / Split View mid-form and mid-sheet; kbHold on a turn; tablet keyboard
node layout.js       > /dev/null     # nav / rail, + Log, toast, sheets and forms per app and size (out/layout.txt)
node bigtext2.js     > /dev/null     # 1.3x / 1.6x / 2x text at 320, 834, 1194
node probe-leaf.js   > ../out/probe-leaf.txt
rm -rf ../work
echo done
