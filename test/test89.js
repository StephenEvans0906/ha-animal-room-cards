// Duet N1R fixes: one new photo removes at most one (18-photo case), plant photos follow merges (rekey), sync keeps a
// merge (three-way), the note reader, Treatment / Quarantine checks, Search edits and delete, polish.
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const { JSDOM } = require("jsdom");
const { Store, memoryBackend } = require("../app/www/store.js");
const LocalHass = require("../app/www/localhass.js");
const FishLogic = require("../app/www/fishlogic.js");
const Sync = require("../app/www/sync.js");
const J = JSON.stringify, P = JSON.parse;
const read = (p) => fs.readFileSync(path.join(__dirname, "..", p), "utf8");
const tick = (ms = 40) => new Promise((r) => setTimeout(r, ms));
const rec = (s, d) => ({ uid: `u-${d.id}`, summary: s, status: "needs_action", description: J({ updated: 1, v: 1, ...d }) });
const IMG = (n) => `data:image/jpeg;base64,${Buffer.from("photo" + n).toString("base64")}`;
const txt = (el) => (el ? el.textContent.replace(/\s+/g, " ") : "");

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

function loadShared() {
  const dom = new JSDOM("<!doctype html><body></body>", { runScripts: "outside-only", url: "https://localhost/" });
  const w = dom.window; w.indexedDB = fakeIndexedDB(); w.eval(read("cards/shared.js"));
  return w;
}
async function boot(lists, o = {}) {
  const dom = new JSDOM("<!doctype html><body></body>", { runScripts: "outside-only", url: "https://localhost/" });
  const w = dom.window; w.Element.prototype.scrollIntoView = () => {}; w.scrollTo = () => {};
  w.indexedDB = o.idb || fakeIndexedDB(); w.ARC_DEVICE_DATES = true;
  w.eval(read("cards/shared.js")); w.eval(read("app/www/fishlogic.js"));
  // the card is one closure: the note reader is handed out for the pure checks below
  const src = read("cards/animal-room-cards.js"), end = src.lastIndexOf("})();");
  w.eval(`${src.slice(0, end)}window.__pl = { parsePlantNote };\n${src.slice(end)}`);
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
  Object.assign(h, {
    card, R, $: (id) => R.getElementById(id),
    last: () => (h.toasts.length ? h.toasts[h.toasts.length - 1].message : ""),
    tank: (n) => P(st.lists.tanks.find((x) => x.summary === n).description),
    logs: () => st.lists.log.map((x) => P(x.description)),
    set: (id, v, ev = "input") => { const el = R.getElementById(id); assert.ok(el, `#${id} is there`); el.value = v; el.dispatchEvent(new w.Event(ev, { bubbles: true })); },
    open: async (name) => { [...R.querySelectorAll("[data-open]")].find((b) => b.textContent.includes(name)).click(); await tick(); },
  });
  return h;
}
const T = (() => { const w = new JSDOM("", { runScripts: "outside-only" }).window; w.ARC_DEVICE_DATES = true; w.eval(read("cards/shared.js")); return w.ARC.todayStr(); })();
const addD = (s, n) => new Date(Date.parse(s + "T00:00:00Z") + n * 864e5).toISOString().slice(0, 10);
let n = 0;
const lg = (tankId, type, date, x = {}) => { n++; return rec(`${date} · ${type}`, { id: `l${n}`, tankId, type, date, sortKey: Date.parse(date + "T00:00:00Z") + n, ts: n, ...x }); };
const tk = (id, extra = {}) => rec(id[0].toUpperCase() + id.slice(1), { id, name: id[0].toUpperCase() + id.slice(1), group: "Fish", wcDays: 0, livestock: [{ name: "Neon", count: 10 }], ...extra });

