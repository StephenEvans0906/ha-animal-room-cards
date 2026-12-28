#!/usr/bin/env python3
"""End-to-end check of the real Siphon APK on an Android emulator (run by .github/workflows/emulator.yml).

Usage: device_check.py --apk NEW.apk [--prev PREVIOUS.apk] --host WIDGET_HOST.apk --seed seed-backup.json [--out DIR]

What it proves, in order (each line in the log is "ok" or "FAIL"; any FAIL fails the job):
  A. Update: the previous build installs and opens, a tank written to its storage shows, the new build installs over
     it and the tank is still there (skipped when there's no previous build, or it's a different app).
  B. New user: a fresh install opens on "Welcome To Siphon"; Use The Full Tank Form → name → Save shows the "Added" toast;
     the tank opens; 💧 30% Water Change shows the "Logged … Water Change · 30%" toast; Back closes the popup and the app stays.
  C. Restore: a backup file in Downloads, picked through Phone Data → Import File (Android's own file picker), shows
     its counts, Replace Everything imports them, Phone Data and the main screen show the same numbers and tanks.
  E. Smart Reminders (a build that has app/www/habits.js; noted and skipped on an older one): a tank with water changes
     every 6 days (the last 6 days ago) and no schedule shows "Usually Every 6d" on its tile; Phone Reminders turned on
     hand the native side a plan whose reminder 2 days on carries "<tank>: Water Change usually every 6 days, it's been 8.";
     with the clock moved to that day's reminder time the real notification posts with that line.
  D. Widget: the real home screen widget bound in a small test home screen (scripts/emulator/widget-host): its rows draw
     (not "Loading…", no RemoteViews errors in the log), a row tapped twice says "Logged · Tap To Undo", opening Siphon
     logs it with a "Logged From Widget" toast, and the entry is in the app's saved log.
  F. Navigation and Back (Redesign B): the bottom bar has Tanks / Today / Money / More and Siphon opens on Tanks; a tank
     opens as a full-screen page; Back walks back one step at a time (Water tab → Overview → the Tanks list), closes the
     Log sheet and a More screen first, Today and More go back to Tanks, and only Back on Tanks leaves Siphon.
  G. Unfolding and H. System Bars: see fold() and system_bars().
  I. Big Text: with Android's font scale at 1.3, Edit Tank → Plants shows Light For Plants with its Low / Medium / High
     chips side by side or wrapped, never overlapping (bounds from the accessibility tree); the scale goes back to 1.0.
  J. Siphon Pro Ended (Preview Free stands in for a lapsed subscription): "Siphon Pro Ended" asks which tanks stay, the rest
     show "Paused: Read-Only" on Tanks, a paused tank's Get Siphon Pro opens the Pro sheet with Yearly / Monthly / Lifetime
     and the Buy button in sight; Show Pro Again brings every tank back.
  Then: no crash, ANR or uncaught JavaScript error from Siphon in the Android log.

The emulator's clock is set to Sun Dec 20 2026 09:58 (in its own time zone), the morning the made-up backup is dated for
(scripts/emulator/make-seed.js), so the widget shows the same day as the store screenshots.
Output in DIR (default emulator-shots): numbered screenshots, raw/3-widget.png (for scripts/store-shots.js),
logcat.txt, summary.md (also added to the GitHub job summary).

Why the old check failed now and then (Dec 2026): on a cold boot the Pixel Launcher ANRs, and its "isn't responding"
dialog sat over the app for the whole run (every failed run on Dec 21-23 showed it). Now the test home screen replaces the
Pixel Launcher before anything opens, the launcher is switched off, and any system "isn't responding" dialog that still
shows up is answered (Wait) and written to the log; one about Siphon itself is a failure.
"""
import argparse, json, os, re, subprocess, sys, time
import xml.etree.ElementTree as ET

ap = argparse.ArgumentParser()
ap.add_argument("--apk", required=True)
ap.add_argument("--prev")
ap.add_argument("--host", required=True)
ap.add_argument("--seed", required=True)
ap.add_argument("--out", default="emulator-shots")
ARGS = ap.parse_args()

OUT = ARGS.out
os.makedirs(os.path.join(OUT, "raw"), exist_ok=True)
HOST_PKG = "app.siphon.widgethost"
LAUNCHERS = ("com.google.android.apps.nexuslauncher", "com.android.launcher3")
CLOCK = ("1220095826", "2026-12-20")  # MMDDhhmmYY for toybox date, and the day it makes
results, notes, started = [], [], time.time()
step_name = "setup"


# ---------- adb ----------
def adb(*a, check=True, binary=False, inp=None, timeout=120):
    try:
        r = subprocess.run(["adb", *a], capture_output=True, input=inp, check=False, timeout=timeout)
    except subprocess.TimeoutExpired:
        if check:
            raise SystemExit(f"adb {' '.join(a)} timed out")
        return b"" if binary else ""
    if check and r.returncode != 0:
        raise SystemExit(f"adb {' '.join(a)} failed: {r.stderr.decode(errors='replace')[:400]}")
    return r.stdout if binary else r.stdout.decode(errors="replace")


def sh(cmd, check=False, timeout=60):
    return adb("shell", cmd, check=check, timeout=timeout)


def apk_package(apk):
    """The package name inside an APK (app.siphon.tanks.test for GitHub builds), read with the SDK's aapt2/aapt."""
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


PKG = apk_package(ARGS.apk)


# ---------- reporting ----------
def log(msg):
    print(f"[{time.time() - started:6.1f}s] {msg}", flush=True)


def expect(ok, what, detail=""):
    results.append((step_name, bool(ok), what, detail))
    log(("ok   " if ok else "FAIL ") + what + (f"  ({detail})" if detail else ""))
    if not ok:
        seen = [t for t, _ in (screen(guard=False) or []) if t]
        log("     on screen: " + (" | ".join(seen)[:700] if seen else "(no text found)"))
        log("     focus: " + focus()[:160])
        shot(f"fail-{len(results):02d}")
    return bool(ok)


def step(name):
    global step_name
    step_name = name
    log(f"== {name}")


shots_n = [0]


def shot(name, raw=None):
    """A screenshot into OUT (numbered in the order taken); raw= also keeps an untouched copy in OUT/raw/."""
    png = adb("exec-out", "screencap", "-p", binary=True, check=False)
    if not png.startswith(b"\x89PNG"):
        log(f"     (screenshot {name} failed)")
        return
    shots_n[0] += 1
    with open(os.path.join(OUT, f"{shots_n[0]:02d}-{name}.png"), "wb") as f:
        f.write(png)
    if raw:
        with open(os.path.join(OUT, "raw", raw), "wb") as f:
            f.write(png)


# ---------- the screen ----------
class Node:
    """A node from uiautomator (a plain XML node with no children counts as false, so it's wrapped)."""
    def __init__(self, n):
        self.n = n
        self.text = ((n.get("text") or "") + " " + (n.get("content-desc") or "")).strip()

    def get(self, k):
        return self.n.get(k)

    def box(self):
        return tuple(map(int, re.findall(r"\d+", self.n.get("bounds") or "[0,0][0,0]")))

    def center(self):
        x1, y1, x2, y2 = self.box()
        return (x1 + x2) // 2, (y1 + y2) // 2


def dump():
    for _ in range(5):
        x = sh("rm -f /sdcard/ui.xml; uiautomator dump /sdcard/ui.xml >/dev/null 2>&1; cat /sdcard/ui.xml", timeout=40)
        i = x.find("<?xml")
        if i >= 0:
            try:
                return ET.fromstring(x[i:x.rfind(">") + 1])
            except ET.ParseError:
                pass
        time.sleep(1)
    return None


def focus():
    return sh("dumpsys window | grep -m1 mCurrentFocus").strip()


def answer_dialogs(nodes):
    """System "isn't responding" / "keeps stopping" dialogs: Siphon's own is a failure; anyone else's is answered and noted.
    Returns True when it tapped something (the screen changed)."""
    texts = [t for t, _ in (nodes or [])]
    joined = " | ".join(texts)
    m = re.search(r"(.+?) (isn't responding|keeps stopping|has stopped)", joined)
    if not m:
        return False
    who = m.group(1).split(" | ")[-1]
    mine = "Siphon" in who
    msg = f"system dialog: {who} {m.group(2)}"
    notes.append(msg)
    log("     " + msg)
    if mine:
        results.append((step_name, False, f"Siphon showed \"{m.group(2)}\"", ""))
    # Wait keeps the app running (and lets a slow system app catch up); Close app for one that keeps stopping
    for label in (("Wait",) if "responding" in m.group(2) else ()) + ("Close app", "OK", "Close"):
        hit = [n for t, n in nodes if t == label]
        if hit:
            tap(hit[0])
            time.sleep(1.5)
            return True
    sh("input keyevent 4")
    return True


