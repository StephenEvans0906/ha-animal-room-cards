// Duet Z1 / Z2 fixes (log edits and counts): a countless Loss given a count in Edit Entry counts (Z1 1); a new tank's
// livestock goes on that tank even when its name is another tank's id (K1); an entry made a Note keeps no row or undo data,
// so deleting it changes no row (K2) and making it Added again counts it (K5); a removed row's entry edited onto a new row
// counts there (K3); a Count on no row is never claimed by a near-named row made later (K4); a Move's delete or Undo is one
// save (K6).
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const { JSDOM } = require("jsdom");
const { Store, memoryBackend } = require("../app/www/store.js");
const LocalHass = require("../app/www/localhass.js");
const FishLogic = require("../app/www/fishlogic.js");
const J = JSON.stringify, P = JSON.parse;
const read = (p) => fs.readFileSync(path.join(__dirname, "..", p), "utf8");
const tick = (ms = 40) => new Promise((r) => setTimeout(r, ms));
const rec = (s, d) => ({ uid: `u-${d.id}`, summary: s, status: "needs_action", description: J({ updated: 1, v: 1, ...d }) });

// One card on its own data. without: scripts this "Home Assistant" doesn't have (the card must fall back).
async function boot(lists, { without = [] } = {}) {
  const dom = new JSDOM("<!doctype html><body></body>", { runScripts: "outside-only", url: "https://localhost/" });
  const w = dom.window; w.Element.prototype.scrollIntoView = () => {}; w.scrollTo = () => {};
  w.ARC_DEVICE_DATES = true;
  // the page's clock can be moved forward (left open over midnight)
  const RD = w.Date; let shift = 0;
  w.Date = class extends RD { constructor(...a) { if (a.length) super(...a); else super(RD.now() + shift); } static now() { return RD.now() + shift; } };
  for (const f of ["cards/shared.js", "cards/animal-room-cards.js"]) w.eval(read(f));
  w.customElements.define("ha-card", class extends w.HTMLElement {});
  const st = await new Store(memoryBackend({})).load();
  for (const n of ["tanks", "log", "supplies", "deleted"]) { st.lists[n] = (lists[n] || []).map((x) => ({ ...x })); await st.saveList(n); }
  const SCRIPTS = Object.fromEntries(Object.entries(FishLogic.SCRIPTS).filter(([k]) => !without.includes(k)));
  const logic = { ...FishLogic, SCRIPTS, runScript: (store, svc, data, o) => (SCRIPTS[svc] ? FishLogic.runScript(store, svc, data, o) : Promise.resolve({ ok: false, error: `Service script.${svc} not found` })) };
  const local = LocalHass.createLocalHass(st, logic);
  const h = { w, st, local, calls: [], svc: [], toasts: [], failScript: null, failSvc: null };
  const hass = {
    ...local.hass,
    connection: {
      ...local.hass.connection,
      sendMessagePromise: (m) => { h.calls.push({ service: m.service, data: m.service_data }); return h.failScript && h.failScript(m.service, m.service_data) ? Promise.resolve({ response: { ok: false, error: "boom" } }) : local.hass.connection.sendMessagePromise(m); },
    },
    callService: (d, s, x) => { h.svc.push({ s, x }); return h.failSvc && h.failSvc(s, x) ? Promise.reject(new Error("boom")) : local.hass.callService(d, s, x); },
  };
  w.document.addEventListener("hass-notification", (e) => h.toasts.push(e.detail));
  const card = w.document.createElement("fish-room-card");
  card.setConfig({ type: "custom:fish-room-card", ask: false });
  w.document.body.appendChild(card); card.hass = hass;
  await tick(60);
  const R = card.shadowRoot;
  Object.assign(h, {
    card, R, $: (id) => R.getElementById(id),
    last: () => (h.toasts.length ? h.toasts[h.toasts.length - 1].message : ""),
    tankByName: (n) => P(st.lists.tanks.find((x) => x.summary === n).description),
    set: (id, v, ev = "input") => { const el = R.getElementById(id); assert.ok(el, `#${id} is there`); el.value = v; el.dispatchEvent(new w.Event(ev, { bubbles: true })); },
    open: async (name) => { [...R.querySelectorAll("[data-open]")].find((b) => b.textContent.includes(name)).click(); await tick(); },
  });
  return h;
}


