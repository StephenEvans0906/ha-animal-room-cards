#!/bin/sh
# E8: every check, one after another (single process each; the crawls take ~10 min an app on a busy machine).
#   REPO=<checkout> sh run-all.sh        (outputs in ../out/)
set -e
cd "$(dirname "$0")"
: "${REPO:=/root/w/e8w}"; export REPO
for a in siphon corkbark leaflitter; do node crawl.js $a --deep=24 --depth=2; done   # screens, names, roles, order, axe, contrast, taps
for a in siphon corkbark leaflitter; do node crawl.js $a --extra --deep=16 --depth=2; done  # the More pages the skip list leaves out
node focus.js          # focus after each action (FOCUS_OUT=focus-<sha>.txt for another checkout)
node kbd.js            # Tab / Shift+Tab through screens and sheets
node behind.js         # is the page behind an open sheet inert
node toastmodal.js     # finding 1: messages from outside an open dialog
node toastcheck.js     # toasts: from an open sheet, and what stays after one hides
node keepers.js blind  # a blind keeper's week in each app
node keepers.js lowvision
node colors.js         # status colors and their words
node heads.js          # glued words in names and headings
node motion.js         # Reduce Motion
node light.js          # light vs dark system setting
node delc.js; node delc2.js   # delete buttons' contrast (R12 #2)
node leafdone.js             # Leaflitter Today's done chips, composited
