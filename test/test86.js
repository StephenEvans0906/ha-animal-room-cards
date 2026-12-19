// Photos, batch 1 fixes (Duet N1 photos report): photo data is validated and escaped (B1), a 13th photo's swap is one
// transaction (D1, two quick saves), restore only adds (D2), row keys match fishlogic's rid (B3), plant thumbnails (B2),
// dashboard Back closes the viewer first (B4), viewer focus (C1), photos not attached to anything (C2), wording and polish.
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const { JSDOM } = require("jsdom");
const { Store, memoryBackend, parseBackup } = require("../app/www/store.js");
const LocalHass = require("../app/www/localhass.js");
const FishLogic = require("../app/www/fishlogic.js");
const J = JSON.stringify, P = JSON.parse;
const read = (p) => fs.readFileSync(path.join(__dirname, "..", p), "utf8");
const tick = (ms = 40) => new Promise((r) => setTimeout(r, ms));
const rec = (s, d) => ({ uid: `u-${d.id}`, summary: s, status: "needs_action", description: J({ updated: 1, v: 1, ...d }) });
const IMG = (n) => `data:image/jpeg;base64,${Buffer.from("photo" + n).toString("base64")}`;
let unhandled = 0;
process.on("unhandledRejection", () => { unhandled++; });

// An IndexedDB stand-in that behaves like the real one where it matters: readwrite transactions run one after another;
// a failed request (quota) aborts its transaction and rolls back every change in it; quotaBytes caps the stored data.
function fakeIndexedDB(opts = {}) {
  const dbs = {};
  const quota = () => (opts.quotaBytes == null ? Infinity : opts.quotaBytes);
  let chain = Promise.resolve();
  return {
    open(name) {
      const r = {};
      setTimeout(() => {
        const fresh = !dbs[name];
        if (fresh) dbs[name] = { rows: [], seq: 0 };
        const d = dbs[name];
        const db = {
          createObjectStore: () => ({ createIndex() {} }),
          transaction(st, mode) {
            const t = {}; let snap, snapSeq; const pending = []; let failed = null; let release;
            const turn = mode === "readwrite" ? chain : Promise.resolve();
            const mine = new Promise((res) => { release = res; });
            if (mode === "readwrite") chain = chain.then(() => mine);
            const started = turn.then(() => { snap = d.rows.slice(); snapSeq = d.seq; });
            const wrap = (fn) => {
              const q = {}; pending.push(q);
              started.then(() => setTimeout(() => {
                if (failed) { q.error = failed; q.onerror && q.onerror({ target: q }); return; }
                try { q.result = fn(); q.onsuccess && q.onsuccess({ target: q }); }
                catch (e) { failed = e; q.error = e; d.rows = snap; d.seq = snapSeq; q.onerror && q.onerror({ target: q }); }
              }, 0));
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
              put: (v) => wrap(() => { d.rows = d.rows.filter((x) => x.id !== v.id).concat([{ ...v }]); return v.id; }),
              delete: (id) => wrap(() => { d.rows = d.rows.filter((x) => x.id !== id); }),
              index: () => ({ getAll: (k) => wrap(() => d.rows.filter((x) => x.key === k).map((x) => ({ ...x }))) }),
            };
            t.objectStore = () => store;
            t.abort = () => { failed = failed || new Error("aborted"); };
            started.then(() => setTimeout(function fin() {
              if (failed) { if (snap) { d.rows = snap; d.seq = snapSeq; } t.error = failed; release(); t.onerror && t.onerror({ target: t }); t.onabort && t.onabort({ target: t }); return; }
              if (pending.every((q) => "result" in q || q.error)) { release(); t.oncomplete && t.oncomplete(); } else setTimeout(fin, 2);
            }, 5));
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

// the fish card as the dashboard bundle has it (shared.js + fishlogic.js + the card), on the app's local data
async function boot(lists, o = {}) {
  const dom = new JSDOM("<!doctype html><body></body>", { runScripts: "outside-only", url: "https://localhost/" });
  const w = dom.window; w.Element.prototype.scrollIntoView = () => {}; w.scrollTo = () => {};
  w.indexedDB = o.idb || fakeIndexedDB(); w.ARC_DEVICE_DATES = true;
  for (const f of ["cards/shared.js", "app/www/fishlogic.js", "cards/animal-room-cards.js"]) w.eval(read(f));
  w.customElements.define("ha-card", class extends w.HTMLElement {});
  const st = await new Store(memoryBackend({})).load();
  for (const n of ["tanks", "log", "supplies", "deleted"]) { st.lists[n] = (lists[n] || []).map((x) => ({ ...x })); await st.saveList(n); }
  const local = LocalHass.createLocalHass(st, FishLogic);
  const h = { w, st, toasts: [] };
  w.document.addEventListener("hass-notification", (e) => h.toasts.push(e.detail));
  const card = w.document.createElement("fish-room-card");
  card.setConfig({ type: "custom:fish-room-card", ask: false });
  w.document.body.appendChild(card); card.hass = o.hass ? o.hass(local.hass) : local.hass;
  await tick(60);
  const R = card.shadowRoot;
  Object.assign(h, { card, R, $: (id) => R.getElementById(id), last: () => (h.toasts.length ? h.toasts[h.toasts.length - 1].message : ""),
    open: async (name) => { [...R.querySelectorAll("[data-open]")].find((b) => b.textContent.includes(name)).click(); await tick(); } });
  return h;
}

(async () => {
  // ---- B1: only base64 image data is accepted, on add, restore, list and import; the card escapes it anyway ----
  const BAD = ['data:image/png,"><b id="pwn">injected</b><img src="', 'data:image/png;base64,AAAA" onerror="window.__pwned=1" x="', "data:image/svg+xml;base64,PHN2Zz4=", "javascript:alert(1)", "data:image/jpeg;base64,AA=A"];
  {
    const w = loadShared(), PH = w.ARC.photos;
    for (const b of BAD) assert.ok(!PH.validData(b), b);
    for (const ok of [IMG(1), "data:image/png;base64,AAAA", "data:image/webp;base64,AA==", "data:image/gif;base64,R0lG"]) assert.ok(PH.validData(ok), ok);
    for (const b of BAD) await assert.rejects(PH.add("tank:t1", b), /isn't a photo/);
    assert.strictEqual(await PH.restore(BAD.map((data, i) => ({ key: "tank:t1", at: i + 1, data }))), 0, "restore refuses them");
    assert.strictEqual(await PH.count(), 0);
    // a bad row already in storage (an older build let it in) is never handed out
    w.indexedDB._dbs["siphon-photos"].rows.push({ id: 99, key: "tank:t1", at: 5, data: BAD[0] });
    assert.strictEqual((await PH.list("tank:t1")).length, 0); assert.strictEqual((await PH.all()).length, 0);
    // the app's import drops them too
    const doc = { format: "fish-room-backup", lists: { tanks: [], log: [], supplies: [] }, photos: BAD.map((data, i) => ({ key: "tank:t1", at: i + 1, data })).concat([{ key: "tank:t1", at: 50, data: IMG(1) }]) };
    const pb = parseBackup(J(doc));
    if (pb.ok) assert.deepStrictEqual(pb.photos.map((x) => x.data), [IMG(1)], "parseBackup passes only the good photo");
  }
  {
    const lists = { tanks: [rec("Main 40", { id: "ta", name: "Main 40", group: "Fish", wcDays: 7, livestock: [{ name: "Neon Tetras", count: 6 }] })] };
    const h = await boot(lists);
    // a hostile row slipped into storage: nothing injected in the banner or the viewer
    h.w.indexedDB._dbs["siphon-photos"] = h.w.indexedDB._dbs["siphon-photos"] || { rows: [], seq: 0 };
    await h.w.ARC.photos.add("tank:ta", IMG(1));
    h.w.indexedDB._dbs["siphon-photos"].rows.push({ id: 500, key: "tank:ta", at: Date.now() + 1e6, data: BAD[0] }, { id: 501, key: "tank:ta", at: Date.now() + 2e6, data: BAD[1] });
    await h.open("Main 40"); await tick(60);
    assert.ok(!h.R.querySelector("#pwn"), "no injected element");
    const img = h.R.querySelector('#ov [data-thumb="tank:ta"] img');
    assert.ok(img && img.getAttribute("src") === IMG(1), "the good photo shows");
    assert.strictEqual(h.R.querySelector('#ov [data-thumb="tank:ta"]').getAttribute("aria-label"), "View Photos: Main 40");
    h.R.querySelector('#ov [data-thumb="tank:ta"]').click(); await tick(60);
    const v = h.R.getElementById("phv");
    assert.ok(v && !v.querySelector("#pwn") && !v.querySelector("[onerror]"), "viewer has no injected markup");
    assert.ok(/1 \/ 1 · [A-Z][a-z]{2} \d{1,2}, \d{4}/.test(v.textContent), `viewer date in words: ${v.textContent}`);
    assert.ok(!h.w.__pwned);
    // the source escapes the src (belt and braces)
    const src = read("cards/animal-room-cards.js");
    assert.ok(!/src="\$\{d\.data\}"/.test(src) && !/src="\$\{cur\.data\}"/.test(src), "img src goes through esc()");

    // ---- C1: focus stays in the viewer after ‹ › Delete; Escape still closes; focus goes back to the photo ----
    await h.w.ARC.photos.add("tank:ta", IMG(2)); await h.card._phRefresh("tank:ta"); await tick(60);
    h.card._phClose(); h.card._render(); await tick(60);
    const thumb = h.R.querySelector('#ov [data-thumb="tank:ta"]');
    thumb.focus(); thumb.click(); await tick(60);
    let V = h.R.getElementById("phv");
    V.querySelector('[data-pv="next"]').focus(); V.querySelector('[data-pv="next"]').click(); await tick();
    assert.ok(/2 \/ 2/.test(h.R.getElementById("phv").textContent));
    assert.ok(h.R.getElementById("phv").contains(h.R.activeElement), "focus is still in the viewer after ›");
    assert.strictEqual(h.R.activeElement.dataset.pv, "next");
    h.R.activeElement.dispatchEvent(new h.w.KeyboardEvent("keydown", { key: "Tab", bubbles: true, cancelable: true }));
    assert.ok(h.R.getElementById("phv").contains(h.R.activeElement), "Tab stays in the viewer");
    h.R.getElementById("phv").querySelector('[data-pv="del"]').focus(); h.R.getElementById("phv").querySelector('[data-pv="del"]').click(); await tick();
    assert.ok(h.R.getElementById("phv").contains(h.R.activeElement), "focus is still in the viewer after Delete's first tap");
    h.R.activeElement.dispatchEvent(new h.w.KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
    assert.ok(!h.R.getElementById("phv"), "Escape closes the viewer"); assert.ok(h.R.getElementById("ov"), "and only the viewer");
    assert.strictEqual(h.R.activeElement && h.R.activeElement.dataset.thumb, "tank:ta", "focus goes back to the photo");
    // Enter on a focused thumbnail opens the viewer
    h.R.activeElement.dispatchEvent(new h.w.KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true })); await tick(60);
    assert.ok(h.R.getElementById("phv"), "Enter opens the viewer");
    h.card._phClose();

    // ---- B3: a row without base gets exactly the rid fishlogic will give it; the photo stays after the first log ----
    const rowBtn = h.R.querySelector('#ov .phbtn[data-photo^="row:ta:"]');
    const key1 = rowBtn.dataset.photo;
    assert.strictEqual(key1, "row:ta:r-ta-neontetras");
    h.w.ARC.photos.resize = async () => IMG("neon");
    await h.card._phSave(key1, { type: "image/jpeg" }); await tick(60);
    assert.strictEqual(h.R.querySelector(`#ov [data-thumb="${key1}"]`).getAttribute("aria-label"), "View Photos: Neon Tetras", "thumbnail names the row");
    const res = await h.card._script("fish_log", { tank: "ta", type: "added", what: "Neon Tetras", count: 1 }); await tick(150);
    assert.ok(res && res.ok !== false);
    const t = P(h.st.lists.tanks[0].description);
    assert.strictEqual(`row:ta:${t.livestock[0].base.rid}`, key1, "the key is the rid the row got");
    assert.ok(h.R.querySelector(`#ov [data-thumb="${key1}"] img`), "the photo is still on the row");
  }
  // emoji-only rows and names fishlogic doesn't strip plurals from; a name whose id is taken by a removed row
  {
    const lists = { tanks: [rec("Main 40", { id: "ta", name: "Main 40", group: "Fish", wcDays: 7, gone: ["r-ta-guppy"], livestock: [{ name: "🐟", count: 1 }, { name: "🦐", count: 2 }, { name: "Otocinclus", count: 3 }, { name: "Guppy", count: 1 }] })] };
    const h = await boot(lists);
    await h.open("Main 40");
    const keys = [...h.R.querySelectorAll('#ov .phbtn[data-photo^="row:ta:"]')].map((b) => b.dataset.photo);
    const T = P(lists.tanks[0].description);
    assert.deepStrictEqual(keys, T.livestock.map((x) => `row:ta:${FishLogic.ridFor(T, x.name, 0)}`));
    assert.strictEqual(new Set(keys).size, 4, "two emoji rows get two keys");
    assert.ok(keys.includes("row:ta:r-ta-otocinclus") && keys.includes("row:ta:r-ta-guppy-2"), J(keys));
  }

  // ---- D1: a 13th photo with the disk full keeps all 12; no unhandled rejections; the message is in words ----
  {
    const lists = { tanks: [rec("Main 40", { id: "ta", name: "Main 40", group: "Fish", wcDays: 7, livestock: [] })] };
    const big = (n) => `data:image/jpeg;base64,${Buffer.from("x".repeat(300) + n).toString("base64")}`;
    const h = await boot(lists, { idb: fakeIndexedDB({ quotaBytes: 12 * big(10).length + 20 }) });
    const PH = h.w.ARC.photos;
    for (let i = 10; i < 22; i++) await PH.add("tank:ta", big(i));
    const before = (await PH.list("tank:ta")).map((x) => x.id);
    h.w.confirm = () => true; PH.resize = async () => "data:image/jpeg;base64," + "QUFB".repeat(400);
    const u0 = unhandled;
    await h.card._phSave("tank:ta", { type: "image/jpeg" }); await tick(80);
    assert.strictEqual(h.last(), "⚠️ Couldn't Save The Photo: the storage on this device is full");
    assert.deepStrictEqual((await PH.list("tank:ta")).map((x) => x.id), before, "nothing removed when the add failed");
    assert.strictEqual(unhandled, u0, "no unhandled promise rejection");
    // the 13th-photo question is a sentence
    let q = ""; h.w.confirm = (m) => { q = m; return false; };
    await h.card._phSave("tank:ta", { type: "image/jpeg" });
    assert.strictEqual(q, "This has 12 photos already. Remove the oldest to make room?");
  }
  // two quick saves at 11 don't pass 12
  {
    const w = loadShared(), PH = w.ARC.photos;
    for (let i = 0; i < 11; i++) await PH.add("tank:t", IMG(i));
    const r = await Promise.allSettled([PH.add("tank:t", IMG("a")), PH.add("tank:t", IMG("b"))]);
    assert.strictEqual((await PH.list("tank:t")).length, 12);
    assert.deepStrictEqual(r.map((x) => x.status).sort(), ["fulfilled", "rejected"]);
    assert.strictEqual(r.find((x) => x.status === "rejected").reason.code, "full");
    // with dropOldest, one swap: still 12, the oldest gone, the new one there
    await PH.add("tank:t", IMG("c"), { dropOldest: true });
    const l = await PH.list("tank:t");
    assert.strictEqual(l.length, 12); assert.strictEqual(l[0].data, IMG("c")); assert.ok(!l.some((x) => x.data === IMG(0)));
  }

  // ---- D2: restore only adds; the phone's own photos stay; a 20 MB photo is shrunk (or left out) ----
  {
    const w = loadShared(), PH = w.ARC.photos;
    for (let i = 0; i < 6; i++) await PH.add("tank:main", IMG(`own${i}`));
    const own = (await PH.list("tank:main")).map((x) => x.id);
    const backup = Array.from({ length: 12 }, (_, i) => ({ key: "tank:main", at: Date.now() + 1e6 + i, data: IMG(`old${i}`) }));
    assert.strictEqual(await PH.restore(backup), 12);
    const all = await PH.list("tank:main");
    assert.strictEqual(all.length, 18); assert.ok(own.every((id) => all.some((x) => x.id === id)), "every photo of the phone's own stays");
    assert.strictEqual(await PH.restore(backup), 0, "twice adds nothing");
    // too big: shrunk like a new photo
    const huge = "data:image/jpeg;base64," + "A".repeat(PH.MAX_DATA + 4);
    let shrunk = 0; PH.shrink = async () => { shrunk++; return IMG("small"); };
    assert.strictEqual(await PH.restore([{ key: "tank:big", at: 1, data: huge }]), 1);
    assert.strictEqual(shrunk, 1); assert.strictEqual((await PH.list("tank:big"))[0].data, IMG("small"));
    PH.shrink = async () => { throw new Error("this device couldn't shrink that photo"); };
    assert.strictEqual(await PH.restore([{ key: "tank:big2", at: 1, data: huge }]), 0, "can't shrink: left out");
    // the app: the preview says photos are added, and Undo Last Import says photos aren't changed
    const app = read("app/www/app.js");
    assert.ok(app.includes(`(added to this phone's photos; none are removed)`) && !app.includes("(kept on this phone)"));
    assert.ok(app.includes(`" The Import's Photos Stay On This Phone."`));
  }

  // ---- polish: a canvas that can't draw says so in words ----
  {
    const w = loadShared(), PH = w.ARC.photos;
    w.URL.createObjectURL = () => "blob:x"; w.URL.revokeObjectURL = () => {};
    w.Image = class { set src(v) { this.naturalWidth = 4000; this.naturalHeight = 3000; setTimeout(() => this.onload(), 0); } };
    const mk = w.document.createElement.bind(w.document);
    w.document.createElement = (n) => { const e = mk(n); if (n === "canvas") e.getContext = () => null; return e; };
    await assert.rejects(PH.resize({ type: "image/jpeg" }), (e) => e.message === "this device couldn't shrink that photo");
  }

  // ---- B2: plant photos show as a round thumbnail in Edit Tank and in the plant's history, and open the viewer ----
  {
    const lists = { tanks: [rec("Scape", { id: "scape", name: "Scape", group: "Fish", wcDays: 7, livestock: [], plants2: [{ id: "p1", name: "Java Fern", cells: ["mc"], tags: [] }] })] };
    const h = await boot(lists);
    const PH = h.w.ARC.photos;
    await PH.add("plant:scape:p1", IMG("fern"));
    await h.open("Scape");
    [...h.R.querySelectorAll("[data-plhist]")].find((b) => b.dataset.plhist === "p1").click(); await tick(80);
    const th = h.R.querySelector('.plhist [data-thumb="plant:scape:p1"]');
    assert.ok(th && th.querySelector("img"), "plant history shows the photo");
    assert.strictEqual(th.getAttribute("aria-label"), "View Photos: Java Fern");
    assert.ok(h.R.querySelector('.plhist .phbtn[data-photo="plant:scape:p1"]'), "and a 📷 to add one");
    th.click(); await tick(60);
    assert.ok(h.R.getElementById("phv"), "tapping it opens the viewer");
    h.card._phClose();
    // Edit Tank: the plant row and the plant editor
    h.R.getElementById("editbtn").click(); await tick(120);
    const rowTh = h.R.querySelector('#rows_pl .plrw [data-thumb="plant:scape:p1"]');
    assert.ok(rowTh && rowTh.querySelector("img"), "Edit Tank plant row has a thumbnail");
    h.R.querySelector('[data-plopen="p1"]').click(); await tick(80);
    const edTh = h.R.querySelector('.pled [data-thumb="plant:scape:p1"]');
    assert.ok(edTh && edTh.querySelector("img"), "the plant editor has a thumbnail");
    assert.ok(h.R.querySelector('.pled .phbtn[data-photo="plant:scape:p1"]'));
  }

  // ---- B4: dashboard Back closes the photo viewer first, and the popup stays ----
  {
    const lists = { tanks: [rec("Main 40", { id: "ta", name: "Main 40", group: "Fish", wcDays: 7, livestock: [] })] };
    const h = await boot(lists);
    await h.w.ARC.photos.add("tank:ta", IMG(1));
    await h.open("Main 40"); await tick(60);
    h.R.querySelector('#ov [data-thumb="tank:ta"]').click(); await tick(60);
    assert.ok(h.R.getElementById("phv"));
    h.w.history.back(); await tick(80);
    assert.ok(!h.R.getElementById("phv") && !h.card._pv, "Back closed the viewer");
    assert.ok(h.R.getElementById("ov"), "the popup is still open");
    h.w.history.back(); await tick(80);
    assert.ok(!h.R.getElementById("ov"), "the next Back closes the popup");
  }

  // ---- C2 + wording: Export says where photos live; photos not attached to anything can be deleted ----
  {
    const lists = { tanks: [rec("Main 40", { id: "ta", name: "Main 40", group: "Fish", wcDays: 7, livestock: [{ name: "Molly", count: 2, base: { rid: "r-ta-molly", n: 2, ids: [] } }], plants2: [{ id: "p1", name: "Fern", cells: [], tags: [], gone: "2026-01-01" }] })] };
    const h = await boot(lists);
    const PH = h.w.ARC.photos;
    for (const k of ["tank:ta", "row:ta:r-ta-molly", "plant:ta:p1", "row:ta:r-ta-guppy", "plant:ta:never", "tank:deleted"]) await PH.add(k, IMG(k));
    h.R.getElementById("exportopen").click(); await tick(120);
    const ov = h.R.getElementById("ov");
    assert.ok(ov.textContent.includes("Photos Stay On This Device (Included In Exported Backups)"));
    assert.ok(!ov.textContent.includes("This Phone"));
    assert.ok(ov.textContent.includes("3 Photos Not Attached To Anything"), ov.textContent);
    let q = ""; h.w.confirm = (m) => { q = m; return false; };
    h.R.getElementById("phorphdel").click(); await tick(60);
    assert.ok(/^Delete 3 photos/.test(q)); assert.strictEqual(h.last(), "Nothing Deleted"); assert.strictEqual(await PH.count(), 6);
    h.w.confirm = () => true;
    h.R.getElementById("phorphdel").click(); await tick(120);
    assert.strictEqual(h.last(), "✅ Deleted 3 Photos");
    assert.deepStrictEqual((await PH.all()).map((x) => x.key).sort(), ["plant:ta:p1", "row:ta:r-ta-molly", "tank:ta"]);
    assert.ok(!h.R.getElementById("phorphdel"), "the line goes away");
  }

  assert.strictEqual(unhandled, 0, "no unhandled promise rejections");
  console.log("test86 ok");
})().catch((e) => { console.error(e); process.exit(1); });
