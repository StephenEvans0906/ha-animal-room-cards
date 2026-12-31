// Shared boot for the Isopod app tests (test950-999): apps/isopod/src/index.html with its scripts (built the way
// apps/isopod/scripts/build.js builds www, the shared look kit apps/shared/appkit.js included, in index.html's order), in jsdom, the phone's files in memory, a fixed clock (Thu Dec 24 2026, 10:00),
// Android Back as `back()`. Not a test itself.
const fs = require("fs");
const path = require("path");
const { JSDOM } = require("/root/w/r13aw/node_modules/jsdom");
const ROOT = "/root/w/r13a/repro/e1/builds/room-ios101";
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8");
const tick = (ms = 40) => new Promise((r) => setTimeout(r, ms));
const NOW = "2026-12-24T10:00:00";
const SCRIPTS = ["cards/shared.js", "app/www/isopodlogic.js", "app/www/carejobs.js", "apps/isopod/src/isobreed.js", "apps/shared/appkit.js", "apps/isopod/src/isolayout.js", "apps/isopod/src/isotend.js", "apps/isopod/src/isoguide-data.js", "apps/isopod/src/isoguide.js", "apps/shared/ownspkit.js", "apps/isopod/src/isoownsp.js", "apps/isopod/src/isoarrive.js", "cards/isopod-room-card.js", "apps/isopod/src/isocharts.js", "apps/isopod/src/isolabel.js", "apps/isopod/src/isosell.js", "cards/phototimeline.js", "app/www/store.js", "apps/shared/autobackup.js", "app/www/drivebackup.js", "apps/shared/cloudui.js", "apps/isopod/src/isoscripts.js", "app/www/importer.js", "apps/isopod/src/isoimport.js", "apps/isopod/src/isohass.js", "apps/isopod/src/isobilling.js", "cards/journal.js", "app/www/sitter.js", "apps/isopod/src/isositter.js", "apps/isopod/src/isoroom.js", "app/www/photokeeper.js", "app/www/appupdate.js", "apps/isopod/src/isoapp.js"];
async function boot({ guards = false, files = {}, now = NOW, test = true, freeColonies = JSON.parse(read("apps/isopod/app.config.json")).freeColonies, previewFree = false, native = true, notify = "granted", proOnSale = false, store = null, skip = [], build = {}, ls = null, setup = null } = {}) {
  const dom = new JSDOM(read("apps/isopod/src/index.html").replace(/<script src="[^"]+"><\/script>/g, ""), { runScripts: "outside-only", url: "https://localhost/", pretendToBeVisual: true });
  const w = dom.window; w.fetch = async () => { throw new Error("offline"); }; w.Element.prototype.scrollIntoView = () => {}; w.scrollTo = () => {};
  const RD = w.Date, t0 = RD.now(), fixed = new RD(now).getTime();
  w.Date = class extends RD { constructor(...a) { if (a.length) super(...a); else super(fixed + RD.now() - t0); } static now() { return fixed + RD.now() - t0; } };
  if (previewFree) w.localStorage.setItem("isopod/previewFree", "1");
  if (ls) for (const [k, v] of Object.entries(ls)) w.localStorage.setItem(k, v); // (a phone's page storage, test1802)
  const backs = [], shared = [], widget = [], opened = [], left = { n: 0 }, pending = new Map();
  w.__openUrl = (u) => opened.push(u);
  w.Capacitor = { isNativePlatform: () => native, Plugins: {
    Filesystem: { async readFile({ path: p }) { if (!(p in files)) throw new Error("File does not exist"); return { data: files[p] }; }, async writeFile({ path: p, data, directory }) { if (directory === "CACHE") { shared.push({ name: p, data }); return { uri: `file:///cache/${p}` }; } files[p] = data; return { uri: p }; } },
    Share: { async share(o) { shared.push({ share: o }); return {}; } },
    IsoWidget: { async update({ json }) { widget.push(JSON.parse(json)); return { ok: true }; } },
    LocalNotifications: { async checkPermissions() { return { display: notify === "granted" ? "granted" : "prompt" }; }, async requestPermissions() { return { display: notify }; },
      async cancel({ notifications }) { const ids = new Set(notifications.map((x) => x.id)); for (const k of [...pending.keys()]) if (ids.has(k)) pending.delete(k); }, async schedule({ notifications }) { notifications.forEach((x) => pending.set(x.id, x)); return {}; } },
    ...(store ? { NativePurchases: store } : {}),
    App: { addListener(ev, fn) { if (ev === "backButton") backs.push(fn); return { remove() {} }; }, async minimizeApp() { left.n++; } } } };
  if (setup) setup(w); // (test1901: an IndexedDB and a fuller Filesystem)
  w.ARC_DEVICE_DATES = true;
  if (!guards) w.__isoTapGuardMs = 0; // scripted taps come faster than a person's: the double-tap guards are off unless asked
  w.ISO_CONFIG = { appId: "app.onemoretank.isopods", appName: "Leaflitter", developer: "One More Tank Studio", feedbackEmail: "help@example.com", freeColonies, proOnSale, products: { lifetime: "isopod_pro", sub: "isopod_pro_sub" }, build: { number: 7, commit: "abc1234", date: "2026-12-24", test, ...build } };
  for (const f of SCRIPTS) if (!skip.includes(f)) w.eval(read(f));
  for (let i = 0; i < 40 && !w.document.querySelector("isopod-room-card"); i++) await tick(20);
  await tick(80);
  const card = w.document.querySelector("isopod-room-card");
  const sr = () => card.shadowRoot;
  const $ = (sel) => sr().querySelector(sel);
  const $$ = (sel) => [...sr().querySelectorAll(sel)];
  const click = async (el, ms = 60) => { if (typeof el === "string") el = $(el); if (!el) throw new Error("no element to click"); el.click(); await tick(ms); };
  const back = async () => { const e = { canGoBack: w.history.length > 1 }; backs.forEach((f) => f(e)); await tick(60); };
  const toast = () => (w.document.getElementById("toast").classList.contains("hidden") ? "" : w.document.getElementById("toastmsg").textContent);
  const tab = async (t) => click(`.iso-nav [data-tab="${t}"]`);
  const type = (sel, v) => { const el = typeof sel === "string" ? $(sel) : sel; el.value = v; el.dispatchEvent(new w.Event("input", { bubbles: true })); el.dispatchEvent(new w.Event("change", { bubbles: true })); };
  const lists = () => w.IsoApp.store.lists;
  const bins = () => lists().tanks.map((x) => ({ name: x.summary, status: x.status, d: JSON.parse(x.description || "{}") }));
  return { pending, dom, w, card, sr, $, $$, click, back, toast, tab, type, files, shared, widget, opened, left, lists, bins, tick };
}
let failed = 0;
const check = (ok, msg) => { if (ok) console.log(`ok - ${msg}`); else { failed++; console.log(`FAIL - ${msg}`); } };
const done = (name) => { if (failed) { console.log(`${name}: ${failed} failed`); process.exit(1); } console.log(`${name}: all passed`); process.exit(0); };
module.exports = { boot, tick, check, done, read, ROOT, SCRIPTS };
