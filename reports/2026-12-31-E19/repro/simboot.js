// E5 sim boot: test/iso-boot.js (the repo's own Leaflitter boot with the kit) copied, with a clock that can move
// (setNow / addDays) and a cold restart that keeps the phone's files (restart). REPO = the checkout (default /root/w/e19w).
const fs = require("fs"), path = require("path");
const REPO = process.env.REPO || "/root/w/e19w";
const { JSDOM } = require(path.join(REPO, "node_modules/jsdom"));
const B = require(path.join(REPO, "test/iso-boot.js"));
const cache = {};
// every script index.html loads, in its order (test/iso-boot.js leaves out phototimeline.js and appupdate.js)
const SCRIPTS = B.SCRIPTS.slice(); SCRIPTS.splice(SCRIPTS.indexOf("apps/isopod/src/isosell.js") + 1, 0, "cards/phototimeline.js"); SCRIPTS.splice(SCRIPTS.indexOf("apps/isopod/src/isoapp.js"), 0, "app/www/appupdate.js");
const read = (p) => cache[p] || (cache[p] = fs.readFileSync(path.join(REPO, p), "utf8"));
const tick = (ms = 40) => new Promise((r) => setTimeout(r, ms));
async function boot({ files = {}, now = "2027-01-01T08:00:00", pro = true, freeColonies = 5, ls = null, notify = "granted" } = {}) {
  const dom = new JSDOM(read("apps/isopod/src/index.html").replace(/<script src="[^"]+"><\/script>/g, ""), { runScripts: "outside-only", url: "https://localhost/", pretendToBeVisual: true });
  const w = dom.window; w.fetch = async () => { throw new Error("offline"); }; w.Element.prototype.scrollIntoView = () => {}; w.scrollTo = () => {};
  w.TextDecoder = TextDecoder; w.TextEncoder = TextEncoder;
  const RD = w.Date; let t0 = RD.now(), fixed = new RD(now).getTime();
  w.Date = class extends RD { constructor(...a) { if (a.length) super(...a); else super(fixed + RD.now() - t0); } static now() { return fixed + RD.now() - t0; } };
  const setNow = (s) => { fixed = new RD(s).getTime(); t0 = RD.now(); };
  if (!pro) w.localStorage.setItem("isopod/previewFree", "1");
  if (ls) for (const [k, v] of Object.entries(ls)) w.localStorage.setItem(k, v);
  const backs = [], shared = [], widget = [], opened = [], pending = new Map(), resumes = [];
  w.__openUrl = (u) => opened.push(u);
  w.Capacitor = { isNativePlatform: () => true, Plugins: {
    Filesystem: { async readFile({ path: p }) { if (!(p in files)) throw new Error("File does not exist"); return { data: files[p] }; }, async writeFile({ path: p, data, directory }) { if (directory === "CACHE") { shared.push({ name: p, data }); return { uri: `file:///cache/${p}` }; } files[p] = data; return { uri: p }; }, async deleteFile({ path: p }) { delete files[p]; }, async readdir() { return { files: [] }; }, async mkdir() {}, async stat({ path: p }) { if (!(p in files)) throw new Error("File does not exist"); return { size: files[p].length, mtime: 0 }; } },
    Share: { async share(o) { shared.push({ share: o }); return {}; } },
    IsoWidget: { async update({ json }) { widget.push(JSON.parse(json)); return { ok: true }; } },
    LocalNotifications: { async checkPermissions() { return { display: notify }; }, async requestPermissions() { return { display: notify }; },
      async cancel({ notifications }) { const ids = new Set(notifications.map((x) => x.id)); for (const k of [...pending.keys()]) if (ids.has(k)) pending.delete(k); }, async schedule({ notifications }) { notifications.forEach((x) => pending.set(x.id, x)); return {}; }, async getPending() { return { notifications: [...pending.values()] }; } },
    App: { addListener(ev, fn) { if (ev === "backButton") backs.push(fn); if (ev === "resume" || ev === "appStateChange") resumes.push([ev, fn]); return { remove() {} }; }, async minimizeApp() {} } } };
  w.ARC_DEVICE_DATES = true; w.__isoTapGuardMs = 0;
  w.ISO_CONFIG = { appId: "app.onemoretank.isopods", appName: "Leaflitter", developer: "One More Tank Studio", feedbackEmail: "help@example.com", freeColonies, proOnSale: false, products: { lifetime: "isopod_pro", sub: "isopod_pro_sub" }, build: { number: 10, commit: "30f71423", date: "2026-12-31", test: true } };
  const errs = []; w.addEventListener("error", (e) => errs.push(String(e.message || e.error)));
  w.console.error = (...a) => errs.push(a.map(String).join(" ").slice(0, 300));
  for (const f of SCRIPTS) w.eval(read(f));
  for (let i = 0; i < 40 && !w.document.querySelector("isopod-room-card"); i++) await tick(20);
  await tick(80);
  const card = () => w.document.querySelector("isopod-room-card");
  const sr = () => card().shadowRoot;
  const $ = (sel) => sr().querySelector(sel) || w.document.querySelector(sel);
  const $$ = (sel) => [...sr().querySelectorAll(sel)];
  const D$$ = (sel) => [...w.document.querySelectorAll(sel)];
  const click = async (el, ms = 60) => { if (typeof el === "string") { const s = el; el = $(s); if (!el) throw new Error("no element " + s); } if (!el) throw new Error("no element to click"); el.click(); await tick(ms); };
  const back = async () => { backs.forEach((f) => f({ canGoBack: w.history.length > 1 })); await tick(60); };
  const toast = () => { const t = w.document.getElementById("toast"); return !t || t.classList.contains("hidden") ? "" : w.document.getElementById("toastmsg").textContent; };
  const tab = async (t) => click(`.iso-nav [data-tab="${t}"]`, 80);
  const put = (el, v) => { if (typeof el === "string") { const s = el; el = $(s.startsWith("#") || s.startsWith("[") || s.startsWith(".") ? s : "#" + s); if (!el) throw new Error("no box " + s); } if (el.type === "checkbox") el.checked = !!v; else el.value = v; el.dispatchEvent(new w.Event("input", { bubbles: true })); el.dispatchEvent(new w.Event("change", { bubbles: true })); return el; };
  const lists = () => w.IsoApp.store.lists;
  const bins = () => lists().tanks.map((x) => ({ uid: x.uid, name: x.summary, status: x.status, d: JSON.parse(x.description || "{}") }));
  const logs = () => lists().log.map((x) => { let d = {}; try { d = JSON.parse(x.description || "{}"); } catch (e) { d = { _raw: x.description }; } return { uid: x.uid, summary: x.summary, d }; });
  const text = () => (sr().textContent + " " + (w.document.getElementById("sheetbody") ? w.document.getElementById("sheetbody").textContent : ""));
  const sheet = () => { const s = w.document.getElementById("appsheet"); const b = w.document.getElementById("sheetbody"); return s && !s.classList.contains("hidden") && b ? b.textContent : ""; };
  return { dom, w, card, sr, $, $$, D$$, click, back, toast, tab, put, lists, bins, logs, text, sheet, files, shared, widget, opened, pending, errs, setNow, tick, resumes };
}
module.exports = { boot, tick, read, REPO };
// visible text of the card and any open sheet, styles left out
function vis(a, root) { root = root || a.sr(); const out = []; const walk = (n) => { for (const c of n.childNodes) { if (c.nodeType === 3) out.push(c.nodeValue); else if (c.nodeType === 1 && !/^(STYLE|SCRIPT)$/.test(c.tagName) && !(c.classList && c.classList.contains("hidden"))) walk(c); } }; walk(root); return out.join(" ").replace(/\s+/g, " ").trim(); }
module.exports.vis = vis;
