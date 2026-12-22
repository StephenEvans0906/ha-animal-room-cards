#!/usr/bin/env python3
"""Checks the real APK on an Android emulator (run by .github/workflows/emulator.yml).
Usage: emulator-check.py NEW.apk [PREVIOUS.apk]
Installs the previous build (if given), puts a tank on the phone, then installs the new build over it and checks
the app opens, the tank is still there, a tank opens, and the back button closes the popup instead of the app."""
import json, os, re, subprocess, sys, time
import xml.etree.ElementTree as ET

def apk_package(apk):
    """The Android package name inside an APK (it changed from io.github.stephenevans0906.fishroom to
    app.siphon.tanks on Dec 16, 2026; test builds add .test), read with the SDK's aapt2/aapt."""
    import glob
    sdk = os.environ.get("ANDROID_HOME") or os.environ.get("ANDROID_SDK_ROOT") or "/usr/local/lib/android/sdk"
    for tool in sorted(glob.glob(f"{sdk}/build-tools/*/aapt2"), reverse=True)[:1]:
        r = subprocess.run([tool, "dump", "packagename", apk], capture_output=True, text=True)
        if r.returncode == 0 and r.stdout.strip():
            return r.stdout.strip().splitlines()[0].strip()
    for tool in sorted(glob.glob(f"{sdk}/build-tools/*/aapt"), reverse=True)[:1]:
        m = re.search(r"package: name='([^']+)'", subprocess.run([tool, "dump", "badging", apk], capture_output=True, text=True).stdout)
        if m:
            return m.group(1)
    return "app.siphon.tanks.test"

PKG = apk_package(sys.argv[1])
SHOTS = "emulator-shots"
os.makedirs(SHOTS, exist_ok=True)
problems = []

def adb(*a, check=True, binary=False, inp=None):
    r = subprocess.run(["adb", *a], capture_output=True, input=inp, check=False)
    if check and r.returncode != 0:
        raise SystemExit(f"adb {' '.join(a)} failed: {r.stderr.decode(errors='replace')[:400]}")
    return r.stdout if binary else r.stdout.decode(errors="replace")

def shot(name):
    with open(f"{SHOTS}/{name}.png", "wb") as f:
        f.write(adb("exec-out", "screencap", "-p", binary=True))

def texts():
    """Every piece of text on screen, with the node it belongs to."""
    for _ in range(6):
        adb("shell", "uiautomator", "dump", "/sdcard/ui.xml", check=False)
        x = adb("exec-out", "cat", "/sdcard/ui.xml", check=False)
        if x.strip().startswith("<?xml"):
            try:
                root = ET.fromstring(x)
                return [(((n.get("text") or "") + " " + (n.get("content-desc") or "")).strip(), n) for n in root.iter("node")]
            except ET.ParseError:
                pass
        time.sleep(2)
    return []

class Hit:
    """A node that was found. (An XML node with no children counts as false in Python, so it's wrapped.)"""
    def __init__(self, node): self.node = node
    def get(self, k): return self.node.get(k)

def wait_for(sub, timeout=60, gone=False):
    end = time.time() + timeout
    while time.time() < end:
        hit = [n for t, n in texts() if sub.lower() in t.lower()]
        if bool(hit) != gone:
            return Hit(hit[0]) if hit else True
        time.sleep(2)
    return None

