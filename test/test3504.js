// test3504 (R10 finding 4, data loss): renaming in a chain in one save (row 1 Thermostat → Thermostat 2, row 3 Cork Hide →
// Thermostat) keeps every row's own piece: row 1 is the Thermostat renamed in place (kind, Every, Last, note, brand, id),
// row 3 is the Cork Hide renamed (its own Every 0 and Last Nov 1), no row is copied and no id is doubled. A plain swap still
// swaps whole rows. Corkbark, the Reptiles card (default scripts and use_logic) and reptile_update alike.
const assert = require("assert");
const { boot } = require("./reptile-app-rig.js");
const CR = require("./reptile-rig.js");
const L = require("../app/www/reptilelogic.js");
const J = JSON.stringify;
const base = () => [
  { name: "Thermostat", kind: "heat", every: 180, last: "2026-06-01", note: "Herpstat", brand: "Spyder", id: "g1" },
  { name: "UVB Tube", kind: "uvb", every: 182, last: "06/15/2026", note: "T5 12%" },
  { name: "Cork Hide", every: 0, last: "2026-11-01", note: "x".repeat(600) },
];
const chain = () => { const b = base(); return [{ ...b[0], name: "Thermostat 2" }, b[1], { ...b[2], name: "Thermostat" }]; };
const swap = () => { const b = base(); return [b[1], b[0], b[2]]; };
const item = (summary, d, uid) => ({ uid, summary, status: "needs_action", description: J(d) });
const store = (animals) => ({ "reptileroom/animals.json": J(animals), "reptileroom/log.json": "[]", "reptileroom/freezer.json": "[]", "reptileroom/supplies.json": "[]", "reptileroom/deleted.json": "[]", "reptileroom/settings.json": J({ pro: true }) });
const act = async (T, a, data = {}, ms = 80) => { const b = T.w.document.createElement("button"); b.type = "button"; b.dataset.act = a; Object.entries(data).forEach(([k, v]) => { b.dataset[k] = v; }); T.w.document.getElementById("app").appendChild(b); b.click(); b.remove(); await T.sleep(ms); };
const rex = () => ({ id: "rex", name: "Rex", species: "Ball Python", sex: "Male", feedDays: 7, acquired: "2025-01-01", added: "2025-01-01", updated: 1, v: 1, gear: base() });
(async () => {
  // reptile_update: the chain saves (Cork Hide's stored 600-character note, compared with its own place, isn't re-checked)
  {
    const lists = { "todo.reptiles": [{ uid: "a1", summary: "Rex", description: J(rex()) }], "todo.reptile_log": [] };
    const p = L.update(lists, { animal: "Rex", changes: { gear: chain() } }, Date.parse("2026-12-21T19:00:00Z"));
    assert.ok(p.result.ok, J(p.result)); assert.strictEqual(J(JSON.parse(p.updates[0].description).gear), J(chain()));
  }
  // Corkbark
  for (const [label, edits, want] of [["chain", { a_gear0: "Thermostat 2", a_gear2: "Thermostat" }, chain()], ["swap", { a_gear0: "UVB Tube", a_gear1: "Thermostat" }, swap()]]) {
    const T = await boot(store([item("Rex", rex(), "u-rex")]));
    await act(T, "editanimal", { id: "rex" }, 100);
    for (const [id, v] of Object.entries(edits)) T.fill(id, v);
    await T.click('#sheethost [data-act="save"]'); await T.sleep(150);
    assert.ok(/✅ Saved Rex/.test(T.toast()), `Corkbark ${label}: ${T.toast()}`);
    assert.strictEqual(J(JSON.parse(T.R.db.lists.animals[0].description).gear), J(want), `Corkbark ${label}`);
  }
  // the Reptiles card
  for (const config of [{}, { use_logic: true }]) {
    for (const [label, edits, want] of [["chain", { ed_gname_0: "Thermostat 2", ed_gname_2: "Thermostat" }, chain()], ["swap", { ed_gname_0: "UVB Tube", ed_gname_1: "Thermostat" }, swap()]]) {
      const h = CR.make({ "todo.reptiles": [{ uid: "a1", summary: "Rex", description: { ...rex(), gear: base() } }], "todo.reptile_log": [] }, { config }); await h.ready();
      await h.click("[data-open='a1']"); await h.click("#editbtn");
      for (const [id, v] of Object.entries(edits)) h.set(id, v);
      await h.click("#edsave", 40);
      assert.ok(/✅/.test(h.last()), `card ${J(config)} ${label}: ${h.last()}`);
      assert.strictEqual(J(h.animal("Rex").gear), J(want), `card ${J(config)} ${label}: ${J(h.animal("Rex").gear)}`);
    }
  }
  console.log("test3504 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
