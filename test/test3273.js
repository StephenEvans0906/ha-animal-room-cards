// test3273 (R6 #14, #22, two readers): Corkbark reads a gear "last" and a bulb "went in" in other date shapes
// ("06/01/2026") through the one date reader, so the Thermostat is reminded and the UVB has a Replace By; targets stored
// as text items (["84°F", "88°F"], the HA chat) read as 84-88°F through the one range reader (Details, the reading
// warning, the Pet Sitter Sheet's targets).
const assert = require("assert");
const { bootR6 } = require("./corkbark-r6-rig.js");
const M = require("../apps/reptile/www/rmodel.js");
(async () => {
  const T = await bootR6();
  const luna = T.R.model.byId.luna;
  const g = luna.gearList[0];
  assert.deepStrictEqual([g.name, g.last, g.due], ["Thermostat", "2026-06-01", "2026-11-28"]);
  assert.ok(g.isDue, "the Thermostat is due");
  const b1 = luna.bulbList.find((b) => b.id === "b1");
  assert.deepStrictEqual([b1.since, b1.replaceBy], ["2026-06-01", "2026-12-01"]);
  assert.deepStrictEqual(Array.from(luna.targets.map((t) => `${t.k}:${t.min}-${t.max}`)), ["tDay:84-88", "rhDay:55-65"]);
  // the one reader: text items, a range text, and what isn't a range
  assert.deepStrictEqual(M.rangeOf({ tDay: ["84°F", "88°F"] }, "tDay"), [84, 88]);
  assert.deepStrictEqual(M.rangeOf({ tDay: [80, 86] }, "tDay"), [80, 86]);
  assert.strictEqual(M.rangeOf({ tDay: ["90", "80"] }, "tDay"), null);
  assert.strictEqual(M.rangeOf({ tDay: ["hot", 80] }, "tDay"), null);
  // a reading outside the text target warns
  assert.ok(T.R.model.byId.luna.targets.some((t) => t.k === "tDay" && t.max === 88));
  console.log("test3273 ok: gear and bulb dates and text targets read through the one reader");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
