// Photos (batch 1, items 4 + 8): resize math, keys, 12-per-key limit, IndexedDB store (fake), 📷 buttons and thumbnails
// in the fish card, the viewer, and the backup round-trip (export with photos, parse, restore).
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

// A tiny IndexedDB: one object store with an auto-increment "id" and an index "key". Enough for ARC.photos.
function fakeIndexedDB() {
  const dbs = {};
  const req = (fn) => { const r = {}; setTimeout(() => { try { r.result = fn(); r.onsuccess && r.onsuccess({ target: r }); } catch (e) { r.error = e; r.onerror && r.onerror({ target: r }); } }, 0); return r; };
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
            const t = {};
            const pending = [];
            const wrap = (fn) => { const q = req(fn); pending.push(q); return q; };
            const store = {
              getAll: () => wrap(() => d.rows.map((x) => ({ ...x }))),
              count: () => wrap(() => d.rows.length),
              add: (v) => wrap(() => { const row = { ...v, id: ++d.seq }; d.rows.push(row); return row.id; }),
              delete: (id) => wrap(() => { d.rows = d.rows.filter((x) => x.id !== id); }),
              index: () => ({ getAll: (k) => wrap(() => d.rows.filter((x) => x.key === k).map((x) => ({ ...x }))) }),
            };
            t.objectStore = () => store;
            setTimeout(function fin() { if (pending.every((q) => "result" in q || q.error)) t.oncomplete && t.oncomplete(); else setTimeout(fin, 2); }, 5);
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

function loadShared() {
  const dom = new JSDOM("<!doctype html><body></body>", { runScripts: "outside-only", url: "https://localhost/" });
  const w = dom.window;
  w.indexedDB = fakeIndexedDB();
  w.eval(read("cards/shared.js"));
  return w;
}

async function boot(lists, over = {}) {
  const dom = new JSDOM("<!doctype html><body></body>", { runScripts: "outside-only", url: "https://localhost/" });
  const w = dom.window; w.Element.prototype.scrollIntoView = () => {}; w.scrollTo = () => {};
  w.indexedDB = fakeIndexedDB(); w.ARC_DEVICE_DATES = true;
  for (const f of ["cards/shared.js", "cards/animal-room-cards.js"]) w.eval(read(f));
  w.customElements.define("ha-card", class extends w.HTMLElement {});
  const st = await new Store(memoryBackend({})).load();
  for (const n of ["tanks", "log", "supplies", "deleted"]) { st.lists[n] = (lists[n] || []).map((x) => ({ ...x })); await st.saveList(n); }
  const local = LocalHass.createLocalHass(st, FishLogic);
  const h = { w, st, toasts: [] };
  w.document.addEventListener("hass-notification", (e) => h.toasts.push(e.detail));
  const card = w.document.createElement("fish-room-card");
  card.setConfig({ type: "custom:fish-room-card", ask: false });
  w.document.body.appendChild(card); card.hass = local.hass;
  await tick(60);
  const R = card.shadowRoot;
  Object.assign(h, { card, R, $: (id) => R.getElementById(id), last: () => (h.toasts.length ? h.toasts[h.toasts.length - 1].message : ""),
    open: async (name) => { [...R.querySelectorAll("[data-open]")].find((b) => b.textContent.includes(name)).click(); await tick(); } });
  return h;
}

(async () => {
  // ---- the store (shared.js) ----
  {
    const w = loadShared(), PH = w.ARC.photos;
    assert.ok(PH.available());
    // resize math: long side at most 1280, never enlarged, ratio kept
    assert.strictEqual(J(PH.fitSize(4000, 3000)), J({ w: 1280, h: 960 }));
    assert.strictEqual(J(PH.fitSize(3000, 4000)), J({ w: 960, h: 1280 }));
    assert.strictEqual(J(PH.fitSize(800, 600)), J({ w: 800, h: 600 }));
    assert.strictEqual(J(PH.fitSize(1280, 1280)), J({ w: 1280, h: 1280 }));
    assert.strictEqual(J(PH.fitSize(0, 10)), J({ w: 0, h: 0 }));
    assert.strictEqual(PH.MAX_SIDE, 1280); assert.strictEqual(PH.QUALITY, 0.8); assert.strictEqual(PH.MAX_PER_KEY, 12);
    // keys
    assert.strictEqual(PH.tankKey("t1"), "tank:t1");
    assert.strictEqual(PH.rowKey("t1", "r-t1-guppy"), "row:t1:r-t1-guppy");
    assert.strictEqual(PH.plantKey("t1", "p9"), "plant:t1:p9");
    assert.ok(PH.validKey("tank:t1") && PH.validKey("row:a:b") && PH.validKey("plant:a:b"));
    assert.ok(!PH.validKey("tank:") && !PH.validKey("row:a") && !PH.validKey("junk:a") && !PH.validKey(5) && !PH.validKey("tank:a:b"));
    // bad input is refused
    await assert.rejects(PH.add("nope", IMG(0)), /nowhere/);
    await assert.rejects(PH.add("tank:t1", "not a photo"), /isn't a photo/);
    // newest first, 12 per key, the 13th is refused until the oldest may go
    for (let i = 1; i <= 12; i++) await PH.add("tank:t1", IMG(i));
    let l = await PH.list("tank:t1");
    assert.strictEqual(l.length, 12); assert.strictEqual(l[0].data, IMG(12)); assert.strictEqual(l[11].data, IMG(1));
    await assert.rejects(PH.add("tank:t1", IMG(13)), (e) => e.code === "full");
    assert.strictEqual((await PH.list("tank:t1")).length, 12, "a refused photo changes nothing");
    await PH.add("tank:t1", IMG(13), { dropOldest: true });
    l = await PH.list("tank:t1");
    assert.strictEqual(l.length, 12); assert.strictEqual(l[0].data, IMG(13)); assert.ok(!l.some((x) => x.data === IMG(1)), "the oldest went");
    // other keys are separate
    await PH.add("row:t1:r1", IMG(50));
    assert.strictEqual((await PH.list("row:t1:r1")).length, 1);
    // remove
    await PH.remove(l[0].id);
    assert.strictEqual((await PH.list("tank:t1")).length, 11);
    assert.strictEqual(await PH.count(), 12);
    // restore: dedupes by key+time, only adds (the 12 limit is for new photos, test86)
    const all = await PH.all();
    assert.strictEqual(await PH.restore(all), 0, "restoring what's here adds nothing");
    const extra = [{ key: "plant:t1:p1", at: 1000, data: IMG(70) }, { key: "plant:t1:p1", at: 1000, data: IMG(70) }, { key: "bad", at: 1, data: IMG(1) }, { key: "plant:t1:p1", at: "x", data: IMG(1) }, { key: "plant:t1:p1", at: 5, data: "nope" }];
    assert.strictEqual(await PH.restore(extra), 1);
    const many = Array.from({ length: 15 }, (_, i) => ({ key: "tank:t2", at: 100 + i, data: IMG(i) }));
    assert.strictEqual(await PH.restore(many), 15);
    const t2 = await PH.list("tank:t2");
    assert.strictEqual(t2.length, 15); assert.strictEqual(t2[0].at, 114); assert.strictEqual(t2[14].at, 100);
    // no IndexedDB: says so
    const w2 = new JSDOM("<!doctype html><body></body>", { runScripts: "outside-only" }).window; w2.eval(read("cards/shared.js"));
    assert.ok(!w2.ARC.photos.available());
    await assert.rejects(w2.ARC.photos.list("tank:t1"), /can't keep photos/);
  }

  // ---- the card ----
  {
    const lists = { tanks: [rec("Main 40", { id: "ta", name: "Main 40", group: "Fish", wcDays: 7, livestock: [{ name: "Guppy", count: 4 }] })] };
    const h = await boot(lists);
    const PH = h.w.ARC.photos;
    await h.open("Main 40");
    const tb = h.R.querySelector('#ov .phbtn[data-photo="tank:ta"]');
    assert.ok(tb, "tank 📷 button"); assert.ok(/Add Photo/.test(tb.textContent));
    assert.ok(h.R.querySelector('#ov [data-thumb="tank:ta"].phbanner'), "tank banner slot");
    const rowBtn = h.R.querySelector('#ov .phbtn[data-photo^="row:ta:"]');
    assert.ok(rowBtn, "livestock row 📷 button");
    const rowKey = rowBtn.dataset.photo;
    assert.ok(h.R.querySelector(`#ov [data-thumb="${rowKey}"]`), "livestock row thumbnail slot");
    // a click on a 📷 button opens the file picker
    let clicked = 0; const mk = h.w.document.createElement.bind(h.w.document);
    h.w.document.createElement = (n) => { const e = mk(n); if (n === "input") e.click = () => { clicked++; }; return e; };
    tb.click(); await tick();
    assert.strictEqual(clicked, 1, "the picker opened");
    h.w.document.createElement = mk;
    h.w.document.querySelectorAll("input[type=file]").forEach((x) => x.remove());
    // saving: resize is the browser's job, stub it
    PH.resize = async () => IMG(1);
    await h.card._phSave("tank:ta", { type: "image/jpeg" }); await tick(60);
    assert.strictEqual(h.last(), "✅ Photo Saved");
    const ban = h.R.querySelector('#ov [data-thumb="tank:ta"]');
    assert.ok(ban.querySelector("img") && ban.querySelector("img").src === IMG(1) && !ban.hidden, "the banner shows the newest photo");
    // a failure toasts
    PH.resize = async () => { throw new Error("can't read that photo"); };
    await h.card._phSave("tank:ta", { type: "image/jpeg" });
    assert.ok(/^⚠️ Couldn't Save The Photo: can't read that photo/.test(h.last()), h.last());
    // a row photo gets a round thumbnail
    PH.resize = async () => IMG(2);
    await h.card._phSave(rowKey, { type: "image/jpeg" }); await tick(60);
    assert.ok(h.R.querySelector(`#ov [data-thumb="${rowKey}"] img`), "row thumbnail filled");
    // another helper's plant button is handled by the same code: any .phbtn[data-photo]
    await h.card._phSave("plant:ta:p1", { type: "image/jpeg" }); await tick(40);
    assert.strictEqual((await PH.list("plant:ta:p1")).length, 1);
    // the 13th photo asks first; No leaves things alone
    for (let i = 0; i < 11; i++) await PH.add("tank:ta", IMG(100 + i));
    let asked = 0; h.w.confirm = () => { asked++; return false; };
    PH.resize = async () => IMG(3);
    await h.card._phSave("tank:ta", { type: "image/jpeg" });
    assert.strictEqual(asked, 1); assert.ok(/Photo Not Saved/.test(h.last()), h.last());
    assert.strictEqual((await PH.list("tank:ta")).length, 12);
    h.w.confirm = () => true;
    await h.card._phSave("tank:ta", { type: "image/jpeg" }); await tick(40);
    assert.strictEqual(h.last(), "✅ Photo Saved"); assert.strictEqual((await PH.list("tank:ta")).length, 12);
    // the viewer: tap the banner, swipe/next, delete needs a second tap
    h.R.querySelector('#ov [data-thumb="tank:ta"]').click(); await tick(60);
    const v = h.R.getElementById("phv"); assert.ok(v, "viewer is open");
    assert.ok(/\.phv \{[^}]*safe-area-inset-top[^}]*safe-area-inset-bottom/.test(read("cards/animal-room-cards.js")), "viewer keeps clear of the Android status and navigation bars");
    assert.ok(/1 \/ 12/.test(v.textContent));
    v.querySelector('[data-pv="next"]').click(); await tick();
    assert.ok(/2 \/ 12/.test(h.R.getElementById("phv").textContent));
    h.card._render(); await tick();
    assert.ok(h.R.getElementById("phv"), "the viewer survives a redraw");
    h.R.getElementById("phv").querySelector('[data-pv="del"]').click(); await tick();
    assert.strictEqual((await PH.list("tank:ta")).length, 12, "first tap only asks");
    assert.ok(/Tap Again/.test(h.R.getElementById("phv").textContent));
    h.R.getElementById("phv").querySelector('[data-pv="del"]').click(); await tick(80);
    assert.strictEqual((await PH.list("tank:ta")).length, 11); assert.strictEqual(h.last(), "✅ Photo Deleted");
    h.R.getElementById("phv").querySelector('[data-pv="close"]').click(); await tick();
    assert.ok(!h.R.getElementById("phv"));

    // ---- backup round trip ----
    h.w.document.querySelector("fish-room-card"); // (the card is still mounted)
    const file = h.card._exportData("json", "2026");
    const withPh = await h.card._backupWithPhotos(file);
    const doc = P(withPh.text);
    assert.ok(Array.isArray(doc.photos) && doc.photos.length === (await PH.count()), "the backup has every photo");
    assert.ok(doc.photos.every((x) => PH.validKey(x.key) && /^data:image\//.test(x.data) && Number.isFinite(x.at)));
    // no photos on the device: the file is untouched
    const h2 = await boot(lists);
    const plain = h2.card._exportData("json", "2026");
    assert.strictEqual((await h2.card._backupWithPhotos(plain)).text, plain.text);
    // over 50 MB asks "Include Photos?"; No leaves them out
    const big = "data:image/jpeg;base64," + "A".repeat(26 * 1024 * 1024);
    await h2.w.ARC.photos.add("tank:ta", big); await h2.w.ARC.photos.add("tank:ta", big);
    let q = ""; h2.w.confirm = (m) => { q = m; return false; };
    const small = await h2.card._backupWithPhotos(plain);
    assert.ok(/Include Photos\?/.test(q)); assert.strictEqual(small.text, plain.text); assert.strictEqual(h2.last(), "Backup Made Without Photos");
    h2.w.confirm = () => true;
    assert.strictEqual(P((await h2.card._backupWithPhotos(plain)).text).photos.length, 2);
    // the app's import: parseBackup passes good photos on, drops bad ones; restore puts them back on a fresh device
    const parsed = parseBackup(withPh.text);
    assert.ok(parsed.ok); assert.strictEqual(parsed.photos.length, doc.photos.length);
    const dirty = P(withPh.text); dirty.photos.push({ key: "junk", at: 1, data: IMG(1) }, { key: "tank:x", at: 1, data: "nope" }, null);
    assert.strictEqual(parseBackup(J(dirty)).photos.length, doc.photos.length);
    const noPh = P(withPh.text); delete noPh.photos;
    assert.deepStrictEqual(parseBackup(J(noPh)).photos, []);
    const fresh = loadShared().ARC.photos;
    assert.strictEqual(await fresh.restore(parsed.photos), doc.photos.length);
    const back = await fresh.all();
    assert.deepStrictEqual(back.map((x) => [x.key, x.at, x.data]).sort(), doc.photos.map((x) => [x.key, x.at, x.data]).sort(), "same photos, same keys, same order");
    assert.strictEqual(await fresh.restore(parsed.photos), 0, "importing twice doesn't double them");
    const r0 = fresh.rev; await fresh.restore([{ key: "tank:zz", at: 5, data: "data:image/jpeg;base64,AA" }]);
    assert.ok(fresh.rev !== r0, "a restore bumps rev so cards drop cached thumbnails");
  }

  // ---- app wiring: the export modal says where photos live; app.js restores them ----
  {
    const h = await boot({ tanks: [rec("Main 40", { id: "ta", name: "Main 40", group: "Fish", wcDays: 7, livestock: [] })] });
    h.R.getElementById("exportopen").click(); await tick();
    assert.ok(h.R.getElementById("ov").textContent.includes("Photos Stay On This Device (Included In Exported Backups)"));
    const app = read("app/www/app.js");
    assert.ok(/ARC\.photos\.restore\(photoList\)/.test(app), "app.js restores photos after an import");
    assert.ok(/card\._pv\) \{ card\._phClose\(\); return true; \}/.test(app), "Android Back closes the photo viewer first");
  }
  console.log("test83 ok");
})().catch((e) => { console.error(e); process.exit(1); });
