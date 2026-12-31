// E13: boots Leaflitter (apps/isopod) in jsdom with EVERY script apps/isopod/src/index.html loads, in its order (lib/X mapped back
// to its source the way apps/isopod/scripts/build.js copies it; appconfig.js = window.ISO_CONFIG as build.js writes it for a
// test build), the kit included. A phone that lasts across cold starts (phone.files, phone.ls), write / read hooks
// (phone.onWrite(path, data) may throw: storage full, or the app killed), every plugin listener kept (fire()), errors kept.
// Based on test/iso-boot.js and E5's simboot.js. REPO = the checkout (default /root/w/e13w).
const fs = require("fs"), path = require("path");
const REPO = path.resolve(process.env.REPO || "/root/w/e13w");
const { JSDOM } = require(path.join(REPO, "node_modules/jsdom"));
const tick = (ms = 40) => new Promise((r) => setTimeout(r, ms));
const cache = {};
const read = (p) => cache[p] || (cache[p] = fs.readFileSync(path.join(REPO, p), "utf8"));
const SHARED = { "lib/carejobs.js": "app/www/carejobs.js", "lib/shared.js": "cards/shared.js", "lib/isopodlogic.js": "app/www/isopodlogic.js", "lib/isopod-room-card.js": "cards/isopod-room-card.js", "lib/ownspkit.js": "apps/shared/ownspkit.js", "lib/phototimeline.js": "cards/phototimeline.js", "lib/store.js": "app/www/store.js", "lib/importer.js": "app/www/importer.js", "lib/journal.js": "cards/journal.js", "lib/sitter.js": "app/www/sitter.js", "lib/photokeeper.js": "app/www/photokeeper.js", "lib/appupdate.js": "app/www/appupdate.js", "lib/appkit.js": "apps/shared/appkit.js", "lib/autobackup.js": "apps/shared/autobackup.js", "lib/drivebackup.js": "app/www/drivebackup.js", "lib/cloudui.js": "apps/shared/cloudui.js" };
const ND = global.__realDate || (global.__realDate = global.Date);
const CLOCK = { base: ND.parse("2027-01-04T08:00:00"), at: ND.now() };
const clockNow = () => CLOCK.base + (ND.now() - CLOCK.at);
const setNow = (iso) => { CLOCK.base = typeof iso === "number" ? iso : new ND(iso).getTime(); CLOCK.at = ND.now(); };
async function boot(phone = {}) {
  const files = phone.files || (phone.files = {});
  const ls = phone.ls || (phone.ls = {});
  const html = read("apps/isopod/src/index.html");
  const srcs = [...html.matchAll(/<script src="([^"]+)"><\/script>/g)].map((m) => m[1]);
  const dom = new JSDOM(html.replace(/<script src="[^"]+"><\/script>/g, ""), { runScripts: "outside-only", url: "https://localhost/", pretendToBeVisual: true, storageQuota: phone.quota || 5000000 });
  const w = dom.window;
  w.fetch = phone.fetch || (async (u) => { if (/whatsnew\.json/.test(String(u))) return { ok: true, json: async () => JSON.parse(read("apps/isopod/src/whatsnew.json")) }; throw new Error("offline"); });
  w.Element.prototype.scrollIntoView = () => {}; w.scrollTo = () => {}; w.scrollBy = () => {};
  w.TextDecoder = TextDecoder; w.TextEncoder = TextEncoder;
  const RD = w.Date; w.Date = class extends RD { constructor(...a) { if (a.length) super(...a); else super(clockNow()); } static now() { return clockNow(); } };
  try { const p0 = clockNow(); Object.defineProperty(w.performance, "now", { value: () => clockNow() - p0 + 1000, configurable: true }); } catch (e) {}
  for (const [k, v] of Object.entries(ls)) w.localStorage.setItem(k, v);
  const errors = phone.errors = [];
  w.addEventListener("error", (e) => errors.push(`error: ${String(e.message || e.error)}`));
  w.addEventListener("unhandledrejection", (e) => errors.push(`unhandled: ${String((e.reason && e.reason.stack) || e.reason).slice(0, 300)}`));
  w.console.error = (...a) => errors.push(`console.error: ${a.map(String).join(" ").slice(0, 300)}`);
  w.console.warn = () => {}; w.console.log = () => {};
  const L = {}, left = { n: 0 }, shared = [], widget = [], opened = [], pending = new Map();
  const listen = (pl) => (ev, fn) => { const k = pl + ":" + ev; (L[k] = L[k] || []).push(fn); if (phone.retained && phone.retained[k]) { const v = phone.retained[k]; delete phone.retained[k]; try { fn(v); } catch (e) { errors.push(`retained ${k}: ${e.message}`); } } const hd = { remove: async () => { const a = L[k]; const i = a.indexOf(fn); if (i >= 0) a.splice(i, 1); } }; return Object.assign(Promise.resolve(hd), hd); };
  const fire = (k, ev) => { (L[k] || []).slice().forEach((fn) => { try { fn(ev); } catch (e) { errors.push(`listener ${k}: ${e.message}`); } }); return (L[k] || []).length; };
  w.__openUrl = (u) => opened.push(u);
  const st = phone.store || (phone.store = { sub: null, lifetime: false, buys: 0 });
  w.Capacitor = { isNativePlatform: () => true, getPlatform: () => phone.platform || "android", Plugins: {
    Filesystem: {
      async readFile({ path: p }) { if (phone.onRead) phone.onRead(p); if (!(p in files)) throw new Error("File does not exist"); return { data: files[p] }; },
      async writeFile({ path: p, data, directory }) { if (phone.onWrite) phone.onWrite(p, data, directory); if (directory === "CACHE") { shared.push({ name: p, size: String(data).length }); return { uri: `file:///cache/${p}` }; } files[p] = data; return { uri: p }; },
      async deleteFile({ path: p }) { if (phone.onWrite) phone.onWrite(p, null); delete files[p]; },
      async readdir({ path: p } = {}) { const pre = String(p || "").replace(/\/?$/, "/"); return { files: Object.keys(files).filter((k) => k.startsWith(pre)).map((k) => ({ name: k.slice(pre.length), type: "file" })) }; },
      async mkdir() {}, async getUri({ path: p }) { return { uri: "file:///" + p }; },
      async stat({ path: p }) { if (!(p in files)) throw new Error("File does not exist"); return { size: files[p].length, mtime: clockNow() }; } },
    Share: { async share(o) { shared.push({ share: o }); return {}; }, async canShare() { return { value: true }; } },
    Browser: { async open(o) { opened.push(o && o.url); } },
    IsoWidget: { async update({ json }) { widget.push(JSON.parse(json)); return { ok: true }; } },
    CapacitorHttp: { async request() { throw new Error("offline"); } },
    NativePurchases: {
      async isBillingSupported() { return { isBillingSupported: true }; },
      async getProducts({ productType } = {}) { if (productType === "inapp") return { products: [{ identifier: "isopod_pro", priceString: "$9.99", price: 9.99 }] }; return { products: [{ identifier: "monthly", planIdentifier: "monthly", priceString: "$1.99", price: 1.99 }, { identifier: "yearly", planIdentifier: "yearly", priceString: "$9.99", price: 9.99 }] }; },
      async getPurchases({ productType = "inapp" } = {}) { return { purchases: productType === "inapp" && st.lifetime ? [{ productIdentifier: "isopod_pro", purchaseState: "1", purchaseToken: "life", isAcknowledged: true }] : [] }; },
      async purchaseProduct(o = {}) { st.buys++; if (phone.buyDelay) await tick(phone.buyDelay); st.lifetime = true; return { productIdentifier: o.productIdentifier, purchaseState: "1", purchaseToken: "new", isAcknowledged: true }; },
      async restorePurchases() { return {}; }, async acknowledgePurchase() { return {}; }, async manageSubscriptions() { return {}; }, addListener: listen("NativePurchases") },
    LocalNotifications: { async checkPermissions() { return { display: phone.notif || "granted" }; }, async requestPermissions() { return { display: phone.notif || "granted" }; },
      async cancel({ notifications } = {}) { const ids = new Set((notifications || []).map((x) => x.id)); for (const k of [...pending.keys()]) if (ids.has(k)) pending.delete(k); }, async schedule({ notifications } = {}) { (notifications || []).forEach((x) => pending.set(x.id, x)); return {}; }, async getPending() { return { notifications: [...pending.values()] }; },
      async registerActionTypes() {}, async createChannel() {}, async removeAllDeliveredNotifications() {}, addListener: listen("LocalNotifications") },
    App: { addListener: listen("App"), async minimizeApp() { left.n++; }, async exitApp() { left.n++; }, async getLaunchUrl() { return phone.launchUrl ? { url: phone.launchUrl } : null; }, async getInfo() { return { version: "1.0.2", build: "10", id: "app.onemoretank.isopods" }; } } } };
  if (phone.patch) phone.patch(w.Capacitor.Plugins, w);
  if (phone.setup) phone.setup(w, phone);
  w.ARC_DEVICE_DATES = true;
  if (!phone.guards) w.__isoTapGuardMs = 0;
  const cfg = JSON.parse(read("apps/isopod/app.config.json"));
  w.ISO_CONFIG = { appId: cfg.appId, appName: "Leaflitter", developer: cfg.developer, feedbackEmail: cfg.feedbackEmail, freeColonies: cfg.freeColonies, proOnSale: !!cfg.proOnSale, products: cfg.products || {}, build: { number: 10, commit: "9be7746", date: "2026-12-31", test: phone.test !== false, ...(phone.build || {}) } };
  if (phone.pro === false) w.localStorage.setItem("isopod/previewFree", "1");
  const loaded = [];
  for (const s of srcs) {
    if (s === "appconfig.js") { loaded.push(s); continue; }
    const f = SHARED[s] || `apps/isopod/src/${s}`;
    if (!fs.existsSync(path.join(REPO, f))) { errors.push(`missing script ${s} (${f})`); continue; }
    try { w.eval(read(f)); loaded.push(s); } catch (e) { errors.push(`load ${s}: ${e.message}`); }
  }
  for (let i = 0; i < 60 && !w.document.querySelector("isopod-room-card"); i++) await tick(20);
  await tick(150);
  const card = () => w.document.querySelector("isopod-room-card");
  const sr = () => card().shadowRoot;
  const $ = (sel) => (card() && sr().querySelector(sel)) || w.document.querySelector(sel);
  const $$ = (sel) => [...(card() ? sr().querySelectorAll(sel) : []), ...w.document.querySelectorAll(sel)];
  const click = async (el, ms = 60) => { if (typeof el === "string") { const s = el; el = $(s); if (!el) throw new Error("no element " + s); } el.click(); await tick(ms); };
  const back = async () => { const n = left.n; fire("App:backButton", { canGoBack: false }); await tick(80); return left.n === n; };
  const toast = () => { const t = w.document.getElementById("toast"); return !t || t.classList.contains("hidden") ? "" : w.document.getElementById("toastmsg").textContent; };
  const tab = async (t) => click(`.iso-nav [data-tab="${t}"]`, 80);
  const put = (el, v) => { if (typeof el === "string") { const s = el; el = $(s); if (!el) throw new Error("no box " + s); } if (el.type === "checkbox") el.checked = !!v; else el.value = v; el.dispatchEvent(new w.Event("input", { bubbles: true })); el.dispatchEvent(new w.Event("change", { bubbles: true })); return el; };
  const lists = () => w.IsoApp.store.lists;
  const parseD = (x) => { try { return JSON.parse(x.description || "{}"); } catch (e) { return {}; } };
  const bins = () => lists().tanks.map((x) => ({ uid: x.uid, name: x.summary, d: parseD(x) }));
  const logs = () => lists().log.map((x) => ({ uid: x.uid, summary: x.summary, d: parseD(x) }));
  const sheet = () => { const s = w.document.getElementById("appsheet"); const b = w.document.getElementById("sheetbody"); return s && !s.classList.contains("hidden") && b ? b.textContent.replace(/\s+/g, " ").trim() : ""; };
  const sheetOpen = () => { const s = w.document.getElementById("appsheet"); return !!s && !s.classList.contains("hidden"); };
  const close = async () => { await tick(60); const o = {}; for (let i = 0; i < w.localStorage.length; i++) { const k = w.localStorage.key(i); o[k] = w.localStorage.getItem(k); } phone.ls = o; try { w.close(); } catch (e) {} };
  const sq = (s) => String(s || "").replace(/\s+/g, " ").trim();
  return { dom, w, card, sr, $, $$, click, back, toast, tab, put, lists, bins, logs, sheet, sheetOpen, files, shared, widget, opened, pending, errors, fire, left, close, tick, loaded, srcs, sq, phone };
}
module.exports = { boot, tick, read, REPO, setNow, clockNow, ND };