const LIVE = ["added", "birth", "loss", "sale", "count"];
// the row's number from its log alone (the Z2 oracle): its entries by row id in date order (same date: order logged)
function replay(h, tankId, rowName) {
  const t = h.tank(tankId), row = (t.livestock || []).find((x) => x.name === rowName);
  if (!row || !row.base) return null;
  const not = new Set((row.base.not || []).map(String));
  const es = h.logs().filter((e) => LIVE.includes(e.type) && e.rid === row.base.rid && !not.has(String(e.id))).sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.ts - b.ts));
  let n = row.base.made && row.base.n == null ? 0 : row.base.n;
  for (const e of es) { const c = Number(e.count) || 0; if (e.count == null) continue; n = e.type === "count" ? c : e.type === "added" || e.type === "birth" ? n + c : Math.max(0, n - c); }
  return n;
}

(async () => {
  const D = (n) => { const x = new Date(Date.now() - n * 864e5); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`; };
  const mk = async (tanks) => {
    const h = await boot({ tanks });
    h.logs = () => h.st.lists.log.map((x) => P(x.description));
    h.tank = (id) => P(h.st.lists.tanks.find((x) => P(x.description).id === id).description);
    h.row = (id, name) => (h.tank(id).livestock || []).find((x) => x.name === name);
    h.run = async (svc, data) => { const r = await h.card._script(svc, data); await tick(20); return r; };
    h.find = (pred) => h.logs().find(pred);
    return h;
  };
  const T = (id, name, livestock = []) => rec(name, { id, name, group: "Fish", wcDays: 7, livestock });

  // Z1 1: a Loss logged with no count ("Count Not Changed"), given a count in Edit Entry, is counted
  {
    const h = await mk([T("a", "A")]);
    assert.ok((await h.run("fish_log", { tank: "a", type: "added", what: "Neon Tetra", count: 12, date: D(2), as_new: true })).ok);
    const lr = await h.run("fish_log", { tank: "a", type: "loss", what: "Neon Tetra", date: D(1) });
    assert.strictEqual(h.row("a", "Neon Tetra").count, 12, "a countless Loss changes nothing");
    const ed = await h.run("fish_edit", { id: lr.id, changes: { count: 2 } });
    assert.ok(ed.ok, J(ed));
    assert.strictEqual(h.row("a", "Neon Tetra").count, 10, "the edited Loss counts");
    assert.strictEqual(replay(h, "a", "Neon Tetra"), 10);
    const rc = FishLogic.fishRecount(h.st.lists, {}, {});
    assert.strictEqual(rc.ops.length, 0, "a full recount agrees: " + J(rc.result));
    // its count taken away again: back to 12; deleting it: 12
    assert.ok((await h.run("fish_edit", { id: lr.id, changes: { count: null } })).ok);
    assert.strictEqual(h.row("a", "Neon Tetra").count, 12);
    // a Loss of 0 given 3, then deleted
    const l0 = await h.run("fish_log", { tank: "a", type: "loss", what: "Neon Tetra", count: 0, date: D(1) });
    assert.ok((await h.run("fish_edit", { id: l0.id, changes: { count: 3 } })).ok);
    assert.strictEqual(h.row("a", "Neon Tetra").count, 9);
    assert.ok((await h.run("fish_log_remove", { id: l0.id })).ok);
    assert.strictEqual(h.row("a", "Neon Tetra").count, 12);
    // a countless Added of an animal the tank doesn't have, given a count: it starts its row, as logging it would
    const ad = await h.run("fish_log", { tank: "a", type: "added", what: "Amano", date: D(1), as_new: true });
    assert.ok(!h.row("a", "Amano"));
    assert.ok((await h.run("fish_edit", { id: ad.id, changes: { count: 4 } })).ok);
    assert.strictEqual(h.row("a", "Amano").count, 4);
    // a countless Loss of an animal the tank doesn't have, given a count: just saved (as logging it would)
    const lx = await h.run("fish_log", { tank: "a", type: "loss", what: "Guppy", date: D(1) });
    const ex = await h.run("fish_edit", { id: lx.id, changes: { count: 1 } });
    assert.ok(ex.ok, J(ex)); assert.ok(!h.row("a", "Guppy"));
  }

  // K2 (a): an Added made a Note, then deleted: the row the other Added keeps stays
  {
    const h = await mk([T("a", "A")]);
    const a1 = await h.run("fish_log", { tank: "a", type: "added", what: "Amano", count: 14, date: D(3), as_new: true });
    await h.run("fish_log", { tank: "a", type: "added", what: "Amano", count: 2, date: D(2) });
    assert.strictEqual(h.row("a", "Amano").count, 16);
    assert.ok((await h.run("fish_edit", { id: a1.id, changes: { type: "note" } })).ok);
    assert.strictEqual(h.row("a", "Amano").count, 2);
    const note = h.find((e) => e.id === a1.id);
    assert.ok(note.rid == null && note.row == null && note.fx == null, "a Note keeps no row or undo data: " + J(note));
    assert.ok((await h.run("fish_log_remove", { id: a1.id })).ok);
    assert.ok(h.row("a", "Amano"), "the row stays"); assert.strictEqual(h.row("a", "Amano").count, 2);
  }
  // K2 (b): a Count made a Note, then deleted: the number stays what the log says
  {
    const h = await mk([T("a", "A")]);
    await h.run("fish_log", { tank: "a", type: "added", what: "Neon", count: 10, date: D(4), as_new: true });
    const c = await h.run("fish_log", { tank: "a", type: "count", what: "Neon", count: 6, date: D(3) });
    assert.strictEqual(h.row("a", "Neon").count, 6);
    assert.ok((await h.run("fish_edit", { id: c.id, changes: { type: "note" } })).ok);
    assert.strictEqual(h.row("a", "Neon").count, 10);
    await h.run("fish_log", { tank: "a", type: "added", what: "Neon", count: 2, date: D(2) });
    assert.strictEqual(h.row("a", "Neon").count, 12);
    assert.ok((await h.run("fish_log_remove", { id: c.id })).ok);
    assert.strictEqual(h.row("a", "Neon").count, 12);
  }
  // K2: a Note saved by an older build with the Count's old undo data: deleting it still changes no row
  {
    const h = await mk([T("a", "A", [{ name: "Neon", count: 12, base: { rid: "r-a-neon", n: 12, ids: [] } }])]);
    h.st.lists.log.push({ uid: "old-note", summary: "old", status: "needs_action", description: J({ id: "app-1", tankId: "a", type: "note", what: "Neon", count: 6, date: D(3), ts: 1, rid: "r-a-neon", row: "Neon", fx: { tank: "a", row: "Neon", to: 6, from: 10 } }) });
    await h.st.saveList("log");
    assert.ok((await h.run("fish_log_remove", { id: "app-1" })).ok);
    assert.strictEqual(h.row("a", "Neon").count, 12);
  }

  // K5: Added → Note → Added (and → Count) puts the animals back
  for (const back of ["added", "count"]) {
    const h = await mk([T("a", "A")]);
    const a1 = await h.run("fish_log", { tank: "a", type: "added", what: "Otocinclus", count: 5, date: D(1), as_new: true });
    assert.ok((await h.run("fish_edit", { id: a1.id, changes: { type: "note" } })).ok);
    assert.ok(!h.row("a", "Otocinclus"), "the row its Added made goes");
    const r = await h.run("fish_edit", { id: a1.id, changes: { type: back } });
    assert.ok(r.ok, J(r));
    assert.strictEqual(h.row("a", "Otocinclus").count, 5, back);
    assert.strictEqual(replay(h, "a", "Otocinclus"), 5);
    assert.strictEqual(FishLogic.fishRecount(h.st.lists, {}, {}).ops.length, 0);
  }
  // a Note (never livestock) made a Loss with a count: it counts on the row its animal names
  {
    const h = await mk([T("a", "A")]);
    await h.run("fish_log", { tank: "a", type: "added", what: "Neon", count: 10, date: D(3), as_new: true });
    const n = await h.run("fish_log", { tank: "a", type: "note", what: "Neon", count: 2, note: "two died?", date: D(2) });
    assert.ok((await h.run("fish_edit", { id: n.id, changes: { type: "loss" } })).ok);
    assert.strictEqual(h.row("a", "Neon").count, 8);
  }

  // K3: an entry of a removed row, edited onto a new row of a near name, counts there
  {
    const h = await mk([T("p", "P", [{ name: "Neon", count: 9 }])]);
    const b = await h.run("fish_log", { tank: "p", type: "birth", what: "Neon", count: 10, date: D(3) });
    assert.strictEqual(h.row("p", "Neon").count, 19);
    assert.ok((await h.run("fish_tank_update", { tank: "p", changes: { livestock: [] } })).ok);
    await h.run("fish_log", { tank: "p", type: "added", what: "Neons", count: 8, date: D(2), as_new: true });
    assert.strictEqual(h.row("p", "Neons").count, 8);
    const r = await h.run("fish_edit", { id: b.id, changes: { what: "Neon Tetra" } });
    assert.ok(r.ok, J(r));
    const e = h.find((x) => x.id === b.id), row = h.row("p", "Neons");
    assert.strictEqual(e.rid, row.base.rid, "on the Neons row");
    assert.strictEqual(row.count, 18, "and counted there");
    assert.strictEqual(FishLogic.fishRecount(h.st.lists, {}, {}).ops.length, 0);
  }

  // (Z2 logic fuzz seed 36) an entry of a removed row made a Note and back into a Count stays on no row: no row is made
  // for it and it carries no row id
  {
    const h = await mk([T("q", "QT", [{ name: "Neon", count: 5 }])]);
    const c = await h.run("fish_log", { tank: "q", type: "count", what: "Neon", count: 4, date: D(3) });
    assert.ok((await h.run("fish_tank_update", { tank: "q", changes: { livestock: [] } })).ok);
    assert.ok((await h.run("fish_edit", { id: c.id, changes: { type: "note" } })).ok);
    const r = await h.run("fish_edit", { id: c.id, changes: { type: "count" } });
    assert.ok(r.ok, J(r));
    assert.ok(!(h.tank("q").livestock || []).length, J(h.tank("q").livestock));
    assert.ok(h.find((x) => x.id === c.id).rid == null);
    assert.strictEqual(FishLogic.fishRecount(h.st.lists, {}, {}).ops.length, 0);
  }

  // (Z2 logic fuzz seed 200) an entry of a removed row it had made, edited onto a new row of its name: the new row gets an id
  // of its own (not the removed row's), so a recount keeps it
  {
    const h = await mk([T("a", "A", [{ name: "Neon", count: 2 }])]);
    await h.run("fish_log", { tank: "a", type: "count", what: "Neon", count: 2, date: D(5) });
    assert.ok((await h.run("fish_tank_update", { tank: "a", changes: { livestock: [] } })).ok);
    const ad = await h.run("fish_log", { tank: "a", type: "added", what: "Neon", count: 11, date: D(4), as_new: true });
    const rid1 = h.row("a", "Neon").base.rid;
    assert.ok((await h.run("fish_tank_update", { tank: "a", changes: { livestock: [] } })).ok);
    // (a case variant like "neon" is saved as "Neon" now, test118: a near name instead)
    const r = await h.run("fish_edit", { id: ad.id, changes: { what: "Neons" } });
    assert.ok(r.ok, J(r));
    const row = h.row("a", "Neons");
    assert.ok(row && row.count === 11, J(h.tank("a").livestock));
    assert.notStrictEqual(row.base.rid, rid1);
    assert.ok(!(h.tank("a").gone || []).includes(row.base.rid));
    assert.strictEqual(FishLogic.fishRecount(h.st.lists, {}, {}).ops.length, 0, "the recount keeps it");
  }

  // K4: a Count that counted on no row is not claimed by a near-named row made later (Added or Move), so deleting that
  // row's only entry takes the row away and nothing is invented
  for (const how of ["added", "move"]) {
    const h = await mk([T("d", "D"), T("q", "Q", [{ name: "Guppy", count: 5 }])]);
    const bi = await h.run("fish_log", { tank: "d", type: "birth", what: "Guppies", count: 13, date: D(3), as_new: true });
    assert.ok((await h.run("fish_edit", { id: bi.id, changes: { type: "count" } })).ok);
    assert.ok(!(h.tank("d").livestock || []).length);
    let ids;
    if (how === "added") ids = [(await h.run("fish_log", { tank: "d", type: "added", what: "Guppy", count: 5, date: D(1), as_new: true })).id];
    else ids = (await h.run("fish_move", { from: "q", to: "d", what: "Guppy", count: 5, date: D(1) })).ids;
    assert.strictEqual(h.row("d", "Guppy").count, 5, how);
    assert.strictEqual(FishLogic.fishRecount(h.st.lists, {}, {}).ops.length, 0, "a recount gives the same: " + how);
    const r = await h.run("fish_log_remove", { id: ids[ids.length - 1], pair: true });
    assert.ok(r.ok, J(r));
    assert.ok(!h.row("d", "Guppy"), "D's Guppy row goes: " + how + " " + J(h.tank("d").livestock));
    assert.strictEqual(h.row("q", "Guppy").count, 5);
  }
  // K4 in Edit Tank: a row typed new there doesn't take an earlier Count on no row either
  {
    const h = await mk([T("d", "D")]);
    const bi = await h.run("fish_log", { tank: "d", type: "birth", what: "Guppies", count: 13, date: D(3), as_new: true });
    assert.ok((await h.run("fish_edit", { id: bi.id, changes: { type: "count" } })).ok);
    assert.ok((await h.run("fish_tank_update", { tank: "d", changes: { livestock: [{ name: "Guppy", count: 5, fresh: true }] } })).ok);
    const a = await h.run("fish_log", { tank: "d", type: "added", what: "Guppy", count: 1, date: D(1) });
    assert.strictEqual(h.row("d", "Guppy").count, 6);
    assert.ok((await h.run("fish_log_remove", { id: a.id })).ok);
    assert.strictEqual(h.row("d", "Guppy").count, 5);
  }

  // K1: a new tank whose name is another tank's id (a renamed "QT") gets its own starting livestock
  {
    const h = await mk([]);
    const add = FishLogic.fishTankUpdate({ tanks: [], log: [] }, { tank: "QT", add: true, changes: {} }, { now: 5 });
    assert.strictEqual(add.result.id, "qt", "fish_tank_update add gives the new id");
    const addTank = async (name, rows) => {
      (h.$("firsttank") || h.$("addtankbtn") || h.$("addtank")).click(); await tick();
      h.set("ed_name", name);
      for (const [n, c] of rows) {
        h.R.querySelector('[data-addrow="ls"]').click(); await tick();
        const r = [...h.R.querySelectorAll("#rows_ls .erow")].pop();
        r.querySelector(".r-name").value = n; r.querySelector(".r-name").dispatchEvent(new h.w.Event("input", { bubbles: true }));
        r.querySelector(".r-count").value = c; r.querySelector(".r-count").dispatchEvent(new h.w.Event("input", { bubbles: true }));
      }
      h.$("edsave").click(); await tick(300);
      return h.last();
    };
    assert.ok(/^✅ Added QT/.test(await addTank("QT", [["Guppy", "3"]])), h.last());
    assert.ok((await h.run("fish_tank_update", { tank: "qt", changes: { name: "Old QT" } })).ok);
    h.card._render(); await tick();
    assert.ok(/^✅ Added QT · 2 Added Entries/.test(await addTank("QT", [["Neon", "5"], ["Amano", "10"]])), h.last());
    const nw = h.tank("qt-2"), old = h.tank("qt");
    assert.strictEqual(nw.name, "QT");
    assert.deepStrictEqual((nw.livestock || []).map((x) => `${x.name} ${x.count}`), ["Neon 5", "Amano 10"]);
    assert.deepStrictEqual((old.livestock || []).map((x) => `${x.name} ${x.count}`), ["Guppy 3"]);
    assert.ok(h.logs().filter((e) => e.type === "added" && e.tankId === "qt-2").length === 2);
  }

  // K6: deleting or undoing a Move is one save: both halves or neither
  {
    const h = await mk([T("a", "A", [{ name: "Neon", count: 10 }]), T("b", "B")]);
    const mv = await h.run("fish_move", { from: "a", to: "b", what: "Neon", count: 4, date: D(1) });
    assert.ok(mv.ok);
    // the logic: one call, both halves, both tanks put back
    const r = FishLogic.fishLogRemove(h.st.lists, { id: mv.ids[0], pair: true }, {});
    assert.ok(r.result.ok && r.result.partner === mv.ids[1], J(r.result));
    assert.strictEqual(r.ops.filter((o) => o.op === "remove").length, 2);
    assert.strictEqual(r.ops.filter((o) => o.list === "deleted").length, 2);
    // without pair: one entry (Home Assistant's script, older callers)
    assert.strictEqual(FishLogic.fishLogRemove(h.st.lists, { id: mv.ids[0] }, {}).ops.filter((o) => o.op === "remove").length, 1);
    // the card's Undo: one save, the toast doesn't say anything is missing
    h.calls.length = 0; h.toasts.length = 0;
    assert.strictEqual(await h.card._undo("todo.fish_log", mv.ids), true, h.last());
    await tick(60);
    assert.strictEqual(h.calls.filter((c) => c.service === "fish_log_remove").length, 1);
    assert.ok(/^↩️ Undone/.test(h.last()) && !/Not Found/.test(h.last()), h.last());
    assert.strictEqual(h.logs().length, 0);
    assert.strictEqual(h.row("a", "Neon").count, 10);
    assert.ok(!h.row("b", "Neon"));
    // an Undo whose one save fails: nothing is undone
    const mv2 = await h.run("fish_move", { from: "a", to: "b", what: "Neon", count: 3, date: D(1) });
    h.failScript = (svc) => svc === "fish_log_remove";
    assert.strictEqual(await h.card._undo("todo.fish_log", mv2.ids), false);
    assert.ok(/^⚠️ Couldn't undo/i.test(h.last()), h.last());
    assert.strictEqual(h.logs().length, 2, "both halves kept");
    assert.strictEqual(h.row("a", "Neon").count, 7); assert.strictEqual(h.row("b", "Neon").count, 3);
  }

  console.log("test93 ok");
})().catch((e) => { console.error(e); process.exit(1); });
