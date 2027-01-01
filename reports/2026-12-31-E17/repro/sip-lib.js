// W1 area 3 (Upgrade path) harness. Boots the real Siphon phone app shell (app/www/index.html + the eight scripts) in
// jsdom on fake Capacitor plugins, as test/test66.js and the F/N1 harnesses do, with:
//   - a fake IndexedDB (so ARC.photos works; jsdom has none),
//   - a settable clock (window.__now), so entries land on real-looking days,
//   - the code read from any folder (REPO for build 83, or the build-82 files pulled from git history).
// Writes nothing in the repo.
const fs = require("fs");
const path = require("path");
const cp = require("child_process");
const REPO = path.resolve(process.env.REPO || "/root/w/e17w");
const OUT = path.resolve(__dirname, "..");
process.env.TZ = process.env.TZ || "America/Phoenix";
const { JSDOM } = require(path.join(REPO, "node_modules/jsdom"));
const J = JSON.stringify, P = JSON.parse;
const tick = (ms = 60) => new Promise((r) => setTimeout(r, ms));
const FILES = ["cards/shared.js", "cards/animal-room-cards.js", "app/www/store.js", "app/www/fishlogic.js", "app/www/localhass.js", "app/www/haauth.js", "app/www/sync.js", "app/www/app.js"];

// D9 part U: `dirReader(dir)` reads a build's files from a checkout folder (REPO = main, OLD_SP / OLD_IOS = the old
// worktrees that run-all.sh adds). `ios: true` in boot() makes Capacitor say "ios" (the iPhone build's ios.js turns on).
const dirReader = (dir) => { const cache = {}; return (p) => (p in cache ? cache[p] : (cache[p] = fs.readFileSync(path.join(dir, p), "utf8"))); };
// Build numbers -> commits, from the APK workflow's runs (gh api .../actions/workflows/apk.yml/runs: run_number, head_sha).
const BUILDS = { old: "8546da2" };
// Code for build N: from B<N>=<dir> if set, else OUT/b<N> (the extra worktree) if it is there, else `git show <sha>:<file>`
// from REPO's history (so the repros still run after the worktrees are removed).
function buildReader(n) {
  if (n === "new") return (p) => fs.readFileSync(path.join(REPO, p), "utf8");
  const dir = process.env["B" + n] || path.join(OUT, n);
  const cache = {};
  return (p) => {
    if (p in cache) return cache[p];
    let t = null;
    if (fs.existsSync(path.join(dir, p))) t = fs.readFileSync(path.join(dir, p), "utf8");
    else t = cp.execFileSync("git", ["-C", REPO, "show", `${BUILDS[n]}:${p}`], { encoding: "utf8", maxBuffer: 64 << 20, stdio: ["ignore", "pipe", "ignore"] });
    return (cache[p] = t);
  };
}
const newReader = () => buildReader("new");
const oldReader = () => buildReader("old");
// the scripts a build's index.html loads, in its order (card/x -> cards/x, else app/www/x)
// R11: the shared look's kit is copied to card/appkit.js by copy-card.js from apps/shared/appkit.js (R10's lib skipped it)
const appFiles = (read) => [...read("app/www/index.html").matchAll(/<script src="([^"]+)"/g)].map((m) => m[1] === "card/appkit.js" ? "apps/shared/appkit.js" : m[1].startsWith("card/") ? "cards/" + m[1].slice(5) : "app/www/" + m[1]);