def screen(guard=True, tips=True):
    """Every piece of text on screen as (text, Node). guard: answer system dialogs first; tips: skip Quick Tips.
    None when the screen couldn't be read (so "gone" is never taken from a failed read)."""
    nodes = None
    for _ in range(4):
        root = dump()
        if root is None:
            nodes = None
            continue
        nodes = [(Node(n).text, Node(n)) for n in root.iter("node")]
        if guard and answer_dialogs(nodes):
            continue
        if guard and tips and any(t.startswith("Quick Tips") for t, _ in nodes):
            skip = [n for t, n in nodes if t == "Skip"]
            if skip:
                log("     Quick Tips showed: Skip")
                tap(skip[0])
                time.sleep(1)
                continue
        return nodes
    return nodes


def find(nodes, sub, exact=False):
    s = sub.lower()
    nodes = nodes or []
    for t, n in nodes:
        if (t.lower() == s) if exact else (s in t.lower()):
            return n
    return None


def wait_for(sub, timeout=60, gone=False, exact=False, tips=True, every=0.5):
    end = time.time() + timeout
    while True:
        nodes = screen(tips=tips)
        n = find(nodes, sub, exact)
        if nodes is not None and (n is None) == gone:
            return n if not gone else True
        if time.time() > end:
            return None
        time.sleep(every)


def wait_any(subs, timeout=60, tips=True):
    end = time.time() + timeout
    while True:
        nodes = screen(tips=tips)
        for s in subs:
            n = find(nodes, s)
            if n is not None:
                return s, n
        if time.time() > end:
            return None, None
        time.sleep(0.5)


def tap(node_or_xy):
    x, y = node_or_xy.center() if isinstance(node_or_xy, Node) else node_or_xy
    sh(f"input tap {x} {y}")


SCREEN_H = [0]


def screen_h():
    if not SCREEN_H[0]:
        m = re.search(r"(\d+)x(\d+)\s*$", sh("wm size").strip())
        SCREEN_H[0] = int(m.group(2)) if m else 2400
    return SCREEN_H[0]


