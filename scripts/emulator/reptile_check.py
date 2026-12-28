#!/usr/bin/env python3
"""Emulator check of the Corkbark (Reptile Room app) test APK (run by .github/workflows/reptile-emulator.yml).

Usage: reptile_check.py --apk corkbark.apk [--host widget-host.apk] [--out DIR]

Checks, in order (each log line is "ok", "FAIL" or "warn"; any FAIL fails the job, a warn doesn't):
  1. The app installs, opens and stays alive; the Android log has no FATAL EXCEPTION / crash for its package.
  2. First run: the welcome screen ("Welcome To Corkbark", "Add Your First Animal", "Try With Sample Animals").
  3. Add Your First Animal → type "Noodle" in Name → Add Animal: the sheet closes and "Noodle" is on the Animals screen.
  4. Today tab, then Android Back: back on Animals, and the app is still open.
  5. Widget (a warn, not a failure): the "Due Today" widget bound in the test home screen (scripts/emulator/widget-host,
     given the provider with --es provider) draws, with no "Problem loading widget".
Output in DIR (default reptile-emulator): numbered screenshots, logcat.txt, summary.md (also the job summary).
"""
import argparse, glob, os, re, subprocess, sys, time
import xml.etree.ElementTree as ET

ap = argparse.ArgumentParser()
ap.add_argument("--apk", required=True)
ap.add_argument("--host")
ap.add_argument("--out", default="reptile-emulator")
ARGS = ap.parse_args()
OUT = ARGS.out
os.makedirs(OUT, exist_ok=True)
HOST_PKG = "app.siphon.widgethost"
LAUNCHERS = ("com.google.android.apps.nexuslauncher", "com.android.launcher3")
WIDGET_CLS = "app.onemoretank.reptileroom.ReptileWidget"  # apps/reptile/android/app/src/main/AndroidManifest.xml
TABS = ("Animals", "Today", "Log", "Money", "More")
# Today-only text: "All Caught Up" alone isn't enough, the Animals summary bar says it too
TODAY_MARKS = ("Needs Doing", "Nothing is due today", "Coming Up This Week", "Nothing To Do Yet")
results, notes, started = [], [], time.time()
step_name = "Setup"


def adb(*a, check=True, binary=False, timeout=120):
    try:
        r = subprocess.run(["adb", *a], capture_output=True, check=False, timeout=timeout)
    except subprocess.TimeoutExpired:
        if check:
            raise SystemExit(f"adb {' '.join(a)} timed out")
        return b"" if binary else ""
    if check and r.returncode != 0:
        raise SystemExit(f"adb {' '.join(a)} failed: {r.stderr.decode(errors='replace')[:400]}")
    return r.stdout if binary else r.stdout.decode(errors="replace")


def sh(cmd, timeout=60):
    return adb("shell", cmd, check=False, timeout=timeout)


def apk_package(apk):
    sdk = os.environ.get("ANDROID_HOME") or os.environ.get("ANDROID_SDK_ROOT") or "/usr/local/lib/android/sdk"
    for tool in sorted(glob.glob(f"{sdk}/build-tools/*/aapt2"), reverse=True)[:1]:
        r = subprocess.run([tool, "dump", "packagename", apk], capture_output=True, text=True)
        if r.returncode == 0 and r.stdout.strip():
            return r.stdout.strip().splitlines()[0].strip()
    return "app.onemoretank.reptiles.test"


PKG = apk_package(ARGS.apk)


def log(msg):
    print(f"[{time.time() - started:6.1f}s] {msg}", flush=True)


def step(name):
    global step_name
    step_name = name
    log(f"== {name}")


shots_n = [0]


def shot(name):
    png = adb("exec-out", "screencap", "-p", binary=True, check=False)
    if not png.startswith(b"\x89PNG"):
        log(f"     (screenshot {name} failed)")
        return
    shots_n[0] += 1
    with open(os.path.join(OUT, f"{shots_n[0]:02d}-{name}.png"), "wb") as f:
        f.write(png)


def expect(ok, what, detail="", fatal=True):
    level = "ok" if ok else ("FAIL" if fatal else "warn")
    results.append((step_name, level, what, detail))
    log(f"{level:5}{what}" + (f"  ({detail})" if detail else ""))
    if not ok:
        seen = [t for t, _ in (screen() or []) if t]
        log("     on screen: " + (" | ".join(seen)[:700] if seen else "(no text found)"))
        log("     focus: " + focus()[:160])
        shot(f"{'fail' if fatal else 'warn'}-{len(results):02d}")
    return bool(ok)


