// Shared by test770-test773 (photos and backups): an in-memory IndexedDB with what ARC.photos uses (open + upgrade,
// transactions that commit or abort, add/put/get/delete/getAll/count/openCursor, the "key" index), a Capacitor
// Filesystem in memory (readFile/writeFile/readdir/deleteFile/stat, with a switch to make writes fail), and realistic
// sizes (a phone photo after Siphon's own shrinking: 1280 px long side, JPEG 0.8, measured in Chromium at about
// 480-530 thousand characters as a data: URL). Not a test itself.
const fs = require("fs");
const path = require("path");
const { JSDOM } = require("jsdom");
const read = (p) => fs.readFileSync(path.join(__dirname, "..", p), "utf8");
const tick = (ms = 20) => new Promise((r) => setTimeout(r, ms));

function fakeIDB() {
  const dbs = {};
  const later = (fn) => setTimeout(fn, 0);
  return {
    _dbs: dbs,
    open(name) {
      const r = {};
      later(() => {
        const fresh = !dbs[name];
        if (fresh) dbs[name] = { rows: new Map(), seq: 0 };
        const d = dbs[name];
        const db = {
          createObjectStore: () => ({ createIndex() {} }),
          transaction(_stores, mode) {
            const t = { aborted: false };
            const work = new Map(d.rows); let seq = d.seq; let open = 0, failed = null;
            const req = (fn) => { const q = {}; open++; later(() => { open--; if (t.aborted) return; try { q.result = fn(); q.onsuccess && q.onsuccess({ target: q }); } catch (e) { q.error = e; failed = failed || e; q.onerror && q.onerror({ target: q }); } }); return q; };
            const copy = (x) => (x ? { ...x } : x);
            const store = {
              add: (v) => req(() => { const id = ++seq; work.set(id, { ...v, id }); return id; }),
              put: (v) => req(() => { work.set(v.id, { ...v }); return v.id; }),
              get: (id) => req(() => copy(work.get(id))),
              delete: (id) => req(() => { work.delete(id); }),
              getAll: () => req(() => [...work.values()].map(copy)),
              count: () => req(() => work.size),
              openCursor: () => {
                const q = {}; const ids = [...work.keys()]; let i = 0;
                const step = () => { open++; later(() => { open--; if (t.aborted) return; const id = ids[i++]; if (id == null || !work.has(id)) { if (id != null) { step(); return; } q.result = null; } else q.result = { value: copy(work.get(id)), continue: step }; q.onsuccess && q.onsuccess({ target: q }); }); };
                step(); return q;
              },
              index: () => ({ getAll: (k) => req(() => [...work.values()].filter((x) => x.key === k).map(copy)) }),
            };
            t.objectStore = () => store;
            t.abort = () => { t.aborted = true; later(() => t.onabort && t.onabort()); };
            (function fin() { setTimeout(() => { if (t.aborted) return; if (open) { fin(); return; } if (failed) { t.error = failed; t.onerror && t.onerror(); return; } if (mode === "readwrite") { d.rows = work; d.seq = seq; } /* a read never writes its copy back */ t.oncomplete && t.oncomplete(); }, 2); })();
            return t;
          },
        };
        r.result = db;
        if (fresh) r.onupgradeneeded && r.onupgradeneeded();
        r.onsuccess && r.onsuccess({ target: r });
      });
      return r;
    },
  };
}

// the app's folder (Capacitor Filesystem, directory DATA) in memory
function memFs(files = {}) {
  const f = {
    files, failWrites: false, writes: 0,
    async readFile({ path: p }) { if (!(p in files)) throw new Error("File does not exist"); return { data: files[p] }; },
    async writeFile({ path: p, data }) { if (f.failWrites) throw new Error("No space left on device"); f.writes++; files[p] = data; return { uri: p }; },
    async readdir({ path: p }) { const pre = `${p}/`; const l = Object.keys(files).filter((k) => k.startsWith(pre)).map((k) => k.slice(pre.length)).filter((k) => !k.includes("/")); if (!l.length) throw new Error("Directory does not exist"); return { files: l.map((name) => ({ name })) }; },
    async deleteFile({ path: p }) { if (!(p in files)) throw new Error("File does not exist"); delete files[p]; },
    async stat({ path: p }) { if (!(p in files)) throw new Error("File does not exist"); return { size: files[p].length }; },
  };
  return f;
}

// shared.js in a window with the fake IndexedDB: returns { w, P (ARC.photos), idb }
function photosWindow(idb = fakeIDB()) {
  const dom = new JSDOM("<!doctype html><body></body>", { runScripts: "outside-only", url: "https://localhost/" });
  const w = dom.window; w.indexedDB = idb;
  w.eval(read("cards/shared.js"));
  return { w, P: w.ARC.photos, idb };
}

// a valid photo data: URL of about `chars` characters (the base64 is made up but well-formed)
const photo = (seed, chars = 1000) => { const body = Buffer.alloc(Math.ceil((chars - 23) * 3 / 4), (seed * 37) % 251).toString("base64"); return `data:image/jpeg;base64,${body}`; };
const PHOTO_CHARS = 500000; // a phone photo after Siphon's shrinking (see above)

module.exports = { read, tick, fakeIDB, memFs, photosWindow, photo, PHOTO_CHARS };
