// Onboarding (test304): empty states. Each says so in one friendly line with the one button that fixes it: no livestock
// (➕ Add Livestock opens Log Something on Added), no water tests (📊 Log A Test), no plants (🌱 Add Plants opens Edit Tank
// at Plants), no equipment (🧽 Add Equipment opens Edit Tank at the gear rows), no supplies (➕ Add A Supply), no money
// (🧾 Log A Purchase), a search with no results (✕ Clear Search). Archived tanks show the line without a button.
const assert = require("assert");
const { boot, tick, titleCaseBad } = require("./onb-boot");
(async () => {
  const e = await boot({});
  assert.ok((await e.send("fish_tank_update", { add: true, tank: "Bare", changes: { group: "Fish", wcDays: 7 } })).ok); await tick(80);
  const c = e.card(), q = (sel) => e.root().querySelector(sel);
  // supplies (main page)
  const sup = q('[data-onbfix="supply"]');
  assert.ok(sup && /Add A Supply/.test(sup.textContent) && /No Supplies Tracked Yet/.test(sup.closest(".onbempty").textContent));
  sup.click(); await tick();
  assert.strictEqual(c._state.modal, "supply", "opens Add Supply"); c._state.modal = null; await e.render();
  // the tank popup: livestock, plants, equipment, tests
  q("[data-open]").click(); await tick();
  const ov = () => e.R("ov");
  for (const [sel, line, btn] of [['[data-onbfix="added"]', "No Livestock Yet", "Add Livestock"], ['[data-onbfix="plants"]', "No Plants Listed", "Add Plants"], ['[data-onbfix="gear"]', "No Equipment Yet", "Add Equipment"], ['.onbempty [data-test]', "No Water Tests Yet", "Log A Test"]]) {
    const b = ov().querySelector(sel);
    assert.ok(b, `button ${sel}`); assert.ok(b.textContent.includes(btn), b.textContent);
    assert.ok(b.closest(".onbempty").textContent.includes(line), b.closest(".onbempty").textContent);
  }
  assert.ok(!/Not Tested Yet/.test(ov().textContent), "one line, not every value listed");
  assert.deepStrictEqual(titleCaseBad(ov()), [], "popup Title Case");
  ov().querySelector('[data-onbfix="added"]').click(); await tick();
  assert.strictEqual(e.R("ev").value, "added", "Log Something on Added");
  assert.ok(e.R("f_what"), "with its What box");
  ov().querySelector(".onbempty [data-test]").click(); await tick();
  assert.strictEqual(e.R("ev").value, "test", "Log Something on Test");
  ov().querySelector('[data-onbfix="plants"]').click(); await tick();
  assert.ok(c._state.editing && e.R("rows_pl"), "Edit Tank, Plants");
  c._state.editing = null; await e.render();
  ov().querySelector('[data-onbfix="gear"]').click(); await tick();
  assert.ok(c._state.editing && q('#ov [data-addrow="gear"]'), "Edit Tank, Equipment");
  c._state.editing = null; c._state.open = null; await e.render();
  // money
  c._state.modal = "money"; await e.render();
  const mb = e.R("moneyfirst");
  assert.ok(mb && /Log A Purchase/.test(mb.textContent) && /Nothing logged yet/.test(mb.closest(".onbempty").textContent), "money empty state");
  mb.click(); await tick();
  assert.strictEqual(c._state.modal, "buy", "opens Purchase");
  c._state.modal = null; await e.render();
  // a sale: Money isn't empty any more
  assert.ok((await e.send("fish_log", { tank: "Bare", type: "sale", what: "Guppy", count: 1, price: 2, cat: "Fish" })).ok); await tick(80);
  c._state.modal = "money"; await e.render();
  assert.ok(!e.R("moneyfirst"), "gone once something is logged");
  c._state.modal = null; await e.render();
  // search with no results
  e.R("searchbtn").click(); await tick();
  const sq = e.R("sq"); sq.value = "zzzz qqqq"; sq.dispatchEvent(new e.w.Event("input")); await tick(200);
  assert.ok(/No Matches/.test(e.R("sres").textContent) && e.R("sqclear"), "no results: Clear Search");
  e.R("sqclear").click(); await tick(200);
  assert.strictEqual(e.R("sq").value, "", "cleared"); assert.ok(!e.R("sqclear"));
  c._state.modal = null; await e.render();
  // archived: the line, no button
  assert.ok((await e.send("fish_tank_update", { tank: "Bare", changes: { archived: true } })).ok); await tick(80);
  c._state.open = e.list("tanks")[0].uid; await e.render();
  assert.ok(!ov().querySelector("[data-onbfix]") && !ov().querySelector(".onbempty [data-test]"), "no fix buttons on an archived tank");
  console.log("test304 ok");
  process.exit(0);
})().catch((err) => { console.error("FAIL test304", err); process.exit(1); });
