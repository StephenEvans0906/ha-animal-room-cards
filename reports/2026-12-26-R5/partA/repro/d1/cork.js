// D1 Corkbark boot: apps/reptile/www/index.html with its scripts in jsdom, read from a checkout WITHOUT running
// scripts/configure.js (it writes into the checkout): the copied files come from their sources (app/www/reptilelogic.js,
// sitter.js, importer.js, cards/journal.js), a file the build doesn't have (link.js) is left out. The phone's files are
// in the page's localStorage ("reptileroom/…"), so a later boot on the same storage is the same phone.
const fs = require("fs"), path = require("path");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const SRC = { "reptilelogic.js": "app/www/reptilelogic.js", "sitter.js": "app/www/sitter.js", "journal.js": "cards/journal.js", "importer.js": "app/www/importer.js" };
async function boot(root, store = {}, nowMs = Date.parse("2026-12-24T15:00:00")) {
  const { JSDOM } = require(path.join(root, "node_modules/jsdom"));
  const WWW = path.join(root, "apps/reptile/www");
  const html0 = fs.readFileSync(path.join(WWW, "index.html"), "utf8");
  const dom = new JSDOM(html0.replace(/<script src="[^"]+"><\/script>/g, ""), { runScripts: "outside-only", url: "https://localhost/", pretendToBeVisual: true });
  const w = dom.window;
  Object.keys(store).forEach((k) => w.localStorage.setItem(k, store[k]));
  let t = nowMs; w.__now = () => t; w.__noDownload = true; w.__reptileManualStart = true; w.fetch = async () => ({ ok: false }); w.scrollTo = () => {};
  const errors = []; w.addEventListener("error", (e) => errors.push(String(e.message || e)));
  for (const f of (html0.match(/<script src="([^"]+)"/g) || []).map((x) => x.slice(13, -1))) {
    const p = SRC[f] ? path.join(root, SRC[f]) : path.join(WWW, f);
    if (!fs.existsSync(p)) continue;
    w.eval(fs.readFileSync(p, "utf8"));
  }
  await w.__reptileStart();
  const $ = (s) => w.document.querySelector(s), $$ = (s) => [...w.document.querySelectorAll(s)];
  const click = async (s, ms = 40) => { const el = typeof s === "string" ? $(s) : s; if (!el) throw new Error("no element " + s); el.click(); await sleep(ms); };
  const fill = (id, v) => { const el = w.document.getElementById(id); if (!el) throw new Error("no field " + id); el.value = v; el.dispatchEvent(new w.Event("input", { bubbles: true })); };
  const toast = () => (w.document.getElementById("toastmsg") || {}).textContent || "";
  const dump = () => { const o = {}; for (let i = 0; i < w.localStorage.length; i++) { const k = w.localStorage.key(i); o[k] = w.localStorage.getItem(k); } return o; };
  const R = w.__reptile;
  const addAnimal = async (name, f = {}) => { await click('[data-act="tab"][data-t="animals"]'); await click('[data-act="addanimal"]'); fill("a_name", name); for (const [k, v] of Object.entries(f)) fill(k, v); await click('[data-act="save"]', 80); };
  const addFeeder = async (name, qty) => { await click('[data-act="tab"][data-t="more"]'); await click('[data-act="more:freezer"]'); await click('.appbar [data-act="fzadd"]'); fill("z_name", name); if (qty != null) fill("z_qty", String(qty)); await click('[data-act="save"]', 80); };
  return { w, $, $$, click, fill, toast, dump, R, errors, addAnimal, addFeeder, setNow: (ms) => { t = ms; }, sleep };
}
module.exports = { boot, sleep };
