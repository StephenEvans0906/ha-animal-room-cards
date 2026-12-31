// R11 part K: boots Siphon, Corkbark and Leaflitter in jsdom WITH the shared kit (apps/shared/appkit.js), each with its
// own index.html script list, sample data, and the phone's files in memory. jsdom has no adoptedStyleSheets, so the kit
// takes its fallback path (a <style data-appkit> at the end of each root), which is exactly what an iPhone on iOS 16.0-16.3
// (no constructable stylesheets) runs.  REPO=<checkout> (default /root/w/r11wK).
const fs = require("fs"), path = require("path"), os = require("os"), cp = require("child_process");
const REPO = path.resolve(process.env.REPO || "/root/w/e15w");
const { JSDOM } = require(path.join(REPO, "node_modules/jsdom"));
const read = (p) => fs.readFileSync(path.join(REPO, p), "utf8");
const tick = (ms = 40) => new Promise((r) => setTimeout(r, ms));
const OUT = path.resolve(process.env.WORKDIR || "/tmp/e15work");

function clock(w, now) {
  const RD = w.Date, t0 = RD.now(), fixed = new RD(now).getTime();
  w.Date = class extends RD { constructor(...a) { if (a.length) super(...a); else super(fixed + RD.now() - t0); } static now() { return fixed + RD.now() - t0; } };
}
const ERRS = []; // (E15: every uncaught error and console.error, in order: the crawler reads and empties it)
const { VirtualConsole } = require(path.join(REPO, "node_modules/jsdom"));
function base(html, { width = 412, height = 915, platform = "android" } = {}) {
  const vc = new VirtualConsole();
  vc.on("jsdomError", (e) => { const m = String((e && e.detail && e.detail.stack) || (e && e.message) || e); if (!/Not implemented|Could not parse CSS|getContext/.test(m)) ERRS.push("uncaught: " + m.split("\n").slice(0, 3).join(" | ")); });
  vc.on("error", (...a) => ERRS.push("console.error: " + a.map((x) => (x && x.stack) || String(x)).join(" ").slice(0, 300)));
  const dom = new JSDOM(html.replace(/<script src="[^"]+"><\/script>/g, ""), { runScripts: "outside-only", url: "https://localhost/", pretendToBeVisual: true, virtualConsole: vc });
  const w = dom.window;
  w.fetch = async () => { throw new Error("offline"); };
  w.Element.prototype.scrollIntoView = () => {}; w.scrollTo = () => {}; w.HTMLElement.prototype.scrollTo = () => {};
  Object.defineProperty(w, "innerWidth", { value: width, configurable: true }); Object.defineProperty(w, "innerHeight", { value: height, configurable: true });
  Object.defineProperty(w, "crypto", { value: require("crypto").webcrypto, configurable: true }); w.TextEncoder = TextEncoder;
  // (E15: width / height / orientation queries answer for the size asked for, so the JS side of the iPad layouts runs)
  const mq1 = (q) => q.split(/\s+and\s+/i).every((p) => { let m; p = p.trim().replace(/^only\s+screen\s*|^screen\s*/i, "") || "all"; if (p === "all" || p === "screen") return true;
    if ((m = p.match(/\((min|max)-(width|height):\s*([\d.]+)px\)/))) { const v = m[2] === "width" ? width : height; return m[1] === "min" ? v >= +m[3] : v <= +m[3]; }
    if ((m = p.match(/\(orientation:\s*(portrait|landscape)\)/))) return (m[1] === "portrait") === (height >= width);
    if (/prefers-color-scheme:\s*dark/.test(p)) return true; if (/prefers-reduced-motion|hover|pointer: *fine|prefers-contrast|forced-colors/.test(p)) return false; return /\(/.test(p) ? false : true; });
  w.matchMedia = (q) => ({ matches: String(q).split(",").some((x) => mq1(x)), media: q, onchange: null, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {}, dispatchEvent() { return true; } });
  w.HTMLCanvasElement.prototype.getContext = () => null;
  w.__platform = platform;
  return { dom, w };
}
function fsPlug(files) {
  return { async readFile({ path: p }) { if (!(p in files)) throw new Error("File does not exist"); return { data: files[p] }; },
    async writeFile({ path: p, data }) { files[p] = data; return { uri: p }; }, async deleteFile() {}, async readdir() { return { files: [] }; }, async mkdir() {}, async stat() { throw new Error("no"); } };
}
const backsOf = (backs) => ({ addListener(ev, fn) { if (ev === "backButton") backs.push(fn); return { remove() {} }; }, async getLaunchUrl() { return null; }, async minimizeApp() {}, async exitApp() {}, async getInfo() { return { version: "1", build: "1" }; } });

async function siphon(opts = {}) {
  const html = opts.www ? fs.readFileSync(path.join(opts.www, "index.html"), "utf8") : read("app/www/index.html");
  const { dom, w } = base(html, opts);
  const files = { "fishroom/tanks.json": "[]", "fishroom/log.json": "[]", "fishroom/deleted.json": "[]", "fishroom/supplies.json": "[]" };
  clock(w, "2026-12-20T10:00:00");
  w.localStorage.setItem("fishroom/pref.tipsSeen", "1");
  const backs = [];
  w.Capacitor = { isNativePlatform: () => true, getPlatform: () => opts.platform || "android", Plugins: { Filesystem: fsPlug(files), Share: {}, Browser: {},
    SiphonWidget: { async refresh() { return { ok: true }; }, async takeQueue() { return { queue: "[]", open: "" }; }, async putBack() { return { ok: true }; } },
    App: backsOf(backs), CapacitorHttp: { async request() { throw new Error("offline"); } } } };
  w.ARC_DEVICE_DATES = true;
  if (opts.platform === "ios") { w.navigator.__defineGetter__("userAgent", () => "Mozilla/5.0 (iPhone; CPU iPhone OS 26_1 like Mac OS X) AppleWebKit/605.1.15"); if (opts.www && fs.existsSync(path.join(opts.www, "build.json"))) { const b = fs.readFileSync(path.join(opts.www, "build.json"), "utf8"); w.fetch = async (u) => (/build\.json/.test(String(u)) ? { ok: true, json: async () => JSON.parse(b), text: async () => b } : Promise.reject(new Error("offline"))); } }
  const errs = [];
  const scripts = [...html.matchAll(/<script src="([^"]+)"><\/script>/g)].map((m) => m[1]);
  for (const s of scripts) {
    const f = opts.www ? path.join(opts.www, s) : path.join(REPO, /^card\/(appkit|photosync)\.js$/.test(s) ? "apps/shared/" + s.slice(5) : s.startsWith("card/") ? "cards/" + s.slice(5) : "app/www/" + s);
    if (!fs.existsSync(f)) { errs.push("missing " + f); continue; }
    try { w.eval(fs.readFileSync(f, "utf8")); } catch (e) { errs.push(f + ": " + e.message); }
  }
  await tick(300);
  if (w.SiphonPro) w.SiphonPro.active = opts.pro !== false; // (E15: --free crawls Siphon Free)
  const card = () => w.document.querySelector("fish-room-card");
  const send = (service, data) => card()._hass.connection.sendMessagePromise({ type: "call_service", domain: "script", service, service_data: data, return_response: true }).then((r) => r.response);
  if (opts.samples !== false) {
    const { seed } = require(path.join(REPO, "test/app-boot.js"));
    await seed({ send, tick });
    card()._render && card()._render(); await tick(150);
  }
  return { app: "siphon", w, dom, files, errs, backs, roots: () => [w.document, card() && card().shadowRoot].filter(Boolean), card };
}

let leafWww = null;
function buildLeaf() {
  if (leafWww) return leafWww;
  leafWww = path.join(OUT, "work-" + require("crypto").createHash("md5").update(REPO).digest("hex").slice(0, 8), "leaf-www");
  fs.rmSync(leafWww, { recursive: true, force: true }); fs.mkdirSync(leafWww, { recursive: true });
  const r = cp.spawnSync(process.execPath, [path.join(REPO, "apps/isopod/scripts/build.js")], { cwd: REPO, encoding: "utf8", env: { ...process.env, ISO_WWW: leafWww, ISO_RELEASE: "" } });
  if (r.status !== 0) throw new Error("Leaflitter build failed: " + r.stderr);
  return leafWww;
}
async function leaflitter(opts = {}) {
  const www = opts.www || buildLeaf();
  const html = fs.readFileSync(path.join(www, "index.html"), "utf8");
  const { dom, w } = base(html, opts);
  clock(w, "2026-12-24T10:00:00");
  const files = {}, backs = [];
  w.Capacitor = { isNativePlatform: () => true, getPlatform: () => opts.platform || "android", Plugins: { Filesystem: fsPlug(files), Share: { async share() { return {}; } },
    IsoWidget: { async update() { return { ok: true }; } },
    LocalNotifications: { async checkPermissions() { return { display: "granted" }; }, async requestPermissions() { return { display: "granted" }; }, async cancel() {}, async schedule() { return {}; } },
    App: backsOf(backs) } };
  w.ARC_DEVICE_DATES = true; w.__isoTapGuardMs = 0;
  const errs = [];
  const scripts = [...html.matchAll(/<script src="([^"]+)"><\/script>/g)].map((m) => m[1]);
  for (const s of scripts) { try { w.eval(fs.readFileSync(path.join(www, s), "utf8")); } catch (e) { errs.push(s + ": " + e.message); } }
  if (w.ISO_CONFIG && w.ISO_CONFIG.build && !opts.www) w.ISO_CONFIG.build.test = true;
  for (let i = 0; i < 40 && !w.document.querySelector("isopod-room-card"); i++) await tick(20);
  await tick(150);
  const card = () => w.document.querySelector("isopod-room-card");
  if (opts.samples !== false) {
    const b = card().shadowRoot.querySelector("[data-app=samples]") || w.document.querySelector("[data-app=samples]");
    if (b) { b.click(); await tick(400); } else errs.push("no samples button");
  }
  return { app: "leaflitter", w, dom, files, errs, backs, roots: () => [w.document, card() && card().shadowRoot].filter(Boolean), card };
}

async function corkbark(opts = {}) {
  const WWW = opts.www || path.join(REPO, "apps/reptile/www");
  if (!opts.www && !fs.existsSync(path.join(WWW, "appkit.js")) || fs.readFileSync(path.join(WWW, "appkit.js"), "utf8") !== read("apps/shared/appkit.js"))
    cp.execFileSync(process.execPath, [path.join(REPO, "apps/reptile/scripts/configure.js")], { stdio: "ignore", cwd: REPO });
  const html = fs.readFileSync(path.join(WWW, "index.html"), "utf8");
  const { dom, w } = base(html, opts);
  let t = Date.parse("2026-12-24T15:00:00");
  w.__now = () => t; w.__noDownload = true; w.__reptileManualStart = true;
  const backs = [];
  if (opts.platform === "ios") { w.Capacitor = { isNativePlatform: () => true, getPlatform: () => "ios", Plugins: { App: backsOf(backs), LocalNotifications: { async requestPermissions() { return { display: "denied" }; }, async checkPermissions() { return { display: "denied" }; }, async schedule() {}, async cancel() {} } } };
    const bj = path.join(WWW, "build.json"); if (fs.existsSync(bj)) { const b = fs.readFileSync(bj, "utf8"); w.fetch = async (u) => (/build\.json/.test(String(u)) ? { ok: true, json: async () => JSON.parse(b), text: async () => b } : { ok: false }); } }
  const errs = [];
  for (const f of (html.match(/<script src="([^"]+)"/g) || []).map((x) => x.slice(13, -1))) { try { w.eval(fs.readFileSync(path.join(WWW, f), "utf8")); } catch (e) { errs.push(f + ": " + e.message); } }
  await w.__reptileStart(); await tick(100);
  if (opts.samples !== false) { const b = w.document.querySelector("[data-act=samples]"); if (b) { b.click(); await tick(300); } else errs.push("no samples button"); }
  return { app: "corkbark", w, dom, errs, backs, roots: () => [w.document], card: () => null };
}
const BOOT = { siphon, corkbark, leaflitter };
module.exports = { BOOT, REPO, tick, read, OUT, ERRS };
