// Z2 fuzz harness: boots the real Siphon app shell (app/www/index.html + its eight scripts) in jsdom, local mode
// (no Home Assistant sign-in), with fake Capacitor plugins and a fake IndexedDB for photos. Based on the W1 walkthrough
// harness (/root/w/dr/reports/2026-12-19-W1/first-hour/repro/lib.js) and test/test66.js / test/test89.js.
// Additions: a fake clock that the fuzzer moves forward (no real waiting for the 1.5 s / 5 s tap guards), a record of
// every network call (fetch, XMLHttpRequest, CapacitorHttp), every script error (window error, unhandled rejection,
// jsdom's virtual console, console.error), the clipboard, and a photo database that survives a restart.
// REPO=<checkout> selects the code (default /root/w/zr2wA).
const fs = require("fs");
const path = require("path");
const REPO = process.env.REPO || "/root/w/r5wA";
const { JSDOM, VirtualConsole } = require(path.join(REPO, "node_modules/jsdom"));
const J = JSON.stringify, P = JSON.parse;
const SRC = {};
const read = (p) => (SRC[p] = SRC[p] || fs.readFileSync(path.join(REPO, p), "utf8"));
const tick = (ms = 0) => new Promise((r) => setTimeout(r, ms));
// the fake IndexedDB from test/test89.js, read from the repo (not copied by hand)
const fidbSrc = read("test/test89.js").match(/function fakeIndexedDB\(opts = \{\}\) \{[\s\S]*?\n\}\n/)[0];
const fakeIndexedDB = new Function(fidbSrc + "\nreturn fakeIndexedDB;")();
const IMG = (n) => `data:image/jpeg;base64,${Buffer.from("photo" + n).toString("base64")}`;
// D2: every script index.html loads, in its order (card/ is cards/ in the repo, as app/scripts/copy-card.js copies it)
const SCRIPTS = (fs.readFileSync(path.join(REPO, "app/www/index.html"), "utf8").match(/<script src="[^"]+"/g) || []).map((m) => m.slice(13, -1)).map((f) => (f.startsWith("card/") ? "cards/" + f.slice(5) : "app/www/" + f)).filter((f) => fs.existsSync(path.join(REPO, f)));

// env: { files, idb, now (ms), pro } — files and idb are kept by the caller, so a restart boots on the same phone data
async function boot(env) {
  const files = env.files;
  for (const k of ["tanks", "log", "deleted", "supplies"]) if (!(`fishroom/${k}.json` in files)) files[`fishroom/${k}.json`] = "[]";
  const errors = [], net = [], clip = [];
  const vc = new VirtualConsole();
  vc.on("jsdomError", (e) => errors.push(`jsdomError: ${(e && (e.stack || e.message)) || e}`.slice(0, 600)));
  vc.on("error", (...a) => errors.push(`console.error: ${a.map((x) => (x && x.stack) || String(x)).join(" ")}`.slice(0, 600)));
  const dom = new JSDOM(read("app/www/index.html").replace(/<script src="[^"]+"><\/script>/g, ""), { runScripts: "outside-only", url: "https://localhost/", virtualConsole: vc });
  const w = dom.window;
  w.fetch = async (u) => { net.push(`fetch ${u}`); throw new Error("offline"); };
  w.XMLHttpRequest.prototype.open = function (m, u) { net.push(`xhr ${m} ${u}`); throw new Error("offline"); };
  w.Element.prototype.scrollIntoView = () => {}; w.scrollTo = () => {};
  Object.defineProperty(w, "crypto", { value: require("crypto").webcrypto, configurable: true }); w.TextEncoder = TextEncoder; w.Uint8Array = Uint8Array; w.TextDecoder = TextDecoder; if (typeof DecompressionStream !== "undefined") w.DecompressionStream = DecompressionStream; w.Response = Response; w.Blob = Blob;
  w.indexedDB = env.idb;
  // clock: Date.now / new Date() follow env.now (the fuzzer moves it); real timers still run
  const RealDate = w.Date;
  const FakeDate = class extends RealDate { constructor(...a) { if (!a.length) super(env.now); else super(...a); } static now() { return env.now; } };
  w.Date = FakeDate;
  const opened = [];
  w.open = (u) => { opened.push(u); return null; };
  w.addEventListener("error", (e) => errors.push(`window error: ${(e && e.message) || e}`));
  w.addEventListener("unhandledrejection", (e) => errors.push(`unhandled rejection: ${(e && e.reason && (e.reason.stack || e.reason.message)) || (e && e.reason)}`.slice(0, 600)));
  const notif = { scheduled: [], perm: "granted" };
  w.Capacitor = { isNativePlatform: () => true, Plugins: {
    Filesystem: { async readFile({ path: p }) { if (!(p in files)) throw new Error("File does not exist"); return { data: files[p] }; }, async writeFile({ path: p, data }) { files[p] = data; return { uri: p }; }, async deleteFile({ path: p }) { delete files[p]; }, async stat({ path: p }) { if (!(p in files)) throw new Error("File does not exist"); return { size: String(files[p]).length }; } },
    Share: { async share(x) { opened.push("share:" + (x.title || x.url || "")); } }, Browser: { async open({ url }) { opened.push(url); net.push(`browser ${url}`); } },
    Clipboard: { async write({ string }) { clip.push(string); } },
    App: { addListener() {}, async getLaunchUrl() { return null; } }, CapacitorHttp: { async request(o) { net.push(`http ${o && o.method} ${o && o.url}`); throw new Error("offline"); } },
    LocalNotifications: { async checkPermissions() { return { display: notif.perm }; }, async requestPermissions() { return { display: notif.perm }; }, async schedule({ notifications }) { notif.scheduled.push(...notifications); return {}; }, async cancel() {}, async getPending() { return { notifications: notif.scheduled }; }, async createChannel() {} },
    Device: { async getInfo() { return { model: "Pixel 7", osVersion: "15", platform: "android" }; } },
  } };
  w.ARC_DEVICE_DATES = true; w.SIPHON_FEEDBACK_EMAIL = "test@example.invalid";
  const toasts = [];
  w.document.addEventListener("hass-notification", (e) => toasts.push((e.detail && e.detail.message) || ""));
  for (const f of SCRIPTS) w.eval(read(f));
  for (let i = 0; i < 40 && !w.document.querySelector("fish-room-card"); i++) await tick(10);
  await tick(30);
  if (w.SiphonPro) w.SiphonPro.active = env.pro !== false;
  const card = () => w.document.querySelector("fish-room-card");
  const R = () => card().shadowRoot;
  const h = { w, env, files, opened, notif, toasts, errors, net, clip, card, R, $: (id) => R().getElementById(id), $a: (id) => w.document.getElementById(id), close: () => { try { w.close(); } catch (e) { /* gone */ } } };
  h.list = (n) => P(files[`fishroom/${n}.json`] || "[]");
  h.recs = (n) => h.list(n).map((x) => ({ summary: x.summary, status: x.status, uid: x.uid, ...P(x.description || "{}") }));
  h.tanks = () => h.recs("tanks");
  h.logs = () => h.recs("log");
  h.modal = () => R().querySelector(".modal");
  h.modalText = () => { const m = h.modal(); return m ? m.textContent.replace(/\s+/g, " ").trim() : ""; };
  return h;
}
module.exports = { boot, fakeIndexedDB, tick, J, P, read, REPO, IMG };
