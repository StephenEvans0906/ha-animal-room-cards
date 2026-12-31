// E11 (copied from E4 repro/lib.js; REPO default changed): boots Corkbark (apps/reptile/www) in jsdom, like test/reptile-app-rig.js (the boot test2100+ use),
// with REPO=<checkout> (default /root/w/e11w), a toast history, thrown-error capture and a few helpers.
const assert = require("assert");
const fs = require("fs"), path = require("path");
const REPO = path.resolve(process.env.REPO || "/root/w/e11w");
const { JSDOM } = require(path.join(REPO, "node_modules/jsdom"));
require("child_process").execFileSync(process.execPath, [path.join(REPO, "apps/reptile/scripts/configure.js")], { stdio: "ignore" });
const WWW = path.join(REPO, "apps/reptile/www");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
// opts: { store, now, build (build.json object or null), setup(w) }
async function boot(opts = {}) {
  const store = opts.store || {}, nowMs = opts.now || Date.parse("2026-12-24T15:00:00");
  const html = fs.readFileSync(path.join(WWW, "index.html"), "utf8").replace(/<script src="[^"]+"><\/script>/g, "");
  const dom = new JSDOM(html, { runScripts: "outside-only", url: "https://localhost/", pretendToBeVisual: true, storageQuota: opts.quota || 1e9 });
  const w = dom.window;
  Object.keys(store).forEach((k) => w.localStorage.setItem(k, store[k]));
  let t = nowMs;
  w.__now = () => t; w.__noDownload = true; w.__reptileManualStart = true; w.__noLinkFile = true;
  w.fetch = async (u) => (opts.build && /build\.json/.test(String(u)) ? { ok: true, json: async () => opts.build } : { ok: false });
  w.scrollTo = () => {};
  // jsdom has no TextDecoder; a phone's WebView does (the importer falls back to Latin-1 without it)
  if (!w.TextDecoder) w.TextDecoder = TextDecoder;
  if (!w.TextEncoder) w.TextEncoder = TextEncoder;
  const errors = [];
  w.addEventListener("error", (e) => errors.push(String(e.error && e.error.stack || e.message)));
  w.addEventListener("unhandledrejection", (e) => errors.push("unhandled: " + String(e.reason && e.reason.stack || e.reason)));
  const ce = w.console.error; w.console.error = (...a) => { errors.push("console.error: " + a.join(" ")); };
  if (opts.guide !== false) w.__guideLoader = async () => { for (const f of ["rguide-data.js", "rguide.js"]) w.eval(fs.readFileSync(path.join(WWW, f), "utf8")); };
  if (opts.setup) opts.setup(w);
  for (const f of (fs.readFileSync(path.join(WWW, "index.html"), "utf8").match(/<script src="([^"]+)"/g) || []).map((x) => x.slice(13, -1))) {
    try { w.eval(fs.readFileSync(path.join(WWW, f), "utf8") + `\n//# sourceURL=apps/reptile/www/${f}`); } catch (e) { errors.push("load " + f + ": " + e.message); }
  }
  await w.__reptileStart();
  const toasts = [];
  const tm = w.document.getElementById("toastmsg");
  if (tm) new w.MutationObserver(() => { const s = tm.textContent; if (s && toasts[toasts.length - 1] !== s) toasts.push(s); }).observe(tm, { childList: true, characterData: true, subtree: true });
  const $ = (s) => w.document.querySelector(s), $$ = (s) => [...w.document.querySelectorAll(s)];
  const click = async (s, ms = 40) => { const el = typeof s === "string" ? $(s) : s; assert.ok(el, "no element " + s); el.click(); await sleep(ms); };
  const fill = (id, v) => { const el = w.document.getElementById(id); assert.ok(el, "no field " + id); el.value = v; el.dispatchEvent(new w.Event("input", { bubbles: true })); };
  const toast = () => (w.document.getElementById("toastmsg") || {}).textContent || "";
  const R = w.__reptile;
  const text = (s = "#app") => ($(s) ? $(s).textContent.replace(/\s+/g, " ").trim() : "");
  const sheet = () => text("#sheethost");
  const tab = (t) => click(`[data-act="tab"][data-t="${t}"]`);
  const more = async (k) => { await tab("more"); await click(`[data-act="more:${k}"]`); };
  const openAnimal = async (id) => { await tab("animals"); await click(`[data-act="animal"][data-id="${id}"]`); };
  const addFeeder = async (name, qty, extra = {}) => { await more("freezer"); await click('.appbar [data-act="fzadd"]'); fill("z_name", name); if (qty != null) fill("z_qty", String(qty)); for (const [k, v] of Object.entries(extra)) fill(k, v); await click('[data-act="save"]'); };
  const addAnimal = async (name, f = {}) => { await tab("animals"); await click('[data-act="addanimal"]'); if (!$("#a_name")) return false; fill("a_name", name); for (const [k, v] of Object.entries(f)) fill(k, v); await click('[data-act="save"]'); return true; };
  const setNow = (ms) => { t = ms; };
  const recs = () => R.db.lists.animals.map((it) => JSON.parse(it.description));
  const active = () => recs().filter((a) => !a.archived && !a.sample);
  const acts = (s = "#app") => [...($(s) || w.document).querySelectorAll("[data-act]")].map((b) => `${b.dataset.act}${b.dataset.id ? "#" + b.dataset.id : ""}${b.dataset.v ? "=" + b.dataset.v : ""}: ${b.textContent.replace(/\s+/g, " ").trim().slice(0, 60)}`);
  return { w, $, $$, click, fill, toast, toasts, errors, R, text, sheet, tab, more, openAnimal, addFeeder, addAnimal, setNow, sleep, recs, active, acts, REPO };
}
// a tiny recorder: check(name, ok, detail) → lines; finish() prints and writes OUT/out/<name>.txt
function recorder(name) {
  const lines = [], fails = [];
  const check = (label, ok, detail = "") => { const l = `${ok ? "ok  " : "FAIL"} ${label}${detail ? " :: " + detail : ""}`; lines.push(l); if (!ok) fails.push(l); };
  const note = (s) => lines.push("     " + s);
  const finish = () => {
    const out = path.join(__dirname, "..", "..", "out", "d9"); fs.mkdirSync(out, { recursive: true });
    const body = lines.join("\n") + `\n\n${fails.length} FAIL / ${lines.filter((l) => /^(ok|FAIL)/.test(l)).length} checks\n`;
    fs.writeFileSync(path.join(out, name + ".txt"), body); console.log(body);
  };
  return { check, note, finish, fails };
}
// D9 additions: a synthetic tap on any data-act (the app delegates taps by data-act), stored-record seeding and helpers
async function act(T, a, data = {}, ms = 50) {
  const b = T.w.document.createElement("button"); b.type = "button"; b.dataset.act = a;
  Object.entries(data).forEach(([k, v]) => { b.dataset[k] = v; });
  (T.w.document.getElementById("app") || T.w.document.body).appendChild(b); b.click(); b.remove(); await sleep(ms);
}
const J = JSON.stringify;
let nseed = 0;
const item = (summary, d, uid) => ({ uid: uid || `seed-${++nseed}`, summary, status: "needs_action", description: typeof d === "string" ? d : J(d) });
function seedStore({ animals = [], log = [], freezer = [], supplies = [], settings = {}, deleted = [] } = {}) {
  const o = { "reptileroom/animals.json": J(animals), "reptileroom/log.json": J(log), "reptileroom/freezer.json": J(freezer), "reptileroom/supplies.json": J(supplies), "reptileroom/deleted.json": J(deleted), "reptileroom/settings.json": J(settings) };
  return o;
}
const recOf = (T, list, pred) => { const it = T.R.db.lists[list].find(pred); return it ? JSON.parse(it.description) : null; };
const snap = (T) => JSON.parse(J(T.R.db.lists));
// the records that changed between two snapshots: [{list, uid, summary, before, after}]
function diff(a, b) {
  const out = [];
  for (const l of Object.keys(b)) {
    const A = new Map((a[l] || []).map((x) => [x.uid, x]));
    for (const x of b[l]) { const y = A.get(x.uid); if (!y || y.description !== x.description || y.summary !== x.summary) out.push({ list: l, uid: x.uid, summary: x.summary, before: y ? JSON.parse(y.description) : null, after: JSON.parse(x.description) }); }
    for (const y of a[l] || []) if (!b[l].some((x) => x.uid === y.uid)) out.push({ list: l, uid: y.uid, summary: y.summary, before: JSON.parse(y.description), after: null });
  }
  return out;
}
const sherr = (T) => { const e = T.w.document.getElementById("sherr"); return e && !e.classList.contains("hidden") ? e.textContent.trim() : ""; };
const sheetOpen = (T) => !!T.w.document.querySelector("#sheethost [data-act=\"save\"]");
module.exports = { boot, sleep, recorder, REPO, act, item, seedStore, recOf, snap, diff, sherr, sheetOpen, J };
