// W1 fixes, Helper A (docs/w1-fixes.md): Move halves edited together (1), an edited Added checked against the entries
// after it (2), Edit Tank's new rows logged as Added (12) in the form's order (29), the shrimp tile line (3), rows at 0 (7)
// and a row's photos following a full Move (30).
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

async function boot(lists) {
  const dom = new JSDOM("<!doctype html><body></body>", { runScripts: "outside-only", url: "https://localhost/" });
  const w = dom.window; w.Element.prototype.scrollIntoView = () => {}; w.scrollTo = () => {};
  w.indexedDB = fakeIndexedDB(); w.ARC_DEVICE_DATES = true;
  for (const f of ["cards/shared.js", "cards/animal-room-cards.js"]) w.eval(read(f));
  w.FishLogic = FL;
  w.customElements.define("ha-card", class extends w.HTMLElement {});
  const st = await new Store(memoryBackend({})).load();
  for (const n of ["tanks", "log", "supplies", "deleted"]) { st.lists[n] = (lists[n] || []).map((x) => ({ ...x })); await st.saveList(n); }
  const local = LocalHass.createLocalHass(st, FL);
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
const txt = (el) => (el ? el.textContent.replace(/\s+/g, " ").trim() : "");
const D = "2026-12-03", M = "2026-12-13";
// the lists with a script's ops applied (as the Store does)
const withOps = (lists, r) => {
  assert.ok(r.result.ok, J(r.result));
  const out = { ...lists };
  for (const op of r.ops) {
    const l = out[op.list].slice();
    if (op.op === "add") l.push({ uid: `u${l.length}-${op.summary.length}-${Math.random().toString(36).slice(2, 7)}`, summary: op.summary, status: "needs_action", description: op.description });
    else if (op.op === "update") { const k = l.findIndex((x) => x.uid === op.uid); l[k] = { ...l[k], description: op.description, ...(op.rename ? { summary: op.rename } : {}) }; }
    else if (op.op === "remove") l.splice(l.findIndex((x) => x.uid === op.uid), 1);
    out[op.list] = l;
  }
  return out;
};
// QT: 5 Kuhli bought Dec 3; moved to Main Dec 13 (the room in the W1 search repro, in small)
const room = () => {
  let lists = { tanks: [rec("QT", { id: "qt", name: "QT", group: "Fish", wcDays: 0, livestock: [] }), rec("Main", { id: "main", name: "Main", group: "Fish", wcDays: 0, livestock: [] })], log: [], supplies: [], deleted: [] };
  lists = withOps(lists, FL.fishLog(lists, { tank: "qt", type: "added", what: "Kuhli Loach", count: 5, price: 25, date: D, as_new: true }, { now: 1000 }));
  return withOps(lists, FL.fishMove(lists, { from: "qt", to: "main", what: "Kuhli Loach", count: 5, date: M }, { now: 2000 }));
};
const cnt = (lists, tid, name) => { const t = lists.tanks.map((x) => P(x.description)).find((x) => x.id === tid); const r = (t.livestock || []).find((x) => x.name === name); return r ? r.count : undefined; };
const half = (lists, m) => lists.log.map((x) => ({ x, d: P(x.description) })).find((p) => p.d.move === m);

(async () => {
  // ---- 1. a Move half edited: count and date go to both halves; tank, type and animal refused ----
  {
    const lists = room();
    assert.deepStrictEqual([cnt(lists, "qt", "Kuhli Loach"), cnt(lists, "main", "Kuhli Loach")], [0, 5]);
    const inn = half(lists, "in"), out = half(lists, "out");
    assert.strictEqual(FL.movePartner(lists.log, inn.d, inn.x.uid), out.x, "partner of the Moved In is the Moved Out");
    const e1 = FL.fishEdit(lists, { id: inn.d.id, changes: { count: 4 } }, { now: 3000 });
    assert.ok(e1.result.ok && e1.result.partner === out.d.id, J(e1.result));
    const after = withOps(lists, e1);
    assert.deepStrictEqual([half(after, "out").d.count, half(after, "in").d.count], [4, 4], "both halves say 4");
    assert.deepStrictEqual([cnt(after, "qt", "Kuhli Loach"), cnt(after, "main", "Kuhli Loach")], [1, 4], "5 bought: 1 left behind, 4 moved");
    assert.ok(/ · 4$/.test(half(after, "out").x.summary), "the other half's summary has the new count: " + half(after, "out").x.summary);
    assert.strictEqual(e1.ops.filter((o) => o.list === "log").length, 2, "both entries in one save");
    // the date too
    const e2 = FL.fishEdit(after, { id: half(after, "out").d.id, changes: { date: "2026-12-14" } }, { now: 4000 });
    assert.ok(e2.result.ok);
    const dates = e2.ops.filter((o) => o.list === "log").map((o) => P(o.description).date);
    assert.deepStrictEqual(dates, ["2026-12-14", "2026-12-14"]);
    // with the new day's sortKey (as Edit Entry sends it), both halves sort on that day (test round 2026-12-23)
    const e3 = FL.fishEdit(after, { id: half(after, "out").d.id, changes: { date: "2026-12-15", sortKey: 20261215999 } }, { now: 4500 });
    assert.deepStrictEqual(e3.ops.filter((o) => o.list === "log").map((o) => P(o.description).sortKey), [20261215999, 20261215999], "both halves get the new sortKey");
    // tank, type or animal of a half: refused, nothing changed
    for (const ch of [{ tankId: "qt" }, { type: "count", move: null, moveTank: null }, { what: "Neon" }]) {
      const x = FL.fishEdit(after, { id: half(after, "in").d.id, changes: ch }, { now: 5000 });
      assert.ok(!x.result.ok && /Delete The Move And Move Again/.test(x.result.error) && !x.ops.length, J(ch) + " " + J(x.result));
    }
    // more than the source had: refused for both (nothing saved)
    const x = FL.fishEdit(after, { id: half(after, "in").d.id, changes: { count: 6 } }, { now: 5000 });
    assert.ok(!x.result.ok && /^Only 5 Kuhli Loach On 2026-12-13$/.test(x.result.error) && !x.ops.length, J(x.result));
    // a lone half (its partner gone): edited alone, said so
    const lone = { ...after, log: after.log.filter((y) => P(y.description).move !== "out") };
    const y = FL.fishEdit(lone, { id: half(lone, "in").d.id, changes: { count: 3 } }, { now: 6000 });
    assert.ok(y.result.ok && y.result.lone === true && y.ops.filter((o) => o.list === "log").length === 1, J(y.result));
    // halves an older build split (one edited alone): still paired, by the 1 ms between them
    const split = (() => { const l = after.log.map((z) => { const d = P(z.description); return d.move === "in" ? { ...z, description: J({ ...d, count: 2 }) } : z; }); return { ...after, log: l }; })();
    assert.ok(FL.movePartner(split.log, half(split, "in").d, half(split, "in").x.uid), "split halves still paired");
  }
  // ---- 1 (card): Edit Entry on a Moved In from Recent changes both tanks; toast names both; delete then takes both ----
  {
    const h = await boot(room());
    await h.open("Main");
    const inn = h.logs().find((x) => x.move === "in");
    await h.editLog(inn.uid); h.set("le_count", "3"); h.$("lesave").click(); await tick(150);
    assert.ok(/Kuhli Loach Now 3 In Main · Kuhli Loach Now 2 In QT/.test(h.last()), h.last());
    assert.deepStrictEqual([h.count("QT", "Kuhli Loach"), h.count("Main", "Kuhli Loach")], [2, 3]);
    assert.deepStrictEqual(h.logs().filter((x) => x.move).map((x) => x.count), [3, 3]);
    // its tank can't be changed here
    await h.editLog(inn.uid); h.set("le_tankId", "qt", "change"); h.$("lesave").click(); await tick(100);
    assert.ok(/^⚠️ A Move's Tank, Type Or Animal Can't Be Changed: Delete The Move And Move Again$/.test(h.last()), h.last());
    assert.strictEqual(h.logs().find((x) => x.uid === inn.uid).tankId, "main");
    h.$("lecancel").click(); await tick();
    await h.delLog(inn.uid);
    assert.ok(/^🗑️ Deleted The Move: 3 Kuhli Loach Back In QT/.test(h.last()), h.last());
    assert.strictEqual(h.count("QT", "Kuhli Loach"), 5, "all 5 back in QT");
    assert.ok(!h.logs().some((x) => x.move), "both halves gone");
  }
  // ---- 2. an edited Added that a later Move Out needed: refused, the later entry named ----
  {
    const lists = room();
    const add = lists.log.map((x) => P(x.description)).find((d) => d.type === "added" && !d.move);
    for (const [ch, at] of [[{ count: 2 }, 2], [{ tankId: "main" }, 0], [{ date: "2026-12-18" }, 0], [{ type: "count" }, null]]) {
      const r = FL.fishEdit(lists, { id: add.id, changes: ch }, { now: 7000 });
      if (at === null) { assert.ok(r.result.ok, "a Count of 5 still covers the move: " + J(r.result)); continue; }
      assert.ok(!r.result.ok && r.result.error === `Only ${at} Kuhli Loach On ${M} For The Later Moved Out Of 5` && !r.ops.length, J(ch) + " " + J(r.result));
    }
    assert.ok(FL.fishEdit(lists, { id: add.id, changes: { count: 7 } }, { now: 7000 }).result.ok, "more is fine");
    assert.ok(FL.fishEdit(lists, { id: add.id, changes: { date: "2026-12-10" } }, { now: 7000 }).result.ok, "still before the move is fine");
    // the card says which later entry needs them (the date only when the edit moved it: test99)
    const h = await boot(lists);
    await h.open("QT");
    const uid = h.logs().find((x) => x.type === "added" && !x.move).uid;
    await h.editLog(uid); h.set("le_count", "2"); h.$("lesave").click(); await tick(150);
    assert.strictEqual(h.last(), "⚠️ Can't Change: The Later Moved Out Of 5 Needs These Kuhli Loach"); // (ZR #16: the date isn't the problem)
    assert.strictEqual(h.logs().find((x) => x.uid === uid).count, 5, "not saved");
    // a Loss already short before the edit isn't held against an unrelated edit
    const t3 = [rec("A", { id: "a", name: "A", group: "Fish", wcDays: 0, livestock: [{ name: "Neon", count: 0, base: { rid: "r-a-neon", n: 0, ids: [] } }] })];
    const l3 = [rec("x1", { id: "x1", tankId: "a", type: "added", what: "Neon", count: 2, date: "2026-12-01", ts: 1, rid: "r-a-neon" }), rec("x2", { id: "x2", tankId: "a", type: "loss", what: "Neon", count: 5, date: "2026-12-02", ts: 2, rid: "r-a-neon" })];
    assert.ok(FL.fishEdit({ tanks: t3, log: l3 }, { id: "x1", changes: { note: "hi", count: 3 } }, { now: 8000 }).result.ok, "already short: not refused");
  }
  // ---- 12 + 29. Edit Tank: a new row with a count is an Added (Paid shown, price to Money); order kept ----
  {
    const h = await boot({ tanks: [rec("Ec", { id: "ec", name: "Ec", group: "Fish", wcDays: 0, livestock: [{ name: "Neon", count: 10 }, { name: "Snail", count: null }] })] });
    await h.open("Ec"); h.$("editbtn").click(); await tick();
    const addRow = async () => { h.R.querySelector("[data-addrow=ls]").click(); await tick(); return [...h.R.querySelectorAll("#rows_ls .erow")].at(-1); };
    const old = h.R.querySelector("#rows_ls .erow");
    // (jsdom doesn't apply the card's CSS: the rule hides Paid only on rows the tank had, data-orig set)
    assert.ok([...h.R.querySelectorAll("style")].some((x) => x.textContent.includes('.modal:not(.newtank) .erow:not([data-orig=""]) .rpaid { display: none; }')), "Paid hidden only on old rows");
    assert.strictEqual(old.dataset.orig, "Neon");
    let row = await addRow(); row.querySelector(".r-name").value = "Kuhli"; row.querySelector(".r-count").value = "6"; row.querySelector(".r-paid").value = "30";
    assert.strictEqual(row.dataset.orig, "", "a new row: its Paid box shows");
    row = await addRow(); row.querySelector(".r-name").value = "Moss Ball";
    old.querySelector(".r-count").value = "9";
    h.$("edsave").click(); await tick(200);
    assert.strictEqual(h.last(), "✅ Saved Ec · Count Logged · 1 Added Entry", h.last());
    const L = h.logs();
    const a = L.find((x) => x.type === "added");
    assert.deepStrictEqual([a.what, a.count, a.price, a.tankId], ["Kuhli", 6, 30, "ec"], "logged as Added with the price");
    assert.deepStrictEqual(L.filter((x) => x.type === "count").map((x) => [x.what, x.count]), [["Neon", 9]], "a changed number stays a Count");
    assert.deepStrictEqual(h.tank("Ec").livestock.map((x) => [x.name, x.count]), [["Neon", 9], ["Snail", null], ["Kuhli", 6], ["Moss Ball", null]], "the form's order");
    // only a new row: still saved (not "No Changes")
    await h.close(); await h.open("Ec"); h.$("editbtn").click(); await tick();
    const r2 = [...h.R.querySelectorAll("#rows_ls .erow")];
    // put the new row first in the form: the saved order follows
    const nr = await addRow(); nr.querySelector(".r-name").value = "Otto"; nr.querySelector(".r-count").value = "2";
    nr.parentNode.insertBefore(nr, r2[0]);
    h.$("edsave").click(); await tick(200);
    assert.strictEqual(h.last(), "✅ Saved Ec · 1 Added Entry", h.last());
    assert.deepStrictEqual(h.tank("Ec").livestock.map((x) => x.name), ["Otto", "Neon", "Snail", "Kuhli", "Moss Ball"]);
    // Paid without a count on a new row: refused
    await h.close(); await h.open("Ec"); h.$("editbtn").click(); await tick();
    const pr = await addRow(); pr.querySelector(".r-name").value = "Pleco"; pr.querySelector(".r-paid").value = "5";
    h.$("edsave").click(); await tick(100);
    assert.ok(/Paid For Pleco Needs A Count/.test(h.last()), h.last());
  }
  // ---- 29. a new tank keeps the form's order ----
  {
    const h = await boot({ tanks: [] });
    h.$("addtankbtn").click(); await tick(); h.set("ed_name", "New 10");
    const addRow = async () => { h.R.querySelector("[data-addrow=ls]").click(); await tick(); return [...h.R.querySelectorAll("#rows_ls .erow")].at(-1); };
    let row = await addRow(); row.querySelector(".r-name").value = "Blank One";
    row = await addRow(); row.querySelector(".r-name").value = "Counted"; row.querySelector(".r-count").value = "4";
    row = await addRow(); row.querySelector(".r-name").value = "Blank Two";
    h.$("edsave").click(); await tick(200);
    assert.deepStrictEqual(h.tank("New 10").livestock.map((x) => x.name), ["Blank One", "Counted", "Blank Two"]);
  }
  // ---- 3 + 7. tiles: shrimp line counts only shrimp; a row at 0 isn't shown; popup / Move picker / Search ----
  {
    const h = await boot({ tanks: [
      rec("Rack", { id: "rack", name: "Rack", group: "Shrimp", wcDays: 0, livestock: [{ name: "Blue Dream Shrimp", count: 25 }, { name: "Nerite Snail", count: 3 }] }),
      rec("Q", { id: "q", name: "Q", group: "Fish", wcDays: 0, quarantine: true, qDays: 28, livestock: [{ name: "Amano Shrimp", count: 4 }, { name: "Harlequin Rasbora", count: 0 }] }),
      rec("Snails", { id: "sn", name: "Snails", group: "Shrimp", wcDays: 0, livestock: [{ name: "Ramshorn", count: 8 }] }),
    ] });
    assert.ok(txt(h.tile("Rack")).includes("25 Shrimp · 3 Nerite Snail"), txt(h.tile("Rack")));
    assert.ok(txt(h.tile("Snails")).includes("8 Ramshorn") && !/Shrimp ·|\d Shrimp/.test(txt(h.tile("Snails")).replace("Snails", "")), txt(h.tile("Snails")));
    const q = txt(h.tile("Q"));
    assert.ok(q.includes("4 Amano Shrimp") && !q.includes("Harlequin"), q);
    await h.open("Q");
    // (a row at 0 is behind "▸ 1 Moved, Sold Or Lost": test118)
    assert.ok(![...h.R.querySelectorAll(".modal .kv")].some((x) => x.textContent.includes("Harlequin")), "hidden at first");
    h.$("lsgone").click(); await tick();
    const kv = [...h.R.querySelectorAll(".modal .kv")].find((x) => x.textContent.includes("Harlequin"));
    assert.ok(kv.classList.contains("muted") && txt(kv).includes("0 · Moved, Sold Or Lost") && !/Quarantine|Clear On/.test(txt(kv)), txt(kv));
    h.$("movebtn").click(); await tick();
    assert.deepStrictEqual([...h.$("mv_what").options].map((o) => o.value), ["Amano Shrimp"], "no 0 row to move");
    await h.close();
    const res = h.w.ARC.searchModel(h.card._model(), "harlequin");
    assert.strictEqual(res.groups.livestock.length, 1);
    h.card._state.modal = "search"; h.card._render(); await tick();
    h.set("sq", "harlequin"); await tick(120);
    const m = txt(h.R.querySelector(".modal"));
    assert.ok(/Harlequin Rasbora\s*\(0\)/.test(m), m);
  }
  // ---- 30. a full Move: the row's photos go with it ----
  {
    const h = await boot({ tanks: [rec("From", { id: "from", name: "From", group: "Fish", wcDays: 0, livestock: [{ name: "Guppy", count: 3 }] }), rec("To", { id: "to", name: "To", group: "Fish", wcDays: 0, livestock: [] })] });
    const P2 = h.w.ARC.photos, t0 = h.card._model().tanks.find((x) => x.id === "from");
    const k0 = P2.rowKey("from", h.card._phRid(t0, t0.livestock[0]));
    await P2.add(k0, "data:image/jpeg;base64," + Buffer.from("x").toString("base64"));
    await h.open("From"); h.$("movebtn").click(); await tick();
    h.set("mv_dest", "to", "change"); h.set("mv_what", "Guppy", "change"); h.set("mv_count", "3");
    h.$("mvsave").click(); await tick(250);
    assert.ok(/✅ Moved 3 Guppy To To · Its Photo Moved Too/.test(h.last()), h.last());
    const inn = h.logs().find((x) => x.move === "in");
    assert.strictEqual((await P2.list(k0)).length, 0);
    assert.strictEqual((await P2.list(P2.rowKey("to", inn.rid))).length, 1, "on the row it went to");
  }
  console.log("test90 ok");
})().catch((e) => { console.error(e); process.exit(1); });
