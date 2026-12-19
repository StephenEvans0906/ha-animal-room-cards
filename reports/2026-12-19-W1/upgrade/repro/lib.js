// W1 area 3 (Upgrade path) harness. Boots the real Siphon phone app shell (app/www/index.html + the eight scripts) in
// jsdom on fake Capacitor plugins, as test/test66.js and the F/N1 harnesses do, with:
//   - a fake IndexedDB (so ARC.photos works; jsdom has none),
//   - a settable clock (window.__now), so entries land on real-looking days,
//   - the code read from any folder (REPO for build 83, or the build-82 files pulled from git history).
// Writes nothing in the repo.
const fs = require("fs");
const path = require("path");
const cp = require("child_process");
const REPO = process.env.REPO || "/root/w/w1w-C";
const OUT = path.resolve(__dirname, "..");
const { JSDOM } = require(path.join(REPO, "node_modules/jsdom"));
const J = JSON.stringify, P = JSON.parse;
const tick = (ms = 60) => new Promise((r) => setTimeout(r, ms));
const FILES = ["cards/shared.js", "cards/animal-room-cards.js", "app/www/store.js", "app/www/fishlogic.js", "app/www/localhass.js", "app/www/haauth.js", "app/www/sync.js", "app/www/app.js"];

// Build 82: the last main-line state before feature batch 1 (no photos, no plants2): the parent of ad00794
// ("Spec for feature batch 1"). Read from REPO's git history; falls back to the copy kept in OUT/old82.
const OLD_COMMIT = "ad00794^";
function oldReader() {
  const cache = {};
  return (p) => {
    if (p in cache) return cache[p];
    let t = null;
    try { t = cp.execFileSync("git", ["-C", REPO, "show", `${OLD_COMMIT}:${p}`], { encoding: "utf8", maxBuffer: 64 << 20, stdio: ["ignore", "pipe", "ignore"] }); }
    catch (e) { t = fs.readFileSync(path.join(OUT, "old82", p), "utf8"); }
    return (cache[p] = t);
  };
}
const newReader = () => (p) => fs.readFileSync(path.join(REPO, p), "utf8");

// IndexedDB stand-in (from the N1 photo harness): one store, auto-increment id, index "key", put/add/delete/getAll/count
function fakeIndexedDB() {
  const dbs = {};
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

async function boot({ read, files = {}, idb = true, pro = true, label = "" } = {}) {
  for (const k of ["tanks", "log", "deleted", "supplies"]) if (!(`fishroom/${k}.json` in files)) files[`fishroom/${k}.json`] = "[]";
  const dom = new JSDOM(read("app/www/index.html").replace(/<script src="[^"]+"><\/script>/g, ""), { runScripts: "outside-only", url: "https://localhost/" });
  const w = dom.window;
  // the clock: every Date in the page reads clock.at (and moves on with real time between setClock calls)
  const RealDate = w.Date; let base = Date.now(), at0 = clock.at;
  const nowMs = () => { if (clock.at !== at0) { at0 = clock.at; base = Date.now(); } return clock.at + (Date.now() - base); };
  class FD extends RealDate { constructor(...a) { if (a.length) super(...a); else super(nowMs()); } static now() { return nowMs(); } }
  w.Date = FD;
  w.fetch = async () => { throw new Error("offline"); }; w.Element.prototype.scrollIntoView = () => {}; w.scrollTo = () => {};
  Object.defineProperty(w, "crypto", { value: require("crypto").webcrypto, configurable: true }); w.TextEncoder = TextEncoder; w.Uint8Array = Uint8Array;
  if (idb) w.indexedDB = fakeIndexedDB();
  const shared = [], clip = [];
  w.confirm = () => true;
  w.Capacitor = { isNativePlatform: () => true, Plugins: {
    Filesystem: { async readFile({ path: p }) { if (!(p in files)) throw new Error("File does not exist"); return { data: files[p] }; }, async writeFile({ path: p, data }) { files[p] = data; return { uri: p }; }, async stat({ path: p }) { if (!(p in files)) throw new Error("File does not exist"); return { size: files[p].length }; } },
    Share: { async share(x) { shared.push(x); } }, Browser: { async open() {} },
    Clipboard: { async write({ string }) { clip.push(string); }, async read() { return { value: clip[clip.length - 1] || "" }; } },
    App: { addListener() {}, async getLaunchUrl() { return null; } }, CapacitorHttp: { async request() { throw new Error("offline"); } },
    LocalNotifications: { async checkPermissions() { return { display: "granted" }; }, async requestPermissions() { return { display: "granted" }; }, async schedule() { return {}; }, async cancel() {}, async getPending() { return { notifications: [] }; }, async createChannel() {} },
    Device: { async getInfo() { return { model: "Pixel 7", osVersion: "15", platform: "android" }; } },
  } };
  w.ARC_DEVICE_DATES = true; w.SIPHON_FEEDBACK_EMAIL = "test@example.invalid";
  const toasts = [], errors = [];
  w.addEventListener("error", (e) => errors.push(String(e.message || e)));
  w.document.addEventListener("hass-notification", (e) => toasts.push((e.detail && e.detail.message) || ""));
  for (const f of FILES) w.eval(read(f));
  await tick(300);
  const tt = w.document.getElementById("toasttext");
  if (tt) new w.MutationObserver(() => { const m = tt.textContent; if (m && toasts[toasts.length - 1] !== m) toasts.push(m); }).observe(tt, { childList: true, characterData: true, subtree: true });
  if (w.SiphonPro) w.SiphonPro.active = pro;
  const card = () => w.document.querySelector("fish-room-card");
  const R = () => card().shadowRoot;
  const h = { w, files, shared, clip, toasts, errors, card, R, label, $: (id) => R().getElementById(id), $a: (id) => w.document.getElementById(id) };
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

module.exports = { REPO, OUT, J, P, tick, oldReader, newReader, boot, setClock, clock, act, say, log, get, set, click, clickSel, byText, openTank, text, modal, tanks, logs, photosOf, fileOf, pickBackupFile, vis };
