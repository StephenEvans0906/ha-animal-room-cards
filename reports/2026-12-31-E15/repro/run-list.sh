#!/bin/sh
# E15: run a list of tests (one name per line) in a checkout, one at a time; print FAIL lines. run-list.sh <checkout> <list>
R=$1; L=$2
for t in $(cat "$L"); do out=$(cd "$R" && timeout 170 node test/$t.js 2>&1); rc=$?
  if [ $rc -ne 0 ] || echo "$out" | grep -qE "^FAIL|TypeError|ReferenceError|Cannot (assign|add property|delete)|read.only|frozen|not extensible"; then echo "=== $t rc=$rc"; echo "$out" | grep -E "FAIL|Error|frozen|read only|extensible" | head -5 | cut -c1-300; fi
done; echo DONE
