// test3196 (D9 #16): Feeder and Supply edits saved with no change write nothing ("No Changes"): a feeder's Each Weighs
// "30g" and a supply's Expires "06/2027" are no longer cleared. The model reads them (30 g; June 2027 = Jun 30, 2027),
// the Edit box shows 30, and one change (Warn At, or the name) writes only that field.
const assert = require("assert");
const { bootOld, saveVia, rec, fields } = require("./corkbark-d9-rig.js");
(async () => {
  const T = await bootOld();
  const fz = (n) => T.R.model.allFreezer.find((f) => f.name === n), sup = (n) => T.R.model.supplies.find((x) => x.name === n);
  assert.strictEqual(fz("Weaned Rat").grams, 30, '"30g" reads as 30');
  assert.strictEqual(sup("Repashy Calcium Plus").expires, "2027-06-30", '"06/2027" reads as the end of June');
  for (const n of ["Small Rat", "Weaned Rat"]) {
    const r = await saveVia(T, "fzedit", { id: fz(n).id });
    assert.deepStrictEqual([r.err, r.toast, r.ch.length], ["", "No Changes", 0], n);
  }
  await saveVia(T, "fzedit", { id: fz("Weaned Rat").id }, (t) => assert.strictEqual(t.$("#z_grams").value, "30"));
  let r = await saveVia(T, "fzedit", { id: fz("Weaned Rat").id }, (t) => t.fill("z_low", "3"));
  assert.deepStrictEqual(fields(r.ch[0]), ["low"]); assert.strictEqual(rec(T, "freezer", "of-2").grams, "30g", "kept as typed");
  for (const n of ["Repashy Calcium Plus", "Cypress Mulch"]) {
    const r2 = await saveVia(T, "supedit", { id: sup(n).id });
    assert.deepStrictEqual([r2.err, r2.toast, r2.ch.length], ["", "No Changes", 0], n);
  }
  r = await saveVia(T, "supedit", { id: sup("Repashy Calcium Plus").id }, (t) => t.fill("u_name", "Repashy Calcium Plus D3"));
  assert.deepStrictEqual(fields(r.ch[0]), ["name"]); assert.strictEqual(rec(T, "supplies", "os-1").expires, "06/2027");
  console.log("test3196 ok: Feeder and Supply edits keep untouched values; no change writes nothing");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