(async () => {
  // ---- 1. after a restore leaves 18 photos, one new photo removes exactly one (the oldest), and the question says 18 ----
  {
    const h = await boot({ tanks: [tk("ta")] }), PH = h.w.ARC.photos;
    for (let i = 0; i < 12; i++) await PH.add("tank:ta", IMG(`own${i}`));
    const backup = Array.from({ length: 6 }, (_, i) => ({ key: "tank:ta", at: 1000 + i, data: IMG(`old${i}`) }));
    assert.strictEqual(await PH.restore(backup), 6);
    const before = await PH.list("tank:ta");
    assert.strictEqual(before.length, 18);
    const oldest = before[before.length - 1];
    PH.resize = async () => IMG("new");
    let q = ""; h.w.confirm = (m) => { q = m; return false; };
    await h.card._phSave("tank:ta", { type: "image/jpeg" }); await tick();
    assert.strictEqual(q, "This has 18 photos already. Remove the oldest to make room?");
    assert.strictEqual((await PH.list("tank:ta")).length, 18, "no: nothing removed");
    h.w.confirm = () => true;
    await h.card._phSave("tank:ta", { type: "image/jpeg" }); await tick();
    const after = await PH.list("tank:ta");
    assert.strictEqual(after.length, 18, "one in, one out");
    assert.ok(!after.some((x) => x.id === oldest.id), "the oldest went");
    assert.deepStrictEqual(after.slice(1).map((x) => x.id), before.slice(0, 17).map((x) => x.id), "only the oldest went");
    assert.strictEqual(after[0].data, IMG("new"));
    assert.strictEqual(h.last(), "✅ Photo Saved");
    // straight to the store too: dropOldest at 18 removes one
    await PH.add("tank:ta", IMG("n2"), { dropOldest: true });
    assert.strictEqual((await PH.list("tank:ta")).length, 18);
    // at exactly 12 the question still says 12
    for (let i = 0; i < 12; i++) await PH.add("tank:tb", IMG(`b${i}`));
    h.w.confirm = (m) => { q = m; return false; };
    await h.card._phSave("tank:tb", { type: "image/jpeg" }); await tick();
    assert.strictEqual(q, "This has 12 photos already. Remove the oldest to make room?");
    h.card.remove();
  }

  // ---- 2. plant photos follow merges: rekey (one transaction, never deletes); the card moves them; attached ----
  {
    const w = loadShared(), PH = w.ARC.photos;
    for (let i = 0; i < 10; i++) { await PH.add("plant:ta:pa", IMG(`a${i}`)); await PH.add("plant:ta:pb", IMG(`b${i}`)); }
    const r0 = PH.rev;
    assert.strictEqual(await PH.rekey("plant:ta:pb", "plant:ta:pa"), 10);
    assert.strictEqual((await PH.list("plant:ta:pa")).length, 20, "rekey never deletes (no 12-cap)");
    assert.strictEqual((await PH.list("plant:ta:pb")).length, 0);
    assert.ok(PH.rev !== r0, "thumbnails refresh");
    assert.strictEqual(await PH.rekey("plant:ta:pb", "plant:ta:pa"), 0, "again: nothing to move");
    assert.strictEqual(await PH.rekey("plant:ta:pa", "plant:ta:pa"), 0);
    assert.strictEqual(await PH.rekey("bad", "plant:ta:pa"), 0);
  }
  {
    const plants2 = [{ id: "pa", name: "Rotala", cells: ["bl"], tags: [], ids: ["pb"], names: ["rotala"], upd: 5 }];
    const idb = fakeIndexedDB();
    const w0 = new JSDOM("", { runScripts: "outside-only" }).window; w0.indexedDB = idb; w0.eval(read("cards/shared.js"));
    await w0.ARC.photos.add("plant:ta:pb", IMG("merged-away"));
    await w0.ARC.photos.add("plant:tz:gone", IMG("loose"));
    const h = await boot({ tanks: [tk("ta", { plants2 })] }, { idb }), PH = h.w.ARC.photos;
    const on = h.card._phAttached();
    assert.ok(on("plant:ta:pb") && on("plant:ta:pa") && !on("plant:tz:gone"), "a merged-away id's key is attached");
    await tick(120);
    assert.strictEqual((await PH.list("plant:ta:pa")).length, 1, "moved to the kept plant");
    assert.strictEqual((await PH.list("plant:ta:pb")).length, 0);
    // once per id per session: a photo put back under the old key isn't moved again on the next render
    await PH.add("plant:ta:pb", IMG("again")); h.card._render(); await tick(120);
    assert.strictEqual((await PH.list("plant:ta:pb")).length, 1, "not moved twice");
    // a restore (photos back under the old id) lets it look again
    await PH.restore([{ key: "plant:ta:pb", at: 77, data: IMG("restored") }]); h.card._render(); await tick(150);
    assert.strictEqual((await PH.list("plant:ta:pb")).length, 0, "moved after a restore");
    assert.strictEqual((await PH.list("plant:ta:pa")).length, 3);
    const orph = await h.card._phOrphans();
    assert.deepStrictEqual(orph.map((x) => x.key), ["plant:tz:gone"], "only the loose one is unattached");
    h.card.remove();
  }

  // ---- 3. sync of merged plants (three devices: A merged on HA; B is stale) ----
  {
    const item = (s, d) => ({ uid: `u-${d.id}`, summary: s, status: "needs_action", description: J(d) });
    const empty = () => ({ tanks: [], log: [], supplies: [], deleted: [] });
    const tank = (pl, updated) => ({ id: "a", name: "A", livestock: [], plants2: pl, updated });
    const plantsOf = (p) => { const op = p.haOps.find((x) => x.list === "tanks") || p.phoneOps.find((x) => x.list === "tanks"); return P(op.description).plants2; };
    // M4: HA holds the merge (kept dm, A's am merged in); B synced before it and then edits dm (newer upd)
    {
      const was = { tanks: [item("A", tank([{ id: "dm", name: "Moss", cells: ["fc"], tags: [], added: "2026-12-01", upd: 100 }], 1))] };
      const ha = { ...empty(), tanks: [item("A", tank([{ id: "dm", name: "Moss", cells: ["fc", "fl"], tags: [], added: "2026-12-01", names: ["moss"], ids: ["am"], upd: 200 }], 5))] };
      const phone = { ...empty(), tanks: [item("A", tank([{ id: "dm", name: "Moss", cells: ["fc", "mc"], tags: [], added: "2026-12-01", upd: 300 }], 9))] };
      const p = Sync.planSync({ phone, ha, base: Sync.baseOf(was) });
      const toHA = P(p.haOps[0].description).plants2, toPhone = P(p.phoneOps[0].description).plants2;
      assert.deepStrictEqual(toHA, toPhone, "both sides get the same");
      assert.strictEqual(toHA.length, 1);
      const m = toHA[0];
      assert.deepStrictEqual(m.ids, ["am"], "merged ids kept"); assert.deepStrictEqual(m.names, ["moss"], "names kept");
      assert.deepStrictEqual([...m.cells].sort(), ["fc", "fl", "mc"], "B's new cell and A's merged-in cell");
      assert.strictEqual(m.upd, 300);
    }
    // M5: HA kept am (dm merged in); B still holds dm (merged away) and renames it, newer: the kept plant is renamed
    for (const act of ["rename", "cell", "remove"]) {
      const was = { tanks: [item("A", tank([{ id: "dm", name: "Moss", cells: ["fr"], tags: [], upd: 100 }], 1))] };
      const ha = { ...empty(), tanks: [item("A", tank([{ id: "am", name: "Moss", cells: ["fl", "fr"], tags: [], added: "2026-11-01", ids: ["dm"], upd: 200 }], 5))] };
      const mine = { id: "dm", name: act === "rename" ? "Java moss" : "Moss", cells: act === "cell" ? ["fr", "mc"] : ["fr"], tags: [], upd: 300, ...(act === "remove" ? { gone: T } : {}) };
      const phone = { ...empty(), tanks: [item("A", tank([mine], 9))] };
      const pl = plantsOf(Sync.planSync({ phone, ha, base: Sync.baseOf(was) }));
      assert.strictEqual(pl.length, 1, `${act}: one plant: ${J(pl)}`);
      const m = pl[0];
      assert.strictEqual(m.id, "am", `${act}: the kept id`); assert.deepStrictEqual(m.ids, ["dm"], `${act}: still merged`);
      if (act === "rename") { assert.strictEqual(m.name, "Java moss"); assert.deepStrictEqual(m.names, ["Moss"]); }
      if (act === "cell") assert.deepStrictEqual([...m.cells].sort(), ["fl", "fr", "mc"]);
      if (act === "remove") assert.strictEqual(m.gone, T, "the newer removal is kept");
    }
    // plain per-id join: unchanged behaviour (newer wins, no ids/names invented)
    {
      const was = { tanks: [item("A", tank([{ id: "p1", name: "Rotala", cells: ["bl"], tags: [], upd: 1 }], 1))] };
      const ha = { ...empty(), tanks: [item("A", { ...tank([{ id: "p1", name: "Rotala", cells: ["bl", "bc"], tags: [], upd: 5 }], 5), wcDays: 3 })] };
      const phone = { ...empty(), tanks: [item("A", tank([{ id: "p1", name: "Rotala", cells: ["bl"], tags: ["wood"], upd: 9 }], 9))] };
      const pl = plantsOf(Sync.planSync({ phone, ha, base: Sync.baseOf(was) }));
      assert.deepStrictEqual(pl, [{ id: "p1", name: "Rotala", cells: ["bl"], tags: ["wood"], upd: 9 }]);
    }
  }

  // ---- 4. the note reader ----
  {
    const h = await boot({ tanks: [tk("ta")] });
    const rd = (x) => P(J(h.w.__pl.parsePlantNote(x)));
    const names = (x) => rd(x).map((p) => p.name);
    let r = rd("planted early Nov. Back: Rotala, Ludwigia");
    assert.deepStrictEqual(r.map((p) => p.name), ["Rotala", "Ludwigia"], "a month with no day after it splits");
    assert.deepStrictEqual(r[0].cells, ["bl", "bc", "br"]);
    r = rd("Java fern added Oct. 31, Rotala");
    assert.deepStrictEqual(r.map((p) => p.name), ["Java fern", "Rotala"]); assert.strictEqual(r[0].note, "added Oct. 31");
    assert.deepStrictEqual(names("R. rotundifolia, L. repens, H. pinnatifida"), ["R. rotundifolia", "L. repens", "H. pinnatifida"]);
    r = rd("Anubias nana x3, Java fern x 2, Crypt wendtii ×4");
    assert.deepStrictEqual(r.map((p) => [p.name, p.note]), [["Anubias nana", "x3"], ["Java fern", "x2"], ["Crypt wendtii", "×4"]]);
    assert.deepStrictEqual(names("Back: Rotala and Ludwigia. Front: Monte Carlo"), ["Rotala", "Ludwigia", "Monte Carlo"]);
    assert.deepStrictEqual(names("Rotala/Ludwigia, Java fern"), ["Rotala", "Ludwigia", "Java fern"]);
    assert.deepStrictEqual(names("Rotala added 12/1"), ["Rotala"], "a date's slash isn't a split");
    r = rd("Back: Rotala\nFloating: Frogbit, Salvinia");
    assert.deepStrictEqual(r.map((p) => [p.name, p.cells.join(""), p.tags.join()]), [["Rotala", "blbcbr", ""], ["Frogbit", "", "floating"], ["Salvinia", "", "floating"]]);
    r = rd("Back: Rotala (red (from Dave)), Ludwigia (green; trimmed often), Java fern");
    assert.deepStrictEqual(r.map((p) => [p.name, p.note || ""]), [["Rotala", "red (from Dave)"], ["Ludwigia", "green; trimmed often"], ["Java fern", ""]]);
    // the N1 rules still hold
    assert.deepStrictEqual(names("Bucephalandra cf. Kedagang, Rotala sp. 'Colorata', Ludwigia spp."), ["Bucephalandra cf. Kedagang", "Rotala sp. 'Colorata'", "Ludwigia spp."]);
    assert.deepStrictEqual(names("Ludwigia (added Sept. 12), Java fern added Dec. 2"), ["Ludwigia", "Java fern"]);
    assert.strictEqual(rd("Back: Rotala rotundifolia which I got from the club auction last spring and which has been growing like crazy").length, 1, "a sentence's and isn't a list");
    h.card.remove();
  }

  // ---- 5. Treatment and Quarantine ----
  {
    // a Dose changed into a Treatment in Edit Entry: Days box appears; Days needed (1 to 3,650)
    const h = await boot({ tanks: [tk("alpha")], log: [lg("alpha", "dose", T, { id: "d1", what: "Paraguard", amount: 5, unit: "mL" })] });
    await h.open("Alpha");
    h.R.querySelector("[data-editlog]").click(); await tick();
    assert.ok(!h.$("le_days"), "a Dose has no Days box");
    h.set("le_type", "treat", "change"); await tick();
    assert.ok(h.$("le_days"), "Treatment: Days box shown");
    assert.strictEqual(h.$("le_type").value, "treat");
    h.$("lesave").click(); await tick(100);
    assert.strictEqual(h.last(), "⚠️ Course Length Must Be At Least 1 Day");
    assert.strictEqual(h.logs().find((x) => x.id === "d1").type, "dose", "not saved");
    h.set("le_days", "0"); h.$("lesave").click(); await tick(100);
    assert.strictEqual(h.last(), "⚠️ Days Must Be 1 To 3,650");
    h.set("le_days", "5"); h.$("lesave").click(); await tick(150);
    const d = h.logs().find((x) => x.id === "d1");
    assert.ok(d.type === "treat" && d.days === 5, J(d));
    assert.ok(h.last().startsWith("✅ Saved"), h.last());
    h.card.remove();
  }
  {
    // switching Quarantine on stamps qSince on rows with no Added entry; Quarantine Days only checked when it's on
    const h = await boot({ tanks: [tk("qt", { livestock: [{ name: "Neon", count: 6 }, { name: "Otto", count: 2 }] })], log: [lg("qt", "added", addD(T, -3), { what: "Neon", count: 6 })] });
    await h.open("Qt");
    h.$("editbtn").click(); await tick();
    h.set("ed_qDays", "0"); h.$("edsave").click(); await tick(150);
    assert.strictEqual(h.last(), "⚠️ Turn On Quarantine Tank To Use Quarantine Days", "switch off: a typed value is refused (W1 14)");
    h.set("ed_qDays", ""); h.$("edsave").click(); await tick(150);
    assert.ok(!h.last().startsWith("⚠️"), "blank: saves: " + h.last());
    assert.ok(!h.tank("Qt").quarantine);
    h.$("editbtn").click(); await tick();
    h.$("ed_quarantine").checked = true; h.$("ed_quarantine").dispatchEvent(new h.w.Event("change", { bubbles: true })); await tick();
    h.set("ed_qDays", "0"); h.$("edsave").click(); await tick(100);
    assert.strictEqual(h.last(), "⚠️ Quarantine Days Must Be 1 To 3,650");
    h.set("ed_qDays", "4000"); h.$("edsave").click(); await tick(100);
    assert.strictEqual(h.last(), "⚠️ Quarantine Days Must Be 1 To 3,650");
    h.set("ed_qDays", "30"); h.$("edsave").click(); await tick(150);
    const t = h.tank("Qt");
    assert.ok(t.quarantine === true && t.qDays === 30, J(t));
    assert.strictEqual(t.livestock.find((x) => x.name === "Otto").qSince, T, "no Added entry: in since today");
    assert.strictEqual(t.livestock.find((x) => x.name === "Neon").qSince, undefined, "has an Added entry: left alone");
    h.card.remove();
  }

  // ---- 6. Search: typing a search isn't an unsaved edit; a General entry can be deleted from its editor ----
  {
    const log = [lg(null, "note", addD(T, -200), { note: "bought a gravel vac" })];
    for (let i = 0; i < 8; i++) log.push(lg(null, "note", addD(T, -i), { note: `newer ${i}` }));
    const h = await boot({ tanks: [tk("alpha")], log });
    h.$("searchbtn").click(); await tick();
    h.set("sq", "gravel"); await tick();
    h.R.querySelector("[data-sle]").click(); await tick();
    assert.ok(h.$("le_note"), "editor open");
    h.set("sq", "gravel vac"); await tick();
    assert.strictEqual(h.card._edSig(), h.card._edClean, "the search box isn't an edit");
    assert.ok(h.card._cancelOk(), "nothing to lose");
    const del = h.R.querySelector("#sedit [data-del]"); assert.ok(del, "a delete button in the search editor");
    del.click(); await tick();
    h.R.querySelector("#sedit [data-del]").click(); await tick(150);
    assert.ok(!h.logs().some((x) => x.note === "bought a gravel vac"), "deleted");
    assert.ok(/^🗑️ Deleted/.test(h.last()), h.last());
    h.card.remove();
  }

  // ---- 7. polish: double Delete runs once; too-big restores are counted; Title Case toast ----
  {
    const h = await boot({ tanks: [tk("ta")] }), PH = h.w.ARC.photos;
    for (let i = 0; i < 3; i++) await PH.add("tank:ta", IMG(i));
    await h.card._phOpen("tank:ta"); await tick();
    await h.card._phDelete(); // arms
    const t0 = h.toasts.length;
    await Promise.all([h.card._phDelete(), h.card._phDelete()]); await tick();
    assert.strictEqual(h.toasts.slice(t0).filter((x) => x.message === "✅ Photo Deleted").length, 1, "one delete");
    assert.strictEqual((await PH.list("tank:ta")).length, 2);
    h.card._phClose();
    // Export: photos not attached, Delete tapped twice quickly
    for (let i = 0; i < 3; i++) await PH.add("tank:gone", IMG(`g${i}`));
    h.R.getElementById("exportopen").click(); await tick(150);
    h.w.confirm = () => true;
    const t1 = h.toasts.length;
    h.R.getElementById("phorphdel").click(); h.R.getElementById("phorphdel").click(); await tick(200);
    assert.deepStrictEqual(h.toasts.slice(t1).map((x) => x.message), ["✅ Deleted 3 Photos"]);
    // restore: one too big that can't be shrunk is counted
    PH.shrink = async () => { throw new Error("can't"); };
    const n0 = await PH.restore([{ key: "tank:ta", at: 5, data: "data:image/jpeg;base64," + "A".repeat(PH.MAX_DATA + 4) }, { key: "tank:ta", at: 6, data: IMG("ok") }]);
    assert.strictEqual(n0, 1); assert.deepStrictEqual(J(PH.lastRestore), J({ added: 1, tooBig: 1 }));
    assert.ok(/photo\$\{big === 1 \? "" : "s"\} too big to restore/.test(read("app/www/app.js")), "the import message counts them");
    h.card.remove();
  }
  {
    const h = await boot({ tanks: [tk("ta")] }, { idb: null });
    delete h.w.indexedDB; h.w.indexedDB = undefined;
    h.card._phPick("tank:ta");
    assert.strictEqual(h.last(), "⚠️ Couldn't Save The Photo: This Browser Can't Keep Photos");
    h.card.remove();
  }
  console.log("test89 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