class Node:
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
    """A system "isn't responding" / "keeps stopping" dialog: ours is a failure; anyone else's is answered and noted."""
    joined = " | ".join(t for t, _ in nodes)
    m = re.search(r"([^|]+?) (isn't responding|keeps stopping|has stopped)", joined)
    if not m:
        return False
    who = m.group(1).strip()
    notes.append(f"system dialog: {who} {m.group(2)}")
    log(f"     system dialog: {who} {m.group(2)}")
    if "Reptile" in who:
        results.append((step_name, "FAIL", f"Corkbark showed \"{m.group(2)}\"", ""))
    for label in (("Wait",) if "responding" in m.group(2) else ()) + ("Close app", "OK", "Close"):
        hit = [n for t, n in nodes if t == label]
        if hit:
            tap(hit[0])
            time.sleep(1.5)
            return True
    sh("input keyevent 4")
    return True


def screen():
    nodes = None
    for _ in range(4):
        root = dump()
        if root is None:
            continue
        nodes = [(Node(n).text, Node(n)) for n in root.iter("node")]
        if answer_dialogs(nodes):
            continue
        return nodes
    return nodes


def find(nodes, sub, exact=False):
    s = sub.lower()
    for t, n in nodes or []:
        if (t.lower() == s) if exact else (s in t.lower()):
            return n
    return None


def wait_for(sub, timeout=60, gone=False, exact=False):
    end = time.time() + timeout
    while True:
        nodes = screen()
        n = find(nodes, sub, exact)
        if nodes is not None and (n is None) == gone:
            return n if not gone else True
        if time.time() > end:
            return None
        time.sleep(0.5)


def tap(node_or_xy):
    x, y = node_or_xy.center() if isinstance(node_or_xy, Node) else node_or_xy
    sh(f"input tap {x} {y}")


def is_tab(t, name):
    """A bottom-bar button reads "🦎 Animals" (icon, then the name, maybe a due badge after it)."""
    words = re.sub(r"[^\w ]", " ", t).split()
    return name in words[:2] and len(words) <= 3


def tab_nodes(nodes, name):
    return [n for t, n in nodes or [] if is_tab(t, name) and n.box()[3] > 0]


def nav_tab(name, timeout=30):
    """Taps a bottom tab: of the matches (the page heading can have the same word) the lowest on screen."""
    end = time.time() + timeout
    while time.time() < end:
        hits = tab_nodes(screen(), name)
        if hits:
            tap(max(hits, key=lambda n: n.center()[1]))
            time.sleep(1.2)
            return True
        time.sleep(0.5)
    return False


SCREEN_H = [0]


def screen_h():
    if not SCREEN_H[0]:
        m = re.search(r"(\d+)x(\d+)\s*$", sh("wm size").strip())
        SCREEN_H[0] = int(m.group(2)) if m else 2400
    return SCREEN_H[0]


def tap_in_view(sub, exact=False, timeout=15):
    """Taps the text once it's on screen. The WebView lists what's below the fold too, with empty bounds, and a tap there
    hits nothing; so focus is moved on with Tab (the page scrolls the focused control into view) until it has a place
    on screen, then (if Tab didn't get there) the sheet is swiped from its left edge, clear of the text boxes."""
    h = screen_h()
    for i in range(20):
        n = wait_for(sub, timeout if i == 0 else 5, exact=exact)
        if n is None:
            return False
        s = sub.lower()
        hits = [m for t, m in (screen() or []) if (t.lower() == s if exact else s in t.lower())]
        wv = next((m for _, m in (screen() or []) if m.get("class") == "android.webkit.WebView"), None)
        lo, hi = (wv.box()[1], wv.box()[3]) if wv is not None else (int(0.08 * h), int(0.9 * h))
        seen = [m for m in hits if m.box()[3] > m.box()[1] and lo < m.center()[1] < hi - 10]
        if i in (0, 13):
            log(f"     {sub!r} matches: " + ", ".join(f"{m.get('class')} {m.box()}" for m in hits))
        if seen:
            log(f"     {sub!r} at {seen[0].box()} after {i} moves")
            tap(seen[0])
            time.sleep(1)
            return True
        hide_keyboard()
        if i < 10:
            # swipe inside the sheet (the dialog's box), at its left edge so no text box takes the drag
            dlg = next((m for _, m in (screen() or []) if m.get("class") == "android.app.Dialog"), None)
            top, bot = (dlg.box()[1], dlg.box()[3]) if dlg is not None else (int(h * 0.2), int(h * 0.65))
            sh(f"input swipe 30 {int(top + 0.8 * (bot - top))} 30 {int(top + 0.25 * (bot - top))} 500")
        else:
            for _ in range(3):
                sh("input keyevent 61")  # Tab
                time.sleep(0.2)
        time.sleep(0.6)
    log(f"     {sub!r} never got a place on screen (bounds {n.box() if n else None}); what's on screen:")
    for t, m in screen() or []:
        if t:
            log(f"       {m.get('class')} {m.box()} focused={m.get('focused')} {t[:50]!r}")
    return False


