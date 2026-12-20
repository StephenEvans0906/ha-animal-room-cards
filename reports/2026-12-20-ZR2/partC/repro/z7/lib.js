// Z7 harness: big data generator + the real Siphon app shell (app/www/index.html and its eight scripts) in jsdom,
// with fake Capacitor plugins, a fake IndexedDB for photos (from test/test89.js) and an optional fake Home Assistant
// on a fake WebSocket (as test/test38.js). REPO=<checkout> picks the code (default /root/w/zr2wC).
const fs = require("fs");
const path = require("path");
const os = require("os");
const REPO = process.env.REPO || "/root/w/zr2wC";
const { JSDOM } = require(path.join(REPO, "node_modules/jsdom"));
const J = JSON.stringify, P = JSON.parse;
const read = (p) => fs.readFileSync(path.join(REPO, p), "utf8");
const tick = (ms = 0) => new Promise((r) => setTimeout(r, ms));
const FL = require(path.join(REPO, "app/www/fishlogic.js"));
const Sync = require(path.join(REPO, "app/www/sync.js"));
const fidbSrc = read("test/test89.js").match(/function fakeIndexedDB\(opts = \{\}\) \{[\s\S]*?\n\}\n/)[0];
const fakeIndexedDB = new Function(fidbSrc + "\nreturn fakeIndexedDB;")();
const AT = Date.UTC(2026, 11, 19, 19, 0); // Sat Dec 19 2026, noon in Phoenix
const med = (a) => { const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };

