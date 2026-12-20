// Z5 harness: boots the whole phone app (app/www/index.html + every script, as the APK loads them) in jsdom on a fake
// Capacitor, with every way out of the phone recorded: fetch, XMLHttpRequest, WebSocket, CapacitorHttp, Browser.open,
// window.open, location changes (window.__openUrl), navigator.sendBeacon, Image/script/link/iframe src.
// Based on reports/2026-12-18-E/duet-E.js boot(). Usage: const L = require("./lib"); const h = await L.boot({...}).
// REPO=<checkout> (default /root/w/zr2wC); NODE_PATH=<checkout>/node_modules for jsdom.
const fs = require("fs");
const path = require("path");
const ROOT = process.env.REPO || "/root/w/zr2wC";
let JSDOM;
try { ({ JSDOM } = require("jsdom")); } catch (e) { ({ JSDOM } = require(path.join(ROOT, "node_modules", "jsdom"))); }
const J = JSON.stringify, P = JSON.parse;
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");
const tick = (ms = 60) => new Promise((r) => setTimeout(r, ms));

const APP_FILES = ["cards/shared.js", "cards/animal-room-cards.js", "app/www/store.js", "app/www/fishlogic.js", "app/www/localhass.js", "app/www/haauth.js", "app/www/sync.js", "app/www/app.js"];

