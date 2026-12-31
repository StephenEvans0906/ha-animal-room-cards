// E13 (copied from E3's e3-boot.js; adds phone.onWrite / onRead hooks, CACHE writes kept apart, phone.setup, storageQuota). E3: boot the whole Siphon app in jsdom the way a phone loads it (every <script> of app/www/index.html in its order, card/X
// from cards/X, card/appkit.js from apps/shared/appkit.js), with a phone around it that lasts across days:
//   - a clock that moves (setNow): the app and this process read the same clock;
//   - the phone's files and localStorage kept across app restarts (close() hands them to the next boot);
//   - the stores: build.json (a Play store build, a test build or a closed-test build), Google Play Billing
//     (NativePurchases: a subscription that renews or runs out on a date), the version file (CapacitorHttp, mocked: no network)
//   - notifications: LocalNotifications and the native SiphonReminders plugin, whose 14-day plans are kept (h.plans);
//   - Android's Back, pause / resume, the widget queue, Share (kept), every error and console.error (h.errors).
// A copy of R11 part S's s-boot.js (dr/reports/2026-12-28-R11/partS/repro/s-boot.js) with those parts added. Not a repro itself.
const fs = require("fs"), path = require("path");
const REPO = path.resolve(process.env.REPO || "/root/w/e13w");
const { JSDOM } = require(path.join(REPO, "node_modules/jsdom"));
const tick = (ms = 40) => new Promise((r) => setTimeout(r, ms));
// one clock for the app and this process: real time runs on from the time set
const CLOCK = { base: 0, at: 0 };
const ND = global.__realDate || (global.__realDate = global.Date);
const clockNow = () => CLOCK.base + (ND.now() - CLOCK.at);
function setNow(iso) { CLOCK.base = typeof iso === "number" ? iso : new ND(iso).getTime(); CLOCK.at = ND.now(); }
setNow("2027-01-04T08:00:00");
const mkDate = (RD) => class extends RD { constructor(...a) { if (a.length) super(...a); else super(clockNow()); } static now() { return clockNow(); } };
global.Date = mkDate(ND);
const FILECACHE = {};
const readRepo = (repo, p) => { const k = repo + "|" + p; if (!(k in FILECACHE)) FILECACHE[k] = fs.readFileSync(path.join(repo, p), "utf8"); return FILECACHE[k]; };

