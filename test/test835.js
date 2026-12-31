// iPhone 1.0.1: the iPhone's web files carry no Home Assistant sign-in or sync code (App Review 2.3.1, dormant code).
// app/ios/scripts/strip-ha.js (run by web.sh after `cap sync ios`) is run on a copy of app/www plus the card, then that copy
// boots as an iPhone with exactly the scripts its index.html lists. Android keeps everything. Also: version 1.0.1.
const assert = require("assert");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { JSDOM } = require("jsdom");
const Strip = require("../app/ios/scripts/strip-ha.js");
const Sync = require("../app/www/sync.js");
const ROOT = path.join(__dirname, "..");
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");
const J = JSON.stringify;
const tick = (ms = 40) => new Promise((r) => setTimeout(r, ms));
const CARD = ["shared.js", "share-card.js", "calculators.js", "journal.js", "applayout.js", "phototimeline.js", "animal-room-cards.js"];

function bundle() {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), "siphon-ios-"));
  fs.cpSync(path.join(ROOT, "app/www"), d, { recursive: true });
  fs.rmSync(path.join(d, "card"), { recursive: true, force: true });
  fs.mkdirSync(path.join(d, "card"));
  for (const f of CARD) fs.copyFileSync(path.join(ROOT, "cards", f), path.join(d, "card", f));
  fs.copyFileSync(path.join(ROOT, "apps/shared/appkit.js"), path.join(d, "card", "appkit.js")); // (as app/scripts/copy-card.js)
  fs.copyFileSync(path.join(ROOT, "apps/shared/photosync.js"), path.join(d, "card", "photosync.js")); // (as app/scripts/copy-card.js; strip-ha.js takes it out)
  return d;
}

