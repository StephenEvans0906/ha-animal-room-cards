// Crash marker round trip: SiphonCrash.java's note (files/problems/crash.json) is taken once on the next start (plugin,
// or Filesystem without it), logged with its own time and build, and offered in one calm toast whose Report button opens
// the form; the next start says nothing. A session that ended while Siphon was showing (the "alive" marker) counts too;
// putting the app away clears the marker. The Java side writes the file the app reads.
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const { boot, tick, J } = require("./problems-rig.js");
const javaDir = path.join(__dirname, "../app/android/app/src/main/java/io/github/stephenevans0906/fishroom");
(async () => {
  const crash = { t: Math.floor(Date.now() / 60000) * 60000 - 3 * 3600000, // (a few hours ago: the review prompt counts the last week's crashes; a fixed date aged out)
    type: "java.lang.NullPointerException", msg: "Attempt to invoke virtual method", stack: "at io.github.stephenevans0906.fishroom.SiphonWidget.onUpdate(SiphonWidget.java:55)\n", thread: "main", version: "1.0.410" };
  // 1. with the plugin
  const a = await boot({ crash });
  await tick(2800); // (offered once the start-up messages had their turn)
  assert.ok(a.calls.some((c) => c[0] === "takeCrash"), "asked the plugin for the crash note");
  assert.ok(!("problems/crash.json" in a.files), "the note is taken (removed)");
  const e = a.log().find((x) => x.k === "native");
  assert.ok(e, "logged");
  assert.strictEqual(e.t, crash.t, "with the crash's own time");
  assert.strictEqual(e.v, "410", "and the build that crashed");
  assert.ok(/^NullPointerException: Attempt to invoke virtual method$/.test(e.m) && /SiphonWidget\.java:55/.test(e.s), e.m);
  assert.strictEqual(a.toast(), "Siphon closed unexpectedly last time · Report it?", "one calm toast");
  assert.ok(!/⚠️/.test(a.toast()), "no warning sign");
  assert.strictEqual(a.$("toastact").textContent, "Report");
  a.$("toastact").click(); await tick();
  assert.ok(!a.$("probsheet").classList.contains("hidden"), "Report opens the form");
  assert.ok(a.$("probpreview").textContent.includes("Crash (Android) · Build 410"), "the preview names the crash and its build");
  // 2. next start: nothing to say (the note is gone and the alive marker was set by this session, then cleared on hide)
  Object.defineProperty(a.w.document, "hidden", { value: true, configurable: true });
  a.w.document.dispatchEvent(new a.w.Event("visibilitychange"));
  assert.strictEqual(a.w.localStorage.getItem("siphon/problems.alive"), null, "put away: marker cleared");
  const b = await boot({ files: { "problems/log.json": a.files["problems/log.json"] } });
  await tick(200);
  assert.ok(!/Closed Unexpectedly/.test(b.toast()), "no toast the second time");
  assert.strictEqual(b.log().filter((x) => x.k === "native").length, 1, "the crash is logged once");
  assert.strictEqual(b.w.localStorage.getItem("siphon/problems.alive"), "1", "showing: marker set");
  // 3. without the plugin: read with Filesystem and deleted
  const c = await boot({ crash, plugin: false });
  await tick(200);
  assert.ok(c.calls.some((x) => x[0] === "deleteFile" && x[1] === "problems/crash.json"), "Filesystem path deletes the note");
  assert.ok(c.log().some((x) => x.k === "native"), "Filesystem path logs it");
  // 4. the alive marker left behind (the app died while showing, no Java note)
  const d = await boot({ alive: true });
  await tick(2800);
  assert.ok(d.log().some((x) => x.k === "stopped"), "logged as closed while open");
  assert.strictEqual(d.toast(), "Siphon closed unexpectedly last time · Report it?");
  // 5. a damaged note is ignored quietly
  const f = await boot({ files: { "problems/crash.json": "{oops" } });
  await tick(200);
  assert.ok(!f.log().some((x) => x.k === "native") && !/Closed Unexpectedly/.test(f.toast()), "damaged note: nothing");
  // the toast waits for start-up messages (a toast already showing) instead of replacing them
  const g = await boot({ crash });
  g.w.document.dispatchEvent(new g.w.CustomEvent("hass-notification", { detail: { message: "✅ Restored" } }));
  await tick(2800);
  assert.strictEqual(g.toast(), "✅ Restored", "a start-up toast isn't replaced");
  await tick(4000);
  assert.ok(/closed unexpectedly/.test(g.toast()), "offered once it has gone");
  // the Play review prompt sees these crashes (SiphonProblems.crashedSince → SiphonReview.context().crashed)
  assert.strictEqual(a.w.SiphonProblems.crashedSince(crash.t), true, "the Java crash counts");
  assert.strictEqual(a.w.SiphonProblems.crashedSince(Date.now() + 60000), false, "nothing after now");
  assert.strictEqual(d.w.SiphonProblems.crashedSince(Date.now() - 60000), true, "a page that died while showing counts");
  assert.ok(a.w.SiphonReview && a.w.SiphonReview.context, "the review block is there");
  {
    assert.strictEqual(a.w.SiphonReview.context().crashed, true, "the review block sees the Java crash");
    const h = await boot({ files: { "problems/log.json": JSON.stringify({ v: 1, entries: [{ t: Date.now() - 2 * 86400000, k: "js", m: "Failed at app.js:1", n: 1 }] }) } });
    await tick(200);
    assert.strictEqual(h.w.SiphonReview.context().crashed, true, "an uncaught error 2 days ago counts");
    const k = await boot({ files: { "problems/log.json": JSON.stringify({ v: 1, entries: [{ t: Date.now() - 86400000, k: "warn", m: "⚠️ Enter An Amount", n: 1 }, { t: Date.now() - 30 * 86400000, k: "native", m: "Old", n: 1 }] }) } });
    await tick(200);
    assert.strictEqual(k.w.SiphonReview.context().crashed, false, "a warning, or a crash long ago, doesn't");
  }
  // Java: the handler writes the file the app reads, chains to Android's own handler, and is installed early
  const crashJava = fs.readFileSync(path.join(javaDir, "SiphonCrash.java"), "utf8");
  assert.ok(/DIR = "problems"/.test(crashJava) && /FILE = "crash\.json"/.test(crashJava), "same file name");
  assert.ok(/setDefaultUncaughtExceptionHandler/.test(crashJava) && /before\.uncaughtException\(thread, error\)/.test(crashJava), "chains to the earlier handler");
  for (const k of ['"t"', '"type"', '"msg"', '"stack"', '"cause"', '"thread"', '"version"']) assert.ok(crashJava.includes(`j.put(${k}`), `writes ${k}`);
  assert.ok(/SiphonCrash\.install\(this\)/.test(fs.readFileSync(path.join(javaDir, "SiphonApp.java"), "utf8")), "SiphonApp installs it");
  assert.ok(/android:name="\.SiphonApp"/.test(fs.readFileSync(path.join(__dirname, "../app/android/app/src/main/AndroidManifest.xml"), "utf8")), "SiphonApp is the manifest's application");
  const main = fs.readFileSync(path.join(javaDir, "MainActivity.java"), "utf8");
  assert.ok(/registerPlugin\(SiphonProblemsPlugin\.class\)/.test(main), "plugin registered");
  const plug = fs.readFileSync(path.join(javaDir, "SiphonProblemsPlugin.java"), "utf8");
  assert.ok(/@CapacitorPlugin\(name = "SiphonProblems"\)/.test(plug) && /SiphonCrash\.file\(getContext\(\)\)/.test(plug) && /f\.delete\(\)/.test(plug), "takeCrash reads and removes the same file");
  console.log("test403 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
