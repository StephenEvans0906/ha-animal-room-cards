#!/bin/bash
# bisect-test.sh <sha>: 0 = good (count 7), 1 = bad
c=$1; d=/root/w/z1h/old/bis; rm -rf $d; mkdir -p $d; git -C /root/w/zw2 archive $c | tar -x -C $d; ln -s /root/w/zw2/node_modules $d/node_modules
out=$(REPO=$d NODE_PATH=/root/w/zw2/node_modules timeout 300 node /root/w/z1h/repro/f-walk-edit-count.js 2>&1 | grep "AFTER EDIT")
echo "$c $out" >&2
echo "$out" | grep -q "Neon Tetra7"