// opts: build (object for build.json, or null = unreadable), secure (true = a SecureStoragePlugin stub, "throw" = one
// whose set() throws), http (fn(req) -> {status,data} for CapacitorHttp), ws (class for WebSocket), pro (force Pro)
async function boot(files = {}, opts = {}) {
  for (const k of ["tanks", "log", "deleted", "supplies"]) if (!(`fishroom/${k}.json` in files)) files[`fishroom/${k}.json`] = "[]";
  const net = [];
  const dom = new JSDOM(read("app/www/index.html").replace(/<script src="[^"]+"><\/script>/g, ""), { runScripts: "outside-only", url: "https://localhost/" });
  const w = dom.window;
  const build = "build" in opts ? opts.build : { number: 999, commit: "6c8ebce0000", date: "2026-12-19" };
  w.fetch = async (u, o) => {
    net.push({ via: "fetch", url: String(u), method: (o && o.method) || "GET" });
    if (String(u) === "build.json") { if (!build) throw new Error("no build.json"); return { ok: true, json: async () => build, text: async () => J(build) }; }
    throw new Error("network off in the harness");
  };
  w.XMLHttpRequest = class { open(m, u) { net.push({ via: "XMLHttpRequest", url: String(u), method: m }); } send() {} setRequestHeader() {} addEventListener() {} };
  const WSC = opts.ws || class { constructor(u) { net.push({ via: "WebSocket", url: String(u) }); setTimeout(() => this.onerror && this.onerror({}), 5); } send() {} close() {} };
  w.WebSocket = function (u) { if (opts.ws) net.push({ via: "WebSocket", url: String(u) }); return new WSC(u); };
  w.navigator.sendBeacon = (u) => { net.push({ via: "sendBeacon", url: String(u) }); return true; };
  w.Element.prototype.scrollIntoView = () => {}; w.scrollTo = () => {};
  Object.defineProperty(w, "crypto", { value: require("crypto").webcrypto, configurable: true }); w.TextEncoder = TextEncoder; w.Uint8Array = Uint8Array;
  w.open = (u) => { net.push({ via: "window.open", url: String(u) }); return null; };
  w.__openUrl = (u) => { net.push({ via: "location/__openUrl", url: String(u) }); };
  const notif = { scheduled: [], perm: "granted" };
  const secure = {};
  const shared = [], appL = {}, logs = [];
  const plugins = {
    Filesystem: {
      async readFile({ path: p }) { if (!(p in files)) throw new Error("File does not exist"); return { data: files[p] }; },
      async writeFile({ path: p, data, directory }) { const k = directory === "CACHE" ? `CACHE/${p}` : p; files[k] = data; return { uri: `file:///${k}` }; },
      async deleteFile({ path: p }) { delete files[p]; }, async readdir() { return { files: [] }; }, async stat({ path: p }) { if (!(p in files)) throw new Error("File does not exist"); return { size: files[p].length }; },
    },
    Share: { async share(x) { shared.push(x); } },
    Browser: { async open({ url }) { net.push({ via: "Browser.open", url: String(url) }); }, async close() {} },
    App: { addListener(ev, cb) { (appL[ev] = appL[ev] || []).push(cb); return { remove() {} }; }, async getLaunchUrl() { return null; }, async minimizeApp() {} },
    CapacitorHttp: { async request(req) { net.push({ via: "CapacitorHttp", url: String(req.url), method: req.method || "GET", data: req.data }); if (opts.http) return opts.http(req); throw new Error("offline"); } },
    Clipboard: { async write() {} },
    LocalNotifications: { async checkPermissions() { return { display: notif.perm }; }, async requestPermissions() { return { display: notif.perm }; }, async schedule({ notifications }) { notif.scheduled.push(...notifications); return {}; }, async cancel() {}, async getPending() { return { notifications: notif.scheduled }; }, async createChannel() {} },
  };
  if (opts.secure) plugins.SecureStoragePlugin = {
    async set({ key, value }) { if (opts.secure === "throw") throw new Error("Keystore unavailable"); secure[key] = value; return { value: true }; },
    async get({ key }) { if (!(key in secure)) throw new Error("Item with given key does not exist"); return { value: secure[key] }; },
    async remove({ key }) { delete secure[key]; return { value: true }; },
  };
  if (opts.secureInit) Object.assign(secure, opts.secureInit);
  w.Capacitor = { isNativePlatform: () => true, Plugins: plugins };
  w.ARC_DEVICE_DATES = true; w.SIPHON_FEEDBACK_EMAIL = "feedback@example.invalid";
  const toasts = [], errors = [];
  w.addEventListener("error", (e) => errors.push(`error: ${e.message || e.error}`));
  w.addEventListener("unhandledrejection", (e) => errors.push(`rejection: ${(e.reason && e.reason.message) || e.reason}`));
  w.document.addEventListener("hass-notification", (e) => toasts.push((e.detail && e.detail.message) || ""));
  for (const k of ["log", "info", "warn", "error", "debug"]) w.console[k] = (...a) => logs.push(`${k}: ${a.map((x) => { try { return typeof x === "string" ? x : x && x.stack ? x.stack : JSON.stringify(x); } catch (e) { return String(x); } }).join(" ")}`);
  if (opts.before) opts.before(w);
  for (const f of APP_FILES) w.eval(read(f));
  await tick(opts.wait || 300);
  const tt = w.document.getElementById("toasttext");
  new w.MutationObserver(() => { const m = tt.textContent; if (m && toasts[toasts.length - 1] !== m) toasts.push(m); }).observe(tt, { childList: true, characterData: true, subtree: true });
  if (opts.pro != null && w.SiphonPro) w.SiphonPro.active = opts.pro;
  const card = () => w.document.querySelector("fish-room-card");
  const R = () => card().shadowRoot;
  const h = { w, files, net, notif, toasts, errors, secure, shared, appL, logs, fire: async (ev, arg) => { for (const cb of appL[ev] || []) await cb(arg); }, card, R, $: (id) => R().getElementById(id), $a: (id) => w.document.getElementById(id) };
  return h;
}
const set = (h, id, v, ev = "input", root) => { const el = (root || h.R()).getElementById(id); if (!el) throw new Error(`#${id} not on screen`); el.value = v; el.dispatchEvent(new h.w.Event(ev, { bubbles: true })); if (ev !== "change") el.dispatchEvent(new h.w.Event("change", { bubbles: true })); };
const click = (h, id, root) => { const el = (root || h.R()).getElementById(id); if (!el) throw new Error(`#${id} not on screen`); el.click(); };
const clickSel = (h, sel) => { const el = h.R().querySelector(sel); if (!el) throw new Error(`${sel} not on screen`); el.click(); };
const openTank = (h, name) => { const b = [...h.R().querySelectorAll("[data-open]")].find((x) => x.textContent.includes(name)); if (!b) throw new Error(`tank ${name} not on screen`); b.click(); };
const closeOv = async (h) => { for (let i = 0; i < 3 && h.$("ov") && h.$("close"); i++) { click(h, "close"); await tick(i ? 600 : 60); } };
// any element that would load something from outside (img/script/link/iframe/source/a with http(s) url, CSS url(http...))
function outsideRefs(h) {
  const out = [];
  for (const r of [h.w.document, h.R && h.card() ? h.R() : null].filter(Boolean)) {
    r.querySelectorAll("[src],[href],[srcset],[poster],[data],[action],[formaction]").forEach((el) => {
      for (const a of ["src", "href", "srcset", "poster", "data", "action", "formaction"]) { const v = el.getAttribute(a); if (v && /^(https?:|\/\/|wss?:)/i.test(v.trim())) out.push(`${el.tagName.toLowerCase()}[${a}]=${v.slice(0, 120)}`); }
    });
    r.querySelectorAll("style").forEach((s) => { for (const m of (s.textContent || "").matchAll(/url\(\s*['"]?(https?:[^'")]+)/gi)) out.push(`css url(${m[1].slice(0, 120)})`); for (const m of (s.textContent || "").matchAll(/@import\s+['"]?(https?:[^'";]+)/gi)) out.push(`css @import ${m[1]}`); });
    r.querySelectorAll("[style]").forEach((el) => { for (const m of (el.getAttribute("style") || "").matchAll(/url\(\s*['"]?(https?:[^'")]+)/gi)) out.push(`inline style url(${m[1].slice(0, 120)})`); });
  }
  return [...new Set(out)];
}
// HTML that came alive from data: elements with a marker attribute, or any on* attribute
function liveMarkup(h, marker = "data-z5") {
  const found = [];
  for (const r of [h.w.document, h.card() ? h.R() : null].filter(Boolean)) {
    r.querySelectorAll(`[${marker}]`).forEach((el) => found.push(`${el.tagName.toLowerCase()}[${marker}=${el.getAttribute(marker)}]`));
    r.querySelectorAll("*").forEach((el) => { for (const a of el.attributes) if (/^on/i.test(a.name)) found.push(`${el.tagName.toLowerCase()}[${a.name}]`); if (/^(script|iframe|object|embed)$/i.test(el.tagName) && /z5/.test(el.outerHTML)) found.push(el.tagName.toLowerCase()); });
  }
  return [...new Set(found)];
}
// what the window's Object.prototype / Array.prototype gained (prototype pollution)
function protoExtra(w) {
  const base = new Set(["constructor", "__defineGetter__", "__defineSetter__", "hasOwnProperty", "__lookupGetter__", "__lookupSetter__", "isPrototypeOf", "propertyIsEnumerable", "toString", "valueOf", "__proto__", "toLocaleString"]);
  const o = Object.getOwnPropertyNames(w.Object.prototype).filter((k) => !base.has(k));
  const a = []; for (const k in []) a.push(k); // enumerable additions to Array.prototype
  const e = []; for (const k in {}) e.push(k);
  const wo = []; const tmp = w.eval("({})"); for (const k in tmp) wo.push(k);
  return { objectProto: o, enumerableOnPlainObject: wo, nodeObjectProto: e, nodeArrayProto: a };
}
module.exports = { ROOT, J, P, read, tick, boot, set, click, clickSel, openTank, closeOv, outsideRefs, liveMarkup, protoExtra, JSDOM };
