#!/usr/bin/env python3
"""First Five Minutes on the real APK (run by .github/workflows/first-five.yml; report in docs/launch/first-five.md).

Usage: first_five.py --apk NEW.apk --host WIDGET_HOST.apk [--out DIR]

A fresh install each time, driven like a person would (taps on what's on screen, the on-screen keyboard left on):
  A. install → Set Up My First Tank → a name → Community Fish → Neon Tetra (Popular Picks) → How Many 10 → 20 gal →
     Create Tank → Show Me Around → 💧 30% Water Change under the tour (the first-entry moment) → through the tour.
     Also: Android back on step 2 goes to step 1 (not out of the setup); the keyboard type of the name, How Many and size
     boxes (dumpsys input_method); the saved tank has Neon Tetra × 10 and the log an Added and a Water Change.
  C. install → Explore With A Sample Tank → open it → back → Remove Sample Tank → the welcome again.
Runs at font scale 1.0 on the Pixel 6 screen (timed), then A at font scale 1.3 and 2.0 on a 5-inch screen
(720×1280 at 320 dpi: 360×640 dp) for screenshots. Taps are counted; times are wall-clock and include the automation's
own waits (uiautomator reads take ~1-2 s each), so they are an upper bound: the rig's modeled time is the person's.
Output: DIR/*.png, DIR/numbers.json, DIR/summary.md. Any FAIL line fails the job.
"""
import argparse, json, os, re, subprocess, time
import xml.etree.ElementTree as ET

ap = argparse.ArgumentParser()
ap.add_argument("--apk", required=True)
ap.add_argument("--host", required=True)
ap.add_argument("--out", default="first-five-shots")
ARGS = ap.parse_args()
OUT = ARGS.out
os.makedirs(OUT, exist_ok=True)
HOST_PKG = "app.siphon.widgethost"
LAUNCHERS = ("com.google.android.apps.nexuslauncher", "com.android.launcher3")
started = time.time()
results, numbers = [], {}
RUN = {"tag": "", "taps": 0, "chars": 0, "shots": 0}
NEW = True


def adb(*a, check=False, binary=False, timeout=120):
    try:
        r = subprocess.run(["adb", *a], capture_output=True, check=False, timeout=timeout)
    except subprocess.TimeoutExpired:
        return b"" if binary else ""
    if check and r.returncode != 0:
        raise SystemExit(f"adb {' '.join(a)} failed: {r.stderr.decode(errors='replace')[:300]}")
    return r.stdout if binary else r.stdout.decode(errors="replace")


def sh(cmd, timeout=60):
    return adb("shell", cmd, timeout=timeout)


def apk_package(apk):
    import glob
    sdk = os.environ.get("ANDROID_HOME") or "/usr/local/lib/android/sdk"
    for tool in sorted(glob.glob(f"{sdk}/build-tools/*/aapt2"), reverse=True)[:1]:
        r = subprocess.run([tool, "dump", "packagename", apk], capture_output=True, text=True)
        if r.returncode == 0 and r.stdout.strip():
            return r.stdout.strip().splitlines()[0].strip()
    return "app.siphon.tanks.test"


PKG = apk_package(ARGS.apk)


def log(m):
    print(f"[{time.time() - started:6.1f}s] {m}", flush=True)


def expect(ok, what, detail=""):
    results.append((RUN["tag"], bool(ok), what, detail))
    log(("ok   " if ok else "FAIL ") + f"{RUN['tag']}: {what}" + (f"  ({detail})" if detail else ""))
    if not ok:
        shot("fail")
    return bool(ok)


def shot(name):
    png = adb("exec-out", "screencap", "-p", binary=True)
    if not png.startswith(b"\x89PNG"):
        return
    RUN["shots"] += 1
    with open(os.path.join(OUT, f"{RUN['tag']}-{RUN['shots']:02d}-{name}.png"), "wb") as f:
        f.write(png)


class Node:
    def __init__(self, n):
        self.n = n
        self.text = ((n.get("text") or "") + " " + (n.get("content-desc") or "")).strip()

    def get(self, k):
        return self.n.get(k)

    def center(self):
        x1, y1, x2, y2 = map(int, re.findall(r"\d+", self.n.get("bounds") or "[0,0][0,0]"))
        return (x1 + x2) // 2, (y1 + y2) // 2


