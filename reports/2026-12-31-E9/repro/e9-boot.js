// E9: boots a STORE BUILD of any of the three apps (the folder e9-build.js makes the way the workflows do: test-only code
// cut, build.json / appconfig.js stamped "play" or "ios") in jsdom, every <script> of its index.html in order, with:
//   - a phone: Filesystem, LocalNotifications, App (Back, pause), Share, Browser, Clipboard, widgets, SecureStorage, BLE
//     (all in memory, every call recorded);
//   - the store: NativePurchases shaped like @capgo/native-purchases 9.0.1 on Android (one subscription with base plans
//     monthly / yearly and the yearly-trial offer; a one-time product) or on iOS (StoreKit 2: separate products, an
//     introductory offer, restorePurchases, onlyCurrentEntitlements), with each app's real US prices; a purchase made
//     outside the app (an offer code, a promo code, a buy on another phone) can be added with store.grant();
//   - the network: fetch, XMLHttpRequest, CapacitorHttp, sendBeacon, WebSocket, Image.src and <script src> outside the
//     app's own folder are all recorded in h.net (and answered offline unless `answer` says otherwise);
//   - a clock that moves (h.setNow) and every toast in h.toasts.
// Not a repro itself. REPO=<checkout> (default /root/w/e9w).
const fs = require("fs"), path = require("path");
const B = require("./e9-build.js");
const { JSDOM } = require(path.join(B.REPO, "node_modules/jsdom"));
const tick = (ms = 40) => new Promise((r) => setTimeout(r, ms));
const CLOCK = { base: 0, at: 0 };
const ND = global.__realDate || (global.__realDate = global.Date);
const clockNow = () => CLOCK.base + (ND.now() - CLOCK.at);
function setNow(iso) { CLOCK.base = typeof iso === "number" ? iso : new ND(iso).getTime(); CLOCK.at = ND.now(); }
setNow("2026-12-31T10:00:00");
const mkDate = (RD) => class extends RD { constructor(...a) { if (a.length) super(...a); else super(clockNow()); } static now() { return clockNow(); } };
global.Date = mkDate(ND);
const BUILT = {};
function www(app, store, o = {}) { const k = `${app}-${store}${o.pro ? "-pro" : ""}`; return BUILT[k] || (BUILT[k] = B.build(app, store, o)); }

