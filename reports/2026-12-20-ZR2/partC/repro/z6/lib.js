// Z6 harness: boots the real Siphon app shell (app/www/index.html + its eight scripts) in jsdom with fake Capacitor
// plugins, a fake IndexedDB, a chosen build.json and (optionally) a fake Home Assistant over a fake WebSocket.
// Based on reports/2026-12-19-W1/first-hour/repro/lib.js and test/test38.js (read-only there; copied and changed here).
// REPO=<checkout> selects the code (default /root/w/zr2wC).
const fs = require("fs");
const path = require("path");
const REPO = process.env.REPO || "/root/w/zr2wC";
const { JSDOM } = require(path.join(REPO, "node_modules/jsdom"));
const J = JSON.stringify, P = JSON.parse;
const read = (p) => fs.readFileSync(path.join(REPO, p), "utf8");
const tick = (ms = 60) => new Promise((r) => setTimeout(r, ms));
const fidbSrc = read("test/test89.js").match(/function fakeIndexedDB\(opts = \{\}\) \{[\s\S]*?\n\}\n/)[0];
const fakeIndexedDB = new Function(fidbSrc + "\nreturn fakeIndexedDB;")();

// build: an object (written as build.json), "throw" (file missing), {raw: "<text>"} (the file's exact text)
// ha: lists {tanks, log, supplies, deleted} for a fake Home Assistant the app is signed in to
async function boot(files = {}, { build = "throw", previewFree = false, now = null, ha = null, wait = 300, buildDelay = 0, notifPre = null, prefs = {} } = {}) {
  for (const k of ["tanks", "log", "deleted", "supplies"]) if (!(`fishroom/${k}.json` in files)) files[`fishroom/${k}.json`] = "[]";
  const dom = new JSDOM(read("app/www/index.html").replace(/<script src="[^"]+"><\/script>/g, ""), { runScripts: "outside-only", url: "https://localhost/" });
  const w = dom.window;
  const fetched = [];
  w.fetch = async (u) => {
    fetched.push(String(u));
    if (String(u) !== "build.json") throw new Error("offline (test)");
    if (buildDelay) await tick(buildDelay);
    if (build === "throw") throw new Error("no build.json");
    const text = build && typeof build === "object" && "raw" in build ? build.raw : J(build);
    return { json: async () => JSON.parse(text), text: async () => text };
  };
  w.Element.prototype.scrollIntoView = () => {}; w.scrollTo = () => {};
  Object.defineProperty(w, "crypto", { value: require("crypto").webcrypto, configurable: true }); w.TextEncoder = TextEncoder; w.Uint8Array = Uint8Array;
  w.indexedDB = fakeIndexedDB();
  if (previewFree) w.localStorage.setItem("fishroom/pref.previewFree", "1");
  for (const [k, v] of Object.entries(prefs)) w.localStorage.setItem(k, v);
  const RealDate = w.Date; let offset = 0;
  w.Date = class extends RealDate { constructor(...a) { if (!a.length) super(RealDate.now() + offset); else super(...a); } static now() { return RealDate.now() + offset; } };
  const setNow = (ms) => { offset = ms - RealDate.now(); };
  if (now != null) setNow(now);
  const notif = { scheduled: notifPre ? notifPre.slice() : [], cancelled: 0, perm: "granted" };
  const listeners = {};
  const LocalNotifications = {
    async checkPermissions() { return { display: notif.perm }; }, async requestPermissions() { return { display: notif.perm }; },
    async schedule({ notifications }) { notif.scheduled = notif.scheduled.filter((n) => !notifications.some((m) => m.id === n.id)).concat(notifications); return {}; },
    async cancel({ notifications } = {}) { notif.cancelled++; const ids = new Set((notifications || []).map((n) => n.id)); notif.scheduled = notif.scheduled.filter((n) => !ids.has(n.id)); },
    async getPending() { return { notifications: notif.scheduled }; }, async createChannel() {},
    async addListener() { return { remove() {} }; },
  };
  w.Capacitor = { isNativePlatform: () => true, Plugins: {
    Filesystem: { async readFile({ path: p }) { if (!(p in files)) throw new Error("File does not exist"); return { data: files[p] }; }, async writeFile({ path: p, data }) { files[p] = data; return { uri: p }; }, async deleteFile({ path: p }) { delete files[p]; }, async stat({ path: p }) { if (!(p in files)) throw new Error("File does not exist"); return { size: String(files[p]).length }; } },
    Share: { async share() {} }, Browser: { async open() {}, async close() {} },
    App: { addListener(ev, cb) { listeners[ev] = cb; }, async getLaunchUrl() { return null; } }, CapacitorHttp: { async request() { throw new Error("offline"); } },
    LocalNotifications,
    Device: { async getInfo() { return { model: "Pixel 7", osVersion: "15", platform: "android" }; } },
  } };
  let fha = null;
  if (ha) {
    fha = fakeHA(ha);
    files["fishroom/ha-auth.json"] = J({ base: "https://abc.ui.nabu.casa", clientId: "x", access: "A", refresh: "R", expiresAt: Date.now() + 3600e3 });
    w.WebSocket = class {
      constructor() { setTimeout(() => this.onmessage({ data: J({ type: "auth_required" }) }), 1); }
      send(t) {
        const m = JSON.parse(t), out = (x) => setTimeout(() => this.onmessage({ data: J(x) }), 1);
        if (m.type === "auth") return out({ type: "auth_ok", ha_version: "2026.12.1" });
        fha.conn.call(m).then((result) => out({ id: m.id, type: "result", success: true, result }), (e) => out({ id: m.id, type: "result", success: false, error: { code: "x", message: e.message } }));
      }
      close() {}
    };
  }
  w.ARC_DEVICE_DATES = true; w.SIPHON_FEEDBACK_EMAIL = "test@example.invalid";
  const toasts = [], errors = [];
  w.addEventListener("error", (e) => errors.push(String((e && e.message) || e)));
  w.document.addEventListener("hass-notification", (e) => toasts.push((e.detail && e.detail.message) || ""));
  const proEvents = [];
  w.document.addEventListener("siphon-pro", (e) => proEvents.push((e.detail && e.detail.why) || ""));
  for (const f of ["cards/shared.js", "cards/animal-room-cards.js", "app/www/store.js", "app/www/fishlogic.js", "app/www/localhass.js", "app/www/haauth.js", "app/www/sync.js", "app/www/app.js"]) w.eval(read(f));
  await tick(wait);
  const tt = w.document.getElementById("toasttext");
  if (tt) new w.MutationObserver(() => { const m = tt.textContent; if (m && toasts[toasts.length - 1] !== m) toasts.push(m); }).observe(tt, { childList: true, characterData: true, subtree: true });
  const card = () => w.document.querySelector("fish-room-card");
  const R = () => card().shadowRoot;
  const h = { w, files, notif, toasts, errors, proEvents, fetched, listeners, card, R, setNow, ha: fha, $: (id) => R().getElementById(id), $a: (id) => w.document.getElementById(id) };
  h.tanks = () => P(files["fishroom/tanks.json"]).map((x) => { let d = {}; try { d = P(x.description); } catch (e) { d = { unreadable: true }; } return { summary: x.summary, uid: x.uid, ...d }; }); // ZR: tolerate unreadable records
  h.logs = () => P(files["fishroom/log.json"]).map((x) => ({ summary: x.summary, ...P(x.description) }));
  h.active = () => h.tanks().filter((t) => !t.archived && t.sample !== true).length;
  h.modalText = () => { const m = R().querySelector(".modal"); return m ? m.textContent.replace(/\s+/g, " ").trim() : "(no popup)"; };
  h.pageText = () => R().querySelector("ha-card").textContent.replace(/\s+/g, " ").trim();
  h.at = (id) => (w.document.getElementById(id) || {}).textContent;
  h.shown = (id) => { const e = w.document.getElementById(id); return !!e && !e.classList.contains("hidden"); };
  h.lastToast = () => toasts[toasts.length - 1] || "";
  return h;
}

// ---- data helpers ----
let uidN = 0;
const item = (summary, d, status) => ({ uid: `u${++uidN}-${Math.random().toString(36).slice(2, 7)}`, summary, status: status || "needs_action", description: J({ updated: 1, v: 1, ...d }) });
const tankItem = (name, extra = {}) => item(name, { id: name.toLowerCase().replace(/[^a-z0-9]+/g, "-"), name, group: "Fish", wcDays: 7, livestock: [], ...extra });
const tanksN = (n, prefix = "T", extra = {}) => Array.from({ length: n }, (_, i) => tankItem(`${prefix}${i + 1}`, extra));
const backupText = (lists) => J({ format: "fish-room-backup", version: 1, exported: new Date().toISOString(), lists: { tanks: [], log: [], supplies: [], notes: [], deleted: [], ...lists } });
const filesWith = (lists) => { const f = {}; for (const k of ["tanks", "log", "supplies", "deleted"]) f[`fishroom/${k}.json`] = J(lists[k] || []); return f; };

// ---- the fake Home Assistant from test/test38.js ----
function fakeHA(lists) {
  const E = { tanks: "todo.fish_tanks", log: "todo.fish_log", supplies: "todo.fish_supplies", deleted: "todo.fish_deleted" };
  const clone = (x) => JSON.parse(JSON.stringify(x));
  const ha = { lists: {}, calls: [] };
  for (const [name, eid] of Object.entries(E)) ha.lists[eid] = clone(lists[name] || []).map((x) => ({ ...x, uid: `ha-${x.uid}` }));
  ha.conn = {
    async call(m) {
      if (m.type === "auth/current_user") return { name: "Tester" };
      if (m.type === "todo/item/list") { if (!ha.lists[m.entity_id]) throw new Error("Entity not found"); return { items: clone(ha.lists[m.entity_id]) }; }
      if (m.type === "call_service" && m.domain === "todo") {
        ha.calls.push(m);
        const L = ha.lists[m.target.entity_id], d = m.service_data;
        if (m.service === "add_item") { L.push({ uid: `ha-new-${++uidN}`, summary: d.item, status: "needs_action", description: d.description }); return null; }
        const find = (ref) => { const i = L.findIndex((x) => x.uid === ref || x.summary === ref); if (i < 0) throw new Error("Unable to find to-do list item"); return i; };
        if (m.service === "update_item") { const i = find(d.item); L[i] = { ...L[i], ...(d.rename != null ? { summary: d.rename } : {}), ...(d.description != null ? { description: d.description } : {}), ...(d.status ? { status: d.status } : {}) }; return null; }
        if (m.service === "remove_item") { for (const r of [].concat(d.item)) L.splice(find(r), 1); return null; }
      }
      if (m.type === "call_service") return { response: { ok: false, error: "not in this fake" } };
      throw new Error(`Unknown command ${m.type}`);
    },
    close() {},
  };
  ha.view = () => Object.fromEntries(Object.entries(E).map(([n, eid]) => [n, ha.lists[eid]]));
  return ha;
}

// ---- UI helpers ----
const set = (h, id, v, root) => { const el = (root || h.R()).getElementById(id); if (!el) throw new Error(`#${id} not on screen`); el.value = v; el.dispatchEvent(new h.w.Event("input", { bubbles: true })); el.dispatchEvent(new h.w.Event("change", { bubbles: true })); };
const click = (h, id, root) => { const el = (root || h.R()).getElementById(id); if (!el) throw new Error(`#${id} not on screen`); el.click(); };
const openTank = (h, name) => { const b = [...h.R().querySelectorAll("[data-open]")].find((x) => x.textContent.includes(name)); if (!b) throw new Error(`tank ${name} not on screen`); b.click(); };
// Add Tank the way a user does: ➕ Tank, type the name, Save. Returns what the screen did ("form" | "prolimit").
async function addTankUI(h, name) {
  click(h, "addtankbtn"); await tick(40);
  if (h.$("getpro")) return "prolimit";
  set(h, "ed_name", name);
  const sv = h.$("edsave") || h.$("edsave2"); if (!sv) throw new Error("no Save in Add Tank");
  sv.click(); await tick(250);
  return "form";
}
const closeModal = async (h) => { const x = h.$("close"); if (x) x.click(); await tick(30); };
// Phone Data: paste a backup and tap Import / Replace Everything
async function pasteImport(h, text) {
  h.$a("dataopen").click(); await tick(20);
  h.$a("pasteopen").click(); h.$a("pastetext").value = text; h.$a("pastego").click(); await tick(30);
  if (!h.shown("preview")) return { ok: false, msg: h.at("msg") };
  h.$a("pgo").click(); await tick(400);
  return { ok: true, msg: h.at("msg") };
}
const tap2 = async (h, id, gap = 700) => { h.$a(id).click(); await tick(gap); h.$a(id).click(); await tick(400); };

// ---- results ----
const results = [];
function check(name, ok, detail = "") { results.push({ name, ok: !!ok, detail }); console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? `  — ${detail}` : ""}`); return ok; }
module.exports = { boot, item, tankItem, tanksN, backupText, filesWith, fakeHA, set, click, openTank, addTankUI, closeModal, pasteImport, tap2, check, results, tick, J, P, read, REPO };