function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// ---------- big data: TANKS tanks × PER entries (made by the real fish_log rules), 10 plants a tank, 100 supplies ----------
const PLANTS = ["Java Fern", "Anubias Nana", "Rotala Rotundifolia", "Cryptocoryne Wendtii", "Amazon Sword", "Monte Carlo", "Vallisneria", "Java Moss", "Bucephalandra", "Ludwigia Repens", "Salvinia", "Hygrophila", "Pothos"];
const CELLS = ["fl", "fc", "fr", "ml", "mc", "mr", "bl", "bc", "br"];
function build({ tanks: NT = 200, per = 250, years = 10, plants = 10, supplies = 100, seed = 7, at = AT } = {}) {
  const R = rng(seed), pick = (a) => a[Math.floor(R() * a.length)];
  const SPECIES = ["Neon Tetra", "Cherry Shrimp", "Corydoras", "Guppy", "Otocinclus", "Amano Shrimp", "Endler", "Ember Tetra", "Nerite Snail", "Kuhli Loach"];
  let uidN = 0;
  const apply = (lists, ops) => { for (const o of ops) { const L = lists[o.list]; if (o.op === "add") L.push({ uid: `u${++uidN}`, summary: o.summary, status: "needs_action", description: o.description }); else if (o.op === "update") { const i = L.findIndex((x) => x.uid === o.uid); L[i] = { ...L[i], ...(o.rename != null ? { summary: o.rename } : {}), ...(o.description != null ? { description: o.description } : {}), ...(o.status ? { status: o.status } : {}) }; } else if (o.op === "remove") { const i = L.findIndex((x) => x.uid === o.uid); L.splice(i, 1); } } };
  const all = { tanks: [], log: [], supplies: [], deleted: [] };
  const endDay = Math.floor(at / 864e5), day0 = endDay - Math.round(years * 365.25), days = endDay - day0;
  const start = new Date(day0 * 864e5).toISOString().slice(0, 10);
  for (let t = 0; t < NT; t++) {
    const id = `t${t + 1}`, name = `Tank ${String(t + 1).padStart(3, "0")}`;
    const sp = [...new Set([pick(SPECIES), pick(SPECIES), pick(SPECIES)])];
    const p2 = Array.from({ length: plants }, (_, i) => ({ id: `p${i + 1}`, name: `${PLANTS[(t + i) % PLANTS.length]}${i >= PLANTS.length ? ` ${i}` : ""}`, cells: [pick(CELLS), pick(CELLS)].filter((x, k, a) => a.indexOf(x) === k), tags: R() < 0.2 ? ["wood"] : R() < 0.1 ? ["floating"] : [], added: start, upd: 1 }));
    const lists = { tanks: [{ uid: `ut${t}`, summary: name, status: "needs_action", description: J({ id, name, group: sp.some((s) => /Shrimp/.test(s)) ? "Shrimp" : "Fish", size: "20 gal", volume: 20, volumeUnit: "gal", wcDays: 7, started: start, livestock: [], equipmentList: [{ name: "Filter", every: 30 }, { name: "Heater", every: 90 }], waterParams: [{ k: "temp", lo: 74, hi: 80 }, { k: "ph", lo: 6.5, hi: 7.5 }, { k: "no3", lo: 0, hi: 40 }], plants2: p2, updated: 1, v: 1 }) }], log: [], supplies: [], deleted: [] };
    const run = (args, date) => { const { result, ops } = FL.SCRIPTS.fish_log(lists, { tank: id, ...args, date }, { now: at, tz: -420, source: "app" }); if (result.ok) apply(lists, ops); return result.ok; };
    const dates = Array.from({ length: per }, (_, i) => new Date((day0 + Math.floor((i * days) / per)) * 864e5).toISOString().slice(0, 10));
    for (const s of sp) run({ type: "added", what: s, count: 20 + Math.floor(R() * 30), price: 20 }, dates[0]);
    for (let i = sp.length; i < per; i++) {
      const r = R(), d = dates[i], s = pick(sp);
      if (r < 0.26) run({ type: "wc", pct: pick([20, 30, 50]) }, d);
      else if (r < 0.42) run({ type: "test", p_temp: 76 + Math.round(R() * 6), p_ph: 6.6 + Math.round(R() * 10) / 10, p_no3: Math.round(R() * 30) }, d);
      else if (r < 0.55) run({ type: "feed" }, d);
      else if (r < 0.61) run({ type: "loss", what: s, count: 1 }, d) || run({ type: "added", what: s, count: 10, price: 15 }, d);
      else if (r < 0.67) run({ type: "birth", what: s, count: 1 + Math.floor(R() * 5) }, d);
      else if (r < 0.73) run({ type: "sale", what: s, count: 2, price: 6 + Math.floor(R() * 20), buyer: pick(["Club Auction", "LFS", "Facebook"]) }, d) || run({ type: "wc", pct: 25 }, d);
      else if (r < 0.80) run({ type: "expense", what: pick(["Food", "Filter Media", "Test Kit", "Plants", "Dechlorinator"]), price: 5 + Math.floor(R() * 40) }, d);
      else if (r < 0.86) run({ type: "dose", what: "Ferts", amount: 2, unit: "mL" }, d);
      else if (r < 0.90) run({ type: "filter" }, d);
      else if (r < 0.95) { const pl = p2[Math.floor(R() * p2.length)]; run({ type: "trim", what: pl.name, extra: { plantIds: [pl.id] } }, d); }
      else if (r < 0.97) run({ type: "note", note: `Note ${i} on ${name}: algae on the glass, cleaned` }, d);
      else run({ type: "count", what: s, count: 10 + Math.floor(R() * 40) }, d);
    }
    for (const it of lists.log) { const d = P(it.description); d.id = `${d.id}-${id}`; it.description = J(d); it.uid = `${it.uid}-${id}`; }
    all.tanks.push(...lists.tanks); all.log.push(...lists.log);
  }
  for (let i = 0; i < supplies; i++) all.supplies.push({ uid: `us${i}`, summary: `Supply ${i + 1}`, status: "needs_action", description: J({ id: `sup-${i + 1}`, qty: 1 + (i % 9), unit: pick(["bottle", "bag", "pack"]), low: 2, ...(i % 4 ? {} : { expires: "2027-06-01" }), updated: 1, v: 1 }) });
  return all;
}
// cached in the system temp folder (not in OUT): a 50,000-entry log is ~20 MB
function bigData(opts = {}) {
  const key = J(opts), f = path.join(os.tmpdir(), `z7-data-${require("crypto").createHash("md5").update(key + read("app/www/fishlogic.js")).digest("hex").slice(0, 10)}.json`);
  if (fs.existsSync(f)) return P(fs.readFileSync(f, "utf8"));
  const d = build(opts); fs.writeFileSync(f, J(d)); return d;
}
// photos: n base64 JPEG data: URLs of `kb` KB (a 1280 px JPEG at 0.8 is typically 100-250 KB)
function photoRows(data, n = 500, kb = 150) {
  const R = rng(11);
  const body = Buffer.alloc(Math.round(kb * 1024 * 0.75)); for (let i = 0; i < body.length; i++) body[i] = Math.floor(R() * 256);
  const b64 = body.toString("base64").replace(/=+$/, "");
  const tanks = data.tanks.map((x) => P(x.description));
  const keys = [];
  tanks.forEach((t) => keys.push(`tank:${t.id}`));
  tanks.forEach((t) => { const r = (t.livestock || [])[0]; if (r) keys.push(`row:${t.id}:${(r.base && r.base.rid) || r.name}`); });
  tanks.forEach((t) => keys.push(`plant:${t.id}:p1`));
  return keys.slice(0, n).map((key, i) => ({ id: i + 1, key, at: AT - (n - i) * 3600e3, data: `data:image/jpeg;base64,${b64.slice(0, b64.length - (i % 4) * 4)}${"A".repeat(0)}` }));
}

