// E2 harness library: boots Siphon, Corkbark and Leaflitter in jsdom with a phone clock you can move (setNow) and a time
// zone you can change while the app runs (setTZ: process.env.TZ, which Node applies at once to Date and Intl).
// REPO = the checkout (default /root/w/e17w). Nothing is written to the checkout: Corkbark's shared files are read from
// their sources (as configure.js would copy them), Leaflitter's scripts in test/iso-boot.js's order.
const fs = require("fs");
const path = require("path");
const ROOT = process.env.REPO || "/root/w/e17w";
const { JSDOM } = require(path.join(ROOT, "node_modules/jsdom"));
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");
const tick = (ms = 40) => new Promise((r) => setTimeout(r, ms));
const J = JSON.stringify;
const sq = (s) => String(s || "").replace(/\s+/g, " ").trim();
// the words a person sees under a node (style and script text left out)
const vtext = (n) => { if (!n) return ""; const c = n.cloneNode(true); (c.querySelectorAll ? [...c.querySelectorAll("style,script,template")] : []).forEach((x) => x.remove()); if (c.nodeType === 11 || c.host !== undefined) { /* shadow root clone not possible */ } return sq(c.textContent); };
const srText = (sr) => sq([...sr.childNodes].filter((x) => x.nodeName !== "STYLE").map((x) => vtext(x)).join(" "));
const setTZ = (tz) => { process.env.TZ = tz; };
const TZ = () => process.env.TZ || Intl.DateTimeFormat().resolvedOptions().timeZone;

// a movable clock on a window: now is a local wall time ("2026-12-31T23:59:00", read in the zone set now) or ms
function clock(w, now) {
  const RD = w.Date, t0 = RD.now();
  const msOf = (x) => (typeof x === "number" ? x : new RD(x).getTime());
  let shift = msOf(now) - t0;
  w.Date = class extends RD { constructor(...a) { if (a.length) super(...a); else super(RD.now() + shift); } static now() { return RD.now() + shift; } };
  return { set: (x) => { shift = msOf(x) - RD.now(); }, now: () => RD.now() + shift, RD };
}
const results = () => {
  const res = []; let fails = 0;
  return {
    ok: (name, cond, detail = "") => { res.push(`${cond ? "PASS" : "FAIL"}  ${name}${cond ? "" : `  -> ${String(typeof detail === "string" ? detail : J(detail)).slice(0, 700)}`}`); if (!cond) fails++; return !!cond; },
    info: (s) => res.push(`INFO  ${s}`),
    print: (name) => { console.log(res.join("\n")); console.log(`${name}: ${fails} failed`); return fails; },
    get fails() { return fails; },
  };
};

