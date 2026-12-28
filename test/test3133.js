// Siphon (app/www): store updates and What's New in the real app (jsdom). A Play build older than `latest` shows the
// banner once and Update opens Google Play; dismissed stays dismissed; below `min`: a backup, then Update Required with
// Export My Data (a backup file); offline / bad JSON never block; a test build (GitHub) is never checked and keeps its
// own update check; a fresh install sees no What's New, an upgrade sees it once; More → What's New lists the notes;
// iPhone uses the App Store page.
const assert = require("assert");
const fs = require("fs"), path = require("path");
const { JSDOM } = require("jsdom");
const read = (p) => fs.readFileSync(path.join(__dirname, "..", p), "utf8");
const tick = (ms = 40) => new Promise((r) => setTimeout(r, ms));
const J = JSON.stringify;
const rec = (s, d) => ({ uid: `u-${d.id}`, summary: s, status: "needs_action", description: J(d) });
const tankFiles = () => ({
  "fishroom/tanks.json": J([rec("Tank 1", { id: "t0", name: "Tank 1", group: "Fish", wcDays: 7, livestock: [], updated: 1, v: 1 })]),
  "fishroom/log.json": J([rec("2026-12-01 · Tank 1 · Water Change", { id: "l0", tankId: "t0", type: "wc", pct: 30, date: "2026-12-01", sortKey: 0, updated: 1, v: 1 })]),
  "fishroom/supplies.json": "[]", "fishroom/deleted.json": "[]",
});
const VERS = (play, ios) => ({ siphon: { play, ios: ios || { latest: "1.0", min: "1.0", id: "6851736963" }, reason: "" } });
const SCRIPTS = ["cards/shared.js", "cards/applayout.js", "cards/animal-room-cards.js", "app/www/store.js", "app/www/fishlogic.js", "app/www/localhass.js", "app/www/haauth.js", "app/www/sync.js", "app/www/billing.js", "app/www/drivebackup.js", "app/www/appupdate.js", "app/www/app.js"];

