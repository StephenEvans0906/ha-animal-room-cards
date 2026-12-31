// Leaflitter's import with no room left on Free names one colony in the singular (Duet E15 #6, Dec 31 2026; test6908):
// "There's No Room, So This One Goes To Archived. It keeps its details … brings it back", as Corkbark's sheet does;
// two say "These 2 Go".
const assert = require("assert");
const L = require("./e5leaf.js"), { tick } = require("./iso-boot.js");
(async () => {
  for (const [csv, want] of [["Name,Count\nLemon Blue,20\n", /There's No Room, So This One Goes To Archived\. It keeps its details, and Pro \(or archiving one\) brings it back\./], ["Name,Count\nLemon Blue,20\nPowder Orange,20\n", /There's No Room, So These 2 Go To Archived\. They keep their details, and Pro \(or archiving one\) brings them back\./]]) {
    const c = await L.boot({ now: "2027-01-04T19:00:00", pro: false });
    for (const n of ["Dairy Cow", "Zebra", "Rubber Ducky", "Panda King", "Magic Potion"]) await L.addColony(c, { name: n, count: 20 });
    await c.w.IsoApp.importBytes("f.csv", new TextEncoder().encode(csv)); await tick(200);
    assert.ok(want.test(c.sheet()), c.sheet().slice(0, 400));
  }
  console.log("test6908 ok: Leaflitter's no-room import sentence fits one colony");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
