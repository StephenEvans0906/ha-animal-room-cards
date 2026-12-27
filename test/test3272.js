// test3272 (R6 #8, #12, #14, #35): For Sale, the bulb Edit and the Vet contact saved as shown write nothing ("No Changes"):
// a "$150" listing keeps its platform, "150 obo" isn't refused, a bulb that went in "06/01/2026" shows Jun 1 and isn't
// refused, months "12", "basking bulb" and a bulb with no type stay as stored, "Dr  Lee" isn't respaced. A change
// writes only its field. Five bulbs stored (HA chat) all show and each can be edited; adding a sixth is still refused.
const assert = require("assert");
const { saveVia, fields, rec, bootR6 } = require("./corkbark-r6-rig.js");
(async () => {
  const T = await bootR6();
  for (const [a, d] of [["forsale", { id: "luna" }], ["forsale", { id: "bo" }], ["bulbedit", { id: "luna", b: "b1" }], ["bulbedit", { id: "luna", b: "b2" }], ["bulbedit", { id: "luna", b: "b3" }], ["bulbedit", { id: "luna", b: "b4" }], ["bulbedit", { id: "ivy", b: "v1" }], ["bulbedit", { id: "ivy", b: "v5" }], ["vetinfo", { id: "luna" }]]) {
    const r = await saveVia(T, a, d);
    assert.strictEqual(r.err, "", `${a} ${J(d)}: no refusal (${r.err})`);
    assert.strictEqual(r.toast, "No Changes", `${a} ${J(d)}`);
    assert.deepStrictEqual(r.ch, [], `${a} ${J(d)}: nothing written`); assert.ok(!r.set, "settings untouched");
  }
  // the old Went In shows read
  await saveVia(T, "bulbedit", { id: "luna", b: "b1" }, (t) => { assert.strictEqual(t.$("#b_date").value, "2026-06-01"); });
  // For Sale: a new note keeps the price text and the platform
  let r = await saveVia(T, "forsale", { id: "luna" }, (t) => t.fill("fs_note", "Proven breeder"));
  assert.deepStrictEqual(fields(r.ch[0]), ["forSale"]);
  assert.deepStrictEqual(rec(T, "animals", "u-luna").forSale, { since: "2026-12-01", price: "$150", note: "Proven breeder", platform: "MorphMarket" });
  assert.ok(/Luna Is For Sale: \$150/.test(r.toast), r.toast);
  // a bulb's brand changed: only the brand; the old date and type stay
  r = await saveVia(T, "bulbedit", { id: "luna", b: "b1" }, (t) => t.fill("b_brand", "zoo med reptisun"));
  const b1 = rec(T, "animals", "u-luna").bulbs.find((b) => b.id === "b1");
  assert.deepStrictEqual(b1, { id: "b1", kind: "uvb", type: "t8", brand: "Zoo Med Reptisun", strength: "10.0", installed: "06/01/2026" });
  // Ivy's 5 bulbs: all shown, the 5th edits, a 6th can't be added
  assert.strictEqual(T.R.model.byId.ivy.bulbList.length, 5);
  r = await saveVia(T, "bulbedit", { id: "ivy", b: "v5" }, (t) => t.fill("b_brand", "Arcadia ProT5"));
  assert.ok(/^✅ Saved/.test(r.toast), r.toast + r.err);
  r = await saveVia(T, "bulbadd", { id: "ivy" });
  assert.strictEqual(r.err, "⚠️ Up To 4 Bulbs For One Animal"); assert.deepStrictEqual(r.ch, []);
  assert.strictEqual(rec(T, "animals", "u-ivy").bulbs.length, 5);
  // the vet's phone typed: the name stays "Dr  Lee"
  r = await saveVia(T, "vetinfo", { id: "luna" }, (t) => t.fill("v_phone", "555-0199"));
  assert.strictEqual(J(T.R.db.settings.sitter.vet), J({ name: "Dr  Lee", phone: "555-0199" }));
  r = await saveVia(T, "vetinfo", { id: "luna" }, (t) => t.fill("v_phone", "call me"));
  assert.ok(/Phone: Enter A Number/.test(r.err), r.err);
  console.log("test3272 ok: For Sale, bulb and Vet saves keep what wasn't touched; five stored bulbs all edit");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
const J = JSON.stringify;