// IndexedDB stand-in (from the N1 photo harness): one store, auto-increment id, index "key", put/add/delete/getAll/count
function fakeIndexedDB(dbs = {}) {
  return {
    open(name) {
      const r = {};
      setTimeout(() => {
        const fresh = !dbs[name]; if (fresh) dbs[name] = { rows: [], seq: 0 };
        const d = dbs[name];
        const db = {
          createObjectStore: () => ({ createIndex() {} }),
          transaction() {
            const t = {}; const snap = d.rows.slice(), snapSeq = d.seq; const pending = []; let failed = null;
            const wrap = (fn) => { const q = {}; pending.push(q); setTimeout(() => { if (failed) { q.error = failed; q.onerror && q.onerror({ target: q }); return; } try { q.result = fn(); q.onsuccess && q.onsuccess({ target: q }); } catch (e) { failed = e; q.error = e; d.rows = snap; d.seq = snapSeq; q.onerror && q.onerror({ target: q }); } }, 0); return q; };
            const store = {
              getAll: () => wrap(() => d.rows.map((x) => ({ ...x }))),
              count: () => wrap(() => d.rows.length),
              add: (v) => wrap(() => { const row = { ...v, id: ++d.seq }; d.rows.push(row); return row.id; }),
              put: (v) => wrap(() => { const i = d.rows.findIndex((x) => x.id === v.id); if (i >= 0) d.rows[i] = { ...v }; else d.rows.push({ ...v, id: v.id || ++d.seq }); return v.id; }),
              delete: (id) => wrap(() => { d.rows = d.rows.filter((x) => x.id !== id); }),
              index: () => ({ getAll: (k) => wrap(() => d.rows.filter((x) => x.key === k).map((x) => ({ ...x }))) }),
            };
            t.objectStore = () => store; t.abort = () => { failed = failed || new Error("aborted"); };
            setTimeout(function fin() { if (failed) { t.error = failed; t.onerror && t.onerror({ target: t }); t.onabort && t.onabort({ target: t }); return; } if (pending.every((q) => "result" in q || q.error)) t.oncomplete && t.oncomplete(); else setTimeout(fin, 2); }, 5);
            return t;
          },
        };
        r.result = db; if (fresh) r.onupgradeneeded && r.onupgradeneeded(); r.onsuccess && r.onsuccess({ target: r });
      }, 0);
      return r;
    },
    _dbs: dbs,
  };
}

// A local wall-clock time (the jsdom window's clock): "2026-12-12T09:00"
const clock = { at: Date.parse("2026-12-19T09:00:00") };
const setClock = (iso) => { clock.at = Date.parse(iso); };

