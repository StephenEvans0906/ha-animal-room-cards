#!/bin/sh
# E15: the tests that load Playwright, run without it: which pass on their no-browser path, which stop for want of a browser
R=$1; L=$2
for t in $(cat "$L"); do out=$(cd "$R" && timeout 120 node test/$t.js 2>&1); rc=$?
  if echo "$out" | grep -qiE "playwright is not installed|Executable doesn't exist|browserType.launch|skipped: no Playwright|no browser|chromium"; then echo "needs-browser $t rc=$rc"
  elif [ $rc -eq 0 ]; then echo "ok $t"; else echo "FAIL $t rc=$rc: $(echo "$out" | grep -E "FAIL|Error" | head -2 | tr '\n' ' ' | cut -c1-250)"; fi
done; echo DONE
