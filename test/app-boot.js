// Shared boot for the Redesign B tests (test511-549): the app (app/www/index.html + its scripts, with card/applayout.js,
// so the card draws the app layout: bottom bar, Today, Tanks, Money, More) in jsdom, the phone's files in memory, a fixed
// clock (Sun Dec 20 2026, 10:00), the shared look kit (apps/shared/appkit.js, before shared.js as index.html loads it; kit: false leaves it out), and Android Back as `back()` (true: the app handled it; false: it would leave).
// Not a test itself.
const fs = require("fs");
const path = require("path");
const { JSDOM } = require("jsdom");
const read = (p) => fs.readFileSync(path.join(__dirname, "..", p), "utf8");
const tick = (ms = 40) => new Promise((r) => setTimeout(r, ms));
const NOW = "2026-12-20T10:00:00";
async function boot({ files = {}, pro = true, tipsSeen = true, layout = true, now = NOW, widgetOpen = "", before = null, extra = [], kit = true, lazySpecies = null } = {}) {
  for (const k of ["tanks", "log", "deleted", "supplies"]) if (!(`fishroom/${k}.json` in files)) files[`fishroom/${k}.json`] = "[]";
  const dom = new JSDOM(read("app/www/index.html").replace(/<script src="[^"]+"><\/script>/g, ""), { runScripts: "outside-only", url: "https://localhost/", pretendToBeVisual: true });
  const w = dom.window; w.fetch = async () => { throw new Error("x"); }; w.Element.prototype.scrollIntoView = () => {}; w.scrollTo = () => {};
  const RD = w.Date, t0 = RD.now(), fixed = new RD(now).getTime();
  w.Date = class extends RD { constructor(...a) { if (a.length) super(...a); else super(fixed + RD.now() - t0); } static now() { return fixed + RD.now() - t0; } };
  const ND = global.__realDate || (global.__realDate = global.Date), n0 = ND.now();
  global.Date = class extends ND { constructor(...a) { if (a.length) super(...a); else super(fixed + ND.now() - n0); } static now() { return fixed + ND.now() - n0; } };
  if (tipsSeen) w.localStorage.setItem("fishroom/pref.tipsSeen", "1");
  Object.defineProperty(w, "crypto", { value: require("crypto").webcrypto, configurable: true }); w.TextEncoder = TextEncoder; w.Uint8Array = Uint8Array;
  const backs = [], left = { n: 0 };
  w.Capacitor = { isNativePlatform: () => true, Plugins: {
    Filesystem: { async readFile({ path: p }) { if (!(p in files)) throw new Error("File does not exist"); return { data: files[p] }; }, async writeFile({ path: p, data }) { files[p] = data; return { uri: p }; } },
    Share: {}, Browser: {},
    SiphonWidget: { async refresh() { return { ok: true }; }, async takeQueue() { const o = widgetOpen; widgetOpen = ""; return { queue: "[]", open: o }; }, async putBack() { return { ok: true }; } },
    App: { addListener(ev, fn) { if (ev === "backButton") backs.push(fn); return { remove() {} }; }, async getLaunchUrl() { return null; }, async minimizeApp() { left.n++; }, async exitApp() { left.n++; } },
    CapacitorHttp: { async request() { throw new Error("offline"); } } } };
  w.ARC_DEVICE_DATES = true;
  const list = [...(kit ? ["apps/shared/appkit.js"] : []), "app/www/carejobs.js", "cards/shared.js", "cards/calculators.js", ...(layout ? ["cards/applayout.js"] : []), "cards/animal-room-cards.js", "app/www/species-data.js", "app/www/species.js", "app/www/store.js", "app/www/fishlogic.js", "app/www/localhass.js", "app/www/haauth.js", "app/www/sync.js", "app/www/app.js"];
  // lazySpecies: { delay, fail } loads the guide data the way the phone does (test5200): not at start; the first reader
  // adds a <script src="species-data.js"> (SpeciesData.need), which this runs after `delay` ms (or fails). asked: the srcs.
  const asked = [];
  if (lazySpecies) {
    list.splice(list.indexOf("app/www/species-data.js"), 1);
    w.SPECIES_DATA_SRC = "species-data.js";
    const ap = w.document.head.appendChild.bind(w.document.head);
    w.document.head.appendChild = (el) => {
      if (el && el.tagName === "SCRIPT" && el.src) {
        asked.push(el.getAttribute("src"));
        setTimeout(() => { if (lazySpecies.fail) { if (el.onerror) el.onerror(new w.Event("error")); return; } w.eval(read("app/www/species-data.js")); if (el.onload) el.onload(); }, lazySpecies.delay || 300);
        return el;
      }
      return ap(el);
    };
  }
  if (before) before(w); // (a test's own additions: an IndexedDB, more of the Filesystem, ...)
  list.splice(list.indexOf("app/www/app.js"), 0, ...extra); // (and more of the app's scripts, before app.js)
  for (const f of list) if (fs.existsSync(path.join(__dirname, "..", f))) w.eval(read(f));
  await tick(250);
  w.SiphonPro.active = pro;
  const $ = (id) => w.document.getElementById(id);
  const card = () => w.document.querySelector("fish-room-card");
  const root = () => card().shadowRoot;
  const R = (sel) => root().querySelector(sel);
  const RA = (sel) => [...root().querySelectorAll(sel)];
  const list2 = (n) => JSON.parse(files[`fishroom/${n}.json`] || "[]");
  const recs = (n) => list2(n).map((x) => ({ ...x, d: JSON.parse(x.description || "{}") }));
  const send = (service, data) => card()._hass.connection.sendMessagePromise({ type: "call_service", domain: "script", service, service_data: data, return_response: true }).then((r) => r.response);
  const toast = () => $("toasttext").textContent;
  const tap = async (el, ms = 60) => { if (typeof el === "string") el = R(el) || w.document.querySelector(el); if (!el) throw new Error("nothing to tap"); el.click(); await tick(ms); };
  // Android Back: the app's own handler (what MainActivity's back would call); counts a leave
  const back = async () => { const n = left.n; backs.forEach((f) => f()); await tick(60); return left.n === n; };
  const shown = (el) => !!el && !el.closest(".hidden") && !el.closest("[hidden]");
  const sq = (s) => String(s || "").replace(/\s+/g, " ").trim();
  return { w, files, asked, $, card, root, R, RA, list: list2, recs, send, toast, tap, back, left, shown, sq, tick, render: async () => { card()._render(); await tick(); } };
}
// a few tanks through the app's own scripts (as Try Sample Tanks writes them)
async function seed(h) {
  const tank = (name, changes) => h.send("fish_tank_update", { add: true, tank: name, changes });
  const log = (t, a) => h.send("fish_log", { tank: t, ...a });
  const gear = (name, kind, every) => ({ name, kind, every });
  const wp = { waterPreset: "planted", waterParams: [{ k: "temp", lo: 72, hi: 80 }, { k: "ph", lo: 6, hi: 7.2 }, { k: "no3", lo: 0, hi: 20 }] };
  const ok = (r) => { if (!r || r.ok === false) throw new Error(JSON.stringify(r)); return r; };
  ok(await tank("Black Rose", { group: "Fish", started: "2025-03-15", ...wp, size: "40 gal", volume: 40, volumeUnit: "gal", wcDays: 7, feedDays: 1, food: "Micro Pellets", livestock: [], equipmentList: [gear("Canister Filter", "canister", 30)] }));
  ok(await tank("Murder Bowl", { group: "Invert", started: "2026-01-12", size: "29 gal", wcDays: 10, livestock: [], equipmentList: [gear("HOB Filter", "hob", 30)] }));
  ok(await tank("Lotl Lounge", { group: "Amphibian", size: "40 gal", wcDays: 7, feedDays: 2, food: "Axolotl Pellets", livestock: [] }));
  ok(await log("Black Rose", { type: "added", what: "Ember Tetras", count: 12, date: "2026-11-01", extra: { cat: "Fish" } }));
  ok(await log("Black Rose", { type: "wc", pct: 30, date: "2026-12-12" }));
  ok(await log("Murder Bowl", { type: "wc", pct: 50, date: "2026-12-01" }));
  ok(await log("Lotl Lounge", { type: "wc", pct: 30, date: "2026-12-18" }));
  ok(await log("Black Rose", { type: "test", date: "2026-12-18", extra: { p_temp: 79, p_ph: 6.9, p_no3: 25 } }));
  ok(await log("Lotl Lounge", { type: "feed", what: "Axolotl Pellets", date: "2026-12-20" }));
  await h.tick(80);
}
module.exports = { boot, seed, tick, read, NOW };