def tap_text(sub, timeout=30, exact=False):
    """Taps the text, scrolling it into view first: the page's accessibility tree also lists what's below the fold
    (a new section above a button once pushed Import File off screen, and the tap hit nothing)."""
    n = wait_for(sub, timeout, exact=exact)
    # a long page (Backup & Restore grew a photos note and Cloud Backup) can leave the text out of the WebView's tree
    # until it's nearer the screen: scroll down a few times and look again
    for _ in range(5):
        if n is not None:
            break
        h = screen_h()
        sh(f"input swipe 540 {int(h * 0.75)} 540 {int(h * 0.3)} 400")
        time.sleep(0.8)
        n = wait_for(sub, 4, exact=exact)
    for _ in range(8):
        if n is None:
            return False
        y, h = n.center()[1], screen_h()
        x1, y1, x2, y2 = n.box()
        if y2 - y1 <= 0:
            # Android WebView gives a node below the fold empty bounds ([0,0][0,0]): its y of 0 read as "above the
            # screen" and scrolled the page up, away from it (Import File, under the new Cloud Backup card). Scroll down.
            sh(f"input swipe 540 {int(h * 0.75)} 540 {int(h * 0.3)} 400")
            time.sleep(0.8)
            n = wait_for(sub, 5, exact=exact)
            continue
        if 0.08 * h < y < 0.88 * h:
            tap(n)
            return True
        dy = int(min(max(y - h // 2, -0.6 * h), 0.6 * h))
        sh(f"input swipe 540 {h // 2 + dy // 2} 540 {h // 2 - dy // 2} 400")
        time.sleep(0.8)
        n = wait_for(sub, 5, exact=exact)
    return False


def nav_tab(name, timeout=30):
    """Taps a tab of the app's bottom bar (Redesign B). It sits in the bottom tenth of the screen, which tap_text treats as
    off screen (the gesture area), and its name can say more ("Today, 3 Due"); the page heading "Tanks" has the same
    words, so of the matches the lowest on screen is the tab."""
    end = time.time() + timeout
    while time.time() < end:
        nodes = screen() or []
        hits = [n for t, n in nodes if t == name or t.startswith(name + ",")]
        if hits:
            tap(max(hits, key=lambda n: n.center()[1]))
            time.sleep(1)
            return True
        time.sleep(0.5)
    return False


def open_card(name, timeout=30):
    """Opens a tank's page (Redesign B). A card on screen is tapped; one below the fold has no position in the screen's
    accessibility tree (Android WebView gives off-screen nodes empty bounds), so then the tank is opened through Search,
    whose first result it is. Returns "card", "search" (Back then returns to Search first) or False."""
    h = screen_h()
    real = lambda n: n.box()[3] - n.box()[1] > 20 and 0.12 * h < n.center()[1] < 0.86 * h
    hits = [n for t, n in (screen() or []) if t.startswith(name) and real(n)]
    if hits:
        tap(hits[0]); time.sleep(1)
        return "card"
    if not tap_text("Search", 15, exact=True):
        notes.append(f"open_card({name}): no Search button")
        return False
    time.sleep(1.2)
    box = next((n for _, n in (screen() or []) if n.get("class") == "android.widget.EditText"), None)
    if box is not None:
        tap(box); time.sleep(0.8)
    sh("input text '" + name.split()[0].replace("'", "") + "'")
    end = time.time() + timeout
    while time.time() < end:
        time.sleep(1)
        hits = [n for t, n in (screen() or []) if t.startswith(name) and real(n)]
        if hits:
            tap(min(hits, key=lambda n: n.center()[1])); time.sleep(1)
            return "search"
    notes.append(f"open_card({name}): not found in Search either")
    return False

def toast_wait(sub, timeout=25):
    """The app's toast (a WebView element): polled fast, as it goes after 4.5 s."""
    end = time.time() + timeout
    while time.time() < end:
        n = find(screen(), sub)
        if n is not None:
            return n.text
        time.sleep(0.2)
    return None


def field_text(prefix):
    return next((n.get("text") or "" for _, n in (screen() or []) if n.get("class") == "android.widget.EditText" and (n.get("text") or "").startswith(prefix)), "")


def type_into(want):
    """Types into the focused text box. The page sometimes misses the last key of an `input text` burst, so what's in
    the box is read back and the rest typed again (up to 3 times)."""
    have = ""
    for _ in range(3):
        rest = want[len(have):] if want.startswith(have) else None
        if rest is None or not rest:
            break
        sh("input text '" + rest.replace(" ", "%s").replace("'", "") + "'")
        time.sleep(1.2)
        have = field_text(want[:1])
    return have


def launch(pkg=None):
    sh(f"monkey -p {pkg or PKG} -c android.intent.category.LAUNCHER 1")


def foreground(pkg=None):
    return (pkg or PKG) in focus()


def back():
    sh("input keyevent 4")


def run_as(cmd):
    return adb("shell", f"run-as {PKG} {cmd}", check=False)


def saved_list(name):
    """A list as the app saved it on the phone (debug builds allow run-as)."""
    try:
        return json.loads(run_as(f"cat files/fishroom/{name}.json") or "[]")
    except ValueError:
        return []


# ---------- setup ----------
def setup():
    step("Setup")
    adb("wait-for-device")
    end = time.time() + 180
    while sh("getprop sys.boot_completed").strip() != "1" and time.time() < end:
        time.sleep(2)
    adb("root", check=False)  # google_apis images allow it: needed to set the clock
    adb("wait-for-device")
    time.sleep(2)
    rooted = sh("id -u").strip() == "0"
    log(f"root: {rooted}; Android {sh('getprop ro.build.version.release').strip()}; {sh('wm size').strip()}; {sh('wm density').strip()}")
    for pkg in ("com.google.android.webview", "com.android.webview", "com.android.chrome"):
        v = [l.strip() for l in sh(f"dumpsys package {pkg}").splitlines() if "versionName" in l]
        if v:
            log(f"{pkg}: {v[0]}")
    # the test home screen first, so the Pixel Launcher (whose cold-start ANR used to sit over the app) never comes up
    out = adb("install", "-r", "-g", ARGS.host, check=False)
    expect("Success" in out, "the test home screen (widget host) installs", out.strip()[-80:])
    sh(f"cmd package set-home-activity {HOST_PKG}/.Home")
    for l in LAUNCHERS:
        r = sh(f"pm disable-user --user 0 {l} 2>&1").strip()
        if r and "new state" in r:
            log(f"switched off {l}")
    r = sh(f"appwidget grantbind --package {HOST_PKG} --user 0 2>&1").strip()
    log("widget bind permission granted" + (f" ({r})" if r else ""))
    sh("input keyevent 3")
    time.sleep(2)
    screen()  # answers any dialog left from boot
    # the clock: the morning the made-up backup is dated for
    sh("settings put global auto_time 0; settings put global auto_time_zone 0")
    if rooted:
        # (the emulator's own time zone, UTC, is kept: the day and the clock are what matter)
        sh(f"date {CLOCK[0]}.00 >/dev/null; am broadcast -a android.intent.action.TIME_SET >/dev/null 2>&1")
    today = sh("date +%F").strip()
    if today != CLOCK[1]:
        notes.append(f"the emulator's clock couldn't be set (it says {today}): the widget shows that day instead")
    log(f"emulator date: {sh('date').strip()}")
    sh("settings put system screen_off_timeout 1800000; svc power stayon true")
    # no on-screen keyboard: typed keys go straight to the page (Gboard kept the last typed word "composing", so a
    # tap on Save lost it), and nothing covers the screen in the screenshots
    for ime in sh("ime list -s").split():
        sh(f"ime disable {ime}")
    log("on-screen keyboards switched off: " + (sh("ime list -s").strip() or "none left"))
    adb("logcat", "-G", "16M", check=False)  # big enough that an early error is still there at the end
    adb("logcat", "-c", check=False)
    adb("logcat", "-b", "crash", "-c", check=False)
    return today


# ---------- A. update over the previous build ----------
def update_check(prev):
    step("A. Update Over The Previous Build")
    adb("uninstall", PKG, check=False)
    out = adb("install", "-r", prev, check=False)
    expect("Success" in out, "the previous build installs", out.strip()[-80:])
    launch()
    expect(wait_any(["Welcome To Siphon", "Siphon"], 90)[0] is not None, "a fresh install of the previous build opens")
    shot("prev-first-open")
    sh(f"am force-stop {PKG}")
    tank = {"id": "emu-1", "name": "Emulator Tank", "group": "Fish", "size": "20g", "wcDays": 7,
            "livestock": [{"name": "Cherry Shrimp", "count": 12}], "updated": 1, "v": 1}
    items = json.dumps([{"uid": "u-emu-1", "summary": tank["name"], "status": "needs_action", "description": json.dumps(tank)}])
    run_as("mkdir -p files/fishroom")
    adb("shell", f"run-as {PKG} sh -c 'cat > files/fishroom/tanks.json'", inp=items.encode(), check=False)
    expect("Emulator Tank" in run_as("cat files/fishroom/tanks.json"), "a tank written to the previous build's storage")
    launch()
    expect(wait_for("Emulator Tank", 60) is not None, "the previous build shows the saved tank")
    sh(f"am force-stop {PKG}")
    out = adb("install", "-r", ARGS.apk, check=False)
    expect("Success" in out, "the new build installs over the previous one", out.strip()[-80:])
    launch()
    expect(wait_for("Emulator Tank", 90) is not None, "the tank is still there after the update")
    shot("after-update")


# ---------- B. a new user ----------
def new_user():
    step("B. New User")
    adb("uninstall", PKG, check=False)
    out = adb("install", "-r", ARGS.apk, check=False)
    if not expect("Success" in out, "a fresh install of this build", out.strip()[-80:]):
        return False
    launch()
    ok = expect(wait_for("Welcome To Siphon", 90) is not None, "it opens on \"Welcome To Siphon\"")
    shot("welcome")
    if not ok:
        return False
    # (the welcome's guided setup is checked in test300-305; the full form is the "Use The Full Tank Form" link)
    if not expect(tap_text("Use The Full Tank Form", 20), "Use The Full Tank Form is on screen"):
        return False
    # the name box is the first text box of the form
    name = None
    end = time.time() + 30
    while name is None and time.time() < end:
        nodes = screen()
        boxes = [n for _, n in (nodes or []) if n.get("class") == "android.widget.EditText"]
        name = next((n for n in boxes if n.get("resource-id") == "ed_name"), boxes[0] if boxes else None)
        if name is None:
            time.sleep(0.5)
    if not expect(name is not None, "the new tank form opens with a name box"):
        return False
    tap(name)
    time.sleep(0.8)
    typed = type_into("Living Room Tank")
    expect(typed == "Living Room Tank", "typing into the name box", f"it holds \"{typed}\"")
    shot("new-tank-form")
    save = wait_for("Save", 10, exact=True)
    if not expect(save is not None, "Save is on screen"):
        return False
    tap(save)
    t = toast_wait("Added Living Room Tank")
    expect(t is not None, "saving shows the \"Added\" toast", t or "")
    # (the card's own text starts with the name; the Add Photo button beside it says "Add Photo: Living Room Tank")
    card_of = lambda: next((nd for t, nd in (screen() or []) if t.startswith("Living Room Tank") and nd.box()[3] > nd.box()[1]), None)
    end = time.time() + 30
    tile = card_of()
    while tile is None and time.time() < end:
        time.sleep(0.5)
        tile = card_of()
    if not expect(tile is not None, "the new tank's card is on the Tanks screen"):
        return False
    shot("first-tank")
    tap(card_of() or tile)
    wc = wait_for("30% Water Change", 30)
    if not expect(wc is not None, "tapping the tank opens it, with 💧 30% Water Change"):
        return False
    shot("tank-open")
    # the new look puts the quick logs in one row that scrolls sideways: bring 30% fully on screen before tapping
    # (the old check tapped wherever the row reported it, off the right edge; Dec 28 2026)
    sw = screen_wh()[0]
    for _ in range(6):
        wc = next((n for t, n in (screen() or []) if t == "30% Water Change" and n.box()[2] > n.box()[0]), None) or wc
        x1, y1, x2, y2 = wc.box()
        if x1 >= 0 and x2 <= sw - 4 and x2 - x1 > 40:
            break
        cy = (y1 + y2) // 2
        if y2 <= y1:  # (scrolled out of the row: Android reports it with no size, so swipe on a neighbor that shows)
            nodes = screen() or []
            for name in ("10% Water Change", "Dosed", "Treat", "Trim", "Filter", "Test", "Fed"):
                nb = next((n for t, n in nodes if t == name and n.box()[3] > n.box()[1]), None)
                if nb is not None:
                    cy = nb.center()[1]
                    break
        sh(f"input swipe {int(sw * 0.8)} {cy} {int(sw * 0.2)} {cy} 300")
        time.sleep(1.0)
    log(f"     30% Water Change at {wc.box()}")
    tap(wc)
    t = toast_wait("Logged:")  # (the snackbar draws ✅ as an icon, hidden from screen readers)
    expect(t is not None and "30%" in t, "💧 30% Water Change shows the \"Logged … Water Change · 30%\" toast", t or "")
    shot("after-water-change")
    def ent(e):
        try:
            return json.loads(e.get("description") or "{}")
        except ValueError:
            return {}
    logged = [e for e in saved_list("log") if ent(e).get("type") == "wc" and ent(e).get("pct") == 30]
    expect(bool(logged), "the water change is in the app's saved log")
    time.sleep(4.6)  # (the toast goes)
    back()
    closed = wait_for("30% Water Change", 20, gone=True)
    expect(bool(closed) and foreground(), "Back closes the tank page and the app stays open")
    shot("after-back")
    return True


# ---------- C. restore a backup ----------
def restore():
    step("C. Restore A Backup")
    seed = json.load(open(ARGS.seed))
    want = {k: len(seed["lists"].get(k) or []) for k in ("tanks", "log", "supplies")}
    names = [it["summary"] for it in seed["lists"]["tanks"]]
    adb("push", ARGS.seed, "/sdcard/Download/siphon-backup.json", check=False)
    sh("content call --method scan_volume --uri content://media --arg external_primary >/dev/null 2>&1")
    sh("am broadcast -a android.intent.action.MEDIA_SCANNER_SCAN_FILE -d file:///sdcard/Download/siphon-backup.json >/dev/null 2>&1")
    if not foreground():
        launch()
    if not expect(nav_tab("More"), "More is on the bottom bar"):
        return False
    if not expect(tap_text("Backup & Restore", 20), "More lists Backup & Restore"):
        return False
    if not expect(wait_for("Restore A Backup", 30) is not None, "Backup & Restore shows Restore A Backup"):
        return False
    shot("phone-data")
    if not expect(tap_text("Import File", 15), "Import File is on screen"):
        return False
    # Android's file picker: the file is in Recent or Downloads
    f = wait_for("siphon-backup", 25, tips=False)
    if f is None:
        roots = wait_for("Show roots", 5, tips=False)
        if roots is not None:
            tap(roots)
            dl = wait_for("Downloads", 10, exact=True, tips=False)
            if dl is not None:
                tap(dl)
        f = wait_for("siphon-backup", 25, tips=False)
    shot("file-picker")
    if not expect(f is not None, "the backup file shows in Android's file picker"):
        back()
        return False
    tap(f)
    found = wait_for("Backup Found", 40)
    shot("backup-found")
    if not expect(found is not None, "picking the file shows Backup Found"):
        return False
    if not expect(tap_text("Replace Everything", 10, exact=True), "Replace Everything is on screen (the phone already has a tank)"):
        return False
    done = wait_for("✅ Imported", 40)
    msg = done.text if done is not None else ""
    expect(f"{want['tanks']} tanks" in msg and f"{want['log']} log entries" in msg,
           f"Replace Everything says it imported {want['tanks']} tanks and {want['log']} log entries", msg[:120])
    shot("imported")
    # On This Phone (the numbers under Tanks / Log Entries / Supplies)
    nodes = screen() or []
    texts = [t for t, _ in nodes]
    def stat(label):
        for i, t in enumerate(texts):
            if t == label and i > 0 and re.fullmatch(r"\d+", texts[i - 1]):
                return int(texts[i - 1])
        return None
    got = {k: stat(lbl) for k, lbl in (("tanks", "Tanks"), ("log", "Log Entries"), ("supplies", "Supplies"))}
    expect(got == want, "On This Phone shows the backup's numbers", f"shows {got}, backup has {want}")
    saved = {k: len(saved_list(k)) for k in ("tanks", "log", "supplies")}
    expect(saved == want, "the app's saved lists hold the backup's numbers", f"{saved}")
    nav_tab("Tanks")
    seen = set()
    for _ in range(4):
        seen |= {nm for nm in names if find(screen(), nm) is not None}
        if len(seen) == len(names):
            break
        sh("input swipe 540 1700 540 900 300")
        time.sleep(1)
    expect(len(seen) == len(names), f"the Tanks screen shows all {len(names)} tanks", f"saw {sorted(seen)}")
    # (read from the saved list: the page's accessibility tree also holds text that's hidden, like an old toast)
    kept = [it.get("summary") for it in saved_list("tanks") if it.get("summary") not in names]
    expect(not kept, "the tank made before the restore is gone (Replace Everything)", f"also saved: {kept}" if kept else "")
    sh("input swipe 540 900 540 1900 300")
    time.sleep(1)
    shot("main-after-restore")
    return True


# ---------- F. navigation and Back (Redesign B; last: it leaves the app) ----------
def navigation():
    step("F. Navigation And Back")
    seed = json.load(open(ARGS.seed))
    names = [it["summary"] for it in seed["lists"]["tanks"]]
    if not foreground():
        launch()
        time.sleep(3)
    seen = [t for t, _ in (screen() or [])]
    for tab in ("Tanks", "Today", "Money", "More"):  # (Today's name can say how many are due: "Today, 3 Due")
        expect(any(t == tab or t.startswith(tab + ",") for t in seen), f"the bottom bar has {tab}")
    if not expect(nav_tab("Tanks"), "Tanks opens"):
        return False
    # + Log on Tanks, then one tap on Water Change: the tank the sheet shows is the one it logs for (no "Pick A Tank First")
    fab = wait_for("Log Something", 10)  # (on Tanks the only "Log Something" is + Log)
    if expect(fab is not None, "Tanks has + Log"):
        tap(fab)
        if expect(wait_for("Logging for", 15) is not None, "+ Log opens the Log sheet with a tank picked"):
            tap_text("Water Change", 10, exact=True)
            bad = wait_for("Pick A Tank First", 3)
            expect(bad is None and wait_for("Overview", 15, exact=True) is not None, "one tap on Water Change opens that tank's form", bad.text[:80] if bad is not None else "")
            shot("log-sheet-wc")
        for _ in range(4):  # back to Tanks
            if on_tanks():
                break
            back()
            time.sleep(1)
    # several tanks at once: + Log, Several Tanks, two more tanks, Water Change, Log For 3 Tanks: one toast for all three
    fab = wait_for("Log Something", 10)
    if fab is not None:
        tap(fab)
        if wait_for("Logging for", 15) is not None and tap_text("Several Tanks", 10, exact=True):
            time.sleep(1)
            tap_text("Clear", 5, exact=True); time.sleep(0.6)  # (then exactly three)
            onscreen = [t for t, n in (screen() or []) if t in names and n.box()[3] > n.box()[1]]
            for nm in onscreen[:3]:
                tap_text(nm, 5, exact=True); time.sleep(0.6)
            go = wait_for("Log For ", 10) if tap_text("Water Change", 10, exact=True) else None
            ok = go is not None and "3 Tanks" in go.text
            if ok:
                tap(go)
                t = toast_wait("Logged: ", 20)  # (the toast, not the app bar's "Siphon: Tanks")
                expect(t is not None and "Water Change 30%" in t and "3 Tanks" in t, "a water change logged for 3 tanks at once, one toast", (t or "")[:100])
                shot("log-several-tanks")
            else:
                expect(False, "the Log sheet logs for several tanks", "couldn't pick 3 tanks and Water Change")
        for _ in range(3):
            if on_tanks():
                break
            back(); time.sleep(1)
    # A real tap on the middle of a tank card that is on screen (a card's text is "Name, 40 gal, ..."; one below
    # the fold has empty bounds, and the bottom 12% is the nav bar), logged with its bounds and shots either side
    t, nm = None, ""
    end = time.time() + 10
    while t is None and time.time() < end:
        for txt, n in (screen() or []):
            x0, y0, x1, y1 = n.box()
            hit = next((m for m in names if txt == m or txt.startswith(m + ",")), None)
            if hit and y1 > y0 and (y0 + y1) / 2 < screen_h() * 0.85:
                t, nm = n, hit
                break
        if t is None:
            time.sleep(0.5)
    if not expect(t is not None, "a tank card is on the Tanks screen", nm):
        return False
    log(f"     tapping {nm} card at {t.center()} (bounds {t.get('bounds')}, screen height {screen_h()})")
    shot("tanks-before-tap")
    tap(t)
    time.sleep(1.5)
    shot("tanks-after-tap")
    if not expect(wait_for("Overview", 20, exact=True) is not None, "a tank opens as a page with Overview / Water / Livestock / Log"):
        return False
    tap_text("Water", 10, exact=True)
    time.sleep(1)
    shot("tank-water")
    back()
    expect(wait_for("30% Water Change", 15) is not None and foreground(), "Back on Water goes to Overview")
    log_btn = wait_for("Log Something For", 10)
    if expect(log_btn is not None, "the tank page has the Log button"):
        log(f"     Log button at {log_btn.center()} (bounds {log_btn.get('bounds')}, screen {screen_h()} high)")
        tap(log_btn)
        expect(wait_for("Logging for", 15) is not None, "the Log sheet opens")
        shot("log-sheet")
        back()
        expect(wait_for("Logging for", 15, gone=True) is not None and wait_for("Overview", 10, exact=True) is not None, "Back closes the Log sheet, the tank stays")
    back()
    expect(wait_for("Overview", 15, exact=True, gone=True) is not None and foreground(), "Back closes the tank page to the Tanks list")
    nav_tab("Today")
    expect(wait_for("All Caught Up", 5) is not None or wait_for("Done", 15) is not None or wait_for("Nothing Due Today", 5) is not None, "Today opens")
    back()
    expect(foreground() and wait_for("Add A Tank", 10) is not None, "Back on Today goes to Tanks")
    nav_tab("More")
    tap_text("About", 15)  # (Units & Display went: US units only; the row reads "About Build …")
    expect(wait_for("Privacy Policy", 15) is not None, "a More screen opens")
    back()
    expect(wait_for("Backup & Restore", 15) is not None, "Back goes to More's list")
    back()
    expect(foreground(), "Back on More goes to Tanks, the app stays")
    shot("tanks")
    back()
    time.sleep(2)
    expect(not foreground(), "Back on Tanks leaves Siphon")
    return True


def on_tanks():
    """Tanks is showing on its own: its + Add A Tank is there and no tank page (Overview) or sheet covers it (the page
    behind a tank page is still in the accessibility tree, so "Add A Tank" alone doesn't say Tanks is in front)."""
    time.sleep(1)
    nodes = screen() or []
    return find(nodes, "Add A Tank") is not None and find(nodes, "Overview", exact=True) is None and find(nodes, "Logging for") is None


# ---------- G. unfolding (a Galaxy Fold: the screen changes size and density while Siphon is open) ----------
def screen_wh():
    m = re.search(r"(\d+)x(\d+)\s*$", sh("wm size").strip())
    return (int(m.group(1)), int(m.group(2))) if m else (1080, 2400)


def app_pid():
    return sh(f"pidof {PKG}").strip()


def layout_ok(where):
    """After a size change: the bottom bar sits at the bottom of the new screen, and the page reaches down to it."""
    SCREEN_H[0] = 0
    w, h = screen_wh()
    time.sleep(2.5)
    end, low = time.time() + 12, 0  # (a new density restarts the page: the bar comes back once it has loaded)
    while True:
        nodes = screen() or []
        tabs = [n for t, n in nodes if t in ("Tanks", "Money", "More") or t.startswith("Today")]
        low = max((n.box()[3] for n in tabs), default=0)
        if low > h * 0.9 or time.time() > end:
            break
        time.sleep(1)
    if low <= h * 0.9:
        bottom = sorted(((n.box()[3], t) for t, n in nodes if t), reverse=True)[:8]
        log(f"     lowest on screen: {bottom}")
        log(f"     body: {sh('dumpsys window | grep -E \"mCurrentFocus|mFocusedApp\"').strip()[:200]}")
    expect(low > h * 0.9, f"{where}: the bottom bar is at the bottom of the {w}x{h} screen", f"bar bottom {low} of {h}")
    filled = [n for t, n in nodes if t and n.box()[3] > n.box()[1] and h * 0.45 < n.center()[1] < h * 0.88]
    expect(len(filled) > 0, f"{where}: the page fills the screen down to the bar", f"{len(filled)} things between 45% and 88% down")
    shot(f"fold-{where.lower().replace(' ', '-')}")


def fold():
    step("G. Unfolding")
    launch()
    time.sleep(3)
    expect(nav_tab("Tanks"), "Tanks opens")
    pid = app_pid()
    w0, h0 = screen_wh()
    log(f"     screen {w0}x{h0}, density {sh('wm density').strip()}, pid {pid}")
    adb("logcat", "-c", check=False)
    try:
        sh("wm size 1812x2176")  # the unfolded Fold's inner screen
        layout_ok("Tanks unfolded")
        nav_tab("Money")
        layout_ok("Money unfolded")
        # a half-filled form survives the new density (the screen is made again; the page puts back where it was and what was typed)
        nav_tab("Tanks"); time.sleep(1)
        card = next((n for t, n in (screen() or []) if "," in t and " gal" in t and n.box()[3] > n.box()[1] and n.center()[1] < screen_wh()[1] * 0.85), None)
        typed = False
        if card is not None:
            tap(card)
            if wait_for("Overview", 15, exact=True) is not None and tap_text("Log", 10, exact=True):
                time.sleep(1)
                box = next((n for _, n in (screen() or []) if n.get("class") == "android.widget.EditText" and n.box()[3] > n.box()[1]), None)
                if box is not None:
                    tap(box); time.sleep(0.6); sh("input text 'unfold%skept'"); time.sleep(0.8)
                    typed = find(screen(), "unfold kept") is not None
        expect(typed, "a tank's Log form has typed text before the new density")
        sh("wm density 340")  # (an unfolded Fold also changes density)
        if typed:
            back_ok = wait_for("unfold kept", 20) is not None and find(screen(), "Overview", exact=True) is not None
            expect(back_ok, "after the new density, the tank page and the typed text are back")
            shot("fold-form-kept")
            for _ in range(4):
                if on_tanks():
                    break
                back(); time.sleep(1)
        nav_tab("Money")
        layout_ok("Money at a new density")
        nav_tab("Tanks")
        time.sleep(1)
        card = next((n for t, n in (screen() or []) if "," in t and " gal" in t and n.box()[3] > n.box()[1] and n.center()[1] < screen_wh()[1] * 0.85), None)
        if expect(card is not None, "a tank card to open"):
            tap(card)
            expect(wait_for("Overview", 20, exact=True) is not None, "the tank opens")
            sh("wm size reset")  # folded again, with the tank page open
            sh("wm density reset")
            SCREEN_H[0] = 0
            time.sleep(3)
            w, h = screen_wh()
            # (a new density makes the screen again: the page starts over on Tanks; a size change alone keeps the tank page)
            # (the page can take a few seconds to draw after the reset: Overview, Add A Tank or a tank card counts as drawn)
            page, nodes = None, []
            for _ in range(30):
                nodes = screen() or []
                if any(t and (t.strip() in ("Overview", "Add A Tank") or ("," in t and " gal" in t)) for t, n in nodes):
                    page = True
                    break
                time.sleep(1)
            time.sleep(1.5)
            nodes = screen() or []
            low = max((n.box()[3] for t, n in nodes if t and n.box()[3] > n.box()[1]), default=0)
            expect(page is not None and low > h * 0.6, "folded again, the page fills the screen", f"lowest thing at {low} of {h}")
            shot("fold-tank-page-folded")
            if find(screen(), "Overview", exact=True) is not None:
                back()
                time.sleep(1)
        layout_ok("Tanks folded again")
    finally:
        sh("wm size reset")
        sh("wm density reset")
        SCREEN_H[0] = 0
    expect(app_pid() == pid and foreground(), "Siphon kept running through it (the same process)", f"pid {pid} -> {app_pid()}")
    lc = adb("logcat", "-d", "-v", "brief", check=False)
    bad = [l for l in lc.splitlines() if re.search(r"FATAL|AndroidRuntime: |Uncaught|TypeError|ReferenceError|renderer.*(crash|gone|killed)|RenderProcessGone", l)][:5]
    expect(not bad, "no crash or JavaScript error while the screen changed", " / ".join(bad)[:300])
    # put away normally, then a fresh start: no "closed unexpectedly"
    sh("input keyevent 3")
    time.sleep(2)
    sh(f"am force-stop {PKG}")
    launch()
    t = wait_for("closed unexpectedly", 12)
    expect(t is None, "the next start doesn't say Siphon closed unexpectedly", t.text[:100] if t is not None else "")
    return True


# ---------- H. system bars over the page (3-button navigation, a taller density: the end of a tank page clears them) ----------
def nav_bar_top():
    """The top of Android's navigation bar, from the window manager's insets (None when there is none)."""
    d = sh("dumpsys window", timeout=60)
    tops = [int(m.group(2)) for m in re.finditer(r"navigation.?bars?\b[^\n]*?frame=\[(\d+),(\d+)\]\[(\d+),(\d+)\]", d, re.I) if int(m.group(4)) > int(m.group(2))]
    return min(tops) if tops else None


def system_bars():
    step("H. System Bars")
    before = sh("cmd overlay list | grep -i navbar")
    on = [l.split()[-1] for l in before.splitlines() if "[x]" in l]
    log(f"     navigation overlays on: {on or 'none'}")
    sh("cmd overlay enable-exclusive --category com.android.internal.systemui.navbar.threebutton || cmd overlay enable com.android.internal.systemui.navbar.threebutton")
    sh("wm density 480")  # taller system bars
    try:
        time.sleep(4)
        if not foreground():
            launch()
        time.sleep(3)
        SCREEN_H[0] = 0
        w, h = screen_wh()
        top = nav_bar_top() or int(h - 48 * 3)
        log(f"     screen {w}x{h}, navigation bar from {top}")
        if not expect(nav_tab("Tanks"), "Tanks opens"):
            return False
        card = next((n for t, n in (screen() or []) if "," in t and " gal" in t and n.box()[3] > n.box()[1] and n.center()[1] < top - 40), None)
        if not expect(card is not None, "a tank card to open"):
            return False
        tap(card)
        if not expect(wait_for("Overview", 20, exact=True) is not None, "the tank opens"):
            return False
        edit = None
        for _ in range(14):  # to the end of the page
            sh(f"input swipe {w // 2} {int(h * 0.7)} {w // 2} {int(h * 0.25)} 250")
            time.sleep(0.8)
            edit = next((n for t, n in (screen() or []) if t == "Edit Tank" and n.box()[3] > n.box()[1]), None)
            if edit is not None:
                sh(f"input swipe {w // 2} {int(h * 0.7)} {w // 2} {int(h * 0.25)} 250")  # (once more: the very end)
                time.sleep(1)
                edit = next((n for t, n in (screen() or []) if t == "Edit Tank" and n.box()[3] > n.box()[1]), edit)
                break
        if not expect(edit is not None, "scrolled to the end, Edit Tank is there"):
            return False
        shot("bars-tank-page-end")
        expect(edit.box()[3] <= top, "Edit Tank sits above the navigation bar", f"Edit Tank {edit.get('bounds')}, bar from {top}")
        tap(edit)
        opened = wait_any(["Basics", "Save"], 15)[0]
        expect(opened is not None, "tapping Edit Tank opens Edit Tank", opened or "")
        back()
        time.sleep(1)
        back()
        time.sleep(1)
    finally:
        sh("wm density reset")
        if on:
            for o in on:
                sh(f"cmd overlay enable-exclusive --category {o} || cmd overlay enable {o}")
        time.sleep(3)
        SCREEN_H[0] = 0
    return True


# ---------- I. big text (Android's font scale 1.3): Edit Tank's chips size to their text ----------
def big_text():
    """Stephen's phone has large system text: the Light For Plants chips (Low / Medium / High) overlapped. At font scale
    1.3 the three must sit side by side or wrap, never overlapping (their bounds in the accessibility tree)."""
    step("I. Big Text")
    sh("settings put system font_scale 1.3")
    try:
        sh(f"am force-stop {PKG}")
        time.sleep(1)
        launch()
        time.sleep(4)
        SCREEN_H[0] = 0
        w, h = screen_wh()
        if not expect(nav_tab("Tanks"), "Tanks opens with big text"):
            return False
        card = next((n for t, n in (screen() or []) if "," in t and " gal" in t and n.box()[3] > n.box()[1] and 0.12 * h < n.center()[1] < 0.86 * h), None)
        if not expect(card is not None, "a tank card to open"):
            return False
        tap(card)
        if not expect(wait_for("Overview", 20, exact=True) is not None, "the tank opens"):
            return False
        edit = None
        for _ in range(16):  # Edit Tank is at the end of the page
            edit = next((n for t, n in (screen() or []) if t == "Edit Tank" and n.box()[3] > n.box()[1] and n.center()[1] < 0.86 * h), None)
            if edit is not None:
                break
            sh(f"input swipe {w // 2} {int(h * 0.7)} {w // 2} {int(h * 0.3)} 250")
            time.sleep(0.8)
        if not expect(edit is not None, "Edit Tank is on the tank page"):
            return False
        time.sleep(1.5)  # (let the swipe's fling settle, then find it again: tapping where it was mid-scroll can hit a section tab)
        edit = next((n for t, n in (screen() or []) if t == "Edit Tank" and n.box()[3] > n.box()[1] and n.center()[1] < 0.86 * h), None) or edit
        log(f"     Edit Tank at {edit.box()}")
        tap(edit)
        if not expect(wait_any(["Basics", "Save"], 15)[0] is not None, "Edit Tank opens"):
            return False
        time.sleep(1)
        # the Plants section (closed until tapped), then its Light For Plants row in the middle of the screen
        label = None
        for _ in range(16):
            nodes = screen() or []
            label = next((n for t, n in nodes if t == "Light For Plants" and n.box()[3] > n.box()[1]), None)
            if label is not None and 0.2 * h < label.center()[1] < 0.7 * h:
                break
            if label is None:
                sec = next((n for t, n in nodes if t == "Plants" and n.box()[3] > n.box()[1] and 0.12 * h < n.center()[1] < 0.86 * h), None)
                if sec is not None:
                    tap(sec)
                    time.sleep(1.2)
                    continue
                sh(f"input swipe {w // 2} {int(h * 0.7)} {w // 2} {int(h * 0.35)} 300")
            else:
                dy = label.center()[1] - int(h * 0.4)
                sh(f"input swipe {w // 2} {h // 2 + dy // 2} {w // 2} {h // 2 - dy // 2} 400")
            time.sleep(0.9)
        if not expect(label is not None, "Edit Tank → Plants shows Light For Plants"):
            return False
        nodes = screen() or []
        ly = label.box()[3]
        chips = {}
        for name in ("Low", "Medium", "High"):
            near = [n for t, n in nodes if t == name and n.box()[3] > n.box()[1] and ly - 10 < n.box()[1] < ly + 0.25 * h]
            if near:
                chips[name] = min(near, key=lambda n: n.box()[1])
        shot("big-text-plants")
        if not expect(len(chips) == 3, "the three Light For Plants chips are there", ", ".join(sorted(chips))):
            return False
        boxes = {k: n.box() for k, n in chips.items()}
        over = [f"{a}/{b}" for i, a in enumerate(boxes) for b in list(boxes)[i + 1:]
                if boxes[a][0] < boxes[b][2] - 2 and boxes[b][0] < boxes[a][2] - 2 and boxes[a][1] < boxes[b][3] - 2 and boxes[b][1] < boxes[a][3] - 2]
        expect(not over, "at font scale 1.3 the Low / Medium / High chips don't overlap", " ".join(f"{k} {v}" for k, v in boxes.items()) + (f"; overlap {over}" if over else ""))
        expect(all(b[2] <= w + 1 and b[0] >= 0 for b in boxes.values()), "and none runs off the screen", str(boxes))
        back()
        time.sleep(1)
        back()
        time.sleep(1)
    finally:
        sh("settings put system font_scale 1.0")
        sh(f"am force-stop {PKG}")
        time.sleep(1)
        SCREEN_H[0] = 0
    return True


# ---------- J. Siphon Pro ended (a test build's Preview Free stands in for a lapsed subscription) ----------
def pro_ended():
    """With more than 3 tanks and Pro gone: the app asks which 3 stay (Siphon Pro Ended, the most used picked), the rest are
    paused (still on Tanks, read-only), a paused tank's Get Siphon Pro opens the Pro sheet with its three plans and the
    Buy button in sight; Show Pro Again makes every tank active again."""
    step("J. Siphon Pro Ended")
    launch()
    time.sleep(3)
    SCREEN_H[0] = 0
    w, h = screen_wh()
    try:
        if not expect(nav_tab("More"), "More opens"):
            return False
        if not expect(tap_text("Siphon Pro", 15), "More: Siphon Pro"):
            return False
        time.sleep(1)
        if not expect(tap_text("Preview Free Version", 15, exact=True), "Preview Free Version (a stand-in for Pro ending)"):
            return False
        if not expect(wait_for("Siphon Pro Ended", 20) is not None, "Siphon Pro Ended asks which tanks stay"):
            shot("pro-ended-missing")
            return False
        shot("pro-ended-pick")
        if not expect(tap_text("Keep These", 15), "Keep These 3"):
            return False
        expect(toast_wait("Active Tanks: ") is not None, "the toast names the active tanks")
        nav_tab("Tanks")
        paused = wait_for("Paused: Read-Only", 15)
        if not expect(paused is not None, "paused tanks stay on Tanks"):
            shot("pro-ended-tanks")
            return False
        shot("pro-ended-tanks")
        hits = [n for t, n in (screen() or []) if "Paused: Read-Only" in t and n.box()[3] > n.box()[1] and 0.12 * h < n.center()[1] < 0.86 * h]
        if hits:
            tap(hits[0])
            expect(wait_for("Paused: Siphon Pro ended", 15) is not None, "a paused tank says why it's read-only")
            if expect(tap_text("Get Siphon Pro", 15), "its Get Siphon Pro"):
                expect(wait_for("Choose A Plan", 15) is not None, "the Pro sheet opens on its plans")
                nodes = screen() or []
                plans = [p for p in ("Yearly", "Monthly", "Lifetime") if find(nodes, p) is not None]
                expect(len(plans) == 3, "three plans: Yearly, Monthly, Lifetime", ", ".join(plans))
                buy = [n for t, n in nodes if t == "Get Siphon Pro" and n.box()[3] > n.box()[1] and n.get("class") == "android.widget.Button"] or [n for t, n in nodes if t == "Get Siphon Pro" and n.box()[3] > n.box()[1]]
                b = max(buy, key=lambda n: n.center()[1]) if buy else None
                expect(b is not None and b.box()[3] <= h and b.box()[1] > h * 0.4, "the Buy button is in sight at the bottom", b.get("bounds") if b is not None else "none")
                shot("pro-sheet-plans")
                back()
                time.sleep(1)
            back()
            time.sleep(1)
    finally:
        # Pro back for the rest (and for the next build's update check): every tank active again
        try:
            nav_tab("More")
            if tap_text("Siphon Pro", 10):
                time.sleep(1)
                tap_text("Show Pro Again", 10, exact=True)
                time.sleep(2)
            nav_tab("Tanks")
            expect(wait_for("Paused: Read-Only", 15, gone=True) is True, "Show Pro Again: every tank active again")
        except Exception as e:
            notes.append(f"pro_ended cleanup: {e}")
    return True


# ---------- D. the home screen widget ----------
INFLATE = re.compile(r"(Error inflating RemoteViews|Failed to inflate|Can't load widget|Problem loading widget|RemoteViews\$ActionException|"
                     r"Couldn't add widget|AppWidgetHostView.*(Exception|Error)|Error in onUpdate|ActionException)", re.I)


def widget_nodes():
    nodes = screen(tips=False)
    return nodes


def widget(today):
    step("D. Home Screen Widget")
    # Siphon writes widget/widget.json after a change and on each open: make sure it's for today
    launch()
    wait_for("Phone Data", 30)
    time.sleep(3)
    wj = run_as("cat files/widget/widget.json")
    try:
        wd = json.loads(wj)
    except ValueError:
        wd = {}
    expect(bool(wd.get("rows")) and wd.get("rowsFor") == today, "Siphon wrote today's widget rows", f"rowsFor {wd.get('rowsFor')}, {len(wd.get('rows') or [])} rows, pro {wd.get('pro')}")
    sh("input keyevent 3")
    time.sleep(1)
    adb("shell", "am", "start", "-n", f"{HOST_PKG}/.Home", "--ez", "rebind", "true", "--es", "clock", "10:00", "--ei", "height", "520", check=False)
    title = wait_for("Today", 30, exact=True, tips=False)
    if not expect(title is not None, "the Siphon widget is on the home screen (header \"Today\")"):
        return False
    hostlog = adb("logcat", "-d", "-s", "SiphonWidgetHost:*", check=False)
    log("     " + " / ".join(l.split(": ", 1)[-1] for l in hostlog.splitlines() if re.search(r"BIND|VIEW_OK|NO_PROVIDER|PROVIDER ", l))[:400])
    # rows draw (each is a title, a line under it, and a circle to tick)
    rows, end = [], time.time() + 30
    while time.time() < end:
        nodes = widget_nodes() or []
        texts = [t for t, _ in nodes]
        loading = any(re.fullmatch(r"Loading…?|Loading\.\.\.", t) for t in texts)
        rows = [(t, n) for t, n in nodes if t and any(k in t for k in ("Water Change", "Feed ", "Clean ", "Check ", "Dose ", "Test ", "Treat"))]
        if rows and not loading:
            break
        time.sleep(1)
    shot("widget")
    expect(bool(rows) and not loading, "the widget's rows draw (not \"Loading…\")", f"{len(rows)} rows: " + " | ".join(t for t, _ in rows)[:160])
    count = next((n for t, n in (widget_nodes() or []) if re.search(r"\d+ Due\b", t) and not t.startswith("Tomorrow")), None)
    expect(count is not None, "the widget header counts what's due", count.text if count is not None else "")
    bad = [l for l in adb("logcat", "-d", check=False).splitlines() if INFLATE.search(l)]
    expect(not bad, "no RemoteViews / widget errors in the Android log", " / ".join(bad)[:300])
    # tap a water change row twice: first "Tap Again To Log", then "Logged · Tap To Undo"
    wc = next((n for t, n in rows if "Water Change" in t), None) or next((n for t, n in rows if "›" not in t), None)
    if not expect(wc is not None, "a row to tick off (a water change) is on the widget"):
        return False
    row_title = wc.text
    log(f"     ticking off: {row_title}")
    log_before = saved_list("log")
    tap(wc)
    armed = wait_for("Tap Again To Log", 4, tips=False, every=0.1)
    expect(armed is not None, "the first tap says \"Tap Again To Log\"")
    # the second tap must land within 5 s of the first; if the screen read was slow it only arms the row again,
    # so look before each further tap (never a tap on a row that's already logged: that would undo it)
    logged = None
    for _ in range(3):
        nodes = widget_nodes() or []
        if find(nodes, "Logged · Tap To Undo") is not None:
            logged = True
            break
        tap(wc)
        logged = wait_for("Logged · Tap To Undo", 4, tips=False, every=0.1)
        if logged is not None:
            break
    expect(logged is not None, "the second tap says \"Logged · Tap To Undo\"")
    time.sleep(1.5)
    # the store screenshot only from a widget that really shows the ticked row
    shot("widget-ticked", raw="3-widget.png" if logged is not None and armed is not None else None)
    # open Siphon from the widget's header: it logs the ticked row with a toast
    tap(wait_for("Today", 10, exact=True, tips=False) or title)
    t = toast_wait("Logged From Widget", 40)
    expect(t is not None, "opening Siphon logs it with the \"Logged From Widget\" toast", (t or "")[:120])
    shot("logged-from-widget")
    after = saved_list("log")
    new = [e for e in after if e not in log_before]
    desc = " ".join(json.dumps(e) for e in new)
    expect(len(new) == 1 and len(after) == len(log_before) + 1 and today in desc,
           f"the ticked row is one new entry in the app's saved log, dated {today}", desc[:160])
    # back on the home screen, the logged row is gone from the widget
    sh("input keyevent 3")
    time.sleep(3)
    nodes = None
    for _ in range(10):
        nodes = widget_nodes()
        if nodes and find(nodes, "Today", exact=True) is not None and not [t for t, _ in nodes if t == row_title]:
            break
        time.sleep(1)
    header = bool(nodes) and find(nodes, "Today", exact=True) is not None
    still = [t for t, _ in (nodes or []) if t == row_title]
    left = [t for t, _ in (nodes or []) if re.search(r"\d+ Due\b|All Done|All Caught Up", t) and not t.startswith("Tomorrow")]
    expect(header and not still and bool(left), "after Siphon logged it, the row is gone from the widget", " | ".join(left)[:80])
    shot("widget-after")
    return True


# ---------- E. Smart Reminders: the usual rhythm, in the app and in the real notification ----------
def rhythm(today):
    step("E. Smart Reminders")
    import zipfile
    try:
        has = any(n.endswith("public/habits.js") for n in zipfile.ZipFile(ARGS.apk).namelist())
    except Exception as e:
        has = False
        log(f"     couldn't read the APK: {e}")
    if not has:
        notes.append("this build has no Smart Reminders (no habits.js): step E skipped")
        log("     no habits.js in this build: skipped")
        return True
    if today != CLOCK[1]:
        notes.append("the clock couldn't be set: step E (it moves the clock) skipped")
        return True
    # a tank with no water change schedule, changed every 6 days, the last one 6 days ago: late (a nudge) on day 8
    sh(f"am force-stop {PKG}")
    day = lambda n: time.strftime("%Y-%m-%d", time.gmtime(time.mktime(time.strptime(today, "%Y-%m-%d")) + n * 86400 + 43200))
    tank = {"id": "emu-rhythm", "name": "Rhythm Tank", "group": "Fish", "wcDays": 0, "livestock": [], "updated": 1, "v": 1}
    tanks = saved_list("tanks") + [{"uid": "u-emu-rhythm", "summary": "Rhythm Tank", "status": "needs_action", "description": json.dumps(tank)}]
    entries = saved_list("log")
    for i, n in enumerate((-24, -18, -12, -6)):
        e = {"id": f"emu-r{i}", "tankId": "emu-rhythm", "type": "wc", "date": day(n), "pct": 25, "sortKey": 1797000000000 + i, "updated": 1, "v": 1}
        entries.append({"uid": f"u-emu-r{i}", "summary": f"{day(n)} · Rhythm Tank · Water Change · 25%", "status": "needs_action", "description": json.dumps(e)})
    for name, items in (("tanks", tanks), ("log", entries)):
        run_as(f"rm -f files/fishroom/{name}.json.new")
        adb("shell", f"run-as {PKG} sh -c 'cat > files/fishroom/{name}.json'", inp=json.dumps(items).encode(), check=False)
    expect(any(it.get("summary") == "Rhythm Tank" for it in saved_list("tanks")) and len(saved_list("log")) == len(entries), "a tank with a 6-day water change habit is in the saved lists")
    sh(f"pm grant {PKG} android.permission.POST_NOTIFICATIONS")
    launch()
    expect(wait_for("Rhythm Tank", 60) is not None, "the tank shows")
    # 6 days since the last one: on track, so no tile line yet; the tank's popup shows the rhythm it learned
    how = open_card("Rhythm Tank")
    if expect(bool(how), "the tank opens", how or ""):
        r = wait_any(["Your Usual Rhythm", "YOUR USUAL RHYTHM"], 20)[0]
        line = wait_for("Water Change: Every 6 Days", 10)
        expect(r is not None and line is not None, "its popup shows Your Usual Rhythm: Water Change every 6 days", line.text[:80] if line is not None else "")
        shot("rhythm-popup")
        back()
        time.sleep(1)
        if how == "search":  # (a tank opened from Search goes back to Search, which then needs its own Back)
            for _ in range(4):
                names = [t for t, _ in (screen() or [])]
                if any(t == "More" or t.startswith("Today") for t in names) and "Close" not in names:
                    break
                back()
                time.sleep(1)
    # Phone Reminders on (Siphon Pro: test builds have it): the plan the native side keeps has the nudge on day 8
    # (Redesign B: Phone Data is More; Phone Reminders is one of its screens)
    if not expect(nav_tab("More"), "More is on the bottom bar"):
        return False
    if not expect(tap_text("Phone Reminders", 20), "More lists Phone Reminders"):
        return False
    if find(screen(), "Turn On Phone Reminders") is not None:
        tap_text("Turn On Phone Reminders", 15)
        t = toast_wait("Phone Reminders On", 20)
        expect(t is not None, "Turn On Phone Reminders says they're on", (t or "")[:100])
    else:
        notes.append("Phone Reminders were already on")
    time.sleep(4)
    shot("reminders-on")
    want_day, want = day(2), "Rhythm Tank: Water Change usually every 6 days, it's been 8."
    plan = {}
    try:
        xml = ET.fromstring(run_as("cat shared_prefs/siphon_reminders.xml"))
        plan = json.loads(next((x.text for x in xml.iter("string") if x.get("name") == "plan"), "{}") or "{}")
    except Exception as e:
        log(f"     couldn't read the plan: {e}")
    d2 = next((d for d in plan.get("days") or [] if d.get("date") == want_day), None)
    if not expect(d2 is not None and want in (d2.get("lines") or []) and d2.get("remind") is True,
                  f"the reminder plan has the nudge on {want_day}", json.dumps(d2 or {})[:200]):
        return False
    expect(not any(want.split(":")[0] in l and "usually" in l for d in plan.get("days") or [] if d.get("date") < want_day for l in d.get("lines") or []),
           "no nudge before the day it's late")
    # the real notification: the clock moved to that day's reminder time, and the alarm's broadcast sent to the receiver
    # (an inexact alarm may come minutes late; sending its intent is what AlarmManager does when it goes off)
    at = int(d2.get("at", 0)) // 1000 + 20
    sh(f"date @{at} >/dev/null 2>&1 || date {time.strftime('%m%d%H%M%y.%S', time.gmtime(at))} >/dev/null")
    sh("am broadcast -a android.intent.action.TIME_SET >/dev/null 2>&1")
    log(f"     clock now: {sh('date').strip()}")
    sh(f"am broadcast -n {PKG}/io.github.stephenevans0906.fishroom.ReminderReceiver -a app.siphon.tanks.REMINDER_ALARM >/dev/null 2>&1")
    got, end = "", time.time() + 120
    while time.time() < end:
        dump_n = sh("dumpsys notification --noredact", timeout=60)
        if "usually every 6 days" in dump_n and "Rhythm Tank" in dump_n:
            got = next((l.strip() for l in dump_n.splitlines() if "usually every 6 days" in l), "")
            break
        time.sleep(3)
    sh("cmd statusbar expand-notifications")
    time.sleep(2)
    shot("rhythm-notification")
    sh("cmd statusbar collapse")
    expect(bool(got), "the real reminder notification carries the nudge line", got[:160])
    # back to the test's morning (the log checks after this don't mind, but a later step might)
    sh(f"date {CLOCK[0]}.00 >/dev/null; am broadcast -a android.intent.action.TIME_SET >/dev/null 2>&1")
    return True


# ---------- the log ----------
def final_checks():
    step("Android Log")
    full = adb("logcat", "-d", "-v", "threadtime", check=False)
    with open(os.path.join(OUT, "logcat.txt"), "w") as f:
        f.write(full)
    crash = [l for l in adb("logcat", "-d", "-b", "crash", check=False).splitlines() if PKG in l][:10]
    expect(not crash, "no Siphon crash in the Android log", " / ".join(crash)[:300])
    anr = [l for l in full.splitlines() if re.search(rf"ANR in {re.escape(PKG)}", l)][:5]
    expect(not anr, "no Siphon \"isn't responding\" (ANR) in the Android log", " / ".join(anr)[:300])
    js = [l for l in full.splitlines() if re.search(r"Capacitor/Console|chromium.*CONSOLE", l) and re.search(r"Uncaught|TypeError|ReferenceError|SyntaxError", l)][:5]
    expect(not js, "no uncaught JavaScript error in the Android log", " / ".join(js)[:300])


def summary():
    took = time.time() - started
    bad = [r for r in results if not r[1]]
    lines = [f"## Emulator: {'all ' + str(len(results)) + ' checks passed' if not bad else str(len(bad)) + ' of ' + str(len(results)) + ' checks failed'}",
             f"Package `{PKG}` · {took / 60:.1f} min", "", "| | Step | Check | Detail |", "|---|---|---|---|"]
    for s, ok, what, d in results:
        lines.append(f"| {'✅' if ok else '❌'} | {s} | {what} | {d.replace('|', '/')[:120]} |")
    if notes:
        lines += ["", "Notes:"] + [f"- {n}" for n in notes]
    text = "\n".join(lines) + "\n"
    with open(os.path.join(OUT, "summary.md"), "w") as f:
        f.write(text)
    if os.environ.get("GITHUB_STEP_SUMMARY"):
        with open(os.environ["GITHUB_STEP_SUMMARY"], "a") as f:
            f.write(text)
    print("\n" + text, flush=True)
    return len(bad)


def main():
    log(f"package: {PKG}")
    prev = ARGS.prev if ARGS.prev and os.path.exists(ARGS.prev) else None
    if prev and apk_package(prev) != PKG:
        log(f"previous build is a different app ({apk_package(prev)}): skipping the update check")
        prev = None
    try:
        today = setup()
        if prev:
            update_check(prev)
        else:
            notes.append("no previous build: the update check was skipped")
        if new_user():
            if restore():
                widget(today)
                rhythm(today)
                navigation()
                fold()
                system_bars()
                big_text()
                pro_ended()
    except SystemExit as e:
        results.append((step_name, False, f"stopped: {e}", ""))
    except Exception as e:  # a bug in this script is a failure too, with the screen kept
        import traceback
        traceback.print_exc()
        results.append((step_name, False, f"the check stopped: {type(e).__name__}: {e}", ""))
        shot("stopped")
    finally:
        try:
            final_checks()
        except Exception as e:
            results.append(("Android Log", False, f"couldn't read the log: {e}", ""))
    sys.exit(1 if summary() else 0)


if __name__ == "__main__":
    main()
