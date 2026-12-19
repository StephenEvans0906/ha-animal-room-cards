// Plants fixes from Duet N1 (docs/batch1-fixes.md): per-plant `upd` and a sync that keeps the newer version of each plant;
// the same plant added on two devices merged into one (and Edit Tank merging duplicates it didn't make); a rename keeps
// older trims in the history (`names`); Edit Entry on a Trim re-links its plants; a Start Empty list survives a sync;
// the Plants note reader (sp. / months / list numbers / unclosed "(" / "Background plants:" / bullets and emoji, a date
// in "added Oct 31" → `added`); commas refused in plant names. Two devices sync through the real app/www/sync.js.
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
const logE = (id, d) => ({ uid: `u-${id}`, summary: `Trim · ${d.what || ""}`, status: "needs_action", description: J({ id, tankId: "a", updated: 1, v: 1, ...d }) });

async function makeStore(lists = {}) {
  const st = await new Store(memoryBackend({})).load();
  for (const n of ["tanks", "log", "supplies", "deleted"]) { st.lists[n] = (lists[n] || []).map((x) => ({ ...x })); await st.saveList(n); }
  return st;
}
async function boot(lists) {
  const st = lists instanceof Store ? lists : await makeStore(lists);
  const dom = new JSDOM("<!doctype html><body></body>", { runScripts: "outside-only", url: "https://localhost/" });
  const w = dom.window; w.Element.prototype.scrollIntoView = () => {}; w.scrollTo = () => {};
  w.ARC_DEVICE_DATES = true;
  w.eval(read("cards/shared.js"));
  // the card is one closure: its plant helpers are handed out for the pure checks below
  const src = read("cards/animal-room-cards.js"), end = src.lastIndexOf("})();");
  w.eval(`${src.slice(0, end)}window.__pl = { parsePlantNote, plNoteDate, mergePlants };\n${src.slice(end)}`);
  w.customElements.define("ha-card", class extends w.HTMLElement {});
  const local = LocalHass.createLocalHass(st, FishLogic);
  const h = { w, st, local, toasts: [] };
  w.document.addEventListener("hass-notification", (e) => h.toasts.push(e.detail));
  const card = w.document.createElement("fish-room-card");
  card.setConfig({ type: "custom:fish-room-card", ask: false });
  w.document.body.appendChild(card); card.hass = local.hass;
  await tick(60);
  const R = card.shadowRoot;
  Object.assign(h, {
    card, R, $: (id) => R.getElementById(id), q: (sel) => R.querySelector(sel), qa: (sel) => [...R.querySelectorAll(sel)],
    last: () => (h.toasts.length ? h.toasts[h.toasts.length - 1].message : ""),
    tank: (id = "a") => P(st.lists.tanks.find((x) => P(x.description).id === id).description),
    set: (id, v) => { const el = R.getElementById(id); assert.ok(el, `#${id} is there`); el.value = v; el.dispatchEvent(new w.Event("input", { bubbles: true })); },
    open: async (name) => { const b = [...R.querySelectorAll("[data-open]")].find((b) => b.textContent.includes(name)); assert.ok(b, `tank ${name}`); b.click(); await tick(); },
    click: async (el, ms) => { assert.ok(el, "button is there"); el.click(); await tick(ms); },
    close: async () => { const x = R.getElementById("close"); if (x) { x.click(); await tick(); } },
    save: async () => { R.getElementById("edsave").click(); await tick(120); },
    plOpen: async (name) => { const b = h.qa("[data-plopen]").find((b) => b.querySelector(".pln").textContent === name); assert.ok(b, `plant row ${name}`); b.click(); await tick(); },
    plAdd: async (name, cells = []) => { await h.click(h.$("pl_add")); h.set("pl_name", name); for (const c of cells) await h.click(h.q(`[data-plcell="${c}"]`)); await h.click(h.$("pl_done")); },
    hist: async (name) => { await h.click(h.qa("[data-plhist]").find((b) => b.textContent === name)); return h.q(".plhist").textContent.replace(/\s+/g, " "); },
  });
  return h;
}
// Home Assistant whose lists are the Store `ds` (the dashboard card is booted on it)
function fakeHA(ds) {
  const byEid = Object.fromEntries(Object.entries(Sync.ENTITY).map(([n, eid]) => [eid, n]));
  let n = 0;
  return {
    ha_version: "2026.12.1",
    async call(m) {
      if (m.type === "auth/current_user") return { name: "Tester" };
      if (m.type === "todo/item/list") return { items: P(J(ds.lists[byEid[m.entity_id]])) };
      if (m.type === "call_service" && m.domain === "todo") {
        const name = byEid[m.target.entity_id], L = ds.lists[name].map((x) => ({ ...x })), d = m.service_data;
        const find = (ref) => { const i = L.findIndex((x) => x.uid === ref || x.summary === ref); if (i < 0) throw new Error("Unable to find to-do list item"); return i; };
        if (m.service === "add_item") L.push({ uid: `ha-${++n}`, summary: d.item, status: "needs_action", description: d.description });
        else if (m.service === "update_item") { const i = find(d.item); L[i] = { ...L[i], ...(d.rename != null ? { summary: d.rename } : {}), ...(d.description != null ? { description: d.description } : {}), ...(d.status ? { status: d.status } : {}) }; }
        else if (m.service === "remove_item") for (const r of d.item) L.splice(find(r), 1);
        ds.lists[name] = L; await ds.saveList(name);
        return null;
      }
      throw new Error(`Unknown command ${m.type}`);
    },
    close() {},
  };
}
async function sync(phone, ha) {
  const conn = fakeHA(ha);
  let r = await Sync.runSync({ conn, store: phone, review: true });
  if (r.status === "review") r = await Sync.runSync({ conn, store: phone, review: false, approved: r.sig });
  assert.strictEqual(r.status, "done", J(r.status));
  return r;
}
// a phone (Store P) and a dashboard (Store D = Home Assistant) sharing tank A after a first sync
async function devices(tankRec, log = []) {
  const P0 = await makeStore({ tanks: [tankRec], log }), D0 = await makeStore({});
  await sync(P0, D0);
  return { P0, D0, hp: await boot(P0), hd: await boot(D0) };
}
async function editTank(h, fn) { await h.open("A"); await h.click(h.$("editbtn")); await fn(); await h.save(); const t = h.last(); await h.close(); return t; }
async function both(dv) {
  await sync(dv.P0, dv.D0); dv.hp.local.notify(); dv.hd.local.notify(); await tick();
  const before = J(dv.hp.tank().plants2);
  await sync(dv.P0, dv.D0); dv.hp.local.notify(); dv.hd.local.notify(); await tick();
  const tp = dv.hp.tank(), td = P(dv.D0.lists.tanks.find((x) => P(x.description).id === "a").description);
  assert.strictEqual(J(tp.plants2), J(td.plants2), "both sides hold the same plants");
  assert.strictEqual(J(tp.plants2), before, "a second sync changes nothing");
  const act = (tp.plants2 || []).filter((p) => !p.gone).map((p) => p.name.toLowerCase());
  assert.strictEqual(new Set(act).size, act.length, `no active name twice: ${J(act)}`);
  return tp;
}
const base = (pl, extra = {}) => rec("A", { id: "a", name: "A", group: "Fish", ...(pl ? { plants2: pl } : {}), ...extra });
const PL = () => [{ id: "p1", name: "Rotala", cells: ["bl"], tags: [] }, { id: "p2", name: "Ludwigia", cells: ["ml"], tags: [] }, { id: "p3", name: "Java fern", cells: [], tags: ["wood"], gone: "2026-12-01" }];

