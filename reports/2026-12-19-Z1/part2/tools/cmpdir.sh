#!/bin/bash
# cmpdir.sh <refdir> <newdir> [n] : compare every file in refdir/out with newdir/out (same name); NOT RUN if the new file wasn't rewritten
ref=$1; new=$2; n=${3:-6}; M=/root/w/z1h/tools/marker
for f in $(ls $ref/out); do [ -f $ref/out/$f ] || continue
  if [ ! -f $new/out/$f ]; then echo "## $f: MISSING"; elif [ ! $new/out/$f -nt $M ]; then echo "## $f: NOT RUN (copy only)"; else echo "## $f: $(python3 /root/w/z1h/tools/cmp.py $ref/out/$f $new/out/$f $n)"; fi; done
