// D2 Leaflitter boot: the real app (apps/isopod/src/index.html with the scripts test/iso-boot.js lists, as
// apps/isopod/scripts/build.js builds www) in jsdom, the phone's files in memory (a fake Capacitor Filesystem), a clock the
// fuzzer moves, every toast and error caught. The double-tap guards stay on (the clock moves 700 ms a tap).
const fs = require("fs"), path = require("path");
const REPO = process.env.REPO || "/root/w/r5wA";
const { JSDOM, VirtualConsole } = require(path.join(REPO, "node_modules/jsdom"));
const SRC = {};
const read = (p) => (SRC[p] = SRC[p] || fs.readFileSync(path.join(REPO, p), "utf8"));
const tick = (ms = 0) => new Promise((r) => setTimeout(r, ms));
const SCRIPTS = read("test/iso-boot.js").match(/const SCRIPTS = (\[[^\]]+\])/)[1];
async function boot(env) {
  const errors = [], toasts = [];
  const vc = new VirtualConsole();
  vc.on("jsdomError", (e) => errors.push(`jsdomError: ${(e && e.detail && e.detail.stack) || (e && (e.stack || e.message)) || e}`.slice(0, 900)));
  vc.on("error", (...a) => errors.push(`console.error: ${a.map((x) => (x && x.stack) || String(x)).join(" ")}`.slice(0, 600)));
  const dom = new JSDOM(read("apps/isopod/src/index.html").replace(/<script src="[^"]+"><\/script>/g, ""), { runScripts: "outside-only", url: "https://localhost/", pretendToBeVisual: true, virtualConsole: vc });
  const w = dom.window; w.fetch = async () => { throw new Error("offline"); }; w.Element.prototype.scrollIntoView = () => {}; w.scrollTo = () => {};
  const RD = w.Date; w.Date = class extends RD { constructor(...a) { if (a.length) super(...a); else super(env.now); } static now() { return env.now; } };
  for (const [k, v] of Object.entries(env.ls || {})) w.localStorage.setItem(k, v);
  w.addEventListener("error", (e) => errors.push(`window error: ${(e && e.message) || e}`));
  w.addEventListener("unhandledrejection", (e) => errors.push(`unhandled rejection: ${(e && e.reason && (e.reason.stack || e.reason.message)) || e}`));
  const files = env.files, shared = [], pending = new Map(), backs = [];
  w.__openUrl = () => {};
  w.Capacitor = { isNativePlatform: () => true, Plugins: {
    Filesystem: { async readFile({ path: p }) { if (!(p in files)) throw new Error("File does not exist"); return { data: files[p] }; }, async writeFile({ path: p, data, directory }) { if (directory === "CACHE") { shared.push(p); return { uri: `file:///cache/${p}` }; } files[p] = data; return { uri: p }; }, async deleteFile({ path: p }) { delete files[p]; } },
    Share: { async share() { return {}; } }, Clipboard: { async write() {} },
    IsoWidget: { async update() { return { ok: true }; } },
    LocalNotifications: { async checkPermissions() { return { display: "granted" }; }, async requestPermissions() { return { display: "granted" }; }, async cancel({ notifications }) { notifications.forEach((x) => pending.delete(x.id)); }, async schedule({ notifications }) { notifications.forEach((x) => pending.set(x.id, x)); return {}; } },
    App: { addListener(ev, fn) { if (ev === "backButton") backs.push(fn); return { remove() {} }; }, async minimizeApp() {} } } };
  w.navigator.clipboard = { writeText: async () => {} };
  w.ARC_DEVICE_DATES = true;
  w.ISO_CONFIG = { appId: "app.onemoretank.isopods", appName: "Leaflitter", developer: "One More Tank Studio", feedbackEmail: "help@example.com", freeColonies: env.freeColonies || 3, proOnSale: false, products: { lifetime: "isopod_pro", sub: "isopod_pro_sub" }, build: { number: 7, commit: "abc1234", date: "2026-12-24", test: true } };
  for (const f of JSON.parse(SCRIPTS)) w.eval(read(f));
  for (let i = 0; i < 40 && !w.document.querySelector("isopod-room-card"); i++) await tick(20);
  await tick(60);
  const tm = w.document.getElementById("toastmsg");
  if (tm) new w.MutationObserver(() => { const t = tm.textContent; if (t) toasts.push(t); }).observe(tm, { childList: true, characterData: true, subtree: true });
  const card = w.document.querySelector("isopod-room-card");
  const back = async () => { const e = { canGoBack: w.history.length > 1 }; backs.forEach((f) => f(e)); await tick(30); };
  const dumpLs = () => { const o = {}; for (let i = 0; i < w.localStorage.length; i++) { const k = w.localStorage.key(i); o[k] = w.localStorage.getItem(k); } return o; };
  return { w, card, files, errors, toasts, pending, back, dumpLs, close: () => { try { w.close(); } catch (e) {} } };
}
module.exports = { boot, tick, REPO, read };