def keyboard_shown():
    return "mInputShown=true" in sh("dumpsys input_method | grep -m1 mInputShown")


def hide_keyboard():
    """An on-screen keyboard that came up anyway (it shrinks the page and turns swipes into gesture typing): Back hides
    it (Android gives that Back to the keyboard, not the app)."""
    if keyboard_shown():
        log("     an on-screen keyboard is up: Back hides it")
        notes.append("an on-screen keyboard came up while typing (hidden with Back)")
        sh("input keyevent 4")
        time.sleep(1)


def pid():
    return sh(f"pidof {PKG}").strip()


def type_into(want):
    """Types into the focused box, reading it back and typing the rest again (the page can drop the last key)."""
    have = ""
    for _ in range(3):
        rest = want[len(have):] if want.startswith(have) else None
        if not rest:
            break
        sh("input text '" + rest.replace(" ", "%s").replace("'", "") + "'")
        time.sleep(1.2)
        have = next((n.get("text") or "" for _, n in (screen() or []) if n.get("class") == "android.widget.EditText" and (n.get("text") or "").startswith(want[:1])), "")
    return have


# ---------- setup ----------
def setup():
    step("Setup")
    adb("wait-for-device")
    end = time.time() + 180
    while sh("getprop sys.boot_completed").strip() != "1" and time.time() < end:
        time.sleep(2)
    log(f"Android {sh('getprop ro.build.version.release').strip()}; {sh('wm size').strip()}; {sh('wm density').strip()}")
    if ARGS.host and os.path.exists(ARGS.host):
        # the test home screen first, so the Pixel Launcher's cold-start ANR can't sit over the app
        out = adb("install", "-r", "-g", ARGS.host, check=False)
        log("widget host install: " + out.strip()[-60:])
        sh(f"cmd package set-home-activity {HOST_PKG}/.Home")
        for l in LAUNCHERS:
            sh(f"pm disable-user --user 0 {l} 2>&1")
        log("widget bind: " + (sh(f"appwidget grantbind --package {HOST_PKG} --user 0 2>&1").strip() or "granted"))
    sh("input keyevent 3")
    time.sleep(2)
    screen()  # answers a dialog left from boot
    sh("settings put system screen_off_timeout 1800000; svc power stayon true")
    log("on-screen keyboards: " + (" ".join(sh("ime list -s").split()) or "none"))
    for ime in sh("ime list -s").split():  # typed keys go straight to the page, nothing covers the screenshots
        sh(f"ime disable {ime}")
    # Gboard can't be switched off with `ime disable` (Android keeps one keyboard), so the app is switched off; `input
    # text` still types into the page (key events go to the focused window)
    for kb in ("com.google.android.inputmethod.latin", "com.android.inputmethod.latin"):
        sh(f"pm disable-user --user 0 {kb} 2>&1")
    log("on-screen keyboards left: " + (" ".join(sh("ime list -s").split()) or "none"))
    adb("logcat", "-G", "16M", check=False)
    adb("logcat", "-c", check=False)
    adb("logcat", "-b", "crash", "-c", check=False)


