// test3001 (Duet R5 blocker 2, finding 12): isoLog, the JavaScript copy of script.isopod_log (and the phone's stand-in,
// isoscripts.js), counts animals into a bin only from a real other half. A Split In needs a Split with its pair, as many,
// on another bin of the same species and line (or a new, empty bin named after the source), not counted in yet; an Arrived
// needs an open order (a Bought with that id) on the same bin; a Bought of isopods must be the bin's own species / morph /
// line or name none. isopod_add refuses a name with two lines or species in it.
const assert = require("assert");
const L = require("../app/www/isopodlogic.js");
const S = require("../apps/isopod/src/isoscripts.js");
const J = JSON.stringify;
const it = (summary, d, status = "needs_action") => ({ uid: `u-${summary}`, summary, description: J(d), status });
const ev = (d) => ({ uid: `e-${d.id}`, summary: d.id, description: J({ type: "event", ...d }) });
const DC = { id: "b1", count: 100, guide: "laevis-dairy-cow", care: { name: "Dairy Cow (Porcellio laevis)" } };
const lists = () => ({
  tanks: [it("Dairy Cow #1", DC), it("Dairy Cow #2", { ...DC, id: "b2", count: 50 }), it("Rubber Ducky", { id: "b3", count: 20, guide: "cubaris-rubber-ducky" }),
    it("Kim", { id: "b4", count: 40 }), it("Zebra", { id: "b5", count: "" }), it("Colony 3", { id: "b6", count: "" })],
  log: [ev({ id: "s-dc", species: "Dairy Cow #1", event: "Split", qty: 5, pair: "p-dc" }), ev({ id: "s-kim", species: "Kim", event: "Split", qty: 5, pair: "p-kim" }),
    ev({ id: "s-kim2", species: "Kim", event: "Split", qty: 5, pair: "p-kim2" }), ev({ id: "ord", species: "Rubber Ducky", event: "Bought", qty: 7, order: "open", what: "Rubber Ducky" }),
    ev({ id: "ord2", species: "Rubber Ducky", event: "Bought", qty: 7, order: "arrived" }), ev({ id: "a-zebra", species: "Zebra", event: "Added" })],
});
const run = (L0, data) => S.isopodLog(L0, data, { now: 1798000000000, today: "2026-12-26" }).result;
const count = (L0, name) => JSON.parse(L0.tanks.find((x) => x.summary === name).description).count;