async function boot(dir, { platform = "ios", files = {}, build } = {}) {
  for (const k of ["tanks", "log", "deleted", "supplies"]) if (!files[`fishroom/${k}.json`]) files[`fishroom/${k}.json`] = "[]";
  const html = fs.readFileSync(path.join(dir, "index.html"), "utf8");
  const scripts = [...html.matchAll(/<script src="([^"]+)"><\/script>/g)].map((m) => m[1]);
  const dom = new JSDOM(html.replace(/<script src="[^"]+"><\/script>/g, ""), { runScripts: "outside-only", url: "https://localhost/", pretendToBeVisual: true });
  const w = dom.window; w.Element.prototype.scrollIntoView = () => {}; w.scrollTo = () => {};
  w.localStorage.setItem("fishroom/pref.tipsSeen", "1");
  const errors = [], reads = [];
  w.addEventListener("error", (e) => errors.push(String((e.error && e.error.stack) || e.message)));
  w.addEventListener("unhandledrejection", (e) => errors.push(String((e.reason && e.reason.stack) || e.reason)));
  w.fetch = async (u) => { if (String(u) === "build.json") return { json: async () => build || { number: 5011, commit: "abcdef1", date: "2026-12-24", store: platform === "ios" ? "ios" : undefined, proForAll: false } }; throw new Error("offline"); };
  Object.defineProperty(w, "crypto", { value: require("crypto").webcrypto, configurable: true }); w.TextEncoder = TextEncoder; w.Uint8Array = Uint8Array;
  const got = { http: 0, on: {} };
  w.Capacitor = { isNativePlatform: () => true, getPlatform: () => platform, Plugins: {
    Filesystem: { async readFile({ path: p }) { reads.push(p); if (!(p in files)) throw new Error("File does not exist"); return { data: files[p] }; }, async writeFile({ path: p, data }) { files[p] = data; return { uri: p }; }, async deleteFile({ path: p }) { delete files[p]; } },
    Share: { async share() {} }, Browser: { async open() {}, async close() {} }, CapacitorHttp: { async request() { got.http++; throw new Error("offline"); } },
    App: { addListener(ev, fn) { got.on[ev] = fn; return { remove() {} }; }, async toggleEdgeGestureHandler() {} },
    LocalNotifications: { async checkPermissions() { return { display: "granted" }; }, async requestPermissions() { return { display: "granted" }; }, async cancel() {} },
    SiphonReminders: { async set() { return { ok: true, next: 0 }; }, async status() { return { ok: true, enabled: true, next: 0 }; }, async openSettings() {}, addListener() {} },
    SiphonWidget: { async refresh() {}, async takeQueue() { return { queue: "[]", open: "" }; }, async putBack() {}, addListener() {} },
    SiphonPhotos: { async save() { return {}; } },
    SiphonReview: { async installedAt() { return { firstInstall: 1, listing: false }; }, async requestReview() {} },
  } };
  const origError = console.error; console.error = (...a) => { errors.push(a.map(String).join(" ")); };
  try {
    for (const s of scripts) w.eval(fs.readFileSync(path.join(dir, s), "utf8"));
    await tick(300);
  } finally { console.error = origError; }
  const $ = (id) => w.document.getElementById(id);
  return { w, $, got, files, errors, reads, scripts, hidden: (id) => !$(id) || $(id).classList.contains("hidden") };
}

(async () => {
  const dir = bundle();
  try {
    // 1. the copy as it comes from app/www has the code; the check finds it (so a pass below means something)
    assert.ok(Strip.check(dir).length >= 3, "the check sees haauth.js, sync.js and the sign-in card");
    Strip.strip(dir);
    for (const f of ["haauth.js", "sync.js"]) assert.ok(!fs.existsSync(path.join(dir, f)), `${f} is gone`);
    assert.deepStrictEqual(Strip.check(dir), [], "nothing banned is left");
    const html = fs.readFileSync(path.join(dir, "index.html"), "utf8");
    assert.ok(!/haauth\.js|sync\.js/.test(html), "no script tag for them");
    assert.ok(!/Home Assistant/.test(html.slice(html.indexOf('id="hacard"'), html.indexOf("</section>", html.indexOf('id="hacard"')))), "the hidden card has no Home Assistant words");
    for (const s of ["localhass.js", "store.js", "fishlogic.js", "app.js", "ios.js"]) assert.ok(html.includes(`<script src="${s}"></script>`), `${s} stays`);
    Strip.strip(dir); assert.deepStrictEqual(Strip.check(dir), [], "running it twice is fine");
    // app/www itself is untouched
    assert.ok(fs.existsSync(path.join(ROOT, "app/www/haauth.js")) && read("app/www/index.html").includes('<script src="sync.js"></script>'), "app/www keeps them for Android");

    // 2. app.js's own copy of the safety file names matches sync.js
    const m = read("app/www/app.js").match(/const SyncFiles = window\.FishSync \|\| (\{[^}]+\})/);
    assert.ok(m, "app.js names the files itself");
    const names = Function(`return ${m[1]}`)();
    for (const k of Object.keys(names)) assert.strictEqual(names[k], Sync[k], k);
    assert.deepStrictEqual(Object.keys(names).sort(), ["IMPORT_FILE", "SNAPSHOT_FILE", "STATE_FILE"]);

    // 3. the stripped iPhone app boots with no errors and no Home Assistant anywhere
    const undo = J({ at: Date.UTC(2026, 11, 23), phone: { tanks: [], log: [], supplies: [], deleted: [] }, why: "import" });
    const h = await boot(dir, { files: { "fishroom/owner.json": J({ unlocked: true }), [`fishroom/${Sync.IMPORT_FILE}`]: undo } });
    assert.ok(!h.scripts.some((s) => /haauth|sync\.js/.test(s)));
    assert.deepStrictEqual(h.errors, [], "boots cleanly");
    assert.ok(h.w.SiphonIOS && !h.w.HAAuth && !h.w.FishSync, "iPhone, without the modules");
    assert.ok(/5011/.test(h.$("build").textContent) && h.$("morehome"), `the app is on screen: ${h.$("build").textContent}`);
    assert.ok(h.hidden("hacard") && h.$("hacard").hidden, "no Home Assistant card");
    assert.ok(!h.reads.some((p) => /ha-auth/.test(p)), "the sign-in file is never read");
    for (let i = 0; i < 9; i++) h.$("build").click();
    await tick(80);
    assert.ok(h.hidden("hacard") && h.got.http === 0 && !h.got.on.appUrlOpen, "7 taps, links and GitHub: nothing");
    // Undo Last Import still works without sync.js
    assert.ok(!h.hidden("restore") && /Undo Last Import/.test(h.$("restore").textContent), "Undo Last Import shows from its file");
    assert.deepStrictEqual(h.errors, [], "still no errors");

    // 4. even with the full bundle, an iPhone never reads the Home Assistant sign-in (it used to, outside the sign-in gate)
    const full = bundle();
    try {
      const f = await boot(full);
      assert.ok(f.w.HAAuth && !f.reads.some((p) => /ha-auth/.test(p)), "no ha-auth read on iPhone");
      // Android: unchanged, the sign-in is looked for as before
      const a = await boot(full, { platform: "android", build: { number: 7, commit: "abcdef1", date: "2026-12-24" } });
      assert.ok(!a.w.SiphonIOS && a.w.HAAuth && a.w.FishSync, "Android loads both");
      assert.ok(a.reads.some((p) => /ha-auth\.json/.test(p)), "Android reads its sign-in file");
      for (let i = 0; i < 7; i++) a.$("build").click();
      await tick(80);
      assert.ok(!a.hidden("hacard"), "Stephen's test build still has his link");
    } finally { fs.rmSync(full, { recursive: true, force: true }); }
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }

  // 5. the build runs the strip after cap sync, on the iPhone only
  const web = read("app/ios/scripts/web.sh");
  assert.ok(web.indexOf("strip-ha.js") > web.indexOf("npx cap sync ios"), "web.sh strips after cap sync");
  assert.ok(!/strip-ha/.test(read("app/package.json")) && !/strip-ha/.test(read("app/scripts/copy-card.js")), "nothing on the Android side runs it");

  // 6. version 1.0.5 (1.0.4 is live; 1.0.2 was R11 finding 9; 1.0.3 is the version-only branch siphon-ios-1.0.3) (build numbers stay automatic)
  const pbx = read("app/ios/App/App.xcodeproj/project.pbxproj");
  const vers = [...pbx.matchAll(/MARKETING_VERSION = ([^;]+);/g)].map((x) => x[1]);
  assert.ok(vers.length >= 2 && vers.every((v) => v === "1.0.5"), `MARKETING_VERSION ${vers}`);
  assert.ok(read("app/ios/scripts/project.rb").includes('"MARKETING_VERSION" => "1.0.5"'), "project.rb writes the same");
  for (const p of ["app/ios/App/App/Info.plist", "app/ios/App/Widgets/Info.plist"]) assert.ok(read(p).includes("<string>$(MARKETING_VERSION)</string>"), p);
  assert.ok(fs.existsSync(path.join(ROOT, "store/ios/release-1.0.5.md")), "the release notes are written");
  console.log("ok test835");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