// ha: a fakeHA() (below): the phone is signed in to it (ha-auth.json + a WebSocket that answers from it), as J's applib.
// idb: true (fresh) or an object of dbs kept from an earlier boot (the same phone's photos).
async function boot({ read, files = {}, idb = true, pro = true, label = "", ha = null, ls = null, buildJson = null, pending = null, ios = false, plugins = null, before = null, perm = "granted", skew = 0 } = {}) {
  for (const k of ["tanks", "log", "deleted", "supplies"]) if (!(`fishroom/${k}.json` in files)) files[`fishroom/${k}.json`] = "[]";
  const dom = new JSDOM(read("app/www/index.html").replace(/<script src="[^"]+"><\/script>/g, ""), { runScripts: "outside-only", url: "https://localhost/" });
  const w = dom.window;
  if (ls) for (const [k, v] of Object.entries(ls)) w.localStorage.setItem(k, v); // the WebView's localStorage kept from an earlier boot
  const notif = { perm, asked: 0, scheduled: [], cancelled: [], pending: new Map((pending || []).map((n) => [n.id, n])) }; // pending: what Android holds now (by id)
  // the clock: every Date in the page reads clock.at (and moves on with real time between setClock calls)
  const RealDate = w.Date; let base = Date.now(), at0 = clock.at;
  const nowMs = () => { if (clock.at !== at0) { at0 = clock.at; base = Date.now(); } return clock.at + (Date.now() - base); };
  class FD extends RealDate { constructor(...a) { if (a.length) super(...a); else super(nowMs() + skew); } static now() { return nowMs() + skew; } }
  w.Date = FD;
  w.fetch = async (u) => { if (buildJson && /build\.json/.test(String(u))) return { json: async () => buildJson }; throw new Error("offline"); }; w.Element.prototype.scrollIntoView = () => {}; w.scrollTo = () => {};
  Object.defineProperty(w, "crypto", { value: require("crypto").webcrypto, configurable: true }); w.TextEncoder = TextEncoder; w.Uint8Array = Uint8Array;
  const idbs = idb && typeof idb === "object" ? idb : {};
  if (idb) w.indexedDB = fakeIndexedDB(idbs);
  if (ha) {
    files["fishroom/ha-auth.json"] = files["fishroom/ha-auth.json"] || J({ base: "https://abc.ui.nabu.casa", clientId: "x", access: "A", refresh: "R", expiresAt: Date.now() + 365 * 864e5 });
    // E17: the socket can be refused (ha.offline / ha.down: no connection at all), slow (ha.delay ms a reply), hang
    // (ha.hang: never answers), or drop part way (ha.restartAfter = n: after n more replies Home Assistant restarts, the
    // socket closes and every new connection is refused for ha.restartMs)
    w.WebSocket = class { constructor() { this.readyState = 0; ha.sockets = (ha.sockets || 0) + 1;
        if (ha.offline || (ha.downUntil && Date.now() < ha.downUntil)) { setTimeout(() => { this.readyState = 3; this.onerror && this.onerror({}); this.onclose && this.onclose({}); }, 5); return; }
        ha.open = (ha.open || []).concat(this); setTimeout(() => { this.readyState = 1; this.onmessage({ data: J({ type: "auth_required" }) }); }, 1); }
      send(t) { if (this.readyState !== 1) return; const m = JSON.parse(t), out = (x) => setTimeout(() => this.readyState === 1 && this.onmessage && this.onmessage({ data: J(x) }), (ha.delay || 0) + 1); if (m.type === "auth") return out({ type: "auth_ok", ha_version: "2026.12.1" });
        if (ha.hang) return;
        if (ha.restartAfter != null) { if (ha.restartAfter <= 0) { ha.restartAfter = null; ha.downUntil = Date.now() + (ha.restartMs || 3000); ha.restarts = (ha.restarts || 0) + 1; for (const s of ha.open || []) { if (s.readyState === 1) { s.readyState = 3; setTimeout(() => s.onclose && s.onclose({}), 1); } } ha.open = []; return; } ha.restartAfter--; }
        ha.conn.call(m).then((result) => out({ id: m.id, type: "result", success: true, result }), (e) => out({ id: m.id, type: "result", success: false, error: { code: "x", message: e.message } })); }
      close() { if (this.readyState === 1) { this.readyState = 3; } } };
  }
  const shared = [], clip = [];
  const dialogs = []; // every native confirm/alert/prompt the page opens (confirm answers yes)
  w.confirm = (m) => { dialogs.push(`confirm: ${m}`); return true; }; w.alert = (m) => { dialogs.push(`alert: ${m}`); }; w.prompt = (m) => { dialogs.push(`prompt: ${m}`); return null; };
  w.Capacitor = { isNativePlatform: () => true, Plugins: {
    Filesystem: { async readFile({ path: p }) { if (!(p in files)) throw new Error("File does not exist"); return { data: files[p] }; }, async writeFile({ path: p, data }) { files[p] = data; return { uri: p }; }, async stat({ path: p }) { if (!(p in files)) throw new Error("File does not exist"); return { size: files[p].length }; } },
    Share: { async share(x) { shared.push(x); } }, Browser: { async open() {} },
    Clipboard: { async write({ string }) { clip.push(string); }, async read() { return { value: clip[clip.length - 1] || "" }; } },
    App: { addListener() {}, async getLaunchUrl() { return null; } }, CapacitorHttp: { async request() { throw new Error("offline"); } },
    LocalNotifications: { async checkPermissions() { return { display: notif.perm }; }, async requestPermissions() { notif.asked++; if (notif.perm === "prompt") notif.perm = "granted"; return { display: notif.perm }; }, async schedule(x) { for (const n of (x && x.notifications) || []) { notif.scheduled.push(n); notif.pending.set(n.id, n); } return {}; }, async cancel(x) { for (const n of (x && x.notifications) || []) { notif.cancelled.push(n.id); notif.pending.delete(n.id); } }, async getPending() { return { notifications: [...notif.pending.values()] }; }, async createChannel() {} },
    Device: { async getInfo() { return { model: "Pixel 7", osVersion: "15", platform: "android" }; } },
  } };
  if (ios) w.Capacitor.getPlatform = () => "ios";
  if (plugins) Object.assign(w.Capacitor.Plugins, plugins); // (E1: a fake SiphonBackup, an App.getInfo)
  if (before) before(w);
  w.ARC_DEVICE_DATES = true; w.SIPHON_FEEDBACK_EMAIL = "test@example.invalid";
  const toasts = [], errors = [];
  w.addEventListener("error", (e) => errors.push(String(e.message || e)));
  w.document.addEventListener("hass-notification", (e) => toasts.push((e.detail && e.detail.message) || ""));
  for (const f of appFiles(read)) { let t; try { t = read(f); } catch (e) { continue; } w.eval(t); }
  await tick(300);
  const tt = w.document.getElementById("toasttext");
  if (tt) new w.MutationObserver(() => { const m = tt.textContent; if (m && toasts[toasts.length - 1] !== m) toasts.push(m); }).observe(tt, { childList: true, characterData: true, subtree: true });
  if (w.SiphonPro) w.SiphonPro.active = pro;
  const card = () => w.document.querySelector("fish-room-card");
  const R = () => card().shadowRoot;
  const h = { w, files, shared, clip, toasts, errors, card, R, label, idbs, ha, dialogs, notif,
    lsDump: () => { const o = {}; for (let i = 0; i < w.localStorage.length; i++) { const k = w.localStorage.key(i); o[k] = w.localStorage.getItem(k); } return o; },
    syncline: () => (w.document.getElementById("syncline") || {}).textContent || "",
    async idle(max = 20000) { const t0 = Date.now(); await tick(200); while (Date.now() - t0 < max) { const s = h.syncline(); if (!/⏳/.test(s)) { await tick(300); if (!/⏳/.test(h.syncline())) return; } await tick(100); } }, $: (id) => R().getElementById(id), $a: (id) => w.document.getElementById(id) };
  // photos: the card's 📷 makes a hidden <input type=file> and clicks it. Here that click "picks" h.nextPhoto (a File).
  // jsdom can't decode or draw images, so ARC.photos.resize (canvas) is replaced by one that returns a small JPEG data URL
  // made from the file's name: the ONLY internal piece swapped, everything else (add, list, all, restore, the thumbnails,
  // the viewer, the backup) is the app's own code.
  h.nextPhoto = null;
  const origClick = w.HTMLInputElement.prototype.click;
  w.HTMLInputElement.prototype.click = function () {
    if (this.type === "file" && this.id !== "file" && h.nextPhoto) { const f = h.nextPhoto; h.nextPhoto = null; Object.defineProperty(this, "files", { value: [f], configurable: true }); setTimeout(() => this.dispatchEvent(new w.Event("change", { bubbles: true })), 0); return; }
    return origClick.call(this);
  };
  if (w.ARC && w.ARC.photos) w.ARC.photos.resize = async (file) => `data:image/jpeg;base64,${Buffer.from(`JPEG:${file.name}`).toString("base64")}`;
  return h;
}

// ---- driving it the way a person would ----
const log = [];
const say = (...a) => { const s = a.join(" "); log.push(s); console.log(s); };
async function act(h, name, fn, { wait = 150, expectToast = true } = {}) {
  const before = h.toasts.length; let err = null;
  try { await fn(); } catch (e) { err = e; }
  await tick(wait);
  const said = h.toasts.slice(before);
  say(`• [${h.label}] ${name}${err ? `  !! ERROR ${err.message || err}` : ""}${said.length ? said.map((x) => `\n    toast: ${x}`).join("") : expectToast ? "\n    (no toast)" : ""}`);
  return { said, err };
}
const get = (h, id, root) => { const el = (root || h.R()).getElementById(id); if (!el) throw new Error(`#${id} not on screen`); return el; };
const set = (h, id, v, ev = "input", root) => { const el = get(h, id, root); el.value = v; el.dispatchEvent(new h.w.Event(ev, { bubbles: true })); if (ev !== "change") el.dispatchEvent(new h.w.Event("change", { bubbles: true })); };
const click = (h, id, root) => get(h, id, root).click();
const clickSel = (h, sel, root) => { const el = (root || h.R()).querySelector(sel); if (!el) throw new Error(`${sel} not on screen`); el.click(); return el; };
const byText = (h, sel, re, root) => { const el = [...(root || h.R()).querySelectorAll(sel)].find((x) => re.test(x.textContent)); if (!el) throw new Error(`no ${sel} with ${re}`); return el; };
const openTank = (h, name) => { const b = [...h.R().querySelectorAll("[data-open]")].find((x) => x.textContent.includes(name)); if (!b) throw new Error(`tank ${name} not on screen`); b.click(); };
const text = (el) => (el ? el.textContent.replace(/\s+/g, " ").trim() : "(none)");
const modal = (h) => text(h.R().querySelector(".modal"));
const tanks = (h) => P(h.files["fishroom/tanks.json"]).map((x) => ({ summary: x.summary, ...P(x.description) }));
const logs = (h) => P(h.files["fishroom/log.json"]).map((x) => ({ summary: x.summary, ...P(x.description) }));
async function photosOf(h) { return (await h.w.ARC.photos.all()).map((x) => ({ key: x.key, at: x.at, data: x.data })); }
const fileOf = (h, name, body, type = "image/jpeg") => new h.w.File([body || name], name, { type });

// Restore A Backup → 📂 Import File, with `text` as the picked file (the app reads it with FileReader)
function pickBackupFile(h, name, text) {
  const inp = h.$a("file");
  Object.defineProperty(inp, "files", { value: [new h.w.File([text], name, { type: "application/json" })], configurable: true });
  inp.dispatchEvent(new h.w.Event("change", { bubbles: true }));
}
const vis = (h, id) => { const el = h.$a(id); if (!el) return false; for (let e = el; e && e.nodeType === 1; e = e.parentElement) if (e.classList.contains("hidden") || e.hidden) return false; return true; };


// ---- Home Assistant fake and the dashboard card: from J's repro/lib.js (reports/2026-12-18-J), unchanged in behaviour ----
const EIDS = { "todo.fish_tanks": "tanks", "todo.fish_log": "log", "todo.fish_supplies": "supplies", "todo.fish_deleted": "deleted", "todo.fish_notes": "notes" };
const clone = (x) => P(J(x));
function fakeHA(lists = {}) {
  let n = 0;
  const h = { lists: { tanks: [], log: [], supplies: [], deleted: [], notes: [], ...clone(lists) }, writes: [], subs: [], scripts: [] };
  const push = () => { for (const { eid, cb } of h.subs) cb({ items: (h.lists[EIDS[eid]] || []).map((x) => ({ ...x })) }); };
  const write = (service, d, from) => {
    h.writes.push({ from, service, entity: d.entity_id, item: d.item, rename: d.rename, desc: d.description, status: d.status });
    const L = h.lists[EIDS[d.entity_id]];
    if (service === "add_item") L.push({ uid: `ha${++n}`, summary: d.item, status: "needs_action", description: d.description || "" });
    else if (service === "remove_item" && Array.isArray(d.item)) { for (const u of d.item) { const i = L.findIndex((x) => x.uid === u); if (i < 0) throw new Error("Unable to find to-do list item"); L.splice(i, 1); } }
    else {
      const i = L.findIndex((x) => x.uid === d.item); if (i < 0) throw new Error("Unable to find to-do list item");
      if (service === "remove_item") L.splice(i, 1);
      else { const it = { ...L[i] }; if (d.rename != null) it.summary = d.rename; if (d.description != null) it.description = d.description; if (d.status) it.status = d.status; L[i] = it; }
    }
    h.lists[EIDS[d.entity_id]] = L.slice(); push();
  };
  h.offline = false; // true: every call fails (the phone can't reach HA)
  h.conn = { ha_version: "2026.12.1", async call(m) {
    if (h.offline) throw new Error("offline");
    if (m.type === "auth/current_user") return { name: "Stephen" };
    if (m.type === "todo/item/list") return { items: clone(h.lists[EIDS[m.entity_id]] || []) };
    if (m.type === "call_service" && m.domain === "todo") { write(m.service, { ...m.service_data, entity_id: m.target.entity_id }, "app-sync"); return null; }
    throw new Error("unknown " + m.type);
  } };
  h.hass = {
    services: { script: { fish_log: {}, fish_log_remove: {}, fish_tank_update: {}, fish_assistant: {}, page_settings_update: {} }, todo: { add_item: {}, update_item: {}, remove_item: {} } }, states: {}, user: { name: "Stephen" }, language: "en", locale: { language: "en" }, themes: {}, config: {},
    connection: {
      subscribeMessage(cb, msg) { h.subs.push({ eid: msg.entity_id, cb }); Promise.resolve().then(() => cb({ items: (h.lists[EIDS[msg.entity_id]] || []).map((x) => ({ ...x })) })); return Promise.resolve(() => {}); },
      async sendMessagePromise(m) {
        if (m.domain === "script") { h.scripts.push(m.service); return { response: { ok: false, error: "script called" } }; }
        if (m.domain === "todo" && m.service === "get_items") { const eid = m.target.entity_id; return { response: { [eid]: { items: (h.lists[EIDS[eid]] || []).map((x) => ({ ...x })) } } }; }
        throw new Error(`unexpected ${m.domain}.${m.service}`);
      },
    },
    async callService(domain, service, d) { if (domain !== "todo") throw new Error("unexpected " + domain); write(service, d, "dashboard"); },
  };
  return h;
}
// the dashboard Fish Room card (code from `read`) on a fake HA
async function dashboard(read, h) {
  const dom = new JSDOM("<!doctype html><body></body>", { runScripts: "outside-only", url: "https://localhost/" });
  const w = dom.window; w.Element.prototype.scrollIntoView = () => {}; w.scrollTo = () => {};
  const toasts = [], errors = []; w.document.addEventListener("hass-notification", (e) => toasts.push(e.detail && e.detail.message));
  w.addEventListener("error", (e) => errors.push(String(e.message || e)));
  for (const f of ["cards/shared.js", "app/www/carejobs.js", "app/www/fishlogic.js", "cards/animal-room-cards.js"]) w.eval(read(f)); // (E17: carejobs.js is in the real bundle, build/build.js parts)
  w.customElements.define("ha-card", class extends w.HTMLElement {});
  const c = w.document.createElement("fish-room-card"); c.setConfig({ type: "custom:fish-room-card", ask: false });
  w.document.body.appendChild(c); c.hass = h.hass; await tick(300);
  return { w, c, R: c.shadowRoot, toasts, errors };
}
function numbers(lists) {
  const o = {};
  for (const it of lists.tanks || []) { const t = P(it.description); for (const r of t.livestock || []) { const k = `${it.summary} / ${r.name}`; o[k in o ? k + " (2)" : k] = r.count === undefined ? "(none)" : r.count; } }
  return o;
}
function diffNumbers(a, b) {
  const out = [];
  for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) if (J(a[k]) !== J(b[k])) out.push(`${k}: ${k in a ? J(a[k]) : "(no row)"} -> ${k in b ? J(b[k]) : "(no row)"}`);
  return out;
}

module.exports = { dirReader, appFiles, BUILDS, buildReader, fakeHA, dashboard, numbers, diffNumbers, clone, REPO, OUT, J, P, tick, oldReader, newReader, boot, setClock, clock, act, say, log, get, set, click, clickSel, byText, openTank, text, modal, tanks, logs, photosOf, fileOf, pickBackupFile, vis };
