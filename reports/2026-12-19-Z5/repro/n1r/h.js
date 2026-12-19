// Shared harness for the N1 photo repros. Reads the code from REPO (default /root/w/n1w-B). Writes nothing in the repo.
const REPO = process.env.REPO || "/root/w/n1w-B";
const fs = require("fs");
const path = require("path");
const { JSDOM } = require(path.join(REPO, "node_modules/jsdom"));
const J = JSON.stringify;
const read = (p) => fs.readFileSync(path.join(REPO, p), "utf8");
const tick = (ms = 40) => new Promise((r) => setTimeout(r, ms));
const rec = (s, d) => ({ uid: `u-${d.id}`, summary: s, status: "needs_action", description: J({ updated: 1, v: 1, ...d }) });
const IMG = (n) => `data:image/jpeg;base64,${Buffer.from("photo" + n).toString("base64")}`;

// A small IndexedDB stand-in that behaves like the real one where it matters here:
// - one object store, auto-increment "id", index "key"
// - a request that fails (quota) aborts its transaction: every change in that transaction is rolled back,
//   the request gets onerror, then the transaction gets onerror/onabort (as real IndexedDB does)
// - quotaBytes: total size of stored data strings the "disk" holds
function fakeIndexedDB(opts = {}) {
  const dbs = {};
  const quota = () => (opts.quotaBytes == null ? Infinity : opts.quotaBytes);
  return {
    open(name) {
      const r = {};
      setTimeout(() => {
        const fresh = !dbs[name];
        if (fresh) dbs[name] = { rows: [], seq: 0 };
        const d = dbs[name];
        const db = {
          createObjectStore: () => ({ createIndex() {} }),
          transaction() {
            const t = {}; const snap = d.rows.slice(); const snapSeq = d.seq;
            const pending = []; let failed = null;
            const wrap = (fn) => {
              const q = {};
              pending.push(q);
              setTimeout(() => {
                if (failed) { q.error = failed; q.onerror && q.onerror({ target: q }); return; }
                try { q.result = fn(); q.onsuccess && q.onsuccess({ target: q }); }
                catch (e) { failed = e; q.error = e; d.rows = snap; d.seq = snapSeq; q.onerror && q.onerror({ target: q }); }
              }, 0);
              return q;
            };
            const used = () => d.rows.reduce((n, x) => n + String(x.data || "").length, 0);
            const store = {
              getAll: () => wrap(() => d.rows.map((x) => ({ ...x }))),
              count: () => wrap(() => d.rows.length),
              add: (v) => wrap(() => {
                if (used() + String(v.data || "").length > quota()) { const e = new Error("The quota has been exceeded."); e.name = "QuotaExceededError"; throw e; }
                const row = { ...v, id: ++d.seq }; d.rows.push(row); return row.id;
              }),
              delete: (id) => wrap(() => { d.rows = d.rows.filter((x) => x.id !== id); }),
              index: () => ({ getAll: (k) => wrap(() => d.rows.filter((x) => x.key === k).map((x) => ({ ...x }))) }),
            };
            t.objectStore = () => store;
            t.error = null;
            setTimeout(function fin() {
              if (failed) { t.error = failed; t.onerror && t.onerror({ target: t }); t.onabort && t.onabort({ target: t }); return; }
              if (pending.every((q) => "result" in q || q.error)) t.oncomplete && t.oncomplete(); else setTimeout(fin, 2);
            }, 5);
            return t;
          },
        };
        r.result = db;
        if (fresh) r.onupgradeneeded && r.onupgradeneeded();
        r.onsuccess && r.onsuccess({ target: r });
      }, 0);
      return r;
    },
    _dbs: dbs,
  };
}

function loadShared(idbOpts) {
  const dom = new JSDOM("<!doctype html><body></body>", { runScripts: "outside-only", url: "https://localhost/" });
  const w = dom.window;
  w.indexedDB = fakeIndexedDB(idbOpts);
  w.eval(read("cards/shared.js"));
  return w;
}

