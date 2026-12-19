// Boot the real Siphon app shell (app/www/index.html + card + store + app.js) in jsdom with fake Capacitor plugins
// and a fake clock (every page shares one offset). Based on reports/2026-12-18-F/duet-F-walk.js.
process.env.TZ = process.env.TZ || "America/Phoenix";
const fs = require("fs"), path = require("path");
const ROOT = process.env.REPO || process.cwd();
const { JSDOM } = require(path.join(ROOT, "node_modules/jsdom"));
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");
const tick = (ms = 60) => new Promise((r) => setTimeout(r, ms));
const RealDate = Date;
let OFF = 0;
const pages = [];
const clockSrc = `(function(){const R=Date;class D extends R{constructor(...a){if(!a.length)super(R.now()+(window.__OFF||0));else super(...a);}static now(){return R.now()+(window.__OFF||0);}}D.UTC=R.UTC;D.parse=R.parse;window.Date=D;})();`;
// a local wall-clock time ("2026-12-19T07:30") in TZ
const localMs = (s) => new RealDate(s).getTime();
const now = () => RealDate.now() + OFF;
// Android: pending notifications that come due when the clock passes them are "shown"
const notif = { pending: [], shown: [], perm: "granted" };
function setNow(s) {
  const ms = typeof s === "number" ? s : localMs(s);
  OFF = ms - RealDate.now(); pages.forEach((w) => { w.__OFF = OFF; });
  const due = notif.pending.filter((n) => new RealDate(n.schedule.at).getTime() <= ms);
  notif.pending = notif.pending.filter((n) => !due.includes(n));
  due.sort((a, b) => new RealDate(a.schedule.at) - new RealDate(b.schedule.at)).forEach((n) => notif.shown.push({ at: fmt(n.schedule.at), body: n.body }));
}
const fmt = (d) => { d = new RealDate(d); const p = (x) => String(x).padStart(2, "0"); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`; };

async function boot(files = {}, ls = {}) {
  for (const k of ["tanks", "log", "deleted", "supplies"]) if (!(`fishroom/${k}.json` in files)) files[`fishroom/${k}.json`] = "[]";
  const dom = new JSDOM(read("app/www/index.html").replace(/<script src="[^"]+"><\/script>/g, ""), { runScripts: "outside-only", url: "https://localhost/", pretendToBeVisual: true });
  const w = dom.window; w.__OFF = OFF; w.eval(clockSrc); pages.push(w);
  for (const [k, v] of Object.entries(ls)) w.localStorage.setItem(k, v);
  w.fetch = async () => { throw new Error("x"); }; w.Element.prototype.scrollIntoView = () => {}; w.scrollTo = () => {};
  Object.defineProperty(w, "crypto", { value: require("crypto").webcrypto, configurable: true }); w.TextEncoder = TextEncoder; w.Uint8Array = Uint8Array;
  const listeners = {};
  w.Capacitor = { isNativePlatform: () => true, Plugins: {
    Filesystem: { async readFile({ path: p }) { if (!(p in files)) throw new Error("File does not exist"); return { data: files[p] }; }, async writeFile({ path: p, data }) { files[p] = data; return { uri: p }; }, async deleteFile({ path: p }) { delete files[p]; }, async stat({ path: p }) { if (!(p in files)) throw new Error("File does not exist"); return { size: files[p].length }; } },
    Share: { async share() {} }, Browser: { async open() {} },
    App: { addListener(ev, cb) { (listeners[ev] = listeners[ev] || []).push(cb); return { remove() {} }; }, async getLaunchUrl() { return null; } }, CapacitorHttp: { async request() { throw new Error("offline"); } },
    LocalNotifications: {
      async checkPermissions() { return { display: notif.perm }; }, async requestPermissions() { return { display: notif.perm }; },
      async schedule({ notifications }) { for (const n of notifications) { notif.pending = notif.pending.filter((x) => x.id !== n.id); if (new RealDate(n.schedule.at).getTime() <= now() + 10000 && n.id === 7099) { notif.shown.push({ at: fmt(n.schedule.at), body: n.body }); continue; } notif.pending.push(n); } return {}; },
      async cancel({ notifications }) { const ids = new Set(notifications.map((x) => x.id)); notif.pending = notif.pending.filter((x) => !ids.has(x.id)); },
      async getPending() { return { notifications: notif.pending.slice() }; }, async createChannel() {},
    },
    Device: { async getInfo() { return { model: "Pixel 7", osVersion: "15", platform: "android" }; } },
  } };
  w.ARC_DEVICE_DATES = true;
  const toasts = [];
  w.document.addEventListener("hass-notification", (e) => toasts.push((e.detail && e.detail.message) || ""));
  for (const f of ["cards/shared.js", "cards/animal-room-cards.js", "app/www/store.js", "app/www/fishlogic.js", "app/www/localhass.js", "app/www/haauth.js", "app/www/sync.js", "app/www/app.js"]) w.eval(read(f));
  await tick(300);
  const tt = w.document.getElementById("toasttext");
  if (tt) new w.MutationObserver(() => { const m = tt.textContent; if (m && toasts[toasts.length - 1] !== m) toasts.push(m); }).observe(tt, { childList: true, characterData: true, subtree: true });
  if (w.SiphonPro) w.SiphonPro.active = true;
  const card = () => w.document.querySelector("fish-room-card");
  const R = () => card().shadowRoot;
  const h = { w, files, toasts, listeners, card, R, $: (id) => R().getElementById(id), $a: (id) => w.document.getElementById(id) };
  h.resume = async () => { for (const cb of listeners.resume || []) cb(); await tick(2600); };
  h.lsDump = () => { const o = {}; for (let i = 0; i < w.localStorage.length; i++) { const k = w.localStorage.key(i); o[k] = w.localStorage.getItem(k); } return o; };
  return h;
}
const set = (h, id, v, ev = "input", root) => { const el = (root || h.R()).getElementById(id); if (!el) throw new Error(`#${id} not on screen`); el.value = v; el.dispatchEvent(new h.w.Event(ev, { bubbles: true })); if (ev !== "change") el.dispatchEvent(new h.w.Event("change", { bubbles: true })); };
const setEl = (h, el, v) => { el.value = v; el.dispatchEvent(new h.w.Event("input", { bubbles: true })); el.dispatchEvent(new h.w.Event("change", { bubbles: true })); };
const click = (h, id, root) => { const el = (root || h.R()).getElementById(id); if (!el) throw new Error(`#${id} not on screen`); el.click(); };
const clickSel = (h, sel) => { const el = h.R().querySelector(sel); if (!el) throw new Error(`${sel} not on screen`); el.click(); };
const byText = (h, sel, re) => [...h.R().querySelectorAll(sel)].find((x) => re.test(x.textContent));
const openTank = async (h, name) => { if (h.$("ov")) { click(h, "close"); await tick(); } const b = [...h.R().querySelectorAll(".tile[data-open]")].find((x) => x.querySelector(".tname") && x.querySelector(".tname").textContent.trim() === name); if (!b) throw new Error(`tank ${name} not on screen`); b.click(); await tick(); };
const closeAll = async (h) => { for (let i = 0; i < 3 && h.$("ov"); i++) { click(h, "close"); await tick(); } };
const T = (el) => (el ? el.textContent.replace(/\s+/g, " ").trim() : "");
const kids = (el) => [...el.children].map(T).filter(Boolean).join(" | ");
module.exports = { boot, set, setEl, click, clickSel, byText, openTank, closeAll, T, kids, tick, setNow, notif, fmt, localMs, now, RealDate, ROOT };