// ---------- a fake Home Assistant on a fake WebSocket ----------
function fakeHA(lists) {
  const E = { tanks: "todo.fish_tanks", log: "todo.fish_log", supplies: "todo.fish_supplies", deleted: "todo.fish_deleted" };
  const clone = (x) => P(J(x));
  const ha = { lists: {}, calls: 0, writes: 0, lat: 0 };
  for (const [n, eid] of Object.entries(E)) ha.lists[eid] = clone(lists[n] || []).map((x) => ({ ...x, uid: `ha-${x.uid}` }));
  let n = 0;
  const call = async (m) => {
    ha.calls++;
    if (m.type === "auth/current_user") return { name: "Tester" };
    if (m.type === "todo/item/list") { if (!ha.lists[m.entity_id]) throw new Error("Entity not found"); return { items: clone(ha.lists[m.entity_id]) }; }
    if (m.type === "call_service" && m.domain === "todo") {
      ha.writes++;
      const L = ha.lists[m.target.entity_id], d = m.service_data;
      if (m.service === "add_item") { L.push({ uid: `ha-new-${++n}`, summary: d.item, status: "needs_action", description: d.description }); return null; }
      const find = (ref) => { const i = L.findIndex((x) => x.uid === ref || x.summary === ref); if (i < 0) throw new Error("Unable to find to-do list item"); return i; };
      if (m.service === "update_item") { const i = find(d.item); L[i] = { ...L[i], ...(d.rename != null ? { summary: d.rename } : {}), ...(d.description != null ? { description: d.description } : {}), ...(d.status ? { status: d.status } : {}) }; return null; }
      if (m.service === "remove_item") { for (const r of [].concat(d.item)) L.splice(find(r), 1); return null; }
    }
    throw new Error(`Unknown command ${m.type}`);
  };
  ha.WS = class {
    constructor() { setTimeout(() => this.onmessage({ data: J({ type: "auth_required" }) }), 1); }
    send(t) {
      const m = P(t);
      const out = (x) => setTimeout(() => this.onmessage && this.onmessage({ data: J(x) }), ha.lat);
      if (m.type === "auth") return out({ type: "auth_ok", ha_version: "2026.12.1" });
      call(m).then((result) => out({ id: m.id, type: "result", success: true, result }), (e) => out({ id: m.id, type: "result", success: false, error: { code: "x", message: e.message } }));
    }
    close() {}
  };
  ha.view = () => Object.fromEntries(Object.entries(E).map(([k, eid]) => [k, ha.lists[eid]]));
  return ha;
}