def screen():
    for _ in range(4):
        x = sh("rm -f /sdcard/ui.xml; uiautomator dump /sdcard/ui.xml >/dev/null 2>&1; cat /sdcard/ui.xml", timeout=40)
        i = x.find("<?xml")
        if i < 0:
            time.sleep(0.6)
            continue
        try:
            root = ET.fromstring(x[i:x.rfind(">") + 1])
        except ET.ParseError:
            time.sleep(0.6)
            continue
        nodes = [(Node(n).text, Node(n)) for n in root.iter("node")]
        joined = " | ".join(t for t, _ in nodes)
        m = re.search(r"(isn't responding|keeps stopping)", joined)
        if m and "Siphon" not in joined.split(m.group(1))[0][-60:]:
            w = [n for t, n in nodes if t in ("Wait", "Close app", "OK")]
            if w:
                tap(w[0], count=False)
                time.sleep(1)
                continue
        return nodes
    return []


def find(nodes, sub, exact=False):
    s = sub.lower()
    for t, n in nodes or []:
        if (t.lower() == s) if exact else (s in t.lower()):
            return n
    return None


def wait_for(sub, timeout=30, exact=False, gone=False):
    end = time.time() + timeout
    while True:
        n = find(screen(), sub, exact)
        if (n is None) == gone:
            return True if gone else n
        if time.time() > end:
            return None
        time.sleep(0.3)


def tap(node, count=True):
    x, y = node.center()
    sh(f"input tap {x} {y}")
    if count:
        RUN["taps"] += 1


SIZE = [0, 0]


def screen_wh():
    m = re.findall(r"(\d+)x(\d+)", sh("wm size"))
    SIZE[0], SIZE[1] = map(int, m[-1]) if m else (1080, 2400)
    return SIZE


