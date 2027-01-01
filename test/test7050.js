// test7050 (Corkbark, Stephen Jan 1 2027): a pairing of relatives warns, in one Title Case line, and is never blocked.
// Clutch mates (the same clutch, or with no clutch the same two known parents) and a parent with its own offspring
// (rbreed.js kin). The line shows on the Breeding screen's pairing row and on the 🧬 Odds view (Pro), and the odds are
// still worked out. Unrelated animals get no line. (A hatchling's Hets fill-in staying Pro only is locked by test6987.)
const assert = require("assert");
const B = require("../apps/reptile/www/rbreed.js");
const { boot, sleep } = require("./reptile-app-rig.js");
// ---- the rule
const A = [
  { id: "mom", name: "Duchess", sex: "Female" }, { id: "dad", name: "Rex", sex: "Male" },
  { id: "k1", name: "Pip", sex: "Female", clutchId: "c1", dam: "mom", sire: "dad" }, { id: "k2", name: "Bo", sex: "Male", clutchId: "c1", dam: "mom", sire: "dad" },
  { id: "k3", name: "Tig", sex: "Male", dam: "mom", sire: "dad" }, { id: "k4", name: "Ada", sex: "Female", dam: "mom", sire: "dad" },
  { id: "half", name: "Half", sex: "Male", dam: "mom", sire: "other" }, { id: "x", name: "Stranger", sex: "Male" },
];
assert.deepStrictEqual(B.kin(A, "k1", "k2"), { k: "mates", text: "Clutch Mates: Pip And Bo Have The Same Parents" });
assert.strictEqual(B.kin(A, "k4", "k3").k, "mates", "no clutch, the same two parents");
assert.deepStrictEqual(B.kin(A, "mom", "k2"), { k: "parent", text: "Parent And Offspring: Duchess Is Bo's Mother" });
assert.deepStrictEqual(B.kin(A, "k1", "dad"), { k: "parent", text: "Parent And Offspring: Rex Is Pip's Father" });
assert.strictEqual(B.kin(A, "k1", "half"), null, "one shared parent isn't clutch mates");
assert.strictEqual(B.kin(A, "mom", "x"), null, "unrelated");
assert.strictEqual(B.kin(A, "k1", "k1"), null); assert.strictEqual(B.kin(A, "k1", "nobody"), null); assert.strictEqual(B.kin(null, "a", "b"), null);
assert.ok(!/\btick\b/i.test(JSON.stringify(B.kin(A, "k1", "k2"))));
(async () => {
  const h = await boot({}, Date.parse("2026-12-20T10:00:00"));
  const { $, $$, click, R } = h;
  const setRec = (name, f) => { const it = R.db.lists.animals.find((x) => x.summary === name); it.description = JSON.stringify({ ...JSON.parse(it.description), ...f }); };
  await h.addAnimal("Duchess", { a_species: "Ball Python" }); await h.addAnimal("Rex", { a_species: "Ball Python" }); await h.addAnimal("Pip", { a_species: "Ball Python" }); await h.addAnimal("Bo", { a_species: "Ball Python" });
  const id = (n) => R.model.animals.find((a) => a.name === n).id;
  setRec("Duchess", { sex: "Female", morph: "Mojave" }); setRec("Rex", { sex: "Male", morph: "Pastel" });
  setRec("Pip", { sex: "Female", morph: "Pastel", clutchId: "app-c1", dam: id("Duchess"), sire: id("Rex") }); setRec("Bo", { sex: "Male", morph: "Mojave", clutchId: "app-c1", dam: id("Duchess"), sire: id("Rex") });
  const pair = (uid, dam, male) => R.db.lists.log.push({ uid, summary: `${dam} Paired`, status: "needs_action", description: JSON.stringify({ id: `app-${uid}`, type: "pair", animalId: id(dam), animal: dam, date: "2026-12-01", mateId: id(male), what: male, sortKey: "2026-12-01" }) });
  pair("p1", "Pip", "Bo"); pair("p2", "Duchess", "Rex");
  await R.db.save(); R.refresh(); R.render(); await sleep(30);
  // ---- the Breeding screen: the related pairing has its line, the other none
  await click('[data-act="tab"][data-t="more"]'); await click('[data-act="more:breeding"]');
  const rowOf = (n) => $$(".trow").find((r) => r.querySelector(".tn") && r.querySelector(".tn").textContent.includes(`💞 ${n}`));
  assert.ok(rowOf("Pip") && rowOf("Duchess"), $("main").textContent);
  assert.strictEqual(rowOf("Pip").querySelectorAll(".brkin").length, 1, "one line");
  assert.strictEqual(rowOf("Pip").querySelector(".brkin").textContent, "⚠️ Clutch Mates: Pip And Bo Have The Same Parents");
  assert.ok(!rowOf("Duchess").querySelector(".brkin"), "unrelated: no line");
  assert.ok(rowOf("Pip").querySelector('[data-act="brlock"]'), "not blocked: Lock is still there");
  // ---- Pro: 🧬 Odds for the related pair says it once, and still gives the odds
  R.db.settings.pro = true; await R.db.save(); R.render(); await sleep(20);
  await click('[data-act="back"]'); await click('[data-act="more:breeding"]');
  await click(rowOf("Pip").querySelector('[data-act="genpair"]'));
  assert.ok(/Female · Pip/.test($("main").textContent) && /Male · Bo/.test($("main").textContent), $("main").textContent);
  assert.strictEqual($$(".genkin").length, 1); assert.strictEqual($(".genkin").textContent, "⚠️ Clutch Mates: Pip And Bo Have The Same Parents");
  assert.ok(/Possible Babies \(4\)/.test($("main").textContent), "the odds are still shown: " + $("main").textContent);
  // a parent and its offspring
  R.ui.gen.dam.id = id("Pip"); R.ui.gen.sire.id = id("Rex"); R.render(); await sleep(10);
  assert.strictEqual($(".genkin").textContent, "⚠️ Parent And Offspring: Rex Is Pip's Father");
  // unrelated: none
  R.ui.gen.dam.id = id("Duchess"); R.ui.gen.sire.id = id("Rex"); R.render(); await sleep(10);
  assert.ok(!$(".genkin"), "unrelated: no line");
  console.log("test7050 ok: clutch mates and parent-offspring pairings warn once, not blocking");
  process.exit(0);
})().catch((e) => { console.log("FAIL", (e && e.stack) || e); process.exit(1); });
