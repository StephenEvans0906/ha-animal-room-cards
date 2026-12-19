// Boots the real Siphon app shell (app/www/index.html + the card + store/localhass/sync/app.js) in jsdom, phone-only,
// with fake Capacitor plugins (as /root/w/dr/reports/2026-12-18-F/duet-F-walk.js and test/test66.js do), a movable
// clock (window Date shifted by whole days) and the Android back button captured from App.addListener("backButton").
// REPO = the checkout to test (default /root/w/w1w-D).
const fs = require("fs");
const path = require("path");
const REPO = process.env.REPO || "/root/w/w1w-D";
const { JSDOM } = require(path.join(REPO, "node_modules/jsdom"));
const J = JSON.stringify, P = JSON.parse;
const read = (p) => fs.readFileSync(path.join(REPO, p), "utf8");
const tick = (ms = 60) => new Promise((r) => setTimeout(r, ms));
const DAY = 864e5;

async function boot(files = {}, { pro = true, dayShift = 0 } = {}) {
  for (const k of ["tanks", "log", "deleted", "supplies"]) if (!(`fishroom/${k}.json` in files)) files[`fishroom/${k}.json`] = "[]";
  const dom = new JSDOM(read("app/www/index.html").replace(/<script src="[^"]+"><\/script>/g, ""), { runScripts: "outside-only", url: "https://localhost/" });
  const w = dom.window; w.fetch = async () => { throw new Error("x"); }; w.Element.prototype.scrollIntoView = () => {}; w.scrollTo = () => {};
  Object.defineProperty(w, "crypto", { value: require("crypto").webcrypto, configurable: true }); w.TextEncoder = TextEncoder; w.Uint8Array = Uint8Array;
  // a clock that can be moved: shift is whole days (plus a fixed 10:00 local time so day edges don't flake)
  const RD = w.Date; const clock = { shift: dayShift * DAY };
  const base = (() => { const d = new RD(); d.setHours(10, 0, 0, 0); return d.getTime() - RD.now(); })();
  w.Date = class extends RD { constructor(...a) { if (a.length) super(...a); else super(RD.now() + base + clock.shift); } static now() { return RD.now() + base + clock.shift; } };
  const opened = [], listeners = {};
  w.open = (u) => { opened.push(u); return null; };
  const notif = { scheduled: [], perm: "granted" };
  w.Capacitor = { isNativePlatform: () => true, Plugins: {
    Filesystem: { async readFile({ path: p }) { if (!(p in files)) throw new Error("File does not exist"); return { data: files[p] }; }, async writeFile({ path: p, data }) { files[p] = data; return { uri: p }; } },
    Share: { async share(x) { opened.push("share:" + (x.title || x.url || "")); } }, Browser: { async open({ url }) { opened.push(url); } },
    App: { addListener(n, fn) { (listeners[n] = listeners[n] || []).push(fn); return { remove() {} }; }, async getLaunchUrl() { return null; }, async minimizeApp() { opened.push("minimized"); } }, CapacitorHttp: { async request() { throw new Error("offline"); } },
    LocalNotifications: { async checkPermissions() { return { display: notif.perm }; }, async requestPermissions() { return { display: notif.perm }; }, async schedule({ notifications }) { notif.scheduled.push(...notifications); return {}; }, async cancel() {}, async getPending() { return { notifications: notif.scheduled }; }, async createChannel() {} },
    Device: { async getInfo() { return { model: "Pixel 7", osVersion: "15", platform: "android" }; } },
  } };
  w.ARC_DEVICE_DATES = true; w.SIPHON_FEEDBACK_EMAIL = "test@example.invalid";
  const toasts = [];
  w.document.addEventListener("hass-notification", (e) => toasts.push((e.detail && e.detail.message) || ""));
  for (const f of ["cards/shared.js", "cards/animal-room-cards.js", "app/www/store.js", "app/www/fishlogic.js", "app/www/localhass.js", "app/www/haauth.js", "app/www/sync.js", "app/www/app.js"]) w.eval(read(f));
  await tick(250);
  const tt = w.document.getElementById("toasttext");
  if (tt) new w.MutationObserver(() => { const m = tt.textContent; if (m && toasts[toasts.length - 1] !== m) toasts.push(m); }).observe(tt, { childList: true, characterData: true, subtree: true });
  if (w.SiphonPro) w.SiphonPro.active = pro;
  const card = () => w.document.querySelector("fish-room-card");
  const R = () => card().shadowRoot;
  const h = { w, files, opened, notif, toasts, card, R, clock, listeners, $: (id) => R().getElementById(id), $a: (id) => w.document.getElementById(id) };
  h.today = () => { const d = new w.Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
  // move the clock to "day n" (n days after the start shift) and redraw like a midnight would
  h.setDay = async (n) => { clock.shift = (dayShift + n) * DAY; const c = card(); if (c && c._render) c._render(); await tick(80); };
  h.androidBack = async () => { for (const fn of listeners.backButton || []) fn(); await tick(120); };
  h.esc = async () => { const r = R(); const el = r.activeElement || r.getElementById("ov") || r.querySelector("ha-card"); el.dispatchEvent(new w.KeyboardEvent("keydown", { key: "Escape", bubbles: true, composed: true })); await tick(120); };
  h.tanks = () => P(files["fishroom/tanks.json"]).map((x) => P(x.description));
  h.logs = () => P(files["fishroom/log.json"]).map((x) => ({ uid: x.uid, summary: x.summary, ...P(x.description) }));
  h.tank = (name) => h.tanks().find((t) => t.name === name);
  h.count = (tank, name) => { const t = h.tank(tank); const r = t && (t.livestock || []).find((x) => x.name === name); return r ? r.count : undefined; };
  h.modalText = () => { const m = R().querySelector(".modal"); return m ? m.textContent.replace(/\s+/g, " ").trim() : "(no popup)"; };
  h.title = () => { const m = R().getElementById("mtitle"); return m ? m.textContent.trim() : "(no popup)"; };
  return h;
}

const steps = [], silent = [];
async function act(h, name, fn, { expectToast = true, wait = 150 } = {}) {
  const before = h.toasts.length; let err = null;
  try { await fn(); } catch (e) { err = e; }
  await tick(wait);
  const said = h.toasts.slice(before);
  steps.push({ name, said, err: err && String(err.message || err) });
  console.log(`• ${name}${err ? `  !! ERROR ${err.message || err}` : ""}${said.length ? "\n    " + said.map((x) => `toast: ${x}`).join("\n    ") : "  (no toast)"}`);
  if (expectToast && !said.length) silent.push(name);
  return said;
}
const set = (h, id, v, ev = "input", root) => { const el = (root || h.R()).getElementById(id); if (!el) throw new Error(`#${id} not on screen`); el.value = v; el.dispatchEvent(new h.w.Event(ev, { bubbles: true })); if (ev !== "change") el.dispatchEvent(new h.w.Event("change", { bubbles: true })); };
const click = (h, id, root) => { const el = (root || h.R()).getElementById(id); if (!el) throw new Error(`#${id} not on screen`); el.click(); };
const clickSel = (h, sel) => { const el = h.R().querySelector(sel); if (!el) throw new Error(`${sel} not on screen`); el.click(); };
const clickText = (h, sel, re) => { const el = [...h.R().querySelectorAll(sel)].find((x) => re.test(x.textContent)); if (!el) throw new Error(`no ${sel} with ${re}`); el.click(); return el; };
const openTank = (h, name) => { const b = [...h.R().querySelectorAll("[data-open]")].find((x) => x.textContent.includes(name)); if (!b) throw new Error(`tank ${name} not on screen`); b.click(); };
const pickEv = (h, ev) => set(h, "ev", ev, "change");
const txt = (el) => (el ? el.textContent.replace(/\s+/g, " ").trim() : "");
module.exports = { boot, act, set, click, clickSel, clickText, openTank, pickEv, tick, txt, steps, silent, J, P, REPO, read, DAY };