// ---------- Split In ----------
{
  const L0 = lists();
  // Duet's repro: a made-up pair, no Split half anywhere
  let r = run(L0, { species: "Rubber Ducky", event: "Split In", quantity: "5", note: "From Dairy Cow #1", pair: "made-up-1" });
  assert.strictEqual(r.ok, false, "made-up pair"); assert.match(r.error, /comes only with its Split/);
  // a real Split of Dairy Cow #1 can't be counted into Rubber Ducky (another species), even with its pair (Assist's trick)
  r = run(L0, { species: "Rubber Ducky", event: "Split In", quantity: "5", pair: "p-dc" });
  assert.strictEqual(r.ok, false); assert.match(r.error, /aren't the same species and line/);
  // Kim (no guide) can't go into the empty bin "Zebra": its name is another species
  r = run(L0, { species: "Zebra", event: "Split In", quantity: "5", pair: "p-kim" });
  assert.strictEqual(r.ok, false, "Kim into a new bin named Zebra");
  // as many as the Split, and only once
  r = run(L0, { species: "Dairy Cow #2", event: "Split In", quantity: "4", pair: "p-dc" });
  assert.strictEqual(r.ok, false); assert.match(r.error, /as many as its Split \(5\)/);
  // the same species and line: counted
  const { result, ops } = S.isopodLog(L0, { species: "Dairy Cow #2", event: "Split In", quantity: "5", pair: "p-dc" }, { now: 1798000000000, today: "2026-12-26" });
  assert.ok(result.ok, "Dairy Cow #1 into Dairy Cow #2");
  assert.strictEqual(JSON.parse(ops.find((o) => o.list === "tanks").description).count, 55);
  L0.log.push({ uid: "x", summary: "x", description: ops[0].description });
  r = run(L0, { species: "Dairy Cow #2", event: "Split In", quantity: "5", pair: "p-dc" });
  assert.strictEqual(r.ok, false, "a pair counted in once"); assert.match(r.error, /already counted in/);
  // a brand-new empty bin named after the source: "Colony 3" from Kim? the name is plain words and a number: fine
  r = run(L0, { species: "Colony 3", event: "Split In", quantity: "5", pair: "p-kim2" });
  assert.ok(r.ok, `a new empty bin from a split (${r.error})`);
  // without the log the pair can't be checked: refused
  assert.strictEqual(L.isoLog({ description: J({ count: 10 }) }, { species: "Zz", event: "Split In", quantity: "5", pair: "p" }, { today: "2026-12-26" }).ok, false);
  // a Line on one side only: refused
  const L1 = lists(); L1.tanks[1] = it("Dairy Cow #2", { ...DC, id: "b2", count: 50, line: "Line A" });
  assert.strictEqual(run(L1, { species: "Dairy Cow #2", event: "Split In", quantity: "5", pair: "p-dc" }).ok, false, "Line A bin takes no unlined split");
}
// ---------- Arrived ----------
{
  const L0 = lists();
  let r = run(L0, { species: "Rubber Ducky", event: "Arrived", quantity: "7", what: "Dairy Cow", pair: "no-such-order" });
  assert.strictEqual(r.ok, false, "pair naming no order"); assert.match(r.error, /open order on this colony/);
  assert.strictEqual(run(L0, { species: "Dairy Cow #1", event: "Arrived", quantity: "7", pair: "ord" }).ok, false, "another bin's order");
  assert.strictEqual(run(L0, { species: "Rubber Ducky", event: "Arrived", quantity: "7", pair: "ord2" }).ok, false, "an order already arrived");
  assert.strictEqual(count(L0, "Rubber Ducky"), 20, "nothing moved");
  assert.ok(run(L0, { species: "Rubber Ducky", event: "Arrived", quantity: "7", pair: "ord" }).ok, "its own open order");
}
// ---------- Bought ----------
{
  const L0 = lists();
  // Duet's repro: "I bought 10 Rubber Duckies for the Dairy Cow bin"
  let r = run(L0, { species: "Dairy Cow #1", event: "Bought", quantity: "10", what: "Rubber Ducky", cat: "Isopods" });
  assert.strictEqual(r.ok, false); assert.strictEqual(r.error, "Rubber Ducky isn't Dairy Cow #1's species, morph or line, so it can't go into that bin: add it as its own bin");
  for (const w of ["Orange Dairy Cow", "Dairy Cow F2", "Cubaris", "Panda King", "rubber duckies", "Dairy Cow Line B", "Kim"])
    assert.strictEqual(run(L0, { species: "Dairy Cow #1", event: "Bought", quantity: "3", what: w, cat: "Isopods" }).ok, false, w);
  assert.strictEqual(run(L0, { species: "Dairy Cow #1", event: "Bought", quantity: "3", what: "Cubaris", cat: "" }).ok, false, "blank category is isopods");
  assert.strictEqual(run(L0, { species: "Dairy Cow #1", event: "Bought", what: "Cubaris", cat: "Isopods", order: "open" }).ok, false, "an online order too");
  for (const w of ["Dairy Cow", "Dairy Cows", "Starter Culture", "Culture", "Isopods", "Restock", ""])
    assert.ok(run(L0, { species: "Dairy Cow #1", event: "Bought", quantity: "3", what: w, cat: "Isopods", price: "5" }).ok, `${w} is fine`);
  assert.ok(run(L0, { species: "Dairy Cow #1", event: "Bought", what: "Cork Bark", cat: "Supplies", price: "5" }).ok, "supplies aren't animals");
  const L1 = lists(); L1.tanks[1] = it("Dairy Cow #2", { ...DC, id: "b2", count: 50, line: "Line A" });
  r = run(L1, { species: "Dairy Cow #2", event: "Bought", quantity: "3", what: "Dairy Cow", cat: "Isopods" });
  assert.strictEqual(r.ok, false); assert.strictEqual(r.error, "Dairy Cow #2 is Line A, and Dairy Cow doesn't say that line: write the line in what, or add it as its own bin");
  assert.ok(run(L1, { species: "Dairy Cow #2", event: "Bought", quantity: "3", what: "Dairy Cow Line A", cat: "Isopods" }).ok);
}
// ---------- isopod_add: one line per bin ----------
{
  for (const n of ["Dairy Cow (Line A x Line B)", "Rubber Ducky / Dairy Cow", "Mixed Isopods", "Cubaris Mix", "Line A; Line B"]) {
    const r = S.isopodAdd(lists(), { species: n }).result;
    assert.deepStrictEqual(r, { ok: false, error: "A bin holds one line: give each line or species its own bin." }, n);
  }
  assert.ok(S.isopodAdd(lists(), { species: "T+ Albino" }).result.ok, "T+ Albino is one morph");
  assert.ok(S.isopodAdd(lists(), { species: "Colony 3 (2)" }).result.ok);
}
console.log("test3001 ok");