// ---------- the app shell ----------
async function bootApp(data, { photos = [], ha = null, syncState = null, at = AT, pro = true, waitTanks = null, files: extra = {}, tempUnit = null, idb = null } = {}) {
  const files = { ...extra }; for (const k of ["tanks", "log", "deleted", "supplies"]) if (!(`fishroom/${k}.json` in files)) files[`fishroom/${k}.json`] = J(data[k] || []);
  if (ha) files["fishroom/ha-auth.json"] = J({ base: "https://abc.ui.nabu.casa", clientId: "x", access: "A", refresh: "R", expiresAt: at + 3600e3 * 24 * 365 * 20 });
  if (syncState) files["fishroom/sync-state.json"] = typeof syncState === "string" ? syncState : J(syncState);
  const dom = new JSDOM(read("app/www/index.html").replace(/<script src="[^"]+"><\/script>/g, ""), { runScripts: "outside-only", url: "https://localhost/" });
  const w = dom.window; w.fetch = async () => { throw new Error("x"); }; w.Element.prototype.scrollIntoView = () => {}; w.scrollTo = () => {};
  Object.defineProperty(w, "crypto", { value: require("crypto").webcrypto, configurable: true }); w.TextEncoder = TextEncoder; w.Uint8Array = Uint8Array;
  w.indexedDB = idb || fakeIndexedDB();
  if (photos.length && !idb) w.indexedDB._dbs["siphon-photos"] = { rows: photos.map((x) => ({ ...x })), seq: photos.length };
  const RD = w.Date; let shift = at - RD.now();
  w.Date = class extends RD { constructor(...a) { if (a.length) super(...a); else super(RD.now() + shift); } static now() { return RD.now() + shift; } };
  const setNow = (ms) => { shift = ms - RD.now(); };
  if (tempUnit) w.localStorage.setItem("fishroom/pref.tempUnit", tempUnit);
  const saved = [];
  const listeners = {};
  w.confirm = () => true;
  w.Capacitor = { isNativePlatform: () => true, Plugins: {
    Filesystem: { async readFile({ path: p }) { if (!(p in files)) throw new Error("File does not exist"); return { data: files[p] }; }, async writeFile({ path: p, data: d }) { files[p] = d; return { uri: p }; }, async deleteFile({ path: p }) { delete files[p]; }, async stat({ path: p }) { if (!(p in files)) throw new Error("File does not exist"); return { size: String(files[p]).length }; }, async readdir() { return { files: [] }; }, async mkdir() {}, async rename({ from, to }) { files[to] = files[from]; delete files[from]; } },
    Share: { async share(x) { saved.push(x); } }, Browser: { async open() {}, async close() {} },
    App: { addListener(ev, cb) { listeners[ev] = cb; }, async getLaunchUrl() { return null; } }, CapacitorHttp: { async request() { throw new Error("offline"); } },
    LocalNotifications: { async checkPermissions() { return { display: "granted" }; }, async requestPermissions() { return { display: "granted" }; }, async schedule() { return {}; }, async cancel() {}, async getPending() { return { notifications: [] }; }, async createChannel() {} },
    Preferences: { async get() { return { value: null }; }, async set() {} },
  } };
  if (ha) w.WebSocket = ha.WS;
  w.ARC_DEVICE_DATES = true;
  const toasts = []; w.document.addEventListener("hass-notification", (e) => toasts.push((e.detail && e.detail.message) || ""));
  const t0 = performance.now();
  for (const f of ["cards/shared.js", "cards/animal-room-cards.js", "app/www/store.js", "app/www/fishlogic.js", "app/www/localhass.js", "app/www/haauth.js", "app/www/sync.js", "app/www/app.js"]) w.eval(read(f));
  if (w.SiphonPro) w.SiphonPro.active = pro;
  const card = () => w.document.querySelector("fish-room-card");
  const want = waitTanks == null ? data.tanks.length : waitTanks;
  while (!(card() && card().shadowRoot && card().shadowRoot.querySelectorAll("[data-open]").length >= want)) { await tick(1); if (performance.now() - t0 > 120000) throw new Error(`app never showed ${want} tanks`); }
  const start = performance.now() - t0;
  const tt = w.document.getElementById("toasttext");
  if (tt) new w.MutationObserver(() => { const m = tt.textContent; if (m && toasts[toasts.length - 1] !== m) toasts.push(m); }).observe(tt, { childList: true, characterData: true, subtree: true });
  if (w.SiphonPro) w.SiphonPro.active = pro;
  const R = () => card().shadowRoot;
  const h = { w, files, toasts, saved, listeners, start, card, R, setNow, $: (id) => R().getElementById(id), $a: (id) => w.document.getElementById(id) };
  h.openTank = (name) => { const b = [...R().querySelectorAll("[data-open]")].find((x) => x.textContent.includes(name)); if (!b) throw new Error(`no tank ${name}`); b.click(); };
  h.close = () => { const c = R().getElementById("close"); if (c) c.click(); };
  h.set = (id, v, ev = "input") => { const el = R().getElementById(id); if (!el) throw new Error(`#${id} not on screen`); el.value = v; el.dispatchEvent(new w.Event(ev, { bubbles: true })); if (ev !== "change") el.dispatchEvent(new w.Event("change", { bubbles: true })); };
  h.waitToast = async (n0, max = 60000) => { const t = performance.now(); while (toasts.length === n0) { await tick(0); if (performance.now() - t > max) return null; } return toasts[toasts.length - 1]; };
  h.logs = () => P(files["fishroom/log.json"]).map((x) => ({ uid: x.uid, summary: x.summary, ...P(x.description) }));
  h.tanks = () => P(files["fishroom/tanks.json"]).map((x) => ({ uid: x.uid, summary: x.summary, ...P(x.description) }));
  return h;
}

// ---------- timing ----------
const rows = [];
let FACTOR = +(process.env.FACTOR || 4);
function report(name, ms, note = "", extra = {}) {
  const est = ms * FACTOR, label = est > 1000 ? "BROKEN" : est > 300 ? "slow" : "ok";
  rows.push({ name, ms: +ms.toFixed(1), est: +est.toFixed(0), label, note, ...extra });
  console.log(`${label.padEnd(6)} ${name.padEnd(64)} ${ms.toFixed(1).padStart(8)} ms  ×${FACTOR} ≈ ${est.toFixed(0).padStart(6)} ms ${note}`);
}
async function time3(fn, n = 3) { const out = []; for (let i = 0; i < n; i++) { const t = performance.now(); await fn(i); out.push(performance.now() - t); } return { med: med(out), all: out }; }
const load = () => os.loadavg().map((x) => x.toFixed(2)).join(" ");

// re-run the calling script with --expose-gc and a bigger heap when they weren't given (so `node <file>.js` works)
function ensureFlags(file) {
  if (global.gc) return;
  const r = require("child_process").spawnSync(process.execPath, ["--expose-gc", "--max-old-space-size=8000", file, ...process.argv.slice(2)], { stdio: "inherit", env: process.env });
  process.exit(r.status == null ? 1 : r.status);
}
module.exports = { ensureFlags, REPO, JSDOM, J, P, read, tick, FL, Sync, fakeIndexedDB, AT, med, rng, build, bigData, photoRows, fakeHA, bootApp, rows, report, time3, load, setFactor: (f) => { FACTOR = f; }, get FACTOR() { return FACTOR; } };
