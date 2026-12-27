// test3381 (R8 blockers 1 and 2, findings 15, 22): Corkbark Edit Animal / Add An Animal. A gear piece with Replace Every left
// blank saves as a No Schedule row (every 0), through the script copy's checks. Renaming a piece in place changes only its
// name: its Last, kind and note stay (an overdue job doesn't restart), and a ✓ logged under the old name is kept as its
// Last. The verb follows the kind as on the card ("Replaced", "Bulb Changed", "Done"). Rows the page doesn't show (gear past
// three, own care past eight) are named under the list.
const assert = require("assert");
const { boot } = require("./reptile-app-rig.js");
const J = JSON.stringify;
(async () => {
  {
    const T = await boot({}, Date.parse("2026-12-24T15:00:00"));
    for (const every of ["", "   "]) {
      await T.addAnimal(`Gus${every.length}`, { a_species: "Leopard Gecko", a_gear0: "Cork Hide", a_gevery0: every });
      assert.ok(/✅ Added Gus/.test(T.toast()), T.toast());
    }
    const g = JSON.parse(T.R.db.lists.animals[0].description).gear;
    assert.deepStrictEqual(g, [{ name: "Cork Hide", every: 0, last: "2026-12-24" }], J(g));
  }
  const T = await boot({}, Date.parse("2026-12-24T15:00:00"));
  const R = T.R;
  const own = Array.from({ length: 10 }, (_, i) => ({ k: `own_job_${i}`, name: `Own Job ${i}`, every: 30 }));
  R.db.lists.animals.push({ uid: "u-rex", summary: "Rex", status: "needs_action", description: J({ id: "rex", name: "Rex", group: "snake", feedMode: "log",
    gear: [{ name: "Thermostat", kind: "heat", every: 180, last: "2026-06-01", note: "Herpstat" }, { name: "Water Bowl", every: 30, last: "2026-11-01" }, { name: "Mister", kind: "other", every: 60, last: "2026-12-01" }, { name: "Gear 4", every: 10 }, { name: "Gear 5" }],
    careOwn: own, care: Object.fromEntries(own.map((o) => [o.k, 30])), updated: 1, v: 1 }) });
  R.db.lists.log.push({ uid: "l1", summary: "x", status: "needs_action", description: J({ id: "g1", type: "gear", animalId: "rex", what: "Water Bowl", date: "2026-12-20", sortKey: Date.parse("2026-12-20") }) });
  const rec = () => JSON.parse(R.db.lists.animals[0].description);
  const show = async () => { R.refresh(); R.render(); await T.click('[data-act="tab"][data-t="animals"]'); await T.click('[data-act="animal"][data-id="rex"]'); };
  await show();
  const main = () => T.$("main").textContent;
  assert.ok(/2 more gear pieces are saved but not shown here/.test(main()), "gear past three named");
  assert.ok(/2 more own care items are saved but not shown here/.test(main()), "own care past eight named");
  assert.ok(/Replaced \d+d Ago/.test(main()) && /Done \d+d Ago/.test(main()), "verb by kind");
  const edit = async () => { await T.click('[data-act="editanimal"][data-id="rex"]'); };
  // rename Thermostat in place
  await edit(); T.fill("a_gear0", "Thermostat 2"); await T.click('[data-act="save"]');
  assert.ok(/✅ Saved Rex/.test(T.toast()), T.toast());
  assert.deepStrictEqual(rec().gear[0], { name: "Thermostat 2", kind: "heat", every: 180, last: "2026-06-01", note: "Herpstat" }, J(rec().gear[0]));
  assert.strictEqual(rec().gear.length, 5, "rows past three kept");
  // rename Water Bowl: its ✓ of Dec 20 (logged under the old name) becomes its Last
  await show(); await edit(); T.fill("a_gear1", "Big Water Bowl"); await T.click('[data-act="save"]');
  assert.deepStrictEqual(rec().gear[1], { name: "Big Water Bowl", every: 30, last: "2026-12-20" }, J(rec().gear[1]));
  // a blank Every on an edit: No Schedule
  await show(); await edit(); T.fill("a_gevery2", ""); await T.click('[data-act="save"]');
  assert.deepStrictEqual(rec().gear[2], { name: "Mister", kind: "other", every: 0, last: "2026-12-01" }, J(rec().gear[2]));
  // nothing changed
  await show(); await edit(); const before = R.db.lists.animals[0].description; await T.click('[data-act="save"]');
  assert.strictEqual(T.toast(), "No Changes"); assert.strictEqual(R.db.lists.animals[0].description, before);
  console.log("test3381 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