// ---------------- Siphon ----------------
// index.html's scripts, in its order (card/… are cards/…, the kit and photosync from apps/shared)
function siphonScripts() {
  const html = read("app/www/index.html");
  return [...html.matchAll(/<script src="([^"]+)"/g)].map((m) => m[1]).map((s) => (s === "card/appkit.js" ? "apps/shared/appkit.js" : s === "card/photosync.js" ? "apps/shared/photosync.js" : s.startsWith("card/") ? `cards/${s.slice(5)}` : `app/www/${s}`));
}
async function siphon({ files = {}, now, pro = true, remTime = "09:00", remOn = true, ls = {} } = {}) {
  for (const k of ["tanks", "log", "deleted", "supplies"]) if (!(`fishroom/${k}.json` in files)) files[`fishroom/${k}.json`] = "[]";
  const dom = new JSDOM(read("app/www/index.html").replace(/<script src="[^"]+"><\/script>/g, ""), { runScripts: "outside-only", url: "https://localhost/", pretendToBeVisual: true });
  const w = dom.window; w.fetch = async () => { throw new Error("offline"); }; w.Element.prototype.scrollIntoView = () => {}; w.scrollTo = () => {};
  const C = clock(w, now);
  w.localStorage.setItem("fishroom/pref.tipsSeen", "1");
  for (const [k, v] of Object.entries(ls)) w.localStorage.setItem(k, v);
  if (remOn) w.localStorage.setItem("fishroom/pref.reminders", J({ on: true, time: remTime }));
  Object.defineProperty(w, "crypto", { value: require("crypto").webcrypto, configurable: true }); w.TextEncoder = TextEncoder; w.Uint8Array = Uint8Array;
  const st = { plans: [], widget: 0 };
  const nextOf = (p) => { const a = (p.days || []).filter((d) => p.pro && d.remind).map((d) => d.at).sort((x, y) => x - y); return a[0] || 0; };
  const LocalNotifications = { async requestPermissions() { return { display: "granted" }; }, async checkPermissions() { return { display: "granted" }; }, async schedule() { return {}; }, async cancel() {}, async getPending() { return { notifications: [] }; } };
  const SiphonReminders = { async set({ plan }) { const p = JSON.parse(plan); st.plans.push(p); return { ok: true, enabled: true, exact: false, next: nextOf(p) }; }, async status() { return { ok: true, enabled: true, next: nextOf(st.plans[st.plans.length - 1] || {}) }; }, async openSettings() { return { ok: true }; }, async test() { return { ok: true }; }, addListener() { return { remove() {} }; } };
  const listeners = {};
  w.Capacitor = { isNativePlatform: () => true, getPlatform: () => "android", Plugins: {
    Filesystem: { async readFile({ path: p }) { if (!(p in files)) throw new Error("File does not exist"); return { data: files[p] }; }, async writeFile({ path: p, data }) { files[p] = data; return { uri: p }; }, async deleteFile() {}, async readdir() { return { files: [] }; }, async stat() { throw new Error("no"); } },
    Share: {}, Browser: {}, LocalNotifications, SiphonReminders,
    SiphonWidget: { async refresh() { st.widget++; return { ok: true }; }, async takeQueue() { return { queue: "[]", open: "" }; }, async putBack() { return { ok: true }; } },
    App: { addListener(ev, fn) { (listeners[ev] = listeners[ev] || []).push(fn); return { remove() {} }; }, async getLaunchUrl() { return null; }, async minimizeApp() {}, async exitApp() {} },
    CapacitorHttp: { async request() { throw new Error("offline"); } } } };
  w.ARC_DEVICE_DATES = true;
  const list = siphonScripts(); list.splice(list.indexOf("app/www/species.js"), 0, "app/www/species-data.js"); // (the guide data at once, as test/app-boot.js loads it)
  for (const f of list) if (fs.existsSync(path.join(ROOT, f))) w.eval(read(f));
  await tick(300);
  if (w.SiphonPro) w.SiphonPro.active = pro;
  const card = () => w.document.querySelector("fish-room-card");
  const send = (service, data) => card()._hass.connection.sendMessagePromise({ type: "call_service", domain: "script", service, service_data: data, return_response: true }).then((r) => r.response);
  const h = {
    w, files, st, card, send, tick, C, listeners,
    R: (sel) => card().shadowRoot.querySelector(sel), RA: (sel) => [...card().shadowRoot.querySelectorAll(sel)],
    recs: (n) => JSON.parse(files[`fishroom/${n}.json`] || "[]").map((x) => ({ ...x, d: JSON.parse(x.description || "{}") })),
    toast: () => (w.document.getElementById("toasttext") || {}).textContent || "",
    render: async () => { card()._render(); await tick(); },
    text: () => srText(card().shadowRoot),
    plan: async () => { const n = st.plans.length; const el = w.document.getElementById("remtime"); if (!el) return null; el.value = remTime; el.dispatchEvent(new w.Event("change")); for (let i = 0; i < 60 && st.plans.length === n; i++) await tick(40); return st.plans[st.plans.length - 1]; },
    tab: async (t) => { card().appTab(t); await tick(60); return srText(card().shadowRoot); },
    setNow: async (when) => { C.set(when); card()._render(); await tick(60); },
    resume: async () => { (listeners.resume || []).forEach((f) => f()); await tick(200); },
  };
  return h;
}
async function siphonSeed(h, tanks) {
  for (const [name, changes] of tanks) { const r = await h.send("fish_tank_update", { add: true, tank: name, changes }); if (!r || r.ok === false) throw new Error(`tank ${name}: ${J(r)}`); }
  await h.tick(60);
}
async function siphonLogs(h, list) {
  const out = [];
  for (const [tank, a] of list) { const r = await h.send("fish_log", { tank, ...a }); out.push(r); if (!r || r.ok === false) throw new Error(`log ${tank} ${J(a)}: ${J(r)}`); }
  await h.tick(60); return out;
}

// ---------------- Corkbark ----------------
const RSRC = { "reptilelogic.js": "app/www/reptilelogic.js", "sitter.js": "app/www/sitter.js", "journal.js": "cards/journal.js", "importer.js": "app/www/importer.js", "appupdate.js": "app/www/appupdate.js", "appkit.js": "apps/shared/appkit.js", "carejobs.js": "app/www/carejobs.js", "ownspkit.js": "apps/shared/ownspkit.js", "autobackup.js": "apps/shared/autobackup.js", "drivebackup.js": "app/www/drivebackup.js", "cloudui.js": "apps/shared/cloudui.js" };
async function corkbark({ now, store = {}, pro = true, setup } = {}) {
  const WWW = path.join(ROOT, "apps/reptile/www");
  const html = fs.readFileSync(path.join(WWW, "index.html"), "utf8");
  const dom = new JSDOM(html.replace(/<script src="[^"]+"><\/script>/g, ""), { runScripts: "outside-only", url: "https://localhost/", pretendToBeVisual: true });
  const w = dom.window;
  const C = clock(w, now);
  Object.keys(store).forEach((k) => w.localStorage.setItem(k, store[k]));
  w.__now = () => C.now(); w.__noDownload = true; w.__reptileManualStart = true; w.fetch = async () => ({ ok: false }); w.scrollTo = () => {};
  const sched = [], listeners = {};
  if (setup) setup(w);
  if (!w.Capacitor) w.Capacitor = { isNativePlatform: () => true, getPlatform: () => "android", Plugins: { LocalNotifications: { async checkPermissions() { return { display: "granted" }; }, async requestPermissions() { return { display: "granted" }; }, async schedule({ notifications }) { sched.push(notifications); return {}; }, async cancel() {}, async getPending() { return { notifications: [] }; }, async registerActionTypes() {}, addListener() { return { remove() {} }; } }, App: { addListener(ev, fn) { (listeners[ev] = listeners[ev] || []).push(fn); return { remove() {} }; } }, Filesystem: { async readFile() { throw new Error("none"); }, async writeFile() { return {}; } } } };
  for (const f of (html.match(/<script src="([^"]+)"/g) || []).map((x) => x.slice(13, -1))) {
    const p = RSRC[f] ? path.join(ROOT, RSRC[f]) : path.join(WWW, f);
    if (f === "config.js" && !fs.existsSync(p)) { w.REPTILE_CONFIG = JSON.parse(read("apps/reptile/app.config.json")); continue; }
    if (fs.existsSync(p)) w.eval(fs.readFileSync(p, "utf8"));
  }
  await w.__reptileStart();
  const R = w.__reptile;
  if (pro) { R.db.settings.pro = true; }
  const $ = (s) => w.document.querySelector(s), $$ = (s) => [...w.document.querySelectorAll(s)];
  const click = async (s) => { const el = typeof s === "string" ? $(s) : s; if (!el) throw new Error("no element " + s); el.click(); await tick(30); };
  const fill = (id, v) => { const el = w.document.getElementById(id); if (!el) throw new Error("no field " + id); el.value = v; };
  const addAnimal = async (name, f = {}) => { await click('[data-act="tab"][data-t="animals"]'); await click('[data-act="addanimal"]'); fill("a_name", name); for (const [k, v] of Object.entries(f)) fill(k, v); await click('[data-act="save"]'); };
  const tab = async (n) => { R.refresh(); R.render(); await click(`[data-act="tab"][data-t="${n}"]`); return sq(($("main") || w.document.body).textContent); };
  const text = () => sq(($("main") || w.document.body).textContent);
  const toast = () => (w.document.getElementById("toastmsg") || {}).textContent || "";
  const setNow = (x) => { C.set(x); R.refresh(); R.render(); };
  const dump = () => { const o = {}; for (let i = 0; i < w.localStorage.length; i++) { const k = w.localStorage.key(i); o[k] = w.localStorage.getItem(k); } return o; };
  return { w, $, $$, click, fill, R, addAnimal, tab, text, toast, setNow, C, sched, dump, tick, listeners };
}

// ---------------- Leaflitter ----------------
// test/iso-boot.js's script list (read-only), with a movable clock
function isoScripts() {
  const src = read("test/iso-boot.js"), m = /const SCRIPTS = (\[[^\]]+\])/.exec(src);
  return JSON.parse(m[1]);
}
async function leaflitter({ files = {}, now, freeColonies, ls = null, pro = true } = {}) {
  const dom = new JSDOM(read("apps/isopod/src/index.html").replace(/<script src="[^"]+"><\/script>/g, ""), { runScripts: "outside-only", url: "https://localhost/", pretendToBeVisual: true });
  const w = dom.window; w.fetch = async () => { throw new Error("offline"); }; w.Element.prototype.scrollIntoView = () => {}; w.scrollTo = () => {};
  const C = clock(w, now);
  if (ls) for (const [k, v] of Object.entries(ls)) w.localStorage.setItem(k, v);
  const widget = [], pending = new Map(), listeners = {};
  w.Capacitor = { isNativePlatform: () => true, getPlatform: () => "android", Plugins: {
    Filesystem: { async readFile({ path: p }) { if (!(p in files)) throw new Error("File does not exist"); return { data: files[p] }; }, async writeFile({ path: p, data, directory }) { if (directory === "CACHE") return { uri: `file:///cache/${p}` }; files[p] = data; return { uri: p }; } },
    Share: { async share() { return {}; } },
    IsoWidget: { async update({ json }) { widget.push(JSON.parse(json)); return { ok: true }; } },
    LocalNotifications: { async checkPermissions() { return { display: "granted" }; }, async requestPermissions() { return { display: "granted" }; },
      async cancel({ notifications }) { const ids = new Set(notifications.map((x) => x.id)); for (const k of [...pending.keys()]) if (ids.has(k)) pending.delete(k); }, async schedule({ notifications }) { notifications.forEach((x) => pending.set(x.id, x)); return {}; } },
    App: { addListener(ev, fn) { (listeners[ev] = listeners[ev] || []).push(fn); return { remove() {} }; }, async minimizeApp() {} } } };
  w.ARC_DEVICE_DATES = true; w.__isoTapGuardMs = 0;
  const cfg = JSON.parse(read("apps/isopod/app.config.json"));
  w.ISO_CONFIG = { appId: "app.onemoretank.isopods", appName: "Leaflitter", developer: "One More Tank Studio", feedbackEmail: "help@example.com", freeColonies: freeColonies || cfg.freeColonies, proOnSale: false, products: { lifetime: "isopod_pro", sub: "isopod_pro_sub" }, build: { number: 10, commit: "abc1234", date: "2026-12-31", test: pro } };
  for (const f of isoScripts()) w.eval(read(f));
  for (let i = 0; i < 40 && !w.document.querySelector("isopod-room-card"); i++) await tick(20);
  await tick(120);
  const card = w.document.querySelector("isopod-room-card");
  const sr = () => card.shadowRoot;
  const $ = (sel) => sr().querySelector(sel), $$ = (sel) => [...sr().querySelectorAll(sel)];
  const click = async (el, ms = 60) => { if (typeof el === "string") el = $(el); if (!el) throw new Error("no element to click"); el.click(); await tick(ms); };
  const tab = async (t) => { await click(`.iso-nav [data-tab="${t}"]`); return srText(sr()); };
  const toast = () => (w.document.getElementById("toast").classList.contains("hidden") ? "" : w.document.getElementById("toastmsg").textContent);
  const setNow = async (x) => { C.set(x); card._render(); await tick(60); };
  const text = () => srText(sr());
  const lists = () => w.IsoApp.store.lists;
  return { w, card, sr, $, $$, click, tab, toast, setNow, text, files, widget, pending, listeners, C, lists, tick };
}

module.exports = { vtext, srText, ROOT, read, tick, J, sq, setTZ, TZ, clock, results, siphon, siphonSeed, siphonLogs, corkbark, leaflitter };
