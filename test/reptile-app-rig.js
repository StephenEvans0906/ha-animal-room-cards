// Boots the Reptile app (apps/reptile/www) in jsdom for tests 903+: boot(store, nowMs) → helpers.
const assert = require("assert");
const fs = require("fs"), path = require("path");
const { JSDOM } = require("jsdom");
require("child_process").execFileSync(process.execPath, [path.join(__dirname, "../apps/reptile/scripts/configure.js")], { stdio: "ignore" });
const WWW = path.join(__dirname, "../apps/reptile/www");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function boot(store = {}, nowMs = Date.parse("2026-12-24T15:00:00"), setup) {
  const html = fs.readFileSync(path.join(WWW, "index.html"), "utf8").replace(/<script src="[^"]+"><\/script>/g, "");
  const dom = new JSDOM(html, { runScripts: "outside-only", url: "https://localhost/", pretendToBeVisual: true });
  const w = dom.window;
  Object.keys(store).forEach((k) => w.localStorage.setItem(k, store[k]));
  let t = nowMs;
  w.__now = () => t; w.__noDownload = true; w.__reptileManualStart = true;
  w.fetch = async () => ({ ok: false });
  w.scrollTo = () => {};
  if (setup) setup(w);
  const files = [...html.matchAll(/src="([^"]+)"/g)].map((m) => m[1]);
  for (const f of (fs.readFileSync(path.join(WWW, "index.html"), "utf8").match(/<script src="([^"]+)"/g) || []).map((x) => x.slice(13, -1))) w.eval(fs.readFileSync(path.join(WWW, f), "utf8"));
  if (!w.APPKIT) throw new Error("the shared look kit (apps/shared/appkit.js, copied by configure.js) did not load"); // (as the real app: R11 finding 8)
  await w.__reptileStart();
  const $ = (s) => w.document.querySelector(s), $$ = (s) => [...w.document.querySelectorAll(s)];
  const click = async (s) => { const el = typeof s === "string" ? $(s) : s; assert.ok(el, "no element " + s); el.click(); await sleep(30); };
  const fill = (id, v) => { const el = w.document.getElementById(id); assert.ok(el, "no field " + id); el.value = v; };
  const toast = () => w.document.getElementById("toastmsg").textContent;
  const dump = () => { const o = {}; for (let i = 0; i < w.localStorage.length; i++) { const k = w.localStorage.key(i); o[k] = w.localStorage.getItem(k); } return o; };
  const R = w.__reptile;
  // quick setup through the real sheets
  const addFeeder = async (name, qty) => { await click('[data-act="tab"][data-t="more"]'); await click('[data-act="more:freezer"]'); await click('.appbar [data-act="fzadd"]'); fill("z_name", name); if (qty != null) fill("z_qty", String(qty)); await click('[data-act="save"]'); };
  const addAnimal = async (name, f = {}) => { await click('[data-act="tab"][data-t="animals"]'); await click('[data-act="addanimal"]'); fill("a_name", name); for (const [k, v] of Object.entries(f)) fill(k, v); await click('[data-act="save"]'); };
  const setNow = (ms) => { t = ms; };
  return { w, $, $$, click, fill, toast, dump, R, addFeeder, addAnimal, setNow, sleep };
}
module.exports = { boot, sleep };
