// No network anywhere in problem reports: problems.js and the Java side have no network code, and a whole round
// (errors logged, a crash taken, the form opened, typed into, emailed, shared, copied, cleared) makes no request at all.
// Problem reports are free (no Pro check).
const assert = require("assert");
const { boot, tick, read } = require("./problems-rig.js");
(async () => {
  const src = read("app/www/problems.js").replace(/\/\/[^\n]*/g, "");
  for (const bad of [/\bfetch\s*\(/, /XMLHttpRequest/, /sendBeacon/, /WebSocket/, /EventSource/, /new\s+Image\b/, /\.src\s*=/, /importScripts/, /CapacitorHttp/, /https?:\/\/(?!localhost)/, /SiphonPro\b/]) assert.ok(!bad.test(src), `problems.js has no ${bad}`);
  const dir = "app/android/app/src/main/java/io/github/stephenevans0906/fishroom/";
  for (const f of ["SiphonCrash.java", "SiphonProblemsPlugin.java", "SiphonApp.java"]) {
    const j = read(dir + f);
    for (const bad of [/java\.net/, /HttpURLConnection/, /okhttp/i, /Socket/, /URL\(/, /https?:\/\//]) assert.ok(!bad.test(j), `${f} has no ${bad}`);
  }
  // the report block in app.js has no network call either
  const app = read("app/www/app.js");
  const block = app.slice(app.indexOf("// ---- Report A Problem (problems.js"), app.indexOf("// ---- Privacy Policy (Phone Data footer)"));
  assert.ok(block.length > 1000, "found the block");
  assert.ok(!/\bfetch\s*\(|XMLHttpRequest|CapacitorHttp|sendBeacon/.test(block), "app.js block: no network");
  // a whole round, counting every request
  const a = await boot({ crash: { t: Date.now() - 1000, type: "java.lang.RuntimeException", msg: "x", stack: "at a.B.c(D.java:1)\n", thread: "main" } });
  await tick(300);
  const before = a.net.length;
  // at start only what the app did before: its own build.json, and (test builds only, never Google Play) the update check
  const known = ["build.json", "https://api.github.com/repos/StephenEvans0906/ha-animal-room-cards/releases/tags/app-latest"];
  assert.deepStrictEqual(a.net.map((n) => n[1]).filter((u) => !known.includes(u)), [], `nothing new at start: ${JSON.stringify(a.net)}`);
  const { $, w } = a;
  w.dispatchEvent(new w.ErrorEvent("error", { message: "Failed at app.js:7", error: new w.Error("Failed at app.js:7") }));
  const ev = new w.Event("unhandledrejection"); ev.reason = new w.Error("nope"); w.dispatchEvent(ev);
  $("probopen").click(); await tick();
  $("probwhat").value = "Help"; $("probwhat").dispatchEvent(new w.Event("input"));
  $("probemail").click(); await tick(60);
  $("probshare").click(); await tick(60);
  $("probcopy").click(); await tick(60);
  $("probclose").click();
  $("probclear").click(); $("probclear").click(); await tick(450);
  assert.strictEqual(a.net.length, before, `no request during the whole round: ${JSON.stringify(a.net.slice(before))}`);
  // free: works the same without Pro
  assert.strictEqual(w.SiphonPro.active, true, "test build is Pro");
  w.SiphonPro.active = false;
  $("probopen").click(); await tick();
  assert.ok(!$("probsheet").classList.contains("hidden") && !$("probemail").classList.contains("hidden"), "free phones get it too");
  console.log("test409 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
