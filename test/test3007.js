// test3007 (Stephen, 26 Dec 2026: Mixed Bin (Cleanup Crew)): the rules in isopodlogic.js and isoLog / isoscripts.js. A bin
// with `mixed: true` takes any Bought or Split In of any species, morph or line; its animals go only into another Mixed bin;
// its name is free in isopod_add (`mixed: true` saves the flag); mixedKinds says what came in, so it can be turned off only
// while that is one kind. Pure bins keep every rule (test3001).
const assert = require("assert");
const L = require("../app/www/isopodlogic.js");
const S = require("../apps/isopod/src/isoscripts.js");
const J = JSON.stringify;
const it = (summary, d) => ({ uid: `u-${summary}`, summary, description: J(d), status: "needs_action" });
const ev = (d) => ({ uid: `e-${d.id}`, summary: d.id, description: J({ type: "event", ...d }) });
const lists = () => ({
  tanks: [it("Dairy Cow", { id: "b1", count: 100, guide: "laevis-dairy-cow" }), it("Rubber Ducky", { id: "b2", count: 20, guide: "cubaris-rubber-ducky" }),
    it("Mutt Bin", { id: "b3", count: 10, mixed: true }), it("Cleanup Crew", { id: "b4", count: 5, mixed: true }), it("Kim", { id: "b5", count: 30 })],
  log: [ev({ id: "s1", species: "Dairy Cow", event: "Split", qty: 5, pair: "p1" }), ev({ id: "s2", species: "Rubber Ducky", event: "Split", qty: 3, pair: "p2" }),
    ev({ id: "s3", species: "Mutt Bin", event: "Split", qty: 2, pair: "p3" }), ev({ id: "s4", species: "Mutt Bin", event: "Split", qty: 2, pair: "p4" })],
});
const run = (L0, data) => S.isopodLog(L0, data, { now: 1798000000000, today: "2026-12-26" });
const cnt = (r) => JSON.parse((r.ops.find((o) => o.list === "tanks") || { description: "{}" }).description).count;
assert.strictEqual(L.isMixed({ mixed: true }), true); assert.strictEqual(L.isMixed({ mixed: "yes" }), false); assert.strictEqual(L.isMixed(null), false);
// going in: any species, morph or line
{
  const L0 = lists();
  for (const w of ["Rubber Ducky", "Cubaris", "Orange Dairy Cow", "Dairy Cow Line B", "Panda King"]) { const r = run(L0, { species: "Mutt Bin", event: "Bought", quantity: "3", what: w, cat: "Isopods" }); assert.ok(r.result.ok, w); assert.strictEqual(cnt(r), 13); }
  let r = run(L0, { species: "Mutt Bin", event: "Split In", quantity: "5", pair: "p1" }); assert.ok(r.result.ok, "Dairy Cow into the Mixed bin"); assert.strictEqual(cnt(r), 15);
  L0.log.push({ uid: "x1", summary: "x", description: r.ops[0].description });
  r = run(L0, { species: "Mutt Bin", event: "Split In", quantity: "3", pair: "p2" }); assert.ok(r.result.ok, "Rubber Ducky into it too");
  // still a real half, as many, once
  assert.strictEqual(run(L0, { species: "Mutt Bin", event: "Split In", quantity: "5", pair: "made-up" }).result.ok, false);
  assert.strictEqual(run(L0, { species: "Mutt Bin", event: "Split In", quantity: "5", pair: "p1" }).result.ok, false, "once");
}
// coming out: only into another Mixed bin
{
  const L0 = lists();
  const r = run(L0, { species: "Kim", event: "Split In", quantity: "2", pair: "p3" });
  assert.deepStrictEqual(r.result, { ok: false, error: "Mutt Bin is a Mixed Bin, so its animals go only into another Mixed Bin" });
  assert.strictEqual(run(L0, { species: "Dairy Cow", event: "Split In", quantity: "2", pair: "p3" }).result.ok, false);
  assert.ok(run(L0, { species: "Cleanup Crew", event: "Split In", quantity: "2", pair: "p3" }).result.ok, "Mixed into Mixed");
  // a brand-new bin made from it must be Mixed too
  L0.tanks.push(it("Mutt Bin #2", { id: "b6", count: "" }));
  assert.strictEqual(run(L0, { species: "Mutt Bin #2", event: "Split In", quantity: "2", pair: "p4" }).result.ok, false, "a new pure bin");
  L0.tanks[5] = it("Mutt Bin #2", { id: "b6", count: "", mixed: true });
  assert.ok(run(L0, { species: "Mutt Bin #2", event: "Split In", quantity: "2", pair: "p4" }).result.ok, "a new Mixed bin");
}
// isopod_add: a Mixed bin's name is free; a pure one keeps the rule
{
  const r = S.isopodAdd(lists(), { species: "Mixed Isopods", mixed: true });
  assert.ok(r.result.ok); assert.strictEqual(JSON.parse(r.ops[0].description).mixed, true);
  assert.ok(S.isopodAdd(lists(), { species: "Rubber Ducky / Dairy Cow", mixed: "true" }).result.ok);
  assert.strictEqual(S.isopodAdd(lists(), { species: "Mixed Isopods" }).result.ok, false);
  assert.ok(!("mixed" in JSON.parse(S.isopodAdd(lists(), { species: "Zebra" }).ops[0].description)));
}
// mixedKinds: what came in (Split In from its source's species and line, a Bought's What, an Arrived's order)
{
  const L0 = lists(), log = (...ds) => ds.map(ev), K = (logs, bins = L0.tanks) => L.mixedKinds("Mutt Bin", logs, bins);
  assert.deepStrictEqual(K([]), []);
  assert.deepStrictEqual(K(log({ id: "a", species: "Mutt Bin", event: "Bought", what: "Dairy Cows", cat: "Isopods" }, { id: "b", species: "Mutt Bin", event: "Bought", what: "Starter Culture" }, { id: "c", species: "Mutt Bin", event: "Bought", what: "Cork Bark", cat: "Supplies" })), ["dairy cow"]);
  assert.deepStrictEqual(K(log({ id: "a", species: "Mutt Bin", event: "Bought", what: "Dairy Cow" }, { id: "s1", species: "Dairy Cow", event: "Split", pair: "p1" }, { id: "i1", species: "Mutt Bin", event: "Split In", pair: "p1" })), ["dairy cow"], "one kind both ways");
  assert.strictEqual(K(log({ id: "a", species: "Mutt Bin", event: "Bought", what: "Dairy Cow" }, { id: "b", species: "Mutt Bin", event: "Bought", what: "Rubber Ducky" })).length, 2);
  const lineA = [...L0.tanks.slice(0, 1).map(() => it("Dairy Cow", { id: "b1", line: "Line A" })), ...L0.tanks.slice(1)];
  assert.strictEqual(K(log({ id: "a", species: "Mutt Bin", event: "Bought", what: "Dairy Cow" }, { id: "s1", species: "Dairy Cow", event: "Split", pair: "p1" }, { id: "i1", species: "Mutt Bin", event: "Split In", pair: "p1" }), lineA).length, 2, "another line is another kind");
  assert.ok(K(log({ id: "s3", species: "Cleanup Crew", event: "Split", pair: "p9" }, { id: "i9", species: "Mutt Bin", event: "Split In", pair: "p9" })).length > 1, "from another Mixed bin: many kinds");
  assert.deepStrictEqual(K(log({ id: "o", species: "Mutt Bin", event: "Bought", what: "Zebra", order: "arrived" }, { id: "ar", species: "Mutt Bin", event: "Arrived", pair: "o" })), ["zebra"]);
}
console.log("test3007 ok");
