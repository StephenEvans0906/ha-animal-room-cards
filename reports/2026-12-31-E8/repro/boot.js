// E7 (copied from R11 part K, with a viewport: matchMedia follows innerWidth / innerHeight and fires "change"; resize()).
// R11 part K: boots Siphon, Corkbark and Leaflitter in jsdom WITH the shared kit (apps/shared/appkit.js), each with its
// own index.html script list, sample data, and the phone's files in memory. jsdom has no adoptedStyleSheets, so the kit
// takes its fallback path (a <style data-appkit> at the end of each root), which is exactly what an iPhone on iOS 16.0-16.3
// (no constructable stylesheets) runs.  REPO=<checkout> (default /root/w/r11wK).
const fs = require("fs"), path = require("path"), os = require("os"), cp = require("child_process");
const REPO = path.resolve(process.env.REPO || "/root/w/e8w");
const { JSDOM } = require(path.join(REPO, "node_modules/jsdom"));
const read = (p) => fs.readFileSync(path.join(REPO, p), "utf8");
const tick = (ms = 40) => new Promise((r) => setTimeout(r, ms));
const OUT = path.resolve(__dirname, "..");

function clock(w, now) {
  const RD = w.Date, t0 = RD.now(), fixed = new RD(now).getTime(); let shift = 0;
  w.Date = class extends RD { constructor(...a) { if (a.length) super(...a); else super(fixed + shift + RD.now() - t0); } static now() { return fixed + shift + RD.now() - t0; } };
  w.__advance = (ms) => { shift += ms; }; // (E8: a day goes by)
}
function base(html, opts = {}) {
  const { width = 412, height = 915, platform = "android" } = opts;
  const dom = new JSDOM(html.replace(/<script src="[^"]+"><\/script>/g, ""), { runScripts: "outside-only", url: "https://localhost/", pretendToBeVisual: true });
  const w = dom.window;
  w.fetch = async () => { throw new Error("offline"); }; w.open = () => null; // (no outside pages)
  w.Element.prototype.scrollIntoView = () => {}; w.scrollTo = () => {}; w.HTMLElement.prototype.scrollTo = () => {};
  Object.defineProperty(w, "innerWidth", { value: width, configurable: true }); Object.defineProperty(w, "innerHeight", { value: height, configurable: true });
  if (opts.ua) Object.defineProperty(w.navigator, "userAgent", { get: () => opts.ua, configurable: true });
  if (opts.touch != null) Object.defineProperty(w.navigator, "maxTouchPoints", { get: () => opts.touch, configurable: true });
  if (opts.vv) { const vv = new w.EventTarget(); vv.width = width; vv.height = height; vv.offsetTop = 0; vv.offsetLeft = 0; vv.scale = 1; w.visualViewport = vv; }
  Object.defineProperty(w, "crypto", { value: require("crypto").webcrypto, configurable: true }); w.TextEncoder = TextEncoder;
  const { mediaOk } = require("./cascade");
  const mqs = [];
  w.__vp = { w: width, h: height, scheme: opts.scheme || "dark", motion: opts.motion || "no-preference" };
  w.matchMedia = (q) => { const m = { media: q, ls: [], get matches() { return mediaOk([q], w.__vp); }, addListener(f) { this.ls.push(f); }, removeListener(f) { this.ls = this.ls.filter((x) => x !== f); }, addEventListener(t, f) { this.ls.push(f); }, removeEventListener(t, f) { this.ls = this.ls.filter((x) => x !== f); } }; m.was = m.matches; mqs.push(m); return m; };
  w.__resize = (nw, nh) => { w.__vp = { ...w.__vp, w: nw, h: nh }; Object.defineProperty(w, "innerWidth", { value: nw, configurable: true }); Object.defineProperty(w, "innerHeight", { value: nh, configurable: true }); for (const m of mqs) { const now = m.matches; if (now !== m.was) { m.was = now; for (const f of m.ls.slice()) try { f({ matches: now, media: m.media }); } catch (e) { (w.__errs = w.__errs || []).push(e.message); } } } w.dispatchEvent(new w.Event("resize")); };
  w.HTMLCanvasElement.prototype.getContext = () => null;
  // E8: jsdom has no inert IDL: in a browser el.inert = true sets the inert attribute, so make it so here
  if (!("inert" in w.HTMLElement.prototype)) Object.defineProperty(w.HTMLElement.prototype, "inert", { configurable: true, get() { return this.hasAttribute("inert"); }, set(v) { if (v) this.setAttribute("inert", ""); else this.removeAttribute("inert"); } });
  // E8: jsdom has no layout, so getClientRects() is always empty and the kit's popup focus help (appkit.js shown()) would see
  // nothing. A connected element with no display:none / hidden on it or an ancestor (jsdom's own style, through shadow hosts)
  // gets one 1x1 box; elementFromPoint answers null (no layout).
  // (display and visibility come from the CSS cascade, cascade.js, rebuilt after any change to the page: jsdom's own
  // getComputedStyle gets specificity wrong, so a sheet hidden by .hidden could look shown to the kit)
  const gcs = w.getComputedStyle.bind(w); let casc = null, dirty = true;
  const cs = () => { if (dirty || !casc) { dirty = false; casc = require("./csfor").cascadeFor({ w }); } return casc; };
  w.__markDirty = () => { dirty = true; };
  const mo = new w.MutationObserver(() => { dirty = true; }); const watchAll = () => { try { mo.observe(w.document, { subtree: true, childList: true, attributes: true }); } catch (x) {} };
  w.addEventListener("DOMContentLoaded", watchAll); setTimeout(watchAll, 0); watchAll();
  const origAttach = w.Element.prototype.attachShadow; w.Element.prototype.attachShadow = function (o) { const r = origAttach.call(this, o); try { mo.observe(r, { subtree: true, childList: true, attributes: true }); } catch (x) {} return r; };
  const shownC = (e) => { if (!w.APPKIT) { for (let x = e; x; x = x.parentElement || (x.getRootNode() && x.getRootNode().host)) { if (x.nodeType === 1 && (x.hasAttribute("hidden") || gcs(x).display === "none")) return false; } return true; } try { return cs().shown(e); } catch (x) { return true; } };
  w.Element.prototype.getClientRects = function () { if (!this.isConnected || !shownC(this)) return []; return [{ x: 0, y: 0, width: 1, height: 1, top: 0, left: 0, right: 1, bottom: 1 }]; };
  w.getComputedStyle = (e, pe) => { const real = gcs(e, pe); if (pe || !w.APPKIT) return real; return new Proxy(real, { get(t, k) { if (k === "display") { let c; try { c = cs(); } catch (x) { return t.display; } return c.shown(e) ? (c.display(e) || t.display) : "none"; } if (k === "visibility") { try { return cs().value(e, "visibility") || t.visibility; } catch (x) { return t.visibility; } } const v = t[k]; return typeof v === "function" ? v.bind(t) : v; } }); };
  w.document.elementFromPoint = () => null; if (w.ShadowRoot) w.ShadowRoot.prototype.elementFromPoint = () => null;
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
    const f = opts.www ? path.join(opts.www, s) : path.join(REPO, s === "card/appkit.js" ? "apps/shared/appkit.js" : s === "card/photosync.js" ? "apps/shared/photosync.js" : s.startsWith("card/") ? "cards/" + s.slice(5) : "app/www/" + s);
    if (!fs.existsSync(f)) { errs.push("missing " + f); continue; }
    try { w.eval(fs.readFileSync(f, "utf8")); } catch (e) { errs.push(f + ": " + e.message); }
  }
  await tick(300);
  if (w.SiphonPro) w.SiphonPro.active = true;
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
  leafWww = path.join(OUT, "work", "leaf-www-" + require("crypto").createHash("md5").update(REPO).digest("hex").slice(0, 8)); // (one per checkout)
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
  w.__now = () => t; w.__noDownload = true; w.__reptileManualStart = true; w.__advance = (ms) => { t += ms; }; // (E8: a day goes by)
  const backs = [];
  // E8: Android too (as the Play build): the App plugin carries Back, so a Back press can be tested
  if (opts.platform !== "ios" && !opts.noCap) w.Capacitor = { isNativePlatform: () => true, getPlatform: () => "android", Plugins: { App: backsOf(backs), LocalNotifications: { async requestPermissions() { return { display: "denied" }; }, async checkPermissions() { return { display: "denied" }; }, async schedule() {}, async cancel() {} } } };
  if (opts.platform === "ios") { w.Capacitor = { isNativePlatform: () => true, getPlatform: () => "ios", Plugins: { App: backsOf(backs), LocalNotifications: { async requestPermissions() { return { display: "denied" }; }, async checkPermissions() { return { display: "denied" }; }, async schedule() {}, async cancel() {} } } };
    const bj = path.join(WWW, "build.json"); if (fs.existsSync(bj)) { const b = fs.readFileSync(bj, "utf8"); w.fetch = async (u) => (/build\.json/.test(String(u)) ? { ok: true, json: async () => JSON.parse(b), text: async () => b } : { ok: false }); } }
  const errs = [];
  for (const f of (html.match(/<script src="([^"]+)"/g) || []).map((x) => x.slice(13, -1))) { try { w.eval(fs.readFileSync(path.join(WWW, f), "utf8")); } catch (e) { errs.push(f + ": " + e.message); } }
  await w.__reptileStart(); await tick(100);
  if (opts.samples !== false) { const b = w.document.querySelector("[data-act=samples]"); if (b) { b.click(); await tick(300); } else errs.push("no samples button"); }
  return { app: "corkbark", w, dom, errs, backs, roots: () => [w.document], card: () => null };
}
const BOOT = { siphon, corkbark, leaflitter };
module.exports = { BOOT, REPO, tick, read, OUT };