def tap_text(sub, timeout=30, exact=False):
    """Scrolls the text into the middle of the screen first (the page lists what's below the fold too)."""
    n = wait_for(sub, timeout, exact)
    w, h = SIZE
    for _ in range(6):
        if n is None:
            return False
        y = n.center()[1]
        if 0.1 * h < y < 0.8 * h:
            tap(n)
            time.sleep(0.6)
            return True
        dy = int(min(max(y - h // 2, -0.5 * h), 0.5 * h))
        sh(f"input swipe {w // 2} {h // 2 + dy // 2} {w // 2} {h // 2 - dy // 2} 400")
        time.sleep(0.8)
        n = wait_for(sub, 5, exact)
    return False


def tap_or_say(sub, what, timeout=30, exact=False):
    ok = tap_text(sub, timeout, exact)
    if not ok:
        log("     on screen: " + " | ".join(t for t, _ in screen() if t)[:600])
    return expect(ok, what)


def edit_boxes():
    return [n for _, n in screen() if n.get("class") == "android.widget.EditText"]


def type_text(text):
    sh("input text '" + text.replace(" ", "%s").replace("'", "") + "'")
    RUN["chars"] += len(text)
    time.sleep(1.0)


IMES = []


def keyboard(on):
    """The on-screen keyboard on (to see which keyboard a box gets) or off (typed keys go straight to the page: no
    autocomplete turning "Living Room" into "Living Roommates", nothing covering the buttons)."""
    for ime in IMES:
        sh(f"ime {'enable' if on else 'disable'} {ime}")
    if on and IMES:
        sh(f"ime set {IMES[0]}")
    time.sleep(0.8)


def probe(box, label):
    """Taps a box with the keyboard on, keeps a screenshot of the keyboard it gets and its type, then the keyboard off."""
    keyboard(True)
    tap(box, count=False)
    time.sleep(1.5)
    numbers.setdefault("keyboards", {})[f"{RUN['tag']} {label}"] = keyboard_type()
    shot(f"{label.replace(' ', '-')}-keyboard")
    keyboard(False)
    tap(box, count=False)
    time.sleep(0.6)


def keyboard_type():
    """The focused box's keyboard: the input type Android gave the on-screen keyboard (class: 1 text, 2 number)."""
    d = sh("dumpsys input_method")
    m = re.findall(r"inputType=0x([0-9a-f]+)", d)
    if not m:
        return "unknown"
    cls = int(m[-1], 16) & 0xF
    return {1: "text", 2: "number", 3: "phone", 4: "datetime"}.get(cls, f"0x{m[-1]}")


def back():
    sh("input keyevent 4")
    RUN["taps"] += 1
    time.sleep(1)


def run_as(cmd):
    return adb("shell", f"run-as {PKG} {cmd}")


def saved(name):
    try:
        return [json.loads(e.get("description") or "{}") for e in json.loads(run_as(f"cat files/fishroom/{name}.json") or "[]")]
    except ValueError:
        return []


def setup():
    RUN["tag"] = "setup"
    adb("wait-for-device")
    end = time.time() + 180
    while sh("getprop sys.boot_completed").strip() != "1" and time.time() < end:
        time.sleep(2)
    out = adb("install", "-r", "-g", ARGS.host)
    expect("Success" in out, "the test home screen installs", out.strip()[-80:])
    sh(f"cmd package set-home-activity {HOST_PKG}/.Home")
    for l in LAUNCHERS:
        sh(f"pm disable-user --user 0 {l} 2>&1")
    sh("input keyevent 3")
    sh("settings put system screen_off_timeout 1800000; svc power stayon true")
    IMES[:] = sh("ime list -s").split()
    log(f"Android {sh('getprop ro.build.version.release').strip()}; {sh('wm size').strip()}; keyboards: {IMES}")
    keyboard(False)
    adb("logcat", "-c")


def fresh_install():
    adb("uninstall", PKG)
    out = adb("install", "-r", ARGS.apk)
    if not expect("Success" in out, "a fresh install", out.strip()[-80:]):
        return False
    sh(f"monkey -p {PKG} -c android.intent.category.LAUNCHER 1")
    ok = wait_for("Welcome To Siphon", 90) is not None
    return expect(ok, "opens on Welcome To Siphon")


def begin(tag, scale, small):
    RUN.update(tag=tag, taps=0, chars=0, shots=0)
    sh(f"settings put system font_scale {scale}")
    if small:
        sh("wm size 720x1280; wm density 320")
    else:
        sh("wm size reset; wm density reset")
    time.sleep(2)
    screen_wh()
    log(f"== {tag}: font scale {scale}, {'5-inch 720x1280 @320dpi' if small else 'Pixel 6'}")


def done(tag, t0):
    numbers[tag] = {"taps": RUN["taps"], "chars": RUN["chars"], "seconds": round(time.time() - t0, 1)}
    log(f"   {tag}: {numbers[tag]}")


def path_a(tag, scale=1.0, small=False):
    begin(tag, scale, small)
    if not fresh_install():
        return
    shot("welcome")
    t0 = time.time()
    if not tap_or_say("Set Up My First Tank", "Set Up My First Tank"):
        return
    box = wait_for("What Do You Call This Tank", 20)
    expect(box is not None, "step 1: the name")
    bx = edit_boxes()
    if bx:
        probe(bx[0], "name")
        RUN["taps"] += 1  # (the tap into the box)
        type_text("Living Room")
    tap_or_say("Next", "Next on step 1", exact=True)
    expect(wait_for("What Lives In It", 20) is not None, "step 2: what lives in it")
    # Android back here goes back a step, not out of the setup (not counted as part of the path)
    sh("input keyevent 4")
    time.sleep(1.2)
    back_ok = wait_for("What Do You Call This Tank", 10) is not None
    numbers.setdefault("back_on_step_2", {})[tag] = "went to step 1, answers kept" if back_ok else "stayed on step 2 (asked to close the setup)"
    shot("after-back")
    if back_ok:
        nm = [n.get("text") for n in edit_boxes()]
        expect(any("Living Room" in (t or "") for t in nm), "the name is kept", str(nm))
        tap_or_say("Next", "Next again after Back", exact=True)
        RUN["taps"] -= 1  # (not part of the path)
    else:  # an older build: Back only asked "tap ✕ again to close" and stayed on step 2
        log("   back on step 2 stayed on step 2 (older build)")
        if wait_for("What Lives In It", 5) is None:
            expect(False, "the setup is still open after Back")
            return
    tap_or_say("Community Fish", "Community Fish")
    global NEW
    picks = wait_for("Add Neon Tetra", 8) is not None
    NEW = picks  # a build with this job's setup (older builds are measured as "before")
    if picks:
        expect(tap_text("Add Neon Tetra", 15), "Neon Tetra in Popular Picks")
    else:  # an older build (no Popular Picks): the species search
        log("   no Popular Picks on this build: the search")
        sbox = next((n for n in edit_boxes() if "Neon" in ((n.get("text") or "") + (n.get("hint") or ""))), None) or (edit_boxes() or [None])[-1]
        if sbox is not None:
            tap(sbox)
            time.sleep(1)
            type_text("neon")
            n = wait_for("Paracheirodon innesi", 10)
            if n is not None:
                tap(n)
    time.sleep(1.2)
    cnt = next((n for n in edit_boxes() if "How Many" in ((n.get("text") or "") + (n.get("hint") or "") + (n.get("content-desc") or ""))), None)
    if cnt is not None:
        probe(cnt, "how many")
        RUN["taps"] += 1  # (on a phone the pick puts the keyboard there itself; counted to be fair)
        type_text("10")
    else:
        numbers.setdefault("keyboards", {})[f"{tag} how many"] = "no How Many box"
    numbers.setdefault("counted_in_setup", {})[tag] = cnt is not None
    shot("fish-picked")
    tap_or_say("Next", "Next on step 2", exact=True)
    expect(wait_for("How Big Is It", 20) is not None, "step 3: size and water changes")
    shot("size")
    size = wait_for("Other Size", 5) or next((n for n in edit_boxes() if "Other" in ((n.get("text") or "") + (n.get("hint") or ""))), None) or (edit_boxes() or [None])[0]
    if size is not None:
        probe(size, "size")
    tap_or_say("20 gal", "20 gal")
    tap_or_say("Create Tank", "Create Tank")
    expect(wait_for("Is Ready", 30) is not None, "the Ready screen")
    time.sleep(0.4)
    shot("ready")
    tap_or_say("Show Me Around", "Show Me Around")
    expect(wait_for("Tour", 20) is not None, "the tour")
    shot("tour-1")
    if not tap_text("30% Water Change", 8):
        expect(tap_text("30% WC"), "💧 30% Water Change under the tour")
    if NEW:
        expect(wait_for("First Water Change Logged", 15) is not None, "the first-entry moment")
    else:
        time.sleep(2)
    shot("first-wc")
    for _ in range(3):
        n = wait_for("Done", 4, exact=True) or wait_for("Next", 4, exact=True)
        if n is None:
            break
        tap(n)
        time.sleep(0.8)
    done(tag, t0)
    shot("tank")
    tanks, logs = saved("tanks"), saved("log")
    ls = (tanks[0].get("livestock") if tanks else []) or []
    log(f"   saved livestock: {json.dumps(ls)[:200]}; log: {[e.get('type') for e in logs]}")
    if NEW:
        expect(any(x.get("name") == "Neon Tetra" and x.get("count") == 10 for x in ls), "saved: Neon Tetra × 10", json.dumps(ls)[:200])
        expect(any(e.get("type") == "added" for e in logs) and any(e.get("type") == "wc" for e in logs), "saved: an Added and a Water Change", str([e.get("type") for e in logs]))
    else:
        expect(any(e.get("type") == "wc" for e in logs), "saved: a Water Change", str([e.get("type") for e in logs]))


def path_c(tag):
    begin(tag, 1.0, False)
    if not fresh_install():
        return
    t0 = time.time()
    expect(tap_text("Explore With A Sample Tank"), "Explore With A Sample Tank")
    expect(wait_for("Remove Sample Tank", 30) is not None, "the sample and its banner")
    shot("sample")
    expect(tap_text("Sample: Planted 20"), "open the sample")
    time.sleep(1.5)
    shot("sample-open")
    back()
    time.sleep(1.5)
    if wait_for("Quick Tips", 4) is not None:
        shot("tips")
        tap_text("Skip", exact=True)
    expect(tap_text("Remove Sample Tank"), "Remove Sample Tank")
    expect(wait_for("Welcome To Siphon", 20) is not None, "back to the welcome")
    done(tag, t0)
    shot("removed")
    expect(not saved("tanks"), "nothing left of the sample")


setup()
path_a("A")
path_c("C")
path_a("A-font130-5in", 1.3, True)
path_a("A-font200-5in", 2.0, True)
sh("settings put system font_scale 1.0; wm size reset; wm density reset")
RUN["tag"] = "end"
crash = adb("logcat", "-d", "-b", "crash")
js = [l for l in adb("logcat", "-d").splitlines() if "Uncaught" in l and "Capacitor/Console" in l]
expect(PKG not in crash, "no Siphon crash")
expect(not js, "no uncaught JavaScript error", " | ".join(js)[:300])
with open(os.path.join(OUT, "numbers.json"), "w") as f:
    json.dump(numbers, f, indent=2)
lines = ["# First Five Minutes on the emulator", "", "| | Result | Check |", "|---|---|---|"]
lines += [f"| {t} | {'ok' if ok else '**FAIL**'} | {w}{(' (' + d + ')') if d else ''} |" for t, ok, w, d in results]
lines += ["", "```", json.dumps(numbers, indent=2), "```"]
with open(os.path.join(OUT, "summary.md"), "w") as f:
    f.write("\n".join(lines) + "\n")
s = os.environ.get("GITHUB_STEP_SUMMARY")
if s:
    with open(s, "a") as f:
        f.write("\n".join(lines) + "\n")
print(json.dumps(numbers, indent=2))
raise SystemExit(1 if any(not ok for _, ok, _, _ in results) else 0)
