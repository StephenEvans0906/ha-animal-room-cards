// D2 Corkbark boot: the real app (apps/reptile/www/index.html and every script it loads, in its order) in jsdom, on
// localStorage (the browser backend), a clock the fuzzer moves (window.__now), every toast caught, every error caught.
// Files configure.js would copy into www/ (reptilelogic.js, sitter.js, journal.js, importer.js) are read from where they
// live, so nothing is written into the checkout. No link.js (a store build). Based on test/reptile-app-rig.js.
const fs = require("fs"), path = require("path");
const REPO = process.env.REPO || "/root/w/r5wA";
const { JSDOM, VirtualConsole } = require(path.join(REPO, "node_modules/jsdom"));
const WWW = path.join(REPO, "apps/reptile/www");
const FROM = { "reptilelogic.js": "app/www/reptilelogic.js", "sitter.js": "app/www/sitter.js", "journal.js": "cards/journal.js", "importer.js": "app/www/importer.js" };
const SRC = {};
const read = (f) => (SRC[f] = SRC[f] || (FROM[f] ? fs.readFileSync(path.join(REPO, FROM[f]), "utf8") : fs.readFileSync(path.join(WWW, f), "utf8")));
const tick = (ms = 0) => new Promise((r) => setTimeout(r, ms));
async function boot(env) {
  const html = fs.readFileSync(path.join(WWW, "index.html"), "utf8");
  const errors = [], toasts = [];
  const vc = new VirtualConsole();
  vc.on("jsdomError", (e) => errors.push(`jsdomError: ${(e && (e.stack || e.message)) || e}`.slice(0, 600)));
  vc.on("error", (...a) => errors.push(`console.error: ${a.map((x) => (x && x.stack) || String(x)).join(" ")}`.slice(0, 600)));
  const dom = new JSDOM(html.replace(/<script src="[^"]+"><\/script>/g, ""), { runScripts: "outside-only", url: "https://localhost/", pretendToBeVisual: true, virtualConsole: vc });
  const w = dom.window;
  for (const [k, v] of Object.entries(env.ls)) w.localStorage.setItem(k, v);
  w.__now = () => env.now; w.__noDownload = true; w.__reptileManualStart = true;
  const RD = w.Date; w.Date = class extends RD { constructor(...a) { if (!a.length) super(env.now); else super(...a); } static now() { return env.now; } };
  w.fetch = async () => ({ ok: false });
  w.scrollTo = () => {}; w.Element.prototype.scrollIntoView = () => {};
  w.addEventListener("error", (e) => errors.push(`window error: ${(e && e.message) || e}`));
  w.addEventListener("unhandledrejection", (e) => errors.push(`unhandled rejection: ${(e && e.reason && (e.reason.stack || e.reason.message)) || e}`));
  w.navigator.clipboard = { writeText: async () => {} };
  w.__vetLoader = async () => { w.eval(read("rvet.js")); }; // (the Vet Sheet's script, loaded on first use: from the file here)
  const scripts = (html.match(/<script src="([^"]+)"/g) || []).map((x) => x.slice(13, -1)).filter((f) => FROM[f] || fs.existsSync(path.join(WWW, f)));
  for (const f of scripts) w.eval(read(f));
  await w.__reptileStart();
  const tm = w.document.getElementById("toastmsg");
  if (tm) new w.MutationObserver(() => { const t = tm.textContent; if (t) toasts.push(t); }).observe(tm, { childList: true, characterData: true, subtree: true });
  const $ = (s) => w.document.querySelector(s), $$ = (s) => [...w.document.querySelectorAll(s)];
  const R = w.__reptile;
  const dump = () => { const o = {}; for (let i = 0; i < w.localStorage.length; i++) { const k = w.localStorage.key(i); o[k] = w.localStorage.getItem(k); } return o; };
  return { w, $, $$, R, errors, toasts, dump, close: () => { try { w.close(); } catch (e) {} } };
}
module.exports = { boot, tick, REPO, read };