const PRICES = { siphon: { monthly: 4.99, yearly: 39.99, lifetime: 99.99 }, corkbark: { monthly: 3.99, yearly: 29.99, lifetime: 69.99 }, leaflitter: { monthly: 2.99, yearly: 19.99, lifetime: 44.99 } };
const IDS = {
  siphon: { life: "siphon_pro", sub: "siphon_pro_sub", iosM: "siphon_pro_monthly", iosY: "siphon_pro_yearly" },
  corkbark: { life: "reptile_pro", sub: "reptile_pro_sub", iosM: "reptile_pro_monthly", iosY: "reptile_pro_yearly" },
  leaflitter: { life: "isopod_pro", sub: "isopod_pro_sub", iosM: "isopod_pro_monthly", iosY: "isopod_pro_yearly" },
};
// the store's side, kept across app restarts: { owned: {lifetime, sub:{plan, expires, willCancel, trial}}, trialUsed, calls }
function makeStore(app, ios, st) {
  const P = PRICES[app], I = IDS[app], calls = st.calls || (st.calls = []);
  st.trialUsed = !!st.trialUsed; st.owned = st.owned || { lifetime: false, sub: null };
  const listeners = st.listeners = [];
  const money = (n) => `$${n.toFixed(2)}`;
  const subActive = () => st.owned.sub && clockNow() < Date.parse(st.owned.sub.expires) && !st.owned.sub.refunded;
  const androidP = (id, tok, extra = {}) => ({ transactionId: tok, productIdentifier: id, purchaseDate: new ND(clockNow()).toISOString(), quantity: 1, productType: id === I.sub ? "subs" : "inapp", orderId: "GPA." + tok, purchaseToken: tok, isAcknowledged: true, purchaseState: "1", willCancel: null, ...extra });
  const iosP = (id, tok, extra = {}) => ({ transactionId: tok, productIdentifier: id, purchaseDate: new ND(clockNow()).toISOString(), quantity: 1, productType: id === I.life ? "inapp" : "subs", ...extra });
  const list = (type) => {
    const out = [];
    if (ios) {
      if (st.owned.lifetime) out.push(iosP(I.life, "life-1"));
      if (subActive()) out.push(iosP(st.owned.sub.plan === "yearly" ? I.iosY : I.iosM, "sub-" + st.owned.sub.plan, { expirationDate: st.owned.sub.expires, isActive: true, willCancel: !!st.owned.sub.willCancel, subscriptionState: st.owned.sub.grace ? "inGracePeriod" : "subscribed" }));
      return out;
    }
    if (type === "inapp" && st.owned.lifetime) out.push(androidP(I.life, "life-1"));
    if (type === "subs" && subActive()) out.push(androidP(I.sub, "sub-1"));
    return out;
  };
  const days = (n) => new ND(clockNow() + n * 86400000).toISOString();
  return {
    async isBillingSupported() { return { isBillingSupported: true }; },
    async getProducts({ productIdentifiers = [], productType } = {}) {
      calls.push(["getProducts", productType, productIdentifiers.join(",")]);
      if (st.offline) throw new Error("Service unavailable");
      if (ios) {
        const prod = (id, plan) => ({ identifier: id, title: plan, price: P[plan], priceString: money(P[plan]), currencyCode: "USD", ...(plan === "yearly" ? { introductoryPrice: { price: 0, priceString: "$0.00", paymentMode: 0, numberOfPeriods: 1, subscriptionPeriod: { unit: 1, numberOfUnits: 1 } }, introEligibility: st.trialUsed ? 1 : 2 } : {}) });
        return { products: [prod(I.iosY, "yearly"), prod(I.iosM, "monthly"), prod(I.life, "lifetime")].filter((p) => productIdentifiers.includes(p.identifier)) };
      }
      if (productType === "subs") return { products: [
        { identifier: "monthly", planIdentifier: I.sub, offerId: null, offerToken: "m-base", priceString: money(P.monthly), price: P.monthly },
        { identifier: "yearly", planIdentifier: I.sub, offerId: null, offerToken: "y-base", priceString: money(P.yearly), price: P.yearly },
        ...(st.trialUsed ? [] : [{ identifier: "yearly", planIdentifier: I.sub, offerId: "yearly-trial", offerToken: "y-trial", priceString: money(P.yearly), price: P.yearly }]),
      ] };
      return { products: [{ identifier: I.life, planIdentifier: I.life, priceString: money(P.lifetime), price: P.lifetime }] };
    },
    async getPurchases(o = {}) { calls.push(["getPurchases", o.productType || "", o.onlyCurrentEntitlements ? "current" : ""]); if (st.offline) throw new Error("Service unavailable"); return { purchases: list(o.productType) }; },
    async purchaseProduct(o = {}) {
      calls.push(["purchaseProduct", JSON.stringify(o)]);
      if (st.offline) throw new Error("Service unavailable");
      if (st.nextBuy instanceof Error) { const e = st.nextBuy; st.nextBuy = null; throw e; }
      const id = o.productIdentifier;
      if (id === I.life) { st.owned.lifetime = true; return ios ? iosP(I.life, "life-1") : androidP(I.life, "life-1", { isAcknowledged: false }); }
      const plan = ios ? (id === I.iosY ? "yearly" : "monthly") : o.planIdentifier;
      const trial = plan === "yearly" && !st.trialUsed && (ios || o.offerToken === "y-trial");
      if (trial) st.trialUsed = true;
      st.owned.sub = { plan, expires: days(trial ? 7 : plan === "yearly" ? 365 : 30), trial };
      return ios ? iosP(plan === "yearly" ? I.iosY : I.iosM, "sub-" + plan, { expirationDate: st.owned.sub.expires, isActive: true }) : androidP(I.sub, "sub-1", { isAcknowledged: false });
    },
    async acknowledgePurchase(a) { calls.push(["acknowledgePurchase", a && a.purchaseToken]); },
    async restorePurchases() { calls.push(["restorePurchases"]); if (st.offline) throw new Error("Service unavailable"); return {}; },
    async manageSubscriptions() { calls.push(["manageSubscriptions"]); return {}; },
    async presentCodeRedemptionSheet() { calls.push(["presentCodeRedemptionSheet"]); return {}; },
    async addListener(ev, fn) { listeners.push([ev, fn]); return { remove() {} }; },
  };
}
// the store side of things that happen outside the app
const storeOps = (st) => ({
  grant(kind, o = {}) { if (kind === "lifetime") st.owned.lifetime = true; else st.owned.sub = { plan: kind, expires: new ND(clockNow() + (o.days || (kind === "yearly" ? 365 : 30)) * 86400000).toISOString(), ...o }; },
  lapse() { if (st.owned.sub) st.owned.sub.expires = new ND(clockNow() - 1000).toISOString(); },
  refund() { st.owned.lifetime = false; if (st.owned.sub) st.owned.sub.refunded = true; },
});

