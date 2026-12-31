#!/bin/sh
# R13a: the six E1-E7 blocker repros on REPO (default /root/w/r13aw). Outputs in OUT/out/blockers/
H=$(cd "$(dirname "$0")" && pwd); R=${REPO:-/root/w/r13aw}; O=$H/../out/blockers; mkdir -p $O
run(){ d=$1; shift; (cd $H/$d/repro && env REPO=$R "$@" > $O/$d-$(echo "$@" | tr ' /=' '___' | cut -c1-50).txt 2>&1; echo "$d $* -> $?"); }
run e2 TZ=America/Phoenix node l-dates.js
run e4 node r-import.js
run e4 node r-breeding.js
run e4 node r-govee.js
run e5 node f1-guide-link-mix.js
run e6 node r5-row-charts.js
run e7 node wide-forms.js
echo ALLDONE
