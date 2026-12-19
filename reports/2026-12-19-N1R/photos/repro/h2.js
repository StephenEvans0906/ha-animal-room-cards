// N1R harness additions. Same as h.js, plus:
// - the page loads app/www/fishlogic.js into window (as the dashboard bundle and the app do: shared -> fishlogic -> cards)
// - an IndexedDB stand-in that runs transactions one after another (real IndexedDB runs overlapping readwrite
//   transactions in order), rolls a failed transaction back, and can fail a chosen request (op + nth) or the commit.
const H = require("./h.js");
const path = require("path");
const { JSDOM } = require(path.join(H.REPO, "node_modules/jsdom"));
const B64 = (s) => Buffer.from(s).toString("base64").replace(/=+$/, ""); // valid base64 without padding issues
const IMG2 = (n, len = 0) => `data:image/jpeg;base64,${B64("photo" + n + "x".repeat(len))}`;

function serialIDB(opts = {}) {
  const dbs = {};
  const fault = opts.fault || {}; // {op: "getAll"|"add"|"delete"|"count"|"commit", nth: 1-based among those ops (all txs), times}
  const counters = {};
  let chain = Promise.resolve();
  const quota = () => (opts.quotaBytes == null ? Infinity : opts.quotaBytes);
  const api = {
    open(name) {
      const r = {};
      setTimeout(() => {
        const fresh = !dbs[name]; if (fresh) dbs[name] = { rows: [], seq: 0 };
        const d = dbs[name];
        const db = {
          createObjectStore: () => ({ createIndex() {} }),
          transaction(store, mode) {
            const t = { error: null }; let failed = null, snap = null, snapSeq = 0, active = false, finished = false;
            const queue = []; // requests made before the transaction became active
            let inflight = 0;
            const shouldFail = (op) => {
              counters[op] = (counters[op] || 0) + 1;
              if (fault.op === op && counters[op] >= fault.nth && counters[op] < fault.nth + (fault.times || 1)) return true;
              return false;
            };
            const run = (q, fn, op) => {
              inflight++;
              setTimeout(() => {
                inflight--;
                if (failed) { q.error = failed; q.onerror && q.onerror({ target: q }); check(); return; }
                try {
                  if (shouldFail(op)) { const e = new Error(op === "add" ? "The quota has been exceeded." : `${op} failed`); e.name = op === "add" ? "QuotaExceededError" : "UnknownError"; throw e; }
                  q.result = fn(); q.onsuccess && q.onsuccess({ target: q });
                } catch (e) { failed = e; q.error = e; d.rows = snap; d.seq = snapSeq; q.onerror && q.onerror({ target: q }); }
                check();
              }, 0);
            };
            const wrap = (fn, op) => { const q = {}; if (active) run(q, fn, op); else queue.push([q, fn, op]); return q; };
            let endRes; const ended = new Promise((res) => { endRes = res; });
            const check = () => setTimeout(() => {
              if (finished || inflight || queue.length) return;
              finished = true;
              if (!failed && shouldFail("commit")) { failed = new Error("commit failed"); d.rows = snap; d.seq = snapSeq; }
              if (failed) { t.error = failed; t.onerror && t.onerror({ target: t }); t.onabort && t.onabort({ target: t }); }
              else t.oncomplete && t.oncomplete();
              endRes();
            }, 3);
            const used = () => d.rows.reduce((n, x) => n + String(x.data || "").length, 0);
            const st = {
              getAll: () => wrap(() => d.rows.map((x) => ({ ...x })), "getAll"),
              count: () => wrap(() => d.rows.length, "count"),
              add: (v) => wrap(() => {
                if (used() + String(v.data || "").length > quota()) { const e = new Error("The quota has been exceeded."); e.name = "QuotaExceededError"; throw e; }
                const row = { ...v, id: ++d.seq }; d.rows.push(row); return row.id;
              }, "add"),
              delete: (id) => wrap(() => { d.rows = d.rows.filter((x) => x.id !== id); }, "delete"),
              index: () => ({ getAll: (k) => wrap(() => d.rows.filter((x) => x.key === k).map((x) => ({ ...x })), "getAll") }),
            };
            t.objectStore = () => st;
            t.abort = () => { if (!failed) { failed = new Error("aborted"); if (snap) { d.rows = snap; d.seq = snapSeq; } } };
            const prev = chain; chain = prev.then(() => ended);
            prev.then(() => { active = true; snap = d.rows.slice(); snapSeq = d.seq; const qq = queue.splice(0); qq.forEach(([q, fn, op]) => run(q, fn, op)); check(); });
            return t;
          },
        };
        r.result = db;
        if (fresh) r.onupgradeneeded && r.onupgradeneeded();
        r.onsuccess && r.onsuccess({ target: r });
      }, 0);
      return r;
    },
    _dbs: dbs, _counters: counters, _fault: fault,
  };
  return api;
}

function loadShared2(idbOpts) {
  const dom = new JSDOM("<!doctype html><body></body>", { runScripts: "outside-only", url: "https://localhost/" });
  const w = dom.window; w.indexedDB = serialIDB(idbOpts);
  w.eval(H.read("cards/shared.js"));
  return w;
}

// the fish card as the dashboard bundle / app runs it: shared.js, fishlogic.js, animal-room-cards.js in one window
async function boot2(lists, o = {}) {
  const { Store, memoryBackend } = require(path.join(H.REPO, "app/www/store.js"));
  const LocalHass = require(path.join(H.REPO, "app/www/localhass.js"));
  const FishLogic = require(path.join(H.REPO, "app/www/fishlogic.js"));
  const dom = new JSDOM("<!doctype html><body></body>", { runScripts: "outside-only", url: "https://localhost/" });
  const w = dom.window; w.Element.prototype.scrollIntoView = () => {}; w.scrollTo = () => {};
  w.indexedDB = o.idb || serialIDB(o.idbOpts); w.ARC_DEVICE_DATES = true;
  if (o.appBack) w.ARC = { appBack: true };
  for (const f of ["cards/shared.js", "app/www/fishlogic.js", "cards/animal-room-cards.js"]) w.eval(H.read(f));
  if (!w.FishLogic) throw new Error("FishLogic not on window");
  w.customElements.define("ha-card", class extends w.HTMLElement {});
  const st = await new Store(memoryBackend({})).load();
  for (const n of ["tanks", "log", "supplies", "deleted"]) { st.lists[n] = (lists[n] || []).map((x) => ({ ...x })); await st.saveList(n); }
  const local = LocalHass.createLocalHass(st, FishLogic);
  const h = { w, st, local, toasts: [] };
  w.document.addEventListener("hass-notification", (e) => h.toasts.push(e.detail));
  const card = w.document.createElement("fish-room-card");
  card.setConfig({ type: "custom:fish-room-card", ask: false, ...(o.config || {}) });
  w.document.body.appendChild(card); card.hass = local.hass;
  await H.tick(60);
  const R = card.shadowRoot;
  Object.assign(h, { card, R, $: (id) => R.getElementById(id), last: () => (h.toasts.length ? h.toasts[h.toasts.length - 1].message : ""),
    open: async (name) => { [...R.querySelectorAll("[data-open]")].find((b) => b.textContent.includes(name)).click(); await H.tick(); } });
  return h;
}

module.exports = { ...H, B64, IMG2, serialIDB, loadShared2, boot2 };
