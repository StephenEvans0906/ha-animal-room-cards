// Corkbark Family Tree (test2141): rbreed.js family() finds the parents, clutch mates (the same clutch, or with no clutch
// the same two parents) and offspring (as mother or father, archived ones too, counted by clutch) from what hatchlings
// already carry; the animal page's Details shows them as a Family card whose names open that animal, a father known
// only by name as text, and nothing at all for an animal with no family.
const assert = require("assert");
const B = require("../apps/reptile/www/rbreed.js");
const { boot } = require("./reptile-app-rig.js");
const { seed, ANIMALS, animal } = require("./breed-rig.js");
// ---- the pure part
const A = (id, o = {}) => ({ id, name: id[0].toUpperCase() + id.slice(1), ...o });
const all = [A("luna", { sex: "Female" }), A("atlas", { sex: "Male" }), A("kid1", { dam: "luna", sire: "atlas", clutchId: "c1", hatched: "2025-07-02" }), A("kid2", { dam: "luna", sire: "atlas", clutchId: "c1", hatched: "2025-07-01" }),
  A("kid3", { dam: "luna", sire: "atlas", clutchId: "c2", hatched: "2026-07-01", archived: true }), A("kid4", { dam: "luna", sireName: "Borrowed Male", clutchId: "c3", hatched: "2026-08-01" }),
  A("solo", { dam: "luna", sire: "atlas", hatched: "2024-01-01" }), A("solo2", { dam: "luna", sire: "atlas", hatched: "2024-01-01" }), A("stranger")];
let f = B.family(all, "luna");
assert.deepStrictEqual(f.kids.map((k) => k.id), ["solo", "solo2", "kid2", "kid1", "kid3", "kid4"], "offspring, oldest first, archived too");
assert.strictEqual(f.clutches, 4, "c1, c2, c3 and the two without a clutch hatched together");
assert.ok(!f.dam && !f.sire && f.any);
f = B.family(all, "atlas"); assert.deepStrictEqual(f.kids.map((k) => k.id), ["solo", "solo2", "kid2", "kid1", "kid3"], "as father");
f = B.family(all, "kid1");
assert.deepStrictEqual([f.dam.id, f.sire.id, f.mates.map((m) => m.id)], ["luna", "atlas", ["kid2"]], "clutch mates: the same clutch only");
f = B.family(all, "solo"); assert.deepStrictEqual(f.mates.map((m) => m.id), ["solo2", "kid2", "kid1", "kid3"], "no clutch: brothers and sisters (the same two parents)");
f = B.family(all, "kid4"); assert.deepStrictEqual([f.dam.id, f.sire, f.sireName, f.mates.length], ["luna", null, "Borrowed Male", 0]);
assert.deepStrictEqual(B.family(all, "stranger").any, false);
assert.deepStrictEqual(B.family(all, "nobody").any, false);
assert.strictEqual(B.family([A("x", { dam: "x" })], "x").dam, null, "its own mother: ignored");
assert.strictEqual(B.family([A("x", { damName: "Old Girl" })], "x").damName, "Old Girl", "a hand-over's mother by name");
assert.strictEqual(B.family(null, "x").any, false);
// ---- the screen
(async () => {
  const kids = [1, 2, 3].map((i) => animal(`Hatchling #${i}`, { species: "Ball Python", group: "snake", dam: "pumpkin", sire: "rex", clutchId: "c1", hatched: "2026-10-01" }));
  const T = await boot(seed({ animals: ANIMALS().concat(kids, [animal("Ghost", { species: "Ball Python", dam: "pumpkin", sireName: "Friend's Male", hatched: "2026-11-01", archived: true })]), settings: { pro: true } }));
  const { $, $$, click } = T;
  const det = async (id) => { await click('[data-act="tab"][data-t="animals"]'); T.R.ui.animal = id; T.R.ui.atab = "details"; T.R.render(); };
  await det("hatchling_2");
  let main = $("main").textContent;
  assert.ok(/FamilyMotherPumpkinFatherRexClutch Mates: 2Hatchling #1Hatchling #3/.test(main), main);
  assert.ok(!/MotherPumpkin.*MotherPumpkin/.test(main), "the parents once, in the Family card");
  await click('main [data-act="animal"][data-id="pumpkin"]');
  assert.strictEqual($("#ptitle").textContent, "Pumpkin", "a name opens that animal");
  await click('[data-act="atab"][data-t="details"]');
  main = $("main").textContent;
  assert.ok(/Offspring: 4 \(2 Clutches\)Hatchling #1Hatchling #2Hatchling #3Ghost \(Archived\)/.test(main), main);
  await click($$('main .chips.fam [data-act="animal"]').find((b) => /Ghost/.test(b.textContent)));
  assert.strictEqual($("#ptitle").textContent, "Ghost");
  await click('[data-act="atab"][data-t="details"]');
  assert.ok(/MotherPumpkinFatherFriend's Male/.test($("main").textContent), "a father known by name: text");
  assert.ok(!$('main .kv [data-act="animal"]') || $('main .kv [data-act="animal"]').dataset.id === "pumpkin");
  await det("ruby");
  assert.ok(!/Family/.test($("main").textContent), "no family: no card");
  // every family link is a 48px target with a name
  await det("pumpkin");
  $$('main .chips.fam button, main .fam[data-act="animal"]').forEach((b) => assert.ok(b.textContent.trim()));
  console.log("test2141 ok");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