(async () => {
  // ---- D1: the same plant added on both devices before a sync is one plant after it, and Edit Tank still saves ----
  {
    const dv = await devices(base(PL()));
    for (const h of [dv.hp, dv.hd]) assert.ok(/✅/.test(await editTank(h, () => h.plAdd("Moss", ["fc"]))), "Moss added");
    const tp = await both(dv);
    const moss = tp.plants2.filter((p) => p.name === "Moss");
    assert.strictEqual(moss.length, 1, J(tp.plants2));
    assert.ok(Array.isArray(moss[0].ids) && moss[0].ids.length === 1, "the other copy's id is kept on it");
    for (const h of [dv.hp, dv.hd]) assert.ok(/✅/.test(await editTank(h, () => h.set("ed_notes", "x"))), `Edit Tank saves after the sync: ${h.last()}`);
  }
  // ---- D1 (S3): both devices read the old Plants note before a sync; a trim logged on the copy that is merged away ----
  {
    const dv = await devices(base(null, { plants: "Back: Rotala, Ludwigia. Front: Monte Carlo" }));
    for (const h of [dv.hp, dv.hd]) await editTank(h, () => h.click(h.$("pl_use")));
    await dv.hp.open("A"); await dv.hp.click(dv.hp.q("[data-trimform]"));
    dv.hp.qa("[data-trimpl]").find((b) => b.textContent === "Rotala").click(); dv.hp.$("logbtn").click(); await tick(120); await dv.hp.close();
    const tp = await both(dv);
    assert.deepStrictEqual(tp.plants2.map((p) => p.name), ["Rotala", "Ludwigia", "Monte Carlo"], J(tp.plants2));
    for (const h of [dv.hp, dv.hd]) {
      await h.open("A"); const t = await h.hist("Rotala"); assert.ok(/Trims1 · Last/.test(t), `the trim counts for the merged plant: ${t}`); await h.close();
      assert.ok(/✅/.test(await editTank(h, () => h.set("ed_notes", "x"))), h.last());
    }
  }
  // ---- per plant, the newer change wins, whichever tank record won ----
  {
    // phone removes Ludwigia, renames Rotala and restores Java fern; the dashboard later changes only Water Change Every
    const dv = await devices(base(PL()));
    await editTank(dv.hp, async () => {
      await dv.hp.plOpen("Ludwigia"); await dv.hp.click(dv.hp.$("pl_rm"));
      await dv.hp.plOpen("Rotala"); dv.hp.set("pl_name", "Rotala Blood Red"); await dv.hp.click(dv.hp.$("pl_done"));
    });
    const pt = dv.hp.tank().plants2;
    assert.ok(pt.every((p) => p.id === "p3" || p.upd > 0), "changed plants are stamped (upd)");
    assert.strictEqual(pt.find((p) => p.id === "p3").upd, undefined, "an untouched plant isn't stamped");
    assert.deepStrictEqual(pt.find((p) => p.id === "p1").names, ["Rotala"], "the old name is kept");
    await dv.hp.open("A"); await dv.hp.click(dv.hp.qa("[data-plrestore]").find((b) => b.closest(".kv").textContent.includes("Java fern")), 120); await dv.hp.close();
    await tick(5);
    await editTank(dv.hd, () => dv.hd.set("ed_wcDays", "5"));
    const tp = await both(dv);
    assert.strictEqual(tp.wcDays, 5, "the dashboard's tank record won");
    const by = Object.fromEntries(tp.plants2.map((p) => [p.id, p]));
    assert.ok(by.p2.gone, "Ludwigia stays removed");
    assert.strictEqual(by.p1.name, "Rotala Blood Red", "the rename stays");
    assert.ok(!by.p3.gone, "the restore stays");
  }
  {
    // the dashboard removes Rotala after the phone edited its cells: the removal (newer) wins although the phone's record won
    const dv = await devices(base(PL()));
    await editTank(dv.hp, async () => { await dv.hp.plOpen("Rotala"); await dv.hp.click(dv.hp.q('[data-plcell="br"]')); await dv.hp.click(dv.hp.$("pl_done")); });
    await tick(5);
    await editTank(dv.hd, async () => { await dv.hd.plOpen("Rotala"); await dv.hd.click(dv.hd.$("pl_rm")); });
    await tick(5);
    await editTank(dv.hp, () => dv.hp.set("ed_wcDays", "6"));
    const tp = await both(dv);
    assert.strictEqual(tp.wcDays, 6, "the phone's tank record won");
    assert.ok(tp.plants2.find((p) => p.id === "p1").gone, "the newer removal wins");
  }
  // ---- P1: an empty list made on purpose (Start Empty) survives a sync the other side's record wins ----
  {
    const dv = await devices(base(null, { plants: "Back: Rotala, Ludwigia" }));
    await editTank(dv.hp, () => dv.hp.click(dv.hp.$("pl_skip")));
    // (the other side's change is made by the script: Save in Edit Tank there would now keep the reviewed list)
    await tick(5); await FishLogic.runScript(dv.D0, "fish_tank_update", { tank: "a", changes: { wcDays: 5 } }, { now: Date.now() });
    dv.hd.local.notify(); await tick();
    const tp = await both(dv);
    assert.deepStrictEqual(tp.plants2, [], J(tp.plants2));
  }
  // ---- the sync's merge rule (pure): older id kept, cells / tags / notes / names / ids joined ----
  {
    const m = Sync.mergePlants([{ id: "b", name: "rotala ", cells: ["bl"], tags: ["wood"], note: "red", upd: 5 }, { id: "a", name: "Rotala", cells: ["br"], tags: [], note: "club", upd: 3 }, { id: "c", name: "Rotala", gone: "2026-12-01" }]);
    assert.strictEqual(J(m.list), J([{ id: "a", name: "Rotala", cells: ["br", "bl"], tags: ["wood"], note: "club; red", upd: 5, names: ["rotala "], ids: ["b"] }, { id: "c", name: "Rotala", gone: "2026-12-01" }]), J(m.list));
  }
  // ---- Edit Tank merges duplicates it didn't make (from a sync), and still refuses one made here ----
  {
    const h = await boot({ tanks: [base([{ id: "p1", name: "Rotala", cells: ["bl"], tags: [] }, { id: "p2", name: "rotala", cells: ["mc"], tags: [] }, { id: "p3", name: "Moss", cells: [], tags: [] }])] });
    await h.open("A"); await h.click(h.$("editbtn"));
    await h.plAdd("moss");
    await h.save();
    assert.ok(/Moss Is In The Plant List Twice: Give Each A Different Name/i.test(h.last()), h.last());
    await h.plOpen("moss"); await h.click(h.$("pl_rm"));
    await h.save();
    assert.ok(/✅ Saved A · Merged 2 Rotala Rows/.test(h.last()), h.last());
    const pl = h.tank().plants2;
    assert.deepStrictEqual(pl.map((p) => [p.id, p.name, p.cells]), [["p1", "Rotala", ["bl", "mc"]], ["p3", "Moss", []]]);
  }
  // ---- P3: a comma in a plant name is refused ----
  {
    const h = await boot({ tanks: [base(PL())] });
    await h.open("A"); await h.click(h.$("editbtn"));
    await h.plAdd("Ludwigia, Super Red"); await h.save();
    assert.ok(/⚠️ Plant Names Can't Have Commas/.test(h.last()), h.last());
    assert.strictEqual(h.tank().plants2.length, 3, "nothing saved");
  }
  // ---- B1: a rename keeps trims logged by name before the plant list; C2: Edit Entry re-links a Trim's plants ----
  {
    const h = await boot({
      tanks: [base(null, { plants: "Back: Ludwigia, Rotala" })],
      log: [logE("old1", { type: "trim", what: "Ludwigia", date: "2026-11-01", sortKey: 1 }), logE("old2", { type: "trim", what: "Ludwigia, Rotala", date: "2026-11-20", sortKey: 2 })],
    });
    await h.open("A"); await h.click(h.$("editbtn")); await h.click(h.$("pl_use")); await h.save();
    await h.open("A"); assert.ok(/Trims2 · Last/.test(await h.hist("Ludwigia")));
    await h.click(h.$("editbtn")); await h.plOpen("Ludwigia"); h.set("pl_name", "Ludwigia Super Red"); await h.click(h.$("pl_done")); await h.save();
    await h.open("A"); assert.ok(/Trims2 · Last/.test(await h.hist("Ludwigia Super Red")), "the older trims stay after a rename");
    await h.click(h.$("editbtn")); await h.plOpen("Ludwigia Super Red"); h.set("pl_name", "Ludwigia 'Mini'"); await h.click(h.$("pl_done")); await h.save();
    assert.deepStrictEqual(h.tank().plants2[0].names, ["Ludwigia", "Ludwigia Super Red"]);
    await h.open("A"); assert.ok(/Trims2 · Last/.test(await h.hist("Ludwigia 'Mini'")), "and after a second rename");
    // log a Trim of both, then change its What to Rotala only
    await h.click(h.q("[data-trimform]")); for (const b of h.qa("[data-trimpl]")) b.click(); h.$("logbtn").click(); await tick(120);
    const lg = () => h.st.lists.log.map((x) => P(x.description)).filter((x) => x.type === "trim").pop();
    const ids = h.tank().plants2.map((p) => p.id);
    assert.deepStrictEqual(lg().plantIds, ids);
    await h.click(h.q("[data-editlog]")); h.$("le_what").value = "Rotala"; await h.click(h.$("lesave"), 150);
    assert.ok(/✅ Saved/.test(h.last()), h.last());
    assert.deepStrictEqual(lg().plantIds, [ids[1]], "the Trim now counts only for Rotala");
    await h.open("A"); assert.ok(/Trims2 · Last/.test(await h.hist("Ludwigia 'Mini'")), "Ludwigia's history no longer lists it");
    // a What naming no plant: no plantIds; naming a removed plant links it
    await h.click(h.q("[data-editlog]")); h.$("le_what").value = "Hornwort"; await h.click(h.$("lesave"), 150);
    assert.strictEqual(lg().plantIds, undefined);
  }
  // ---- the Plants note reader ----
  {
    const h = await boot({});
    // (plain arrays: the card's live in the page's own realm)
    const parsePlantNote = (x) => P(J(h.w.__pl.parsePlantNote(x))), plNoteDate = h.w.__pl.plNoteDate;
    const rd = (s) => parsePlantNote(s).map((p) => `${p.name}${p.cells.length ? `[${p.cells.join("")}]` : ""}${p.note ? `(${p.note})` : ""}`);
    assert.deepStrictEqual(rd("Ludwigia sp. 'Red', Hygrophila sp. 'Araguaia', Bucephalandra sp. Kedagang"), ["Ludwigia sp. 'Red'", "Hygrophila sp. 'Araguaia'", "Bucephalandra sp. Kedagang"]);
    assert.deepStrictEqual(rd("Monte Carlo bought Oct. 31"), ["Monte Carlo(bought Oct. 31)"]);
    assert.deepStrictEqual(rd("1. Rotala 2. Ludwigia 3. Java fern"), ["Rotala", "Ludwigia", "Java fern"]);
    assert.deepStrictEqual(rd("Back: 1) Rotala 2) Ludwigia"), ["Rotala[blbcbr]", "Ludwigia[blbcbr]"]);
    assert.deepStrictEqual(rd("Back: Rotala (red, Ludwigia, Monte Carlo, Java fern"), ["Rotala[blbcbr](red)", "Ludwigia[blbcbr]", "Monte Carlo[blbcbr]", "Java fern[blbcbr]"]);
    assert.deepStrictEqual(rd("Back: Rotala (red, from club), Ludwigia"), ["Rotala[blbcbr](red, from club)", "Ludwigia[blbcbr]"]);
    assert.deepStrictEqual(rd("Background plants: Vallisneria, Rotala. Back wall: Java moss. Front left: Monte Carlo"), ["Vallisneria[blbcbr]", "Rotala[blbcbr]", "Java moss[blbcbr]", "Monte Carlo[fl]"]);
    assert.deepStrictEqual(rd("🌿 Back: Rotala; 🍀 Front: Monte Carlo 🌱"), ["Rotala[blbcbr]", "Monte Carlo[flfcfr]"]);
    assert.deepStrictEqual(rd("• Rotala\n* Ludwigia\n- Java fern"), ["Rotala", "Ludwigia", "Java fern"]);
    assert.deepStrictEqual(rd("Rotala added Oct 31. Ludwigia"), ["Rotala(added Oct 31)", "Ludwigia"], "a number before a period isn't a list number");
    assert.deepStrictEqual(rd("Mid: Crypts wendtii; Java fern on the trunk"), ["Crypts wendtii[mlmcmr]", "Java fern[mlmcmr]"]);
    // a date in the remark also sets `added` (the last such day on or before today)
    const today = h.w.ARC.todayStr(), y = +today.slice(0, 4);
    const last = (md) => (`${y}-${md}` <= today ? `${y}-${md}` : `${y - 1}-${md}`);
    const sp = parsePlantNote("Back: Ludwigia repens (added Oct 31), Rotala planted 31.10.2025, Moss bought 10/31, Fern (added 2025-02-03), Pothos added someday");
    assert.deepStrictEqual(sp.map((p) => p.added || null), [last("10-31"), "2025-10-31", last("10-31"), "2025-02-03", null]);
    assert.strictEqual(sp[0].note, "added Oct 31", "the remark stays as typed");
    assert.strictEqual(plNoteDate("Feb 30"), null);
    assert.strictEqual(plNoteDate(`${y + 1}-01-01`), null, "no date in the future");
  }
  // ---- P4: a grid tap on a long list changes only that button (no whole redraw) ----
  {
    const many = Array.from({ length: 600 }, (_, i) => ({ id: `p${i}`, name: `Plant ${i}`, cells: [], tags: [] }));
    const h = await boot({ tanks: [base(many)] });
    await h.open("A"); await h.click(h.$("editbtn"));
    await h.plOpen("Plant 5");
    const row0 = h.q('[data-plopen="p0"]');
    await h.click(h.q('[data-plcell="mc"]'));
    assert.strictEqual(h.q('[data-plopen="p0"]'), row0, "other rows aren't redrawn");
    assert.ok(h.q('[data-plcell="mc"]').classList.contains("on"));
    await h.click(h.$("pl_done"));
    assert.strictEqual(h.q('[data-plopen="p0"]'), row0, "Done redraws only that row");
    assert.ok(h.q('[data-plopen="p5"] .plmini i.on'), "the closed row shows its new cell");
    await h.save();
    assert.deepStrictEqual(h.tank().plants2[5].cells, ["mc"], h.last());
  }
  console.log("test87 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