# ---------- 1 + 2: install, open, first screen ----------
def first_run():
    step("1-2. Install, Open, First Screen")
    out = adb("install", "-r", "-g", ARGS.apk, check=False, timeout=240)
    if not expect("Success" in out, f"the APK installs ({PKG})", out.strip()[-120:]):
        return False
    sh(f"monkey -p {PKG} -c android.intent.category.LAUNCHER 1")
    n = wait_for("Welcome To", 90)
    time.sleep(3)
    shot("first-run")
    p = pid()
    expect(bool(p), "the app process is alive after opening", f"pid {p or 'none'}")
    expect(PKG in focus(), "the app is in front", focus()[:120])
    nodes = screen() or []
    # the welcome screen (first five minutes, tests 1380-1385): one main action, samples to try, restore
    expect(n is not None and find(nodes, "Welcome To") is not None, "first run shows the welcome (\"Welcome To Corkbark\")")
    expect(find(nodes, "Add Your First Animal") is not None, "first run shows \"Add Your First Animal\"")
    expect(find(nodes, "Try With Sample Animals") is not None, "first run offers \"Try With Sample Animals\"")
    missing = [t for t in TABS if not tab_nodes(nodes, t)]
    expect(not missing, "the bottom tabs Animals / Today / Log / Money / More show", "missing: " + ", ".join(missing) if missing else "")
    return n is not None


# ---------- 3: add an animal ----------
def add_animal():
    step("3. Add An Animal")
    btn = wait_for("Add Your First Animal", 20)
    if not expect(btn is not None, "\"Add Your First Animal\" button found"):
        return False
    tap(btn)
    save = wait_for("Add Animal", 20, exact=True)
    shot("add-sheet")
    if not expect(save is not None, "the Add An Animal sheet opens (its \"Add Animal\" button shows)"):
        return False
    boxes = [n for _, n in (screen() or []) if n.get("class") == "android.widget.EditText"]
    if not expect(bool(boxes), "the sheet has a Name field"):
        return False
    tap(min(boxes, key=lambda n: n.center()[1]))  # Name is the first field
    time.sleep(0.8)
    have = type_into("Noodle")
    expect(have == "Noodle", "\"Noodle\" typed into Name", f"the field says {have!r}")
    shot("name-typed")
    if not expect(tap_in_view("Add Animal", exact=True), "the sheet's \"Add Animal\" button is tapped (scrolled into view)"):
        return False
    # the sheet is closed once its text fields are gone (the new look's header keeps its own "Add Animal" button, so
    # waiting for those words to disappear never ends; Dec 27 2026)
    closed = False
    for _ in range(20):
        if not [n for _, n in (screen() or []) if n.get("class") == "android.widget.EditText"]:
            closed = True
            break
        time.sleep(1)
    expect(closed, "the sheet closes after Add Animal")
    n = wait_for("Noodle", 20)
    time.sleep(1)
    shot("noodle-added")
    nodes = screen() or []
    ok = n is not None and find(nodes, "No Animals Yet") is None
    return expect(ok, "\"Noodle\" shows on the Animals screen (and \"No Animals Yet\" is gone)", f"card text: {n.text[:80]!r}" if n is not None else "")


# ---------- 4: Back from Today ----------
def on_today(nodes):
    return any(find(nodes, m) is not None for m in TODAY_MARKS)


def back_from_today():
    step("4. Today Tab, Then Back")
    if not expect(nav_tab("Today"), "the Today tab is tapped"):
        return False
    end, nodes = time.time() + 15, []
    while time.time() < end:
        nodes = screen() or []
        if on_today(nodes):
            break
        time.sleep(0.5)
    shot("today")
    if not expect(on_today(nodes), "the Today screen shows", "looked for: " + " / ".join(TODAY_MARKS)):
        return False
    sh("input keyevent 4")
    end = time.time() + 15
    while time.time() < end:
        time.sleep(1)
        nodes = screen() or []
        if not on_today(nodes) and find(nodes, "Noodle") is not None:
            break
    shot("after-back")
    expect(PKG in focus(), "the app is still open after Back", focus()[:120])
    return expect(not on_today(nodes) and find(nodes, "Noodle") is not None and find(nodes, "Animal", exact=False) is not None,
                  "Back from Today returns to Animals (Noodle's card, no Today content)")