// the fish card on the app's local data (as test83 does)
async function boot(lists, o = {}) {
  const { Store, memoryBackend } = require(path.join(REPO, "app/www/store.js"));
  const LocalHass = require(path.join(REPO, "app/www/localhass.js"));
  const FishLogic = require(path.join(REPO, "app/www/fishlogic.js"));
  const dom = new JSDOM("<!doctype html><body></body>", { runScripts: "outside-only", url: "https://localhost/" });
  const w = dom.window; w.Element.prototype.scrollIntoView = () => {}; w.scrollTo = () => {};
  w.indexedDB = o.idb || fakeIndexedDB(o.idbOpts); w.ARC_DEVICE_DATES = true;
  if (o.appBack) { w.ARC = { appBack: true }; }
  for (const f of ["cards/shared.js", "cards/animal-room-cards.js"]) w.eval(read(f));
  w.customElements.define("ha-card", class extends w.HTMLElement {});
  const st = await new Store(memoryBackend({})).load();
  for (const n of ["tanks", "log", "supplies", "deleted"]) { st.lists[n] = (lists[n] || []).map((x) => ({ ...x })); await st.saveList(n); }
  const local = LocalHass.createLocalHass(st, FishLogic);
  const h = { w, st, local, toasts: [] };
  w.document.addEventListener("hass-notification", (e) => h.toasts.push(e.detail));
  const card = w.document.createElement("fish-room-card");
  card.setConfig({ type: "custom:fish-room-card", ask: false, ...(o.config || {}) });
  w.document.body.appendChild(card); card.hass = local.hass;
  await tick(60);
  const R = card.shadowRoot;
  Object.assign(h, { card, R, $: (id) => R.getElementById(id), last: () => (h.toasts.length ? h.toasts[h.toasts.length - 1].message : ""),
    open: async (name) => { [...R.querySelectorAll("[data-open]")].find((b) => b.textContent.includes(name)).click(); await tick(); } });
  return h;
}

// the whole phone app (index.html + app.js) on a fake Capacitor, as test60 does
async function bootApp(files, pre) {
  const listeners = {};
  for (const k of ["tanks", "log", "deleted", "supplies"]) if (!(`fishroom/${k}.json` in files)) files[`fishroom/${k}.json`] = "[]";
  const dom = new JSDOM(read("app/www/index.html").replace(/<script src="[^"]+"><\/script>/g, ""), { runScripts: "outside-only", url: "https://localhost/" });
  const w = dom.window; w.fetch = async () => { throw new Error("x"); }; w.Element.prototype.scrollIntoView = () => {}; w.scrollTo = () => {};
  Object.defineProperty(w, "crypto", { value: require("crypto").webcrypto, configurable: true }); w.TextEncoder = TextEncoder; w.Uint8Array = Uint8Array;
  w.Capacitor = { isNativePlatform: () => true, Plugins: { Filesystem: { async readFile({ path: p }) { if (!(p in files)) throw new Error("File does not exist"); return { data: files[p] }; }, async writeFile({ path: p, data }) { files[p] = data; return { uri: p }; } }, Share: { async share() {} }, Browser: {}, App: { addListener(n, f) { listeners[n] = f; }, async getLaunchUrl() { return null; } }, CapacitorHttp: { async request() { throw new Error("offline"); } } } };
  w.indexedDB = fakeIndexedDB();
  if (pre) pre(w);
  w.ARC_DEVICE_DATES = true;
  for (const f of ["cards/shared.js", "cards/animal-room-cards.js", "app/www/store.js", "app/www/fishlogic.js", "app/www/localhass.js", "app/www/haauth.js", "app/www/sync.js", "app/www/app.js"]) w.eval(read(f));
  await tick(250);
  return { w, files, listeners, $: (id) => w.document.getElementById(id) };
}

module.exports = { REPO, J, read, tick, rec, IMG, fakeIndexedDB, loadShared, boot, bootApp };