def tap(node):
    x1, y1, x2, y2 = map(int, re.findall(r"\d+", node.get("bounds")))
    adb("shell", "input", "tap", str((x1 + x2) // 2), str((y1 + y2) // 2))

def launch():
    adb("shell", "monkey", "-p", PKG, "-c", "android.intent.category.LAUNCHER", "1")

def foreground():
    return PKG in adb("shell", "dumpsys", "activity", "activities", check=False).split("mResumedActivity")[-1][:300] \
        or PKG in adb("shell", "dumpsys", "window", check=False).split("mCurrentFocus")[-1][:200]

def expect(ok, what):
    print(("ok   " if ok else "FAIL ") + what, flush=True)
    if not ok:
        problems.append(what)
        # screenshots can't always be fetched: say in the log what the screen held
        seen = [t for t, _ in texts() if t]
        print("     on screen: " + (" | ".join(seen)[:600] if seen else "(no text found)"), flush=True)
        print("     focus: " + adb("shell", "dumpsys", "window", check=False).split("mCurrentFocus")[-1][:160].strip(), flush=True)

def skip_tips():
    """Quick Tips shows once to anyone with tanks who hasn't seen it; the page behind it is inert, so it hides the tiles."""
    tips = wait_for("Quick Tips", 20)
    if tips is not None and tips is not True:
        skip = wait_for("Skip", 5)
        if skip is not None and skip is not True:
            tap(skip)
        expect(bool(wait_for("Quick Tips", 15, gone=True)), "Quick Tips shows once and Skip closes it")

def crashes():
    log = adb("logcat", "-d", "-b", "crash", check=False)
    # only this app's crashes (the screen-reading tool itself sometimes crashes on emulators; that's not ours)
    return [l for l in log.splitlines() if PKG in l][:10]

new, prev = sys.argv[1], (sys.argv[2] if len(sys.argv) > 2 else None)
print(f"package: {PKG}", flush=True)
if prev and apk_package(prev) != PKG:
    print(f"previous build is a different app ({apk_package(prev)}): skipping the update-over check", flush=True)
    prev = None
for pkg in ("com.google.android.webview", "com.android.webview", "com.android.chrome"):
    v = [l.strip() for l in adb("shell", "dumpsys", "package", pkg, check=False).splitlines() if "versionName" in l]
    if v:
        print(f"{pkg}: {v[0]}", flush=True)
adb("logcat", "-c", check=False)

# 1. a brand-new install opens on the welcome screen
first = prev or new
adb("install", "-r", first)
launch()
welcome = wait_for("Welcome To", 90) or wait_for("Siphon", 20)
shot("1-first-open")
expect(bool(welcome), f"a fresh install of {'the previous' if prev else 'this'} build opens")

# 2. put a tank on the phone the way the app saves it (debug builds allow run-as)
adb("shell", "am", "force-stop", PKG)
tank = {"id": "emu-1", "name": "Emulator Tank", "group": "Fish", "size": "20g", "wcDays": 7,
        "livestock": [{"name": "Cherry Shrimp", "count": 12}], "updated": 1, "v": 1}
items = json.dumps([{"uid": "u-emu-1", "summary": tank["name"], "status": "needs_action", "description": json.dumps(tank)}])
adb("shell", "run-as", PKG, "mkdir", "-p", "files/fishroom")
adb("shell", f"run-as {PKG} sh -c 'cat > files/fishroom/tanks.json'", inp=items.encode())
back = adb("shell", "run-as", PKG, "cat", "files/fishroom/tanks.json")
expect("Emulator Tank" in back, "test data written to the app's storage")
launch()
skip_tips()
expect(bool(wait_for("Emulator Tank", 60)), "the saved tank shows after opening the app")
shot("2-with-tank")

# 3. install the new build over it: data survives
if prev:
    adb("shell", "am", "force-stop", PKG)
    out = adb("install", "-r", new, check=False)
    expect("Success" in out, f"the new build installs over the previous one ({out.strip()[-80:]})")
    launch()
    skip_tips()
    expect(bool(wait_for("Emulator Tank", 90)), "the tank is still there after the update")
    shot("3-after-update")

skip_tips()

# 4. a tank opens, and Back closes the popup, not the app
tile = wait_for("Emulator Tank", 20)
if tile is not None and tile is not True:
    tap(tile)
    opened = wait_for("Log Something", 30) or wait_for("Cherry Shrimp", 5)
    shot("4-tank-open")
    expect(bool(opened), "tapping the tank opens it")
    adb("shell", "input", "keyevent", "4")
    closed = wait_for("Log Something", 20, gone=True)
    shot("5-after-back")
    expect(bool(closed) and foreground(), "Back closes the popup and the app stays open")

# 5. Phone Data opens and shows no Home Assistant section to a normal user
btn = wait_for("Backup & Phone Data", 20) or wait_for("Phone Data", 5)
if btn is not None and btn is not True:
    tap(btn)
    expect(bool(wait_for("On This Phone", 30)), "Phone Data opens")
    time.sleep(1)
    seen = " | ".join(t for t, _ in texts() if t)
    shot("6-phone-data")
    expect("Home Assistant" not in seen, "nothing about Home Assistant is shown to a normal user")
else:
    expect(False, "the Phone Data button is on screen")

# 6. after closing and reopening, still fine; no crashes logged
adb("shell", "am", "force-stop", PKG)
launch()
expect(bool(wait_for("Emulator Tank", 60)), "the app reopens with its data")
c = crashes()
expect(not c, "no crash in the Android log" + (": " + " / ".join(c) if c else ""))

print(f"\n{len(problems)} problem(s)")
sys.exit(1 if problems else 0)
