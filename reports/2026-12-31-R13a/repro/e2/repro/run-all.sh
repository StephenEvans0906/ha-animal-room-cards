#!/bin/sh
# E2: every repro, the zone ones in Phoenix, Sydney, London and New York. REPO=<checkout> sh run-all.sh  (about 4 minutes)
D=$(cd "$(dirname "$0")" && pwd)
for s in s-dates.js c-dates.js l-dates.js s-free.js x-midnight.js; do sh "$D/run-zones.sh" $s; done
for s in s-utcdays.js x-zones.js; do timeout 900 node "$D/$s" > "$D/../out/$(basename $s .js).txt" 2>&1; echo "$s: $(tail -1 "$D/../out/$(basename $s .js).txt")"; done
