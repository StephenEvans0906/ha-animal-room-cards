// Runs the Siphon app (app/www, the card straight from cards/) in Chromium with a big fish room on the "phone" and the
// CPU slowed down (CDP CPU throttling, default 4x: about a mid-range Android phone). Used by test/perf/measure.js and
// test790. Not a test itself.
//   const h = await open({ lists, rate: 4 });  h.time(fn) runs fn in the page and returns the ms until the screen settled.
const { chromium } = require("playwright");
const path = require("path"), fs = require("fs"), http = require("http");
const ROOT = path.join(__dirname, "../..");
const WWW = path.join(ROOT, "app", "www");
const NOW = "2026-12-20T10:00:00";
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".json": "application/json", ".css": "text/css" };
function serve(seedText) {
  return new Promise((res) => {
    const srv = http.createServer((q, r) => {
      let p = decodeURIComponent(q.url.split("?")[0]); if (p === "/") p = "/index.html";
      if (p === "/__seed.json") { r.writeHead(200, { "content-type": "application/json" }); return r.end(seedText); }
      if (p === "/build.json") { r.writeHead(200, { "content-type": "application/json" }); return r.end(JSON.stringify({ number: 1, commit: "0000000", date: "2026-12-20" })); }
      const file = p === "/card/appkit.js" ? path.join(ROOT, "apps/shared/appkit.js") : p.startsWith("/card/") ? path.join(ROOT, "cards", path.basename(p)) : path.join(WWW, path.normalize(p));
      fs.readFile(file, (e, d) => { if (e) { r.writeHead(404); return r.end("no"); } r.writeHead(200, { "content-type": TYPES[path.extname(p)] || "text/plain" }); r.end(d); });
    });
    srv.listen(0, "127.0.0.1", () => res(srv));
  });
}
async function open({ lists, rate = 4, width = 412, height = 860, browser: given } = {}) {
  const files = require("./bigroom.js").files(lists);
  const srv = await serve(JSON.stringify(files));
  const browser = given || await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1, hasTouch: true, isMobile: true, timezoneId: "America/Chicago", locale: "en-US" });
  await ctx.addInitScript((NOW) => {
    // the clock: NOW, moving on from page load (performance.now is left alone, it's what is measured with)
    const RD = Date, fixed = new RD(NOW).getTime(), t0 = RD.now();
    window.Date = class extends RD { constructor(...a) { if (a.length) super(...a); else super(fixed + RD.now() - t0); } static now() { return fixed + RD.now() - t0; } };
    try { localStorage.setItem("fishroom/pref.tipsSeen", "1"); } catch (e) {}
    const x = new XMLHttpRequest(); x.open("GET", "/__seed.json", false); x.send(); // the phone's files (fishroom/*.json)
    const files = window.__files = JSON.parse(x.responseText);
    const T = window.__t = { writes: [], shared: [], widget: 0 };
    window.Capacitor = { isNativePlatform: () => true, getPlatform: () => "android", Plugins: {
      Filesystem: { async readFile({ path }) { if (!(path in files)) throw new Error("File does not exist"); return { data: files[path] }; },
        async writeFile({ path, data }) { files[path] = data; T.writes.push([path, data.length, performance.now()]); return { uri: "file:///" + path }; },
        async stat({ path }) { if (!(path in files)) throw new Error("File does not exist"); return { size: files[path].length }; },
        async deleteFile({ path }) { delete files[path]; }, async readdir() { return { files: [] }; }, async getUri({ path }) { return { uri: "file:///" + path }; }, async mkdir() {} },
      Share: { async share(o) { T.shared.push([o.title || o.url || "", performance.now()]); } }, Browser: { async open() {}, async close() {} },
      App: { addListener() { return { remove() {} }; }, async getLaunchUrl() { return undefined; }, async minimizeApp() {}, async exitApp() {} },
      Clipboard: { async write() {} },
      SecureStoragePlugin: { async get() { throw new Error("Item with given key does not exist"); }, async set() { return { value: true }; }, async remove() { return { value: true }; } },
      CapacitorHttp: { async request() { throw new Error("offline"); } },
      SiphonWidget: { async refresh() { T.widget = performance.now(); return { ok: true }; }, async takeQueue() { return { queue: "[]", open: "" }; }, async putBack() { return { ok: true }; } },
      LocalNotifications: { async checkPermissions() { return { display: "granted" }; }, async requestPermissions() { return { display: "granted" }; }, async schedule() {}, async cancel() {}, async getPending() { return { notifications: [] }; } },
      StatusBar: { async setBackgroundColor() {}, async setStyle() {} },
    } };
  }, NOW);
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push("pageerror: " + e.message));
  const cdp = await ctx.newCDPSession(page);
  await cdp.send("Performance.enable");
  if (rate > 1) await cdp.send("Emulation.setCPUThrottlingRate", { rate });
  const base = `http://127.0.0.1:${srv.address().port}/`;
  const h = { browser, ctx, page, cdp, errors, base, rate,
    close: async () => { await ctx.close(); if (!given) await browser.close(); srv.close(); },
    R: (sel) => page.locator("fish-room-card").locator(sel),
    wait: (ms) => page.waitForTimeout(ms),
  };
  // In the page: run `act` (a function body; R = the card's shadow root, C = the card), then wait until `until` is true
  // (checked each frame) and the screen has painted twice. Returns ms from the start of `act`.
  h.time = (act, until = "true", limit = Number(process.env.LIMIT || 60000)) => page.evaluate(async ([act, until, limit]) => {
    const C = document.querySelector("fish-room-card"), R = C && C.shadowRoot;
    const A = new (Object.getPrototypeOf(async function () {}).constructor)("R", "C", act), U = new Function("R", "C", "return (" + until + ")");
    const frame = () => new Promise((r) => requestAnimationFrame(() => r()));
    const t0 = performance.now();
    await A(R, C);
    while (!U(R, C)) { if (performance.now() - t0 > limit) return -1; await frame(); }
    await frame(); await frame();
    return Math.round(performance.now() - t0);
  }, [act, until, limit]);
  h.heap = async () => { const m = await cdp.send("Performance.getMetrics"); const g = (n) => (m.metrics.find((x) => x.name === n) || {}).value || 0; return { usedMB: +(g("JSHeapUsedSize") / 1048576).toFixed(1), totalMB: +(g("JSHeapTotalSize") / 1048576).toFixed(1), nodes: g("Nodes") }; };
  h.launch = async () => { // cold start: navigation to the Tanks screen showing tank cards
    await page.goto(base, { waitUntil: "commit" });
    await page.waitForFunction(() => { const c = document.querySelector("fish-room-card"); return c && c.shadowRoot && c.shadowRoot.querySelector("[data-open]"); }, null, { timeout: 120000, polling: 50 });
    return page.evaluate(() => Math.round(performance.now()));
  };
  return h;
}
module.exports = { open, NOW };
