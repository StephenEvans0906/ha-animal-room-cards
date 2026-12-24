#!/bin/bash
# Picks the newest iPhone simulator with a Dynamic Island (SIM_KIND=max: the newest Pro Max, for the App Store pictures) and starts it. Prints SIM=<id> and SIM_NAME=<name>.
set -euo pipefail
OUT=$(python3 - <<'PY'
import json, os, re, subprocess
d = json.loads(subprocess.check_output(["xcrun", "simctl", "list", "devices", "available", "-j"]))["devices"]
best = None
for rt, devs in d.items():
    v = re.search(r"iOS-(\d+)-(\d+)", rt)
    for x in devs if v else []:
        n = re.fullmatch(r"iPhone (\d+) Pro Max" if os.environ.get("SIM_KIND") == "max" else r"iPhone (\d+)(?: Pro)?", x["name"])
        if n:
            k = (int(v[1]), int(v[2]), int(n[1]), x["name"].endswith("Pro"))
            if not best or k > best[0]: best = (k, x["udid"], x["name"])
if not best: raise SystemExit("no iPhone simulator here")
print("SIM=" + best[1]); print("SIM_NAME=" + best[2] + " iOS %d.%d" % best[0][:2])
PY
)
xcrun simctl boot "$(echo "$OUT" | sed -n 's/^SIM=//p')" >&2 || true
echo "$OUT"
