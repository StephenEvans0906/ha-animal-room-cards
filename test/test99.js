// ZR fixes (Duet 2026-12-20-ZR): plural twin rows keep their own row ids in Edit Tank (blocker 1), a Move joins the
// destination row ignoring plurals, an old entry of a renamed row edited onto a new row counts once (5), a renamed row skips a
// Count that changed no row (6), the recount never leaves two rows with one name (8), Added → Note says the row went (13),
// a refused Added → Note doesn't blame the date (16), a new tank's failed starting Added keeps the form's row order (19).
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const { JSDOM } = require("jsdom");
const { Store, memoryBackend } = require("../app/www/store.js");
const LocalHass = require("../app/www/localhass.js");
const FL = require("../app/www/fishlogic.js");
const J = JSON.stringify, P = JSON.parse;
const read = (p) => fs.readFileSync(path.join(__dirname, "..", p), "utf8");
const tick = (ms = 40) => new Promise((r) => setTimeout(r, ms));
const rec = (s, d) => ({ uid: `u-${d.id}`, summary: s, status: "needs_action", description: J({ updated: 1, v: 1, ...d }) });

// a tiny IndexedDB for ARC.photos (as test83, plus put for rekey)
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
        r.result = {
          createObjectStore: () => ({ createIndex() {} }),
          transaction() {
            const t = {}, pending = [];
            const wrap = (fn) => { const q = req(fn); pending.push(q); return q; };
            const store = {
              getAll: () => wrap(() => d.rows.map((x) => ({ ...x }))),
              count: () => wrap(() => d.rows.length),
              add: (v) => wrap(() => { const row = { ...v, id: ++d.seq }; d.rows.push(row); return row.id; }),
              put: (v) => wrap(() => { d.rows = d.rows.filter((x) => x.id !== v.id).concat([{ ...v }]); return v.id; }),
              delete: (id) => wrap(() => { d.rows = d.rows.filter((x) => x.id !== id); }),
              index: () => ({ getAll: (k) => wrap(() => d.rows.filter((x) => x.key === k).map((x) => ({ ...x }))) }),
            };
            t.objectStore = () => store;
            setTimeout(function fin() { if (pending.every((q) => "result" in q || q.error)) t.oncomplete && t.oncomplete(); else setTimeout(fin, 2); }, 5);
            return t;
          },
        };
        if (fresh) r.onupgradeneeded && r.onupgradeneeded();
        r.onsuccess && r.onsuccess({ target: r });
      }, 0);
      return r;
    },
  };
}

async function boot(lists, logic = FL) {
  const dom = new JSDOM("<!doctype html><body></body>", { runScripts: "outside-only", url: "https://localhost/" });
  const w = dom.window; w.Element.prototype.scrollIntoView = () => {}; w.scrollTo = () => {};
  w.indexedDB = fakeIndexedDB(); w.ARC_DEVICE_DATES = true;
  for (const f of ["cards/shared.js", "cards/animal-room-cards.js"]) w.eval(read(f));
  w.FishLogic = FL;
  w.customElements.define("ha-card", class extends w.HTMLElement {});
  const st = await new Store(memoryBackend({})).load();
  for (const n of ["tanks", "log", "supplies", "deleted"]) { st.lists[n] = (lists[n] || []).map((x) => ({ ...x })); await st.saveList(n); }
  const local = LocalHass.createLocalHass(st, logic);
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
    count: (t, name) => { const r = (h.tank(t).livestock || []).find((x) => x.name === name); return r ? r.count : undefined; },
    logs: () => st.lists.log.map((x) => ({ uid: x.uid, summary: x.summary, ...P(x.description) })),
    set: (id, v, ev = "input") => { const el = R.getElementById(id); assert.ok(el, `#${id} is there`); el.value = v; el.dispatchEvent(new w.Event(ev, { bubbles: true })); },
    open: async (name) => { [...R.querySelectorAll("[data-open]")].find((b) => b.textContent.includes(name)).click(); await tick(); },
    close: async () => { for (let i = 0; i < 3 && R.getElementById("close"); i++) { R.getElementById("close").click(); await tick(); } },
    tile: (name) => [...R.querySelectorAll(".tile")].find((b) => b.textContent.includes(name)),
    editLog: async (uid) => { R.querySelector(`[data-editlog="${uid}"]`).click(); await tick(); },
    delLog: async (uid) => { const b = () => R.querySelector(`[data-del="${uid}"]`); b().click(); await tick(); b().click(); await tick(150); },
  });
  return h;
}
const D = "2026-12-03";
let seq = 0;
const withOps = (lists, r) => {
  assert.ok(r.result.ok, J(r.result));
  const out = { ...lists };
  for (const op of r.ops) {
    const l = out[op.list].slice();
    if (op.op === "add") l.push({ uid: `u${++seq}`, summary: op.summary, status: "needs_action", description: op.description });
    else if (op.op === "update") { const k = l.findIndex((x) => x.uid === op.uid); l[k] = { ...l[k], description: op.description, ...(op.rename ? { summary: op.rename } : {}) }; }
    else if (op.op === "remove") l.splice(l.findIndex((x) => x.uid === op.uid), 1);
    out[op.list] = l;
  }
  return out;
};
const tankOf = (lists, tid) => lists.tanks.map((x) => P(x.description)).find((x) => x.id === tid);
const rowsOf = (lists, tid) => (tankOf(lists, tid).livestock || []).map((x) => [x.name, x.count]);
const empty = (...ids) => ({ tanks: ids.map((id) => rec(id.toUpperCase(), { id, name: id.toUpperCase(), group: "Fish", wcDays: 0, livestock: [] })), log: [], supplies: [], deleted: [] });
let now = 1000;
const step = (lists, fn, args) => withOps(lists, FL[fn](lists, args, { now: (now += 1000) }));
const logId = (lists, pred) => lists.log.map((x) => P(x.description)).find(pred).id;

