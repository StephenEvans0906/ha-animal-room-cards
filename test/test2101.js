// Corkbark Your Own Care Items in the app: Edit Animal → Care Schedule has an "Add Your Own" row (name + every N days);
// a saved item shows on the animal's page and on Today with Done (toast), is in the Log sheet's Care pick, goes on the
// Pet Sitter Sheet by its name, and rides through a backup round trip. A name without days (or days without a name)
// is an error; a repeated name too; clearing the name removes it. A second empty row appears once one is saved.
const assert = require("assert");
const { boot, sleep } = require("./reptile-app-rig.js");
const S = require("../apps/reptile/www/rstore.js");
const RS = require("../apps/reptile/www/rsitter.js");
const eq = (a, b, m) => assert.strictEqual(JSON.stringify(a), JSON.stringify(b), m); // the app's arrays come from jsdom's realm
(async () => {
  const T = await boot({});
  const { $, $$, click, fill, toast, R } = T;
  await T.addAnimal("Shelly", { a_species: "Russian Tortoise" });
  const id = R.model.animals[0].id;
  const edit = async () => { await click('[data-act="tab"][data-t="animals"]'); await click(`[data-act="animal"][data-id="${id}"]`); await click(`[data-act="editanimal"][data-id="${id}"]`); };
  await edit();
  assert.ok($("#a_own_n0") && $("#a_own_e0") && !$("#a_own_n1"), "one empty row");
  assert.ok(/Add Your Own/.test($("#a_own_n0").closest("label").textContent));
  assert.strictEqual($("#a_own_n0").getAttribute("placeholder"), "Outdoor Time");
  // errors: a name without days, days without a name, the name of a fixed one
  fill("a_own_n0", "outdoor time"); await click('[data-act="save"]');
  assert.strictEqual($("#sherr").textContent, "⚠️ Outdoor Time: Enter Every How Many Days");
  fill("a_own_n0", ""); fill("a_own_e0", "3"); await click('[data-act="save"]');
  assert.strictEqual($("#sherr").textContent, "⚠️ Your Own Item: Give It A Name (Or Clear Every)");
  fill("a_own_n0", "Misting"); await click('[data-act="save"]');
  assert.strictEqual($("#sherr").textContent, "⚠️ Misting Is Already In The List");
  fill("a_own_n0", "outdoor time"); await click('[data-act="save"]');
  assert.ok(/^✅/.test(toast()), toast());
  const rec = JSON.parse(R.db.lists.animals[0].description);
  assert.deepStrictEqual(rec.careOwn, [{ k: "own_outdoor_time", name: "Outdoor Time", every: 3 }]);
  assert.strictEqual(rec.care.own_outdoor_time, 3); assert.strictEqual(rec.careSet.own_outdoor_time, "2026-12-24");
  // the page: its own row in Care Schedule
  assert.ok(/Outdoor Time/.test($("main").textContent));
  // Today: not due until 3 days on; then a row with Done
  T.setNow(Date.parse("2026-12-27T15:00:00")); R.refresh(); R.render();
  await click('[data-act="tab"][data-t="today"]');
  const done = $('[data-act="caredone"][data-care="own_outdoor_time"]'); assert.ok(done, "Today row");
  assert.ok(/Outdoor Time Due Today/.test(done.closest(".trow").textContent));
  await click(done); assert.strictEqual(toast(), "✅ Logged: Shelly Outdoor Time Done");
  assert.ok(!$('[data-act="caredone"][data-care="own_outdoor_time"]'));
  const e = R.model.logs[R.model.logs.length - 1].d; assert.strictEqual(e.care, "own_outdoor_time"); assert.strictEqual(e.what, "Outdoor Time");
  // the Log sheet's Care pick offers it
  await click('[data-act="tab"][data-t="animals"]'); await click(`[data-act="animal"][data-id="${id}"]`);
  await click(`[data-act="log"][data-id="${id}"]`);
  if (!$("#f_care")) await click('[data-act="pickk"][data-v="care"]');
  assert.ok([...$("#f_care").options].some((o) => o.value === "own_outdoor_time" && o.textContent === "Outdoor Time"));
  await click('[data-act="close"]');
  // a second empty row now
  await edit(); assert.ok($("#a_own_n1") && !$("#a_own_n2")); assert.ok(/Your Own Item/.test($("#a_own_n0").closest("label").textContent));
  fill("a_own_n1", "Nail Check"); fill("a_own_e1", "30"); await click('[data-act="save"]');
  eq(R.model.byId[id].careOwn.map((o) => o.name), ["Outdoor Time", "Nail Check"]);
  // the Pet Sitter Sheet: by its own name
  const tasks = RS.tasksOf(R.model.byId[id], { from: "2026-12-27" });
  assert.ok(tasks.some((t) => t.label === "Outdoor Time" && t.every === 3 && t.how === ""), JSON.stringify(tasks));
  // backup round trip keeps them
  const text = await R.db.exportBackup(new Date("2026-12-27T16:00:00Z"));
  assert.ok(S.readBackup(text).ok);
  const T2 = await boot({}, Date.parse("2026-12-27T15:00:00"));
  T2.R.importText(text); await sleep(20); await T2.click('#sheethost [data-act="save"]'); await sleep(30);
  assert.ok(/^✅ Restored 1 Animal/.test(T2.toast()), T2.toast());
  eq(T2.R.model.byId[id].careOwn, R.model.byId[id].careOwn);
  // clearing a name removes that item (and its days)
  await edit(); fill("a_own_n0", ""); fill("a_own_e0", ""); await click('[data-act="save"]');
  const rec2 = JSON.parse(R.db.lists.animals[0].description);
  assert.deepStrictEqual(rec2.careOwn.map((o) => o.k), ["own_nail_check"]); assert.ok(!("own_outdoor_time" in rec2.care));
  // the Undo on the toast puts it back
  await click("#toastact"); await sleep(30);
  eq(R.model.byId[id].careOwn.map((o) => o.name), ["Outdoor Time", "Nail Check"]);
  console.log("test2101 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