# ---------- 5: widget ----------
def widget():
    step("5. Home Screen Widget (warn only)")
    if not (ARGS.host and os.path.exists(ARGS.host)):
        notes.append("no widget host APK: the widget check was skipped")
        return
    sh("input keyevent 3")
    time.sleep(1.5)
    comp = f"{PKG}/{WIDGET_CLS}"
    adb("shell", "am", "start", "-n", f"{HOST_PKG}/.Home", "--ez", "rebind", "true", "--es", "provider", comp, "--es", "clock", "10:00", "--ei", "height", "330", check=False)
    hit = None
    end = time.time() + 40
    while time.time() < end:
        nodes = screen() or []
        hit = find(nodes, "Due Today") or find(nodes, "Noodle") or find(nodes, "All Caught Up")
        bad = find(nodes, "Problem loading widget") or find(nodes, "Can't load widget") or find(nodes, "Bind Refused")
        if hit or bad:
            break
        time.sleep(1)
    time.sleep(2)
    nodes = screen() or []
    shot("widget")
    hostlog = adb("logcat", "-d", "-s", "SiphonWidgetHost:*", check=False)
    log("     host: " + " / ".join(l.split(": ", 1)[-1] for l in hostlog.splitlines() if re.search(r"BIND|VIEW_OK|NO_PROVIDER", l))[:400])
    problem = [t for t, _ in nodes if re.search(r"Problem loading widget|Can't load widget|Bind Refused|No Siphon Widget", t)]
    texts = [t for t, _ in nodes if t]
    expect(hit is not None and not problem, "the Due Today widget draws on the home screen",
           ("problem: " + " / ".join(problem)) if problem else ("widget text: " + " | ".join(texts)[:200]), fatal=False)
    loading = find(nodes, "Loading")
    if loading is not None:
        notes.append("the widget still said \"Loading…\" (no rows from the app yet)")


# ---------- 1: the log ----------
def final_checks():
    step("1. Android Log")
    full = adb("logcat", "-d", "-v", "threadtime", check=False)
    with open(os.path.join(OUT, "logcat.txt"), "w") as f:
        f.write(full)
    crashbuf = adb("logcat", "-d", "-b", "crash", check=False)
    with open(os.path.join(OUT, "logcat-crash.txt"), "w") as f:
        f.write(crashbuf)
    crash = [l for l in crashbuf.splitlines() if PKG in l][:10]
    fatal = []
    lines = full.splitlines()
    for i, l in enumerate(lines):
        if "FATAL EXCEPTION" in l or re.search(r"AndroidRuntime.*(Process: |FATAL)", l):
            ctx = " ".join(lines[i:i + 3])
            if PKG in ctx:
                fatal.append(l.strip())
    expect(not crash and not fatal, "no FATAL EXCEPTION / AndroidRuntime crash for the app in the Android log", " / ".join(crash + fatal)[:300])
    anr = [l for l in lines if re.search(rf"ANR in {re.escape(PKG)}", l)][:5]
    expect(not anr, "no \"isn't responding\" (ANR) for the app", " / ".join(anr)[:300])
    js = [l for l in lines if re.search(r"Capacitor/Console|chromium.*CONSOLE", l) and re.search(r"Uncaught|TypeError|ReferenceError|SyntaxError", l)][:5]
    expect(not js, "no uncaught JavaScript error in the Android log", " / ".join(js)[:300], fatal=False)


def summary():
    bad = [r for r in results if r[1] == "FAIL"]
    icon = {"ok": "✅", "FAIL": "❌", "warn": "⚠️"}
    lines = [f"## Corkbark emulator: {'all ' + str(len(results)) + ' checks passed' if not bad else str(len(bad)) + ' of ' + str(len(results)) + ' checks failed'}",
             f"Package `{PKG}` · {(time.time() - started) / 60:.1f} min", "", "| | Step | Check | Detail |", "|---|---|---|---|"]
    for s, lvl, what, d in results:
        lines.append(f"| {icon[lvl]} | {s} | {what} | {d.replace('|', '/')[:140]} |")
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
    try:
        setup()
        if first_run():
            if add_animal():
                back_from_today()
            alive = pid()
            expect(bool(alive), "the app process is still alive after the steps", f"pid {alive or 'none'}")
            widget()
    except SystemExit as e:
        results.append((step_name, "FAIL", f"stopped: {e}", ""))
    except Exception as e:
        import traceback
        traceback.print_exc()
        results.append((step_name, "FAIL", f"the check stopped: {type(e).__name__}: {e}", ""))
        shot("stopped")
    finally:
        try:
            final_checks()
        except Exception as e:
            results.append(("Android Log", "FAIL", f"couldn't read the log: {e}", ""))
    sys.exit(1 if summary() else 0)


if __name__ == "__main__":
    main()