// phone: { app, store: "play"|"ios", files, ls, shop (store state), net (list), now, answer(url) }
async function boot(phone) {
  const app = phone.app, ios = phone.store === "ios";
  const dir = phone.dir || www(app, phone.store, { pro: !!phone.proForAll });
  const read = (p) => fs.readFileSync(path.join(dir, p), "utf8");
  const files = phone.files || (phone.files = {});
  const ls = phone.ls || (phone.ls = {});
  const net = phone.net || (phone.net = []);
  const shop = phone.shop || (phone.shop = {});
  const errors = phone.errors || (phone.errors = []);
  const toasts = phone.toasts || (phone.toasts = []);
  const opened = phone.opened || (phone.opened = []);
  const html = read("index.html");
  const scripts = [...html.matchAll(/<script(?: src="([^"]+)")?>([\s\S]*?)<\/script>/g)].map((m) => (m[1] ? { src: m[1] } : { code: m[2] }));
  const dom = new JSDOM(html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/g, ""), { runScripts: "outside-only", url: "https://localhost/", pretendToBeVisual: true });
  const w = dom.window;
  const stamp = () => new ND(clockNow()).toISOString().slice(0, 16);
  const own = (u) => { const s = String(u || ""); return !/^[a-z]+:/i.test(s) || /^https?:\/\/localhost\//.test(s) || /^(data|blob):/.test(s); };
  const rec = (how, u, extra) => { net.push({ at: stamp(), app, store: phone.store, how, url: String(u), ...(extra || {}) }); };
  w.fetch = async (u, o) => {
    const url = String(u && u.url ? u.url : u);
    if (own(url)) {
      const p = url.replace(/^https?:\/\/localhost\//, "").replace(/^\.\//, "").split("?")[0];
      if (fs.existsSync(path.join(dir, p))) { const t = read(p); return { ok: true, status: 200, json: async () => JSON.parse(t), text: async () => t }; }
      if (/^(data|blob):/.test(url)) throw new Error("no data urls here");
      return { ok: false, status: 404, json: async () => ({}), text: async () => "" };
    }
    rec("fetch", url, { method: (o && o.method) || "GET", body: o && o.body ? String(o.body).slice(0, 200) : "" });
    if (phone.answer) { const a = phone.answer(url, o); if (a) return a; }
    throw new Error("offline");
  };
  w.XMLHttpRequest = class { open(m, u) { this.u = u; this.m = m; } setRequestHeader() {} send(b) { rec("xhr", this.u, { method: this.m, body: b ? String(b).slice(0, 200) : "" }); setTimeout(() => { if (this.onerror) this.onerror(new Error("offline")); }, 0); } abort() {} };
  w.navigator.sendBeacon = (u, b) => { rec("beacon", u); return false; };
  w.WebSocket = class { constructor(u) { rec("websocket", u); setTimeout(() => { if (this.onerror) this.onerror(new Error("offline")); if (this.onclose) this.onclose({}); }, 0); } send() {} close() {} };
  w.EventSource = class { constructor(u) { rec("eventsource", u); } close() {} };
  const imgDesc = Object.getOwnPropertyDescriptor(w.HTMLImageElement.prototype, "src");
  Object.defineProperty(w.HTMLImageElement.prototype, "src", { configurable: true, get() { return imgDesc.get.call(this); }, set(v) { if (!own(v)) rec("img", v); imgDesc.set.call(this, v); } });
  w.open = (u) => { opened.push(String(u)); return null; };
  w.__openUrl = (u) => opened.push(String(u));
  w.Element.prototype.scrollIntoView = () => {}; w.scrollTo = () => {}; w.scrollBy = () => {};
  w.Date = mkDate(w.Date);
  try { const p0 = clockNow(); Object.defineProperty(w.performance, "now", { value: () => clockNow() - p0 + 1000, configurable: true }); } catch (e) {}
  for (const [k, v] of Object.entries(ls)) w.localStorage.setItem(k, v);
  if (!("fishroom/pref.tipsSeen" in ls)) w.localStorage.setItem("fishroom/pref.tipsSeen", "1");
  Object.defineProperty(w, "crypto", { value: require("crypto").webcrypto, configurable: true }); w.TextEncoder = TextEncoder; w.Uint8Array = Uint8Array; if (!w.TextDecoder) w.TextDecoder = TextDecoder;
  w.addEventListener("error", (e) => errors.push(`${stamp()} error: ${String(e.message || e.error)}`));
  w.addEventListener("unhandledrejection", (e) => errors.push(`${stamp()} unhandled: ${String((e.reason && e.reason.stack) || e.reason).slice(0, 300)}`));
  const vc = w.console; w.console = Object.assign(Object.create(vc), { error: (...a) => errors.push(`${stamp()} console.error: ${a.map(String).join(" ").slice(0, 300)}`), warn: () => {}, log: () => {}, info: () => {}, debug: () => {} });
  const L = {}, left = { n: 0 }, shared = [];
  const listen = (pl) => (ev, fn) => { const k = pl + ":" + ev; (L[k] = L[k] || []).push(fn); const hd = { remove: async () => { const a = L[k]; const i = a.indexOf(fn); if (i >= 0) a.splice(i, 1); } }; return Object.assign(Promise.resolve(hd), hd); };
  const fire = (k, ev) => { (L[k] || []).slice().forEach((fn) => { try { fn(ev); } catch (e) { errors.push(`listener ${k}: ${e.message}`); } }); };
  const plugin = makeStore(app, ios, shop);
  const generic = (name) => new Proxy({}, { get: (t, k) => (k in t ? t[k] : k === "then" ? undefined : k === "addListener" ? listen(name) : async (...a) => { (phone.pcalls = phone.pcalls || []).push(`${name}.${String(k)}`); return {}; }) });
  const http = { async request(o = {}) { rec("CapacitorHttp", o.url, { method: o.method || "GET", body: o.data ? JSON.stringify(o.data).slice(0, 200) : "" }); if (phone.answer) { const a = phone.answer(o.url, o); if (a) return a; } throw new Error("offline"); } };
  http.get = (o) => http.request({ ...o, method: "GET" }); http.post = (o) => http.request({ ...o, method: "POST" });
  w.Capacitor = { isNativePlatform: () => true, getPlatform: () => (ios ? "ios" : "android"), Plugins: {
    Filesystem: {
      async readFile({ path: p }) { if (!(p in files)) throw new Error("File does not exist"); return { data: files[p] }; },
      async writeFile({ path: p, data }) { files[p] = data; return { uri: "file:///" + p }; },
      async appendFile({ path: p, data }) { files[p] = (files[p] || "") + data; },
      async deleteFile({ path: p }) { delete files[p]; },
      async readdir({ path: p } = {}) { const pre = String(p || "").replace(/\/?$/, "/"); return { files: Object.keys(files).filter((k) => k.startsWith(pre)).map((k) => ({ name: k.slice(pre.length).split("/")[0], type: "file" })) }; },
      async mkdir() {}, async rmdir() {}, async getUri({ path: p }) { return { uri: "file:///" + p }; }, async copy() {}, async rename() {},
      async stat({ path: p }) { if (!(p in files)) throw new Error("no"); return { size: files[p].length, mtime: clockNow(), type: "file" }; } },
    Share: { async share(o) { shared.push({ at: stamp(), ...o }); return {}; }, async canShare() { return { value: true }; } },
    Browser: { async open(o) { opened.push(o && o.url); }, addListener: listen("Browser") },
    Clipboard: { async write() {}, async read() { return { value: "" }; } },
    App: { addListener: listen("App"), async removeAllListeners() {}, async getLaunchUrl() { return null; }, async minimizeApp() { left.n++; }, async exitApp() { left.n++; }, async getInfo() { return { version: phone.version || "1.0.12", build: "41", id: "x", name: app }; }, async getState() { return { isActive: true }; } },
    CapacitorHttp: http,
    NativePurchases: plugin,
    LocalNotifications: { async checkPermissions() { return { display: "granted" }; }, async requestPermissions() { return { display: "granted" }; }, async schedule() { return { notifications: [] }; }, async cancel() {}, async getPending() { return { notifications: [] }; }, async getDeliveredNotifications() { return { notifications: [] }; }, async removeAllDeliveredNotifications() {}, async registerActionTypes() {}, async createChannel() {}, async listChannels() { return { channels: [] }; }, async areEnabled() { return { value: true }; }, async checkExactNotificationSetting() { return { exact_alarm: "granted" }; }, addListener: listen("LocalNotifications"), async removeAllListeners() {} },
    SiphonWidget: { async refresh() { return { ok: true }; }, async takeQueue() { return { queue: "[]", open: "" }; }, async putBack() { return { ok: true }; } },
    SiphonReminders: { async set() { return { ok: true, next: 0 }; }, async status() { return { enabled: true }; }, async test() { return {}; }, async openSettings() { return {}; }, addListener: listen("SiphonReminders") },
    SecureStoragePlugin: { async get() { throw new Error("Item with given key does not exist"); }, async set() { return { value: true }; }, async remove() { return { value: true }; }, async keys() { return { value: [] }; } },
    IsoWidget: generic("IsoWidget"), ReptileWidget: generic("ReptileWidget"), ...(ios ? {} : { RoomBackup: generic("RoomBackup"), SiphonBackup: generic("SiphonBackup") }), SiphonProblems: Object.assign(generic("SiphonProblems"), { async info() { return ios ? { os: "iOS", android: "26.1", sdk: "", model: "iPhone15,2" } : { os: "Android", android: "15", sdk: "35", model: "Pixel 8" }; }, async takeCrash() { return {}; } }), SiphonPhotos: generic("SiphonPhotos"), SiphonReview: generic("SiphonReview"),
    BluetoothLe: generic("BluetoothLe"),
  } };
  // a <script src> added later (lazy guides): from the app's own folder; anything else recorded as network
  for (const host of [w.document.head, w.document.body]) {
    const ap = host.appendChild.bind(host);
    host.appendChild = (el) => {
      if (el && el.tagName === "SCRIPT" && el.getAttribute && el.getAttribute("src")) {
        const src = el.getAttribute("src");
        if (!own(src)) { rec("script", src); setTimeout(() => el.onerror && el.onerror(new w.Event("error")), 10); return el; }
        setTimeout(() => { try { w.eval(read(src.replace(/^\.\//, ""))); if (el.onload) el.onload(new w.Event("load")); } catch (e) { errors.push(`lazy ${src}: ${e.message}`); if (el.onerror) el.onerror(new w.Event("error")); } }, 20);
        return el;
      }
      return ap(el);
    };
  }
  if (app === "corkbark") { w.__reptileManualStart = true; w.__noDownload = true; }
  if (app === "leaflitter") w.__isoTapGuardMs = 0;
  // toasts (watched before any script runs: Pro ended / restored is said during start-up)
  const tel = w.document.getElementById(app === "siphon" ? "toasttext" : "toastmsg");
  if (tel) new w.MutationObserver(() => { const s = tel.textContent; if (s && toasts[toasts.length - 1] !== s) toasts.push(s); }).observe(tel, { childList: true, characterData: true, subtree: true });
  if (phone.before) phone.before(w);
  for (const s of scripts) { try { w.eval(s.src ? read(s.src) : s.code); } catch (e) { errors.push(`load ${s.src || "inline"}: ${e.message}`); } }
  if (app === "corkbark") { try { await w.__reptileStart(); } catch (e) { errors.push("start: " + e.message); } }
  await tick(350);
  const $ = (id) => w.document.getElementById(id);
  const card = () => w.document.querySelector(app === "siphon" ? "fish-room-card" : app === "leaflitter" ? "isopod-room-card" : "#none");
  const roots = () => [w.document, ...(card() && card().shadowRoot ? [card().shadowRoot] : [])];
  const q = (sel) => { for (const r of roots()) { const e = r.querySelector(sel); if (e) return e; } return null; };
  const qa = (sel) => roots().flatMap((r) => [...r.querySelectorAll(sel)]);
  const hidden = (el) => { for (let e = el; e && e.nodeType === 1; e = e.parentNode && e.parentNode.host ? e.parentNode.host : e.parentNode) { if (e.hidden || (e.classList && e.classList.contains("hidden")) || e.getAttribute("aria-hidden") === "true" || /display:\s*none/.test(e.getAttribute("style") || "")) return true; } return false; };
  // what a person sees: the text of visible elements (and their aria-labels, placeholders, titles: a screen reader reads them)
  const visText = () => {
    const out = [];
    const walk = (n) => {
      if (n.nodeType === 3) { const t = n.textContent.trim(); if (t) out.push(t); return; }
      if (n.nodeType !== 1 && n.nodeType !== 11) return;
      if (n.nodeType === 1) {
        if (n.tagName === "SCRIPT" || n.tagName === "STYLE" || n.tagName === "TEMPLATE") return;
        if (n.hidden || (n.classList && n.classList.contains("hidden")) || /display:\s*none/.test(n.getAttribute("style") || "")) return;
        for (const a of ["aria-label", "placeholder", "title", "alt"]) { const v = n.getAttribute(a); if (v) out.push(v); }
        if (n.shadowRoot) walk(n.shadowRoot);
      }
      for (const c of n.childNodes) walk(c);
    };
    walk(w.document.body);
    return out.join("\n");
  };
  const tap = async (el, ms = 120) => { if (typeof el === "string") el = q(el); if (!el) throw new Error("nothing to tap"); el.click(); await tick(ms); return el; };
  const nameOf = (b) => (b.getAttribute("aria-label") || b.textContent || "").replace(/\s+/g, " ").trim();
  const buttons = () => qa("button, [role=button], [data-act], [data-tab], a").filter((b) => !hidden(b) && !b.disabled);
  const byName = (re) => buttons().find((b) => re.test(nameOf(b))) || null;
  const tapName = async (re, ms) => { const b = byName(re); if (!b) throw new Error("no button " + re); return tap(b, ms); };
  const fill = (sel, v) => { const el = typeof sel === "string" ? q(sel) : sel; if (!el) throw new Error("no field " + sel); el.value = v; el.dispatchEvent(new w.Event("input", { bubbles: true })); el.dispatchEvent(new w.Event("change", { bubbles: true })); };
  const pause = () => { fire("App:pause"); try { Object.defineProperty(w.document, "visibilityState", { value: "hidden", configurable: true }); Object.defineProperty(w.document, "hidden", { value: true, configurable: true }); w.document.dispatchEvent(new w.Event("visibilitychange")); } catch (e) {} };
  const resume = async (ms = 400) => { try { Object.defineProperty(w.document, "visibilityState", { value: "visible", configurable: true }); Object.defineProperty(w.document, "hidden", { value: false, configurable: true }); w.document.dispatchEvent(new w.Event("visibilitychange")); } catch (e) {} fire("App:resume"); fire("App:appStateChange", { isActive: true }); await tick(ms); };
  const close = async () => { await tick(60); const o = {}; for (let i = 0; i < w.localStorage.length; i++) { const k = w.localStorage.key(i); o[k] = w.localStorage.getItem(k); } phone.ls = o; try { w.close(); } catch (e) {} };
  const back = async () => { fire("App:backButton", { canGoBack: false }); await tick(100); };
  return { w, phone, dir, files, net, shop, ops: storeOps(shop), toasts, errors, opened, shared, $, q, qa, hidden, visText, tap, tapName, byName, buttons, nameOf, fill, pause, resume, close, back, fire, tick, card, listeners: () => shop.listeners };
}
module.exports = { boot, tick, setNow, clockNow, www, PRICES, IDS, ND };