// phone: { files, ls, build, store: { sub: {plan, expires, willCancel} | null, lifetime }, versions, version, platform, notif }
async function boot(phone = {}) {
  const repo = phone.repo || REPO;
  const read = (p) => readRepo(repo, p);
  const files = phone.files || (phone.files = {});
  const ls = phone.ls || (phone.ls = {});
  for (const k of ["tanks", "log", "deleted", "supplies"]) if (!(`fishroom/${k}.json` in files)) files[`fishroom/${k}.json`] = "[]";
  const html = read("app/www/index.html");
  const srcs = [...html.matchAll(/<script src="([^"]+)"><\/script>/g)].map((m) => m[1]);
  const inline = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]);
  const dom = new JSDOM(html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/g, ""), { runScripts: "outside-only", url: "https://localhost/", pretendToBeVisual: true, storageQuota: phone.quota || 5000000 });
  if (phone.setup) phone.setup(dom.window, phone);
  const w = dom.window;
  const errors = phone.errors || (phone.errors = []);
  const stamp = () => new ND(clockNow()).toISOString().slice(0, 16);
  // build.json: a Play store build ({store:"play"}: Pro only through billing), a closed-test build (proForAll) or a test build
  const build = phone.build || { number: 2412, commit: "9be7746", date: "2026-12-31", store: "play" };
  const versions = phone.versions || { siphon: { play: { latest: "1.0.12", min: "1.0.0" }, ios: { latest: "1.0.5", min: "1.0.0" } } };
  w.fetch = async (u) => {
    const url = String(u);
    if (url === "build.json" || url.endsWith("/build.json")) return { ok: true, json: async () => JSON.parse(JSON.stringify(build)) };
    if (url === "whatsnew.json" || url.endsWith("/whatsnew.json")) return { ok: true, json: async () => JSON.parse(read("app/www/whatsnew.json")) };
    if (/^data:/.test(url)) throw new Error("no data urls here");
    throw new Error("offline");
  };
  w.Element.prototype.scrollIntoView = () => {}; w.scrollTo = () => {}; w.scrollBy = () => {};
  w.Date = mkDate(w.Date);
  // performance.now follows the same clock (the card's double-tap guard reads it: a day later is not a double tap)
  try { const p0 = clockNow(); Object.defineProperty(w.performance, "now", { value: () => clockNow() - p0 + 1000, configurable: true }); } catch (e) {}
  for (const [k, v] of Object.entries(ls)) w.localStorage.setItem(k, v);
  if (phone.tipsSeen !== false && !("fishroom/pref.tipsSeen" in ls)) w.localStorage.setItem("fishroom/pref.tipsSeen", "1");
  Object.defineProperty(w, "crypto", { value: require("crypto").webcrypto, configurable: true }); w.TextEncoder = TextEncoder; w.Uint8Array = Uint8Array;
  const L = {}, left = { n: 0 }, shared = [], plans = phone.plans || (phone.plans = []), notifs = phone.notifs || (phone.notifs = []), opened = [];
  const listen = (pl) => (ev, fn) => { const k = pl + ":" + ev; (L[k] = L[k] || []).push(fn); if (phone.retained && phone.retained[k]) { const v = phone.retained[k]; delete phone.retained[k]; try { fn(v); } catch (e) { errors.push(`retained ${k}: ${e.message}`); } } const hd = { remove: async () => { const a = L[k]; const i = a.indexOf(fn); if (i >= 0) a.splice(i, 1); } }; return Object.assign(Promise.resolve(hd), hd); };
  const fire = (k, ev) => { (L[k] || []).slice().forEach((fn) => { try { fn(ev); } catch (e) { errors.push(`${stamp()} listener ${k}: ${e.message}`); } }); return (L[k] || []).length; };
  w.addEventListener("error", (e) => errors.push(`${stamp()} error: ${String(e.message || e.error)}`));
  w.addEventListener("unhandledrejection", (e) => errors.push(`${stamp()} unhandled: ${String((e.reason && e.reason.stack) || e.reason).slice(0, 300)}`));
  const vc = w.console; w.console = Object.assign(Object.create(vc), { error: (...a) => { errors.push(`${stamp()} console.error: ${a.map(String).join(" ").slice(0, 300)}`); }, warn: () => {}, log: () => {}, info: () => {}, debug: () => {} });
  const st = phone.store || (phone.store = { sub: null, lifetime: false });
  const purchases = (type) => {
    const now = clockNow(), out = [];
    if (type === "inapp" && st.lifetime) out.push({ productIdentifier: "siphon_pro", purchaseState: "1", purchaseToken: "life", isAcknowledged: true });
    if (type === "subs" && st.sub && now < Date.parse(st.sub.expires)) out.push({ productIdentifier: "siphon_pro_sub", planIdentifier: st.sub.plan || "monthly", purchaseState: "1", purchaseToken: "subtok", isAcknowledged: true, expirationDate: st.sub.expires, willCancel: !!st.sub.willCancel });
    return out;
  };
  const platform = phone.platform || "android";
  w.Capacitor = { isNativePlatform: () => true, getPlatform: () => platform, Plugins: {
    Filesystem: {
      async readFile({ path: p }) { if (phone.onRead) phone.onRead(p); if (!(p in files)) throw new Error("File does not exist"); return { data: files[p] }; },
      async writeFile({ path: p, data, directory }) { if (phone.onWrite) phone.onWrite(p, data, directory); if (directory === "CACHE") { shared.push({ cache: p, size: String(data).length }); return { uri: "file:///cache/" + p }; } files[p] = data; return { uri: p }; },
      async appendFile({ path: p, data }) { files[p] = (files[p] || "") + data; },
      async deleteFile({ path: p }) { if (phone.onWrite) phone.onWrite(p, null); delete files[p]; },
      async readdir({ path: p } = {}) { const pre = String(p || "").replace(/\/?$/, "/"); return { files: Object.keys(files).filter((k) => k.startsWith(pre)).map((k) => ({ name: k.slice(pre.length), type: "file" })) }; },
      async mkdir() {}, async rmdir() {}, async getUri({ path: p }) { return { uri: "file:///" + p }; },
      async stat({ path: p }) { if (!(p in files)) throw new Error("no"); return { size: files[p].length, mtime: clockNow() }; } },
    Share: { async share(o) { shared.push({ at: stamp(), ...o }); return {}; }, async canShare() { return { value: true }; } },
    Browser: { async open(o) { opened.push(o && o.url); } },
    SiphonWidget: { async refresh() { return { ok: true }; }, async takeQueue() { const q = phone.widgetQueue || []; phone.widgetQueue = []; return { queue: JSON.stringify(q), open: "" }; }, async putBack() { return { ok: true }; } },
    App: { addListener: listen("App"), async removeAllListeners() {}, async getLaunchUrl() { return phone.launchUrl ? { url: phone.launchUrl } : null; }, async minimizeApp() { left.n++; }, async exitApp() { left.n++; }, async getInfo() { return { version: phone.version || "1.0.12", build: "12", id: "app.siphon.tanks" }; }, async getState() { return { isActive: true }; } },
    CapacitorHttp: { async request({ url }) { if (/app-versions\.json/.test(url) && !phone.offline) return { status: 200, data: JSON.parse(JSON.stringify(versions)) }; throw new Error("offline"); } },
    NativePurchases: {
      async isBillingSupported() { return { isBillingSupported: true }; },
      async getProducts({ productIdentifiers = [], productType } = {}) {
        if (productType === "inapp") return { products: [{ identifier: "siphon_pro", priceString: "$14.99", price: 14.99 }] };
        return { products: [{ identifier: "monthly", planIdentifier: "monthly", priceString: "$1.99", price: 1.99, offerToken: "m" }, { identifier: "yearly", planIdentifier: "yearly", priceString: "$9.99", price: 9.99, offerToken: "y" }] };
      },
      async getPurchases({ productType = "inapp" } = {}) { return { purchases: purchases(productType) }; },
      async purchaseProduct(o = {}) { const plan = o.planIdentifier || (o.productIdentifier === "siphon_pro" ? "lifetime" : "monthly"); if (plan === "lifetime") st.lifetime = true; else st.sub = { plan, expires: new ND(clockNow() + (plan === "yearly" ? 365 : 30) * 864e5).toISOString(), willCancel: false }; return { productIdentifier: o.productIdentifier, planIdentifier: plan, purchaseState: "1", purchaseToken: "new", isAcknowledged: true }; },
      async restorePurchases() { return {}; }, async acknowledgePurchase() { return {}; }, async manageSubscriptions() { return {}; },
      addListener: listen("NativePurchases") },
    LocalNotifications: {
      async checkPermissions() { return { display: phone.notif || "granted" }; }, async requestPermissions() { return { display: phone.notif || "granted" }; },
      async schedule({ notifications } = {}) { notifs.push({ at: stamp(), list: JSON.parse(JSON.stringify(notifications || [])) }); return { notifications: [] }; },
      async cancel() {}, async getPending() { return { notifications: [] }; }, async getDeliveredNotifications() { return { notifications: [] }; },
      async removeAllDeliveredNotifications() {}, async registerActionTypes() {}, async createChannel() {}, async listChannels() { return { channels: [] }; },
      async areEnabled() { return { value: true }; }, async checkExactNotificationSetting() { return { exact_alarm: "granted" }; },
      addListener: listen("LocalNotifications"), async removeAllListeners() {} },
    SiphonReminders: {
      async set({ plan } = {}) { let p = null; try { p = JSON.parse(plan); } catch (e) {} plans.push({ at: stamp(), plan: p }); const nx = p && p.days && p.days.find((d) => d.remind && d.at > clockNow()); return { ok: true, next: nx ? nx.at : 0 }; },
      async status() { return { enabled: (phone.notif || "granted") === "granted" }; }, async test() { return {}; }, async openSettings() { return {}; },
      addListener: listen("SiphonReminders") },
  } };
  if (phone.patch) phone.patch(w.Capacitor.Plugins, w);
  // a <script src> the app adds later (the species guide's data, SpeciesData.need): loaded from app/www as the phone does
  const lazy = [];
  for (const host of [w.document.head, w.document.body]) {
    const ap = host.appendChild.bind(host);
    host.appendChild = (el) => {
      if (el && el.tagName === "SCRIPT" && el.getAttribute && el.getAttribute("src")) {
        const src = el.getAttribute("src"); lazy.push(src);
        const f = src.startsWith("card/") ? "cards/" + src.slice(5) : "app/www/" + src.replace(/^\.\//, "");
        setTimeout(() => { try { w.eval(read(f)); if (el.onload) el.onload(new w.Event("load")); } catch (e) { errors.push(`${stamp()} lazy ${src}: ${e.message}`); if (el.onerror) el.onerror(new w.Event("error")); } }, 30);
        return el;
      }
      return ap(el);
    };
  }
  const ev = (code, name) => { try { w.eval(code); } catch (e) { errors.push(`${stamp()} load ${name}: ${e.message}`); } };
  inline.forEach((c, i) => ev(c, `inline${i}`));
  const t0 = ND.now();
  for (const s of srcs) {
    const f = s.startsWith("card/") ? (s === "card/appkit.js" ? "apps/shared/appkit.js" : "cards/" + s.slice(5)) : "app/www/" + s;
    if (!fs.existsSync(path.join(repo, f))) continue;
    ev(read(f), f);
  }
  await tick(350);
  const bootMs = ND.now() - t0;
  if (phone.forcePro !== undefined && w.SiphonPro) w.SiphonPro.active = phone.forcePro;
  const $ = (id) => w.document.getElementById(id);
  const card = () => w.document.querySelector("fish-room-card");
  const root = () => card().shadowRoot;
  const R = (sel) => (card() && root().querySelector(sel)) || null;
  const RA = (sel) => (card() ? [...root().querySelectorAll(sel)] : []);
  const list = (n) => JSON.parse(files[`fishroom/${n}.json`] || "[]");
  const recs = (n) => list(n).map((x) => ({ ...x, d: (() => { try { return JSON.parse(x.description || "{}"); } catch (e) { return {}; } })() }));
  const send = (service, data) => card()._hass.connection.sendMessagePromise({ type: "call_service", domain: "script", service, service_data: data, return_response: true }).then((r) => r.response);
  const toast = () => ($("toast") && !$("toast").classList.contains("hidden") ? $("toasttext").textContent : "");
  const hidden = (el) => !!el.closest(".hidden, [hidden], [inert]") || /display:\s*none/.test(el.getAttribute("style") || "");
  const nameOf = (b) => {
    if (b.getAttribute("aria-label")) return b.getAttribute("aria-label").trim();
    const lb = b.getAttribute("aria-labelledby"); if (lb) { const rn = b.getRootNode(); return lb.split(/\s+/).map((id) => (rn.getElementById ? rn.getElementById(id) : null)).filter(Boolean).map((e) => e.textContent).join(" ").trim(); }
    const walk = (n) => n.nodeType === 3 ? n.textContent : n.nodeType === 1 && !(n.getAttribute("aria-hidden") === "true" || n.hidden) ? (n.tagName === "IMG" ? n.getAttribute("alt") || "" : [...n.childNodes].map(walk).join("")) : "";
    return walk(b).replace(/\s+/g, " ").trim() || (b.getAttribute("title") || "").trim();
  };
  const tap = async (el, ms = 80) => { if (typeof el === "string") el = R(el) || w.document.querySelector(el); if (!el) throw new Error("nothing to tap"); el.click(); await tick(ms); };
  const buttons = (scope) => [...(scope ? [scope] : [root(), w.document])].flatMap((r) => [...r.querySelectorAll("button, [role=button], [role=tab], [role=menuitem], a, [data-k]")]).filter((b) => !hidden(b));
  const byName = (name, scope) => buttons(scope).find((b) => (name instanceof RegExp ? name.test(nameOf(b)) : nameOf(b) === name)) || null;
  const tapName = async (name, ms = 100, scope) => { const b = byName(name, scope); if (!b) throw new Error(`no button named ${name}`); b.click(); await tick(ms); return b; };
  const dump = () => buttons().map((b) => ({ id: b.id || "", data: Object.keys(b.dataset).map((k) => `${k}=${b.dataset[k]}`).join(","), name: nameOf(b) }));
  const back = async () => { const n = left.n; fire("App:backButton", { canGoBack: false }); await tick(80); return left.n === n; };
  const type = (el, v) => { if (typeof el === "string") el = R(el) || $(el.replace(/^#/, "")); if (!el) throw new Error("no field"); el.value = v; el.dispatchEvent(new w.Event("input", { bubbles: true })); el.dispatchEvent(new w.Event("change", { bubbles: true })); };
  const sq = (s) => String(s || "").replace(/\s+/g, " ").trim();
  // what a person sees: text without hidden / aria-hidden parts
  const vis = (el) => { if (!el) return ""; const c = el.nodeType === 11 ? (() => { const d = el.ownerDocument.createElement("div"); [...el.childNodes].forEach((n) => d.appendChild(n.cloneNode(true))); return d; })() : el.cloneNode(true); c.querySelectorAll && c.querySelectorAll("style, script, [hidden], .hidden, [aria-hidden=true]").forEach((x) => x.remove()); return sq(c.textContent); };
  const screen = () => vis(root());
  // the app goes to the background, the clock moves, the app comes back (a warm resume)
  const pause = () => { fire("App:pause"); try { Object.defineProperty(w.document, "hidden", { value: true, configurable: true }); Object.defineProperty(w.document, "visibilityState", { value: "hidden", configurable: true }); w.document.dispatchEvent(new w.Event("visibilitychange")); } catch (e) {} };
  const resume = async (ms = 400) => { try { Object.defineProperty(w.document, "hidden", { value: false, configurable: true }); Object.defineProperty(w.document, "visibilityState", { value: "visible", configurable: true }); w.document.dispatchEvent(new w.Event("visibilitychange")); } catch (e) {} fire("App:resume"); await tick(ms); };
  // close the app: localStorage goes back to the phone; the window is closed
  const close = async () => { await tick(60); const o = {}; for (let i = 0; i < w.localStorage.length; i++) { const k = w.localStorage.key(i); o[k] = w.localStorage.getItem(k); } phone.ls = o; try { w.close(); } catch (e) {} };
  return { w, phone, files, buttons, $, card, root, R, RA, list, recs, send, toast, tap, tapName, byName, nameOf, dump, back, left, errors, shared, plans, notifs, opened, hidden, type, sq, vis, screen, tick, pause, resume, close, fire, bootMs, render: async () => { card()._render(); await tick(); } };
}
module.exports = { boot, tick, setNow, clockNow, REPO, ND };
