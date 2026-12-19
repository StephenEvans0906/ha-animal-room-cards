#!/bin/bash
# Makes K's case-diff input (54 MB, so not kept): Python's lower/upper/strip for every code point -> $1/py-case.json
python3 -I -c "
import json
d={str(i):[chr(i).lower(),chr(i).upper(),chr(i).strip()==''] for i in range(0x110000) if not 0xD800<=i<=0xDFFF}
json.dump(d,open('${1:-/tmp}/py-case.json','w'))"
