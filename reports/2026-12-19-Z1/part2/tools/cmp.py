#!/usr/bin/env python3
# cmp.py REF NEW : compare two output files after normalising times, dates, ids and paths; print a short verdict and diff
import sys, re, difflib
def norm(s):
    s = re.sub(r'/root/w/[^\s"\')\]]*', 'PATH', s)
    s = re.sub(r'\b(app|ha|dash|s|l|t)-\d{10,}[\w-]*', 'ID', s)
    s = re.sub(r'\b1[6-9]\d{11}\b', 'TS', s)
    s = re.sub(r'\d{4}-\d{2}-\d{2}T[\d:.]+Z?', 'ISO', s)
    s = re.sub(r'\b\d+(\.\d+)?\s?(ms|s)\b', 'T', s)
    s = re.sub(r'\b(Mon|Tue|Wed|Thu|Fri|Sat|Sun),? ', 'WD ', s)
    s = re.sub(r'\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec) \d{1,2}(, \d{4})?', 'MD', s)
    s = re.sub(r'\b\d{1,2}:\d{2}( ?[AP]M)?', 'HM', s)
    s = re.sub(r'\b20\d\d-\d\d-\d\d\b', 'DATE', s)
    s = re.sub(r'"(took|ms|time|elapsed|t|dt|heap\w*|mem\w*)": ?[\d.]+', r'"\1":N', s)
    return s
a = open(sys.argv[1], errors='replace').read().splitlines(); b = open(sys.argv[2], errors='replace').read().splitlines()
na = [norm(x) for x in a]; nb = [norm(x) for x in b if not x.startswith('EXIT ')]
while nb and nb[-1] == '': nb.pop()
while na and na[-1] == '': na.pop()
d = [l for l in difflib.unified_diff(na, nb, 'ref', 'new', n=0, lineterm='') if not l.startswith(('---', '+++', '@@'))]
print(f"SAME ({len(na)} lines)" if not d else f"DIFF {sum(1 for l in d if l.startswith('-'))}-/{sum(1 for l in d if l.startswith('+'))}+ of {len(na)} lines")
lim = int(sys.argv[3]) if len(sys.argv) > 3 else 30
for l in d[:lim]: print('   ', l[:300])
