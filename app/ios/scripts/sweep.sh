#!/bin/bash
# The iPhone screen sweep (codemagic.yaml, siphon-sweep; docs/launch/iphone-sweep.md): every screen and sheet (sweep-page.js) on
# the smallest iPhone there is a simulator for (an iPhone SE, made if need be) and the biggest (the newest Pro Max), each at the usual
# text size and at AX3, with the real keyboard open on the forms. An older iOS (16 to 18) runs the SE too when the Mac has one.
# Pictures land in shots/sweep/<phone>-<text>/, what each scene measured in sweep/<phone>-<text>.json. SWEEP_ONLY="scene ..." runs only
# those scenes; SWEEP_PASSES="se-default max-ax3 ..." only those passes. Works with the bash 3.2 that macOS has.
set -uo pipefail
xcrun simctl list runtimes | grep -i ios || true
pick() { # pick <small|max|old>: prints the udid of the simulator for that pass, making one when none is there
  python3 - "$1" <<'PY'
import json, re, subprocess, sys
kind = sys.argv[1]
j = json.loads(subprocess.check_output(["xcrun", "simctl", "list", "-j"]))
rts = sorted([r for r in j["runtimes"] if r.get("isAvailable") and r.get("platform", "iOS") == "iOS" and "iOS" in r["name"]], key=lambda r: [int(x) for x in r["version"].split(".")])
if not rts: sys.exit("no iOS runtime")
if kind == "old":
    rts = [r for r in rts if int(r["version"].split(".")[0]) <= 18]
    if not rts: sys.exit(0)
rts = [r for r in rts if not re.search(r"-iPhone\d|-iPad\d", r["identifier"])] or rts # (not a runtime made for one model)
want = (lambda n: re.fullmatch(r"iPhone (\d+) Pro Max", n)) if kind == "max" else (lambda n: n.startswith("iPhone SE"))
order = rts[::-1] if kind != "old" else rts
for newest in order: # an existing simulator of that kind first, on the newest iOS that has one
    have = sorted([d for d in j["devices"].get(newest["identifier"], []) if d.get("isAvailable") and want(d["name"])], key=lambda d: d["name"])
    if have: print(have[-1]["udid"] + " " + have[-1]["name"] + " iOS " + newest["version"]); sys.exit(0)
for newest in order: # else make one
    types = sorted([t for t in newest.get("supportedDeviceTypes", []) if want(t["name"])], key=lambda t: t["name"])
    if kind != "max" and not types: # no SE for this iOS: the narrowest iPhone it has
        types = [t for t in newest.get("supportedDeviceTypes", []) if re.search(r"mini|\de$|SE", t["name"])]
    if not types: continue
    t = types[-1]
    u = subprocess.check_output(["xcrun", "simctl", "create", "Sweep " + t["name"], t["identifier"], newest["identifier"]]).decode().strip()
    print(u + " " + t["name"] + " iOS " + newest["version"]); sys.exit(0)
sys.exit("no device type")
PY
}
prep() { # prep <udid>: booted, US English, the clock at 9:41
  xcrun simctl boot "$1" 2> /dev/null || true; xcrun simctl bootstatus "$1" -b > /dev/null
  xcrun simctl spawn "$1" defaults write -g AppleLocale -string en_US
  xcrun simctl spawn "$1" defaults write -g AppleLanguages -array en-US
  xcrun simctl status_bar "$1" override --time 9:41 --dataNetwork wifi --wifiMode active --wifiBars 3 --cellularMode active --cellularBars 4 --batteryState discharging --batteryLevel 100 || true
}
SMALL=$(pick small) || exit 1; MAX=$(pick max) || exit 1; OLD=$(pick old || true)
echo "passes: ${SWEEP_PASSES:-all}"; echo "small: $SMALL"; echo "max: $MAX"; echo "old: ${OLD:-none}"
export SIM="${SMALL%% *}"
prep "$SIM"
app/ios/scripts/build.sh || exit 1
node app/ios/scripts/seed.js seed.js
mkdir -p sweep
bad=0
run() { # run <tag> <udid> <text size or "">
  local tag="$1" D="$PWD/shots/sweep/$1"
  case " ${SWEEP_PASSES:-$1} " in *" $1 "*) ;; *) return 0;; esac
  mkdir -p "$D"; rm -f "$D"/ready-* "$D"/go-* "$D"/find-* "$D"/kb-* "$D"/done "$D"/failed
  { cat seed.js; printf '\nwindow.__shotGo = "%s"; window.__shotHold = 60000;' "$D"; [ -n "${SWEEP_ONLY:-}" ] && [ "$SWEEP_ONLY" != all ] && printf ' window.__sweepOnly = "%s".split(" ");' "$SWEEP_ONLY"; printf '\n'; cat app/ios/scripts/sweep-page.js; } > "sweep-$tag.js"
  rm -rf test7Sweep.xcresult
  SIM="$2" TEST_RUNNER_SHOTS_DIR="$D" TEST_RUNNER_SIPHON_SWEEP_DIR="$D" TEST_RUNNER_SIPHON_SWEEP_TAG="$tag" TEST_RUNNER_SIPHON_SWEEP_TEXT="$3" TEST_RUNNER_SIPHON_SEED="$PWD/scripts/emulator/seed-backup.json" TEST_RUNNER_SIPHON_SEED_JS="$PWD/sweep-$tag.js" \
    app/ios/scripts/test.sh SiphonUITests/SiphonUITests/test7Sweep || bad=1
  mv test7Sweep.log "sweep/$tag.log" 2> /dev/null || true
  python3 - "$D" "sweep/$tag.json" <<'PY'
import glob, json, os, sys
d, out = sys.argv[1], sys.argv[2]
rows = []
for f in sorted(glob.glob(d + "/find-*"), key=lambda f: int(f.rsplit("-", 1)[1])):
    n = f.rsplit("-", 1)[1]
    try: x = json.load(open(f))
    except Exception: continue
    kb = d + "/kb-" + n
    x["kb"] = open(kb).read() if os.path.exists(kb) else ""
    rows.append(x)
json.dump(rows, open(out, "w"), indent=1)
for x in rows:
    if x.get("issues"): print("  %s: %s" % (x["name"], " | ".join(x["issues"])))
PY
  rm -f "$D"/ready-* "$D"/go-* "$D"/find-* "$D"/kb-*
}
AX3=UICTContentSizeCategoryAccessibilityXL
run se-default "${SMALL%% *}" ""
run se-ax3 "${SMALL%% *}" "$AX3"
xcrun simctl shutdown "${SMALL%% *}" || true
prep "${MAX%% *}"
run max-default "${MAX%% *}" ""
run max-ax3 "${MAX%% *}" "$AX3"
xcrun simctl shutdown "${MAX%% *}" || true
if [ -n "$OLD" ]; then prep "${OLD%% *}"; run old-default "${OLD%% *}" ""; fi
printf 'small=%s\nmax=%s\nold=%s\n' "$SMALL" "$MAX" "${OLD:-none}" > sweep/phones.txt
exit $bad