async function app(o = {}) {
  const files = o.files || tankFiles();
  const dom = new JSDOM(read("app/www/index.html").replace(/<script src="[^"]+"><\/script>/g, ""), { runScripts: "outside-only", url: "https://localhost/" });
  const w = dom.window;
  const build = o.build || { number: 9, commit: "abcdef1", date: "2026-12-27", store: "play", proForAll: false };
  w.fetch = async (u) => {
    if (String(u) === "build.json") return { json: async () => build };
    if (String(u) === "whatsnew.json") return { json: async () => JSON.parse(read("app/www/whatsnew.json")) };
    throw new Error("x");
  };
  w.Element.prototype.scrollIntoView = () => {}; w.scrollTo = () => {};
  w.localStorage.setItem("fishroom/pref.tipsSeen", "1");
  for (const [k, v] of Object.entries(o.ls || {})) w.localStorage.setItem(k, v);
  const opened = [], http = [], saved = [], listeners = {};
  w.Capacitor = {
    isNativePlatform: () => true,
    getPlatform: () => (o.ios ? "ios" : "android"),
    Plugins: {
      Filesystem: { async readFile({ path: p }) { if (!(p in files)) throw new Error("File does not exist"); return { data: files[p] }; }, async writeFile({ path: p, data }) { files[p] = data; return { uri: `file:///${p}` }; }, async stat({ path: p }) { if (!(p in files)) throw new Error("no"); return {}; } },
      Share: {}, Browser: { async open({ url }) { opened.push(url); }, async close() {} },
      App: { addListener(ev, fn) { (listeners[ev] = listeners[ev] || []).push(fn); }, async getLaunchUrl() {}, async minimizeApp() {}, async exitApp() {}, async getInfo() { return { id: "app.siphon.tanks", version: o.version || "1.0.9", build: "9" }; } },
      CapacitorHttp: { async request(r) { http.push(r.url); if (o.http) return o.http(r); return { status: 200, data: J(o.versions || VERS({ latest: "1.0.9", min: "1.0.0" })) }; } },
    },
  };
  w.ARC_DEVICE_DATES = true;
  for (const f of o.ios ? ["app/www/ios.js", ...SCRIPTS] : SCRIPTS) w.eval(read(f));
  w.ARC.saveFile = async ({ name, text }) => { saved.push({ name, text }); return `Shared ${name}`; };
  const toasts = [];
  const tt = w.document.getElementById("toasttext");
  new w.MutationObserver(() => { if (tt.textContent) toasts.push(tt.textContent); }).observe(tt, { childList: true, characterData: true, subtree: true });
  for (let i = 0; i < 30 && !(w.SiphonUpdate && (w.SiphonUpdate.state.store || w.SiphonUpdate.state.version)); i++) await tick(50);
  await tick(300);
  const $ = (s) => w.document.querySelector(s);
  const fire = async (ev) => { for (const fn of listeners[ev] || []) fn({}); await tick(200); };
  return { w, $, files, opened, http, saved, toasts, fire, listeners };
}

(async () => {
  // a Play build older than the store: the banner, once
  let a = await app({ versions: VERS({ latest: "1.0.10", min: "1.0.0" }) });
  const ban = a.$("#au_banner");
  assert.ok(ban && /Siphon 1\.0\.10 Is Available/.test(ban.textContent), "Siphon 1.0.10 Is Available");
  assert.deepStrictEqual(a.http, ["https://stephenevans0906.github.io/ha-animal-room-cards/app-versions.json"], "the version file, by native HTTP");
  ban.querySelector('[data-au="update"]').click(); await tick();
  assert.deepStrictEqual(a.opened, ["https://play.google.com/store/apps/details?id=app.siphon.tanks"], "Update opens Siphon on Google Play");
  assert.ok(a.toasts.includes("Opening Google Play…"));
  ban.querySelector('[data-au="later"]').click(); await tick();
  assert.ok(!a.$("#au_banner"), "✕ closes it");
  const ls = { "siphon/update.dismissed": a.w.localStorage.getItem("siphon/update.dismissed"), "siphon/update.seenVersion": "1.0.9" };
  assert.strictEqual(ls["siphon/update.dismissed"], "1.0.10");
  a = await app({ versions: VERS({ latest: "1.0.10", min: "1.0.0" }), ls });
  assert.ok(!a.$("#au_banner"), "dismissed stays dismissed on the next open");

  // below min: a backup first, then Update Required with Export My Data
  a = await app({ version: "1.0.4", versions: VERS({ latest: "1.0.10", min: "1.0.5" }), ls: { "siphon/update.seenVersion": "1.0.4" } });
  for (let i = 0; i < 20 && !a.$("#au_block"); i++) await tick(100);
  const blk = a.$("#au_block");
  assert.ok(blk, "below the minimum: Update Required");
  // (the weekly one ran at the start; a fresh copy is made before blocking all the same, so the first became the older one)
  assert.ok(a.files["fishroom/auto-backup.json"] && a.files["fishroom/auto-backup.prev.json"], "a backup was written just before Update Required");
  assert.ok(!a.$("#au_banner") && !a.$("#au_card"), "nothing else over it");
  blk.querySelector('[data-au="export"]').click(); await tick(200);
  assert.strictEqual(a.saved.length, 1, "Export My Data makes a backup file");
  assert.ok(/^siphon-backup-\d{4}-\d\d-\d\d\.json$/.test(a.saved[0].name));
  const doc = JSON.parse(a.saved[0].text);
  assert.strictEqual(doc.lists.tanks.length, 1, "with the phone's tanks in it");
  assert.ok(a.toasts.some((t) => /✅ Exported siphon-backup/.test(t)), "and a toast says so");
  blk.querySelector('[data-au="update"]').click(); await tick();
  assert.ok(a.opened.includes("https://play.google.com/store/apps/details?id=app.siphon.tanks"));

  // offline, bad JSON: the app just opens
  for (const http of [async () => { throw new Error("offline"); }, async () => ({ status: 200, data: "{oops" }), async () => ({ status: 404, data: "" })]) {
    a = await app({ version: "0.0.1", http });
    assert.ok(!a.$("#au_block") && !a.$("#au_banner"), "offline / bad file: never blocked");
    assert.ok(!a.$("#cardview").classList.contains("hidden"), "the tanks show");
  }

  // a test build from GitHub: never checked here, never blocked (its own GitHub check stays)
  a = await app({ version: "0.0.1", build: { number: 12, commit: "abcdef1", date: "2026-12-27" }, versions: VERS({ latest: "9.0", min: "9.0" }) });
  assert.ok(!a.$("#au_block") && !a.$("#au_banner") && !a.$("#au_card"), "a sideloaded test build is never blocked");
  assert.ok(!a.http.includes("https://stephenevans0906.github.io/ha-animal-room-cards/app-versions.json"), "and doesn't read the version file");
  assert.ok(/async function checkUpdate\(\)/.test(read("app/www/app.js")) && /if \(playBuild \|\| !native/.test(read("app/www/app.js")), "checkUpdate (GitHub test builds) is unchanged");

  // What's New: a fresh install sees none; an upgrade sees it once
  a = await app({ files: {} , versions: VERS({ latest: "1.0.9", min: "1.0.0" }) });
  assert.ok(!a.$("#au_card"), "a fresh install: no What's New");
  assert.strictEqual(a.w.localStorage.getItem("siphon/update.seenVersion"), "1.0.9", "its version is stored silently");
  a = await app({ ls: { "siphon/update.seenVersion": "1.0.8" } });
  const card = a.$("#au_card");
  assert.ok(card, "1.0.8 → 1.0.9: What's New");
  assert.strictEqual(card.querySelector("h2").textContent, "What's New In 1.0.9");
  assert.ok(/new look/.test(card.textContent) && /Money/.test(card.textContent), "1.0.2's notes: the new look first (R11 finding 9)");
  card.querySelector('[data-au="gotit"]').click(); await tick();
  assert.ok(!a.$("#au_card"));
  a = await app({ ls: { "siphon/update.seenVersion": a.w.localStorage.getItem("siphon/update.seenVersion") } });
  assert.ok(!a.$("#au_card"), "never again for that version");
  // skipped versions: the newest notes (1.0.12 has none of its own, so 1.0.9's)
  a = await app({ version: "1.0.12", ls: { "siphon/update.seenVersion": "1.0.7" } });
  assert.strictEqual(a.$("#au_card") && a.$("#au_card h2").textContent, "What's New In 1.0.12", "1.0.7 → 1.0.12: the newest notes");
  // Back closes the card
  for (const fn of a.listeners.backButton || []) fn(); await tick();
  assert.ok(!a.$("#au_card"), "Back closes What's New");

  // More → What's New
  a = await app({ ls: { "siphon/update.seenVersion": "1.0.9" } });
  const W = a.w;
  {
    W.document.getElementById("nav_more").click(); await tick(150);
    const more = W.document.querySelector('[data-more="whatsnew"]');
    assert.ok(more, "More has What's New");
    assert.ok(/What's New/.test(more.textContent));
    more.click(); await tick(150);
    const list = a.$("#au_list");
    assert.ok(list && /Version 1\.0\.9/.test(list.textContent) && /new look/.test(list.textContent), "it lists the notes");
    list.querySelector('[data-au="close"]').click(); await tick();
    assert.ok(!a.$("#au_list"));
  }

  // iPhone: the App Store page
  a = await app({ ios: true, version: "1.0", versions: VERS({ latest: "1.0.9" }, { latest: "1.0.1", min: "1.0", id: "6851736963" }), ls: { "siphon/update.seenVersion": "1.0" } });
  const ib = a.$("#au_banner");
  assert.ok(ib && /Siphon 1\.0\.1 Is Available/.test(ib.textContent), "iPhone: the App Store version");
  ib.querySelector('[data-au="update"]').click(); await tick();
  assert.ok(a.opened.includes("https://apps.apple.com/app/id6851736963"), "Update opens the App Store");
  console.log("test3133 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
