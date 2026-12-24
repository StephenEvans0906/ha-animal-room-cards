// Security (test860): the hidden Home Assistant link can't be opened in a Google Play build, even by tapping the build
// line before build.json has been read (playBuild used to start false on Android, so a race could open it). Taps made
// before build.json is read count for nothing; a Play build ignores them; a test build still opens it with 7 taps.
// Also: the exported widget tank picker (WidgetConfigActivity) refuses a widget id that isn't one of Siphon's own.
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const { JSDOM } = require("jsdom");
const read = (p) => fs.readFileSync(path.join(__dirname, "..", p), "utf8");
const tick = (ms = 40) => new Promise((r) => setTimeout(r, ms));
async function boot(build) {
  const files = {};
  for (const k of ["tanks", "log", "deleted", "supplies"]) files[`fishroom/${k}.json`] = "[]";
  const dom = new JSDOM(read("app/www/index.html").replace(/<script src="[^"]+"><\/script>/g, ""), { runScripts: "outside-only", url: "https://localhost/" });
  const w = dom.window;
  let answer = null; // build.json answers only when the test says so
  const gate = new Promise((r) => { answer = r; });
  w.fetch = async (u) => { if (String(u).includes("build.json")) { await gate; if (!build) throw new Error("x"); return { json: async () => build }; } throw new Error("x"); };
  w.Element.prototype.scrollIntoView = () => {}; w.scrollTo = () => {};
  Object.defineProperty(w, "crypto", { value: require("crypto").webcrypto, configurable: true }); w.TextEncoder = TextEncoder; w.Uint8Array = Uint8Array;
  w.Capacitor = { isNativePlatform: () => true, Plugins: { Filesystem: { async readFile({ path: p }) { if (!(p in files)) throw new Error("File does not exist"); return { data: files[p] }; }, async writeFile({ path: p, data }) { files[p] = data; return { uri: p }; } }, Share: {}, Browser: {}, App: { addListener() {}, async getLaunchUrl() { return null; } }, CapacitorHttp: { async request() { throw new Error("offline"); } } } };
  w.ARC_DEVICE_DATES = true;
  for (const f of ["cards/shared.js", "cards/animal-room-cards.js", "app/www/store.js", "app/www/fishlogic.js", "app/www/localhass.js", "app/www/haauth.js", "app/www/sync.js", "app/www/app.js"]) w.eval(read(f));
  await tick(150);
  return { w, files, answer, $: (id) => w.document.getElementById(id) };
}
const shown = (a) => !a.$("hacard").classList.contains("hidden");
const tap = (a, n) => { for (let i = 0; i < n; i++) a.$("build").click(); };
const owned = (a) => Object.keys(a.files).some((k) => k.endsWith("owner.json") && a.files[k]);

(async () => {
  // a Play build: 7 taps while build.json is still being read, then 7 more once it is: nothing, ever
  let a = await boot({ number: 9, commit: "abcdef0", date: "2026-12-24", store: "play" });
  tap(a, 7); await tick();
  assert.ok(!shown(a) && !owned(a), "taps before build.json is read do nothing");
  a.answer(); await tick();
  tap(a, 10); await tick();
  assert.ok(!shown(a) && !owned(a), "a Play build ignores the taps");
  assert.ok(!/Home Assistant link shown/.test(a.$("msg").textContent));

  // a test build: taps before build.json don't count, then 7 taps open it as before
  a = await boot({ number: 190, commit: "abcdef0", date: "2026-12-24" });
  tap(a, 7); await tick();
  assert.ok(!shown(a), "still waiting for build.json");
  a.answer(); await tick();
  tap(a, 7); await tick();
  assert.ok(shown(a) && owned(a), "a test build opens it with 7 taps once build.json is read");

  // build.json missing (only the test rigs): the taps work once the read has failed (test46 relies on this)
  a = await boot(null); a.answer(); await tick();
  tap(a, 7); await tick();
  assert.ok(shown(a), "a failed read counts as a test build");

  // the source: the gate waits for the read, and the read always ends it
  const app = read("app/www/app.js");
  assert.ok(app.includes("if ((playBuild || !buildRead) && !owner) return;"), "tap gate");
  assert.ok(/fetch\("build\.json"\)[^\n]*\.finally\(\(\) => \{ buildRead = true; \}\);/.test(app), "buildRead set when the read ends");

  // the exported widget tank picker only works for Siphon's own widgets
  const cfg = read("app/android/app/src/main/java/io/github/stephenevans0906/fishroom/WidgetConfigActivity.java");
  assert.ok(/if \(info == null \|\| info\.provider == null \|\| !getPackageName\(\)\.equals\(info\.provider\.getPackageName\(\)\)\) \{ finish\(\); return; \}/.test(cfg), "widget id checked");
  assert.ok(cfg.indexOf("getPackageName().equals(info.provider") < cfg.indexOf("build(kind);"), "checked before the picker is built");
  console.log("test860 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