(async () => {
  // ---- blocker 1 (logic): a Move of "Guppy" into a tank with Guppies adds to that row (no twin); "Neon" never joins Neon Tetra ----
  {
    let l = empty("a", "b");
    l = step(l, "fishLog", { tank: "a", type: "added", what: "Guppies", count: 5, date: D, as_new: true });
    l = step(l, "fishLog", { tank: "b", type: "added", what: "Guppy", count: 8, date: D, as_new: true });
    l = step(l, "fishMove", { from: "b", to: "a", what: "Guppy", count: 1, date: D });
    assert.deepStrictEqual(rowsOf(l, "a"), [["Guppies", 6]], "the moved Guppy joins Guppies");
    assert.deepStrictEqual(rowsOf(l, "b"), [["Guppy", 7]]);
    // the two halves still pair (delete takes both back)
    const inn = l.log.find((x) => P(x.description).move === "in");
    l = step(l, "fishLogRemove", { id: P(inn.description).id, pair: true });
    assert.deepStrictEqual([rowsOf(l, "a"), rowsOf(l, "b")], [[["Guppies", 5]], [["Guppy", 8]]], "deleting the Move puts both back");
    assert.strictEqual(FL.moveIndex([{ name: "Neon Tetra" }], "Neon"), -1, "a similar name is not the same kind");
    assert.strictEqual(FL.moveIndex([{ name: "Platies" }, { name: "Neon" }], "Platy"), 0, "plurals ignored");
    assert.strictEqual(FL.moveIndex([{ name: "Guppies" }, { name: "guppys" }], "Guppy"), -1, "two such rows: none");
  }
  // ---- blocker 1 (card): renaming one of two plural twins in Edit Tank keeps each row's own id ----
  {
    let l = empty("a");
    l = step(l, "fishLog", { tank: "a", type: "added", what: "Guppies", count: 5, date: D, as_new: true });
    l = step(l, "fishLog", { tank: "a", type: "added", what: "Guppy", count: 1, date: D, as_new: true });
    const rid0 = Object.fromEntries(tankOf(l, "a").livestock.map((x) => [x.name, x.base.rid]));
    assert.notStrictEqual(rid0.Guppies, rid0.Guppy);
    for (const [from, to] of [["Guppies", "Otocinclus"], ["Guppy", "Endler"]]) {
      const h = await boot(l);
      await h.open("A"); h.$("editbtn").click(); await tick();
      const row = [...h.R.querySelectorAll("#rows_ls .erow")].find((r) => r.querySelector(".r-name").value === from);
      row.querySelector(".r-name").value = to; row.querySelector(".r-name").dispatchEvent(new h.w.Event("input", { bubbles: true }));
      h.$("edsave").click(); await tick(200);
      assert.ok(/^✅/.test(h.last()), h.last());
      const ls = h.tank("A").livestock, rids = Object.fromEntries(ls.map((x) => [x.name, x.base.rid]));
      const other = from === "Guppies" ? "Guppy" : "Guppies";
      assert.strictEqual(rids[to], rid0[from], `${to} keeps ${from}'s id`);
      assert.strictEqual(rids[other], rid0[other], `${other} keeps its own id`);
      // its own entries still count on it: a Loss of the other twin works
      const lists = { tanks: h.st.lists.tanks, log: h.st.lists.log, supplies: [], deleted: [] };
      const r = FL.fishLog(lists, { tank: "a", type: "loss", what: other, count: 1, date: D }, { now: (now += 1000) });
      assert.ok(r.result.ok, J(r.result));
      assert.deepStrictEqual(FL.fishRecount(lists, {}, {}).result.notes, [], "nothing to recount");
    }
  }
  // ---- 5: an old entry of a renamed row, moved by Edit Entry onto the new row with the old name, counts there only ----
  {
    let l = empty("p");
    l = step(l, "fishLog", { tank: "p", type: "added", what: "Guppies", count: 14, date: D, as_new: true });
    l = step(l, "fishLog", { tank: "p", type: "birth", what: "Guppies", count: 4, date: D });
    const ls = tankOf(l, "p").livestock;
    l = step(l, "fishTankUpdate", { tank: "p", changes: { livestock: [{ ...ls[0], name: "Endler", renamedFrom: "Guppies" }] } });
    l = step(l, "fishLog", { tank: "p", type: "added", what: "Guppies", count: 2, date: D, as_new: true });
    assert.deepStrictEqual(rowsOf(l, "p"), [["Endler", 18], ["Guppies", 2]]);
    l = step(l, "fishEdit", { id: logId(l, (o) => o.type === "birth"), changes: { what: "Guppy" } });
    assert.deepStrictEqual(rowsOf(l, "p"), [["Endler", 14], ["Guppies", 6]], "the 4 births count once, on Guppies");
    assert.deepStrictEqual(FL.fishRecount(l, {}, {}).result.notes, [], "a recount agrees");
  }
  // ---- 6: a row renamed onto the name of a Count that changed no row doesn't claim that Count ----
  {
    let l = empty("d");
    l = step(l, "fishLog", { tank: "d", type: "added", what: "Betta", count: 5, date: D, as_new: true });
    l = step(l, "fishLog", { tank: "d", type: "birth", what: "Guppies", count: 13, date: D, as_new: true });
    assert.deepStrictEqual(rowsOf(l, "d"), [["Betta", 5]], "the Birth changed no row");
    l = step(l, "fishEdit", { id: logId(l, (o) => o.type === "birth"), changes: { type: "count" } });
    assert.deepStrictEqual(rowsOf(l, "d"), [["Betta", 5]], "the Count changed no row either");
    const ls = tankOf(l, "d").livestock;
    l = step(l, "fishTankUpdate", { tank: "d", changes: { livestock: [{ ...ls[0], name: "Guppies", renamedFrom: "Betta" }] } });
    assert.deepStrictEqual(rowsOf(l, "d"), [["Guppies", 5]]);
    l = step(l, "fishLog", { tank: "d", type: "loss", what: "Guppies", count: 1, date: D });
    assert.deepStrictEqual(rowsOf(l, "d"), [["Guppies", 4]], "5 - 1, not the Count 13 - 1");
    assert.deepStrictEqual(FL.fishRecount(l, {}, {}).result.notes, [], "a recount agrees");
    // the row's own entries under its old name stay its own
    l = step(l, "fishLog", { tank: "d", type: "loss", what: "Betta", count: 1, date: D });
    assert.deepStrictEqual(rowsOf(l, "d"), [["Guppies", 3]], "an entry by the old name still counts on the renamed row");
  }
  // ---- 8: the recount's "Kept The Name" picks a free name, so two rows never share one ----
  {
    const b = (rid, names = []) => ({ rid, n: 3, ids: [], names });
    const t = { id: "t", name: "T", group: "Fish", livestock: [{ name: "Neon", count: 3, base: b("r1") }, { name: "Guppy", count: 3, base: b("r2") }, { name: "Platy", count: 3, base: b("r3") }] };
    const l = { tanks: [rec("T", t)], log: [], supplies: [], deleted: [] };
    // this phone had renamed Neon → Guppy and Guppy → Platy; the sync kept the other side's names
    const rows = [{ tank: "t", row: { name: "Guppy", count: 3, base: b("r1", ["Neon"]) } }, { tank: "t", row: { name: "Platy", count: 3, base: b("r2", ["Guppy"]) } }];
    const r = FL.fishRecount(l, { rows }, { now: 5000 });
    const names = withOps(l, r).tanks.map((x) => P(x.description))[0].livestock.map((x) => x.name);
    assert.deepStrictEqual(names, ["Guppy", "Guppy 2", "Platy"], J(r.result.notes));
    assert.ok(r.result.notes.includes("Renamed Platy To Guppy 2 In T: Platy And Guppy Are Taken"), J(r.result.notes));
  }
  // ---- 13 + 16 (card): Added → Note says the row went; refused when a later Loss needs them, without blaming the date ----
  {
    let l = empty("n");
    l = step(l, "fishLog", { tank: "n", type: "added", what: "Otocinclus", count: 5, date: D, as_new: true });
    l = step(l, "fishLog", { tank: "n", type: "added", what: "Neon", count: 10, date: D, as_new: true });
    l = step(l, "fishLog", { tank: "n", type: "loss", what: "Neon", count: 3, date: D });
    const h = await boot(l);
    await h.open("N");
    const oto = h.st.lists.log.find((x) => /Otocinclus/.test(x.summary)).uid;
    await h.editLog(oto); h.set("le_type", "note", "change"); await tick(); h.$("lesave").click(); await tick(150);
    assert.ok(/· Otocinclus Row Removed$/.test(h.last()), h.last());
    assert.deepStrictEqual(h.tank("N").livestock.map((x) => x.name), ["Neon"]);
    const neon = h.st.lists.log.find((x) => /Added · Neon/.test(x.summary)).uid;
    await h.editLog(neon); h.set("le_type", "note", "change"); await tick(); h.$("lesave").click(); await tick(150);
    assert.strictEqual(h.last(), "⚠️ Can't Change: The Later Loss Of 3 Needs These Neon");
    assert.strictEqual(h.count("N", "Neon"), 7);
    // a date moved past the Loss is still about the date
    const c = h.card;
    assert.ok(/: Check The Date$/.test(c._failTxt("Only 0 Neon On 2026-12-03 For The Later Loss Of 3", { dated: true })));
  }
  // ---- 19 (card): a new tank whose starting Added fails keeps the rows in the form's order ----
  {
    // (the starting Addeds are saved as one fish_batch: the Bad one fails alone inside it)
    const isBad = (svc, data) => svc === "fish_log" && data.what === "Bad";
    const logic = { ...FL, runScript: async (store, svc, data, o) => {
      if (svc === "fish_batch") {
        const bad = data.calls.map((c) => isBad(c.service, c.data)), rest = data.calls.filter((c, i) => !bad[i]);
        const r = rest.length ? await FL.runScript(store, svc, { ...data, calls: rest }, o) : { ok: false, results: [] };
        let k = 0; const results = data.calls.map((c, i) => (bad[i] ? { ok: false, error: "No" } : (r.results || [])[k++]));
        return { ...r, ok: results.some((x) => x && x.ok), results };
      }
      return isBad(svc, data) ? { ok: false, error: "No" } : FL.runScript(store, svc, data, o);
    } };
    const h = await boot({ tanks: [], log: [], supplies: [], deleted: [] }, logic);
    (h.$("firsttank") || h.$("addtankbtn")).click(); await tick();
    h.set("ed_name", "New");
    for (const [n, c] of [["Neon", "5"], ["Bad", "2"], ["Guppy", "3"]]) {
      h.R.querySelector('[data-addrow="ls"]').click(); await tick();
      const r = [...h.R.querySelectorAll("#rows_ls .erow")].pop();
      for (const [cls, v] of [[".r-name", n], [".r-count", c]]) { const el = r.querySelector(cls); el.value = v; el.dispatchEvent(new h.w.Event("input", { bubbles: true })); }
    }
    h.$("edsave").click(); await tick(300);
    assert.ok(/Not logged \(added to the tank only\): Bad × 2/.test(h.last()), h.last());
    assert.deepStrictEqual(h.tank("New").livestock.map((x) => [x.name, x.count]), [["Neon", 5], ["Bad", 2], ["Guppy", 3]]);
  }
  console.log("test99 ok");
})().catch((e) => { console.error(e); process.exit(1); });
