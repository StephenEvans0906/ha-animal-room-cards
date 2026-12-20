#!/bin/sh
# ZR2 part B. Run from anywhere: REPO=<checkout> [ZR=<3d9f91f checkout>] sh runall.sh
# The two chaos runs take about 11 min each (13 scenarios x 300 sessions), single process. The A checker about 1.5 min.
D=$(cd "$(dirname "$0")" && pwd); O="$D/../out"; R=${REPO:-/root/w/zr2wB}; export NODE_PATH="$R/node_modules"
REPO=$R node "$D/zr-stale-base.js"        > "$O/stale-base-output.txt" 2>&1      # ZR blocker 2 (last two cases), ZR 3 (cases 1, 3)
REPO=$R node "$D/zr-newtank-left.js"      > "$O/newtank-left-output.txt" 2>&1    # ZR 3
REPO=$R node "$D/zr-gear-stamp.js"        > "$O/gear-stamp-output.txt" 2>&1      # ZR 4
REPO=$R node "$D/zr-duprow-replay.js"     > "$O/duprow-replay-output.txt" 2>&1   # ZR 8
REPO=$R node "$D/zr-constructor-id.js"    > "$O/constructor-id-output.txt" 2>&1  # ZR 9 as written in ZR (unstamped tanks)
REPO=$R node "$D/zr2-constructor-id.js"   > "$O/zr2-constructor-id-output.txt" 2>&1  # ZR 9 under build 88's rules
REPO=$R node "$D/zr-loop-replay.js"       > "$O/loop-replay-254.txt" 2>&1        # ZR 10
REPO=$R node "$D/zr-loop-replay.js" "$O/loop-fixture-chaos-18.json" p1-tank > "$O/loop-replay-chaos18.txt" 2>&1
REPO=$R node "$D/zr-loop-replay.js" "$O/loop-fixture-race-35.json" p1-tank > "$O/loop-replay-35.txt" 2>&1
REPO=$R node "$D/zr-loop-replay.js" "$O/loop-fixture.json" > "$O/loop-replay-z3.txt" 2>&1
REPO=$R node "$D/zr2-ha-scripts.js"       > "$O/zr2-ha-scripts-output.txt" 2>&1  # Home Assistant script edits (new)
DROPFAT=1 REPO=$R node "$D/zr2-ha-scripts.js" > "$O/zr2-ha-scripts-dropfat.txt" 2>&1
REPO=$R node "$D/zr2-script-stamp-3dev.js" > "$O/zr2-script-stamp-3dev-output.txt" 2>&1
REPO=$R node "$D/zr2-gear-pieces.js"      > "$O/zr2-gear-pieces-output.txt" 2>&1
REPO=$R node "$D/z3-repros.js"            > "$O/repros-output.txt" 2>&1
REPO=$R node "$D/zr-gone-twice.js"        > "$O/gone-twice-output.txt" 2>&1
REPO=$R node "$D/zr-lostfiles-tank.js"    > "$O/lostfiles-tank-output.txt" 2>&1
REPO=$R node "$D/zr-dash-addtank.js"      > "$O/dash-addtank-output.txt" 2>&1
if [ -n "$ZR" ]; then
  REPO=$ZR node "$D/zr2-ha-scripts.js"      > "$O/zr2-ha-scripts-on-3d9f91f.txt" 2>&1
  REPO=$ZR node "$D/zr2-gear-pieces.js"     > "$O/zr2-gear-pieces-on-3d9f91f.txt" 2>&1
fi
(cd "$R" && SIPHON_ROOT=$R node "$D/duet-A-seeds.js" 1000 > "$O/A-run.txt" 2>&1)   # A sync checker (same as /root/w/r2/duet-A.js; SEEDS=1 lists seeds)
REPO=$R node "$D/z3.js" 300 pair,two,three,skew,cut,kill,lists,race,late,chaos,imports,cutw,latew 1 150 > "$O/run-final.txt" 2>&1
REPO=$R node "$D/z3.js" 300 pair,two,three,skew,cut,kill,lists,race,late,chaos,imports,cutw,latew 70001 150 > "$O/run-fresh.txt" 2>&1
