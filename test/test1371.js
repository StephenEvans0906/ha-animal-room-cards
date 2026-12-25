// Stocking Planner (test1371): crowding on the combined list (SpeciesData.crowdAll, the Will It Fit? sum of test850 over
// every fish at once, the tank's own stock included), Good Additions (good tankmates of every species in the list, same
// water, passing the check with the whole list, two of a kind at most) and plant ideas for a planted plan.
const assert = require("assert");
const path = require("path");
global.window = global;
global.localStorage = { m: {}, getItem(k) { return k in this.m ? this.m[k] : null; }, setItem(k, v) { this.m[k] = String(v); } };
for (const f of ["species-data.js", "species.js", "plant-data.js", "plants.js", "planner.js"]) require(path.join(__dirname, "../app/www", f));
const S = window.SpeciesData, PL = window.ARC.PLANNER;
const inp = (gal, rows, extra = {}) => ({ gal, w: "fresh", base: [], rows: rows.map(([sp, count]) => ({ sp, count })), ...extra });

// crowdAll agrees with fit()'s crowding line for the same fish
{
  const f = S.fit({ gal: 75, w: "fresh", targets: {} }, [], { sp: "oscar", count: 7 }).items.find((x) => x.kind === "crowd");
  const c = S.crowdAll(75, [{ sp: "oscar", count: 7 }]);
  assert.strictEqual(c.need, f.need); assert.strictEqual(c.lv, "bad"); assert.ok(Math.abs(c.ratio - f.ratio) < 1e-9);
  assert.strictEqual(S.crowdAll(75, [{ sp: "oscar", count: 1 }]).lv, "good");
  assert.strictEqual(S.crowdAll(75, [{ sp: "oscar", count: 2 }]).lv, "know");
  const mix = [["angelfish", 2], ["rummy-nose-tetra", 15], ["bronze-cory", 6], ["bristlenose-pleco", 1]];
  assert.strictEqual(S.crowdAll(55, mix.map(([sp, count]) => ({ sp, count }))).lv, "good", "55 gal community is fine");
  assert.strictEqual(S.crowdAll(null, [{ sp: "oscar", count: 2 }]), null, "no size: nothing");
  const shrimp = S.list.find((x) => x.g === "Shrimp" && +x.sz > 0); assert.strictEqual(S.crowdAll(10, [{ sp: shrimp.id, count: 200 }]), null, "shrimp don't count");
  assert.ok(S.crowdAll(30, [{ sp: "fancy-goldfish", count: null }]).about, "an uncounted row: About");
}
// on the combined list: the tank's stock plus the plan (4 in + 3 planned Oscars = 7 in 75 gal: too many)
{
  const r = PL.calc(S, inp(75, [["oscar", 3]], { base: [{ name: "Oscars", count: 4, sp: "oscar" }] }));
  assert.strictEqual(r.crowd.lv, "bad"); assert.strictEqual(r.crowd.fish, 7);
  assert.ok(r.conflicts.some((x) => x.kind === "crowd"), "a conflict");
  const sep = PL.calc(S, inp(75, [["oscar", 3]]));
  assert.notStrictEqual(sep.crowd.lv, "bad", "3 alone is not too many");
  // each species alone fits, together they don't: 10 gal with 8 neons + 8 harlequins + 6 pygmy cories... crowding counts all
  const one = PL.calc(S, inp(20, [["neon-tetra", 10]])), all = PL.calc(S, inp(20, [["neon-tetra", 10], ["harlequin-rasbora", 10], ["pearl-gourami", 3], ["bronze-cory", 8]]));
  assert.ok(all.crowd.ratio > one.crowd.ratio && all.crowd.fish === 31, "the whole list counts");
}
// Good Additions
{
  const plan = inp(29, [["neon-tetra", 8], ["pygmy-cory", 6]]);
  const adds = PL.goodAdds(S, plan);
  assert.ok(adds.length >= 3 && adds.length <= 6, `some additions (${adds.length})`);
  const goodN = new Set(S.mates("neon-tetra", { limit: 9999 }).good.map((x) => x.id)), goodP = new Set(S.mates("pygmy-cory", { limit: 9999 }).good.map((x) => x.id));
  const rows = [{ name: "Neon Tetras", count: 8, sp: "neon-tetra" }, { name: "Pygmy Corydoras", count: 6, sp: "pygmy-cory" }];
  for (const x of adds) {
    assert.ok(goodN.has(x.s.id) && goodP.has(x.s.id), `${x.s.id}: a good tankmate of both`);
    assert.strictEqual(x.s.w || "fresh", "fresh");
    assert.ok(!["neon-tetra", "pygmy-cory"].includes(x.s.id), "not one already in");
    const res = S.fit({ gal: 29, w: "fresh", targets: {} }, rows, { sp: x.s.id, count: x.count });
    assert.strictEqual(res.n.bad, 0, `${x.s.id}: no conflict`);
    assert.ok(!res.items.some((y) => ["crowd", "size", "nowin"].includes(y.kind) && y.lv !== "good"), `${x.s.id}: fits the space and window`);
    assert.strictEqual(x.count, Math.max(1, +x.s.school || 1), "a group of the guide's size");
  }
  for (let i = 1; i < adds.length; i++) assert.ok(adds[i - 1].res.score <= adds[i].res.score || adds.slice(0, i).some((y) => y.s.g === adds[i - 1].s.g), "sorted by fit");
  const kinds = {}; adds.forEach((x) => { const k = `${x.s.g}:${x.s.g === "Fish" ? x.s.n.split(" ").pop() : ""}`; kinds[k] = (kinds[k] || 0) + 1; });
  assert.ok(Object.values(kinds).every((n) => n <= 2), "two of a kind at most: " + JSON.stringify(kinds));
  assert.deepStrictEqual(PL.goodAdds(S, plan), adds, "deterministic");
  // a saltwater plan: only saltwater
  const salt = PL.goodAdds(S, inp(75, [["ocellaris-clownfish", 2]], { w: "salt" }));
  assert.ok(salt.length && salt.every((x) => x.s.w === "salt"), "saltwater only");
  // a predator nobody gets along with: honestly none
  const none = PL.goodAdds(S, inp(10, [["oscar", 1], ["neon-tetra", 10]]));
  assert.deepStrictEqual(none, [], "no good addition for an oscar and neons together");
}
// plant ideas: easy, no CO2 needed, inside the shared temperature and pH
{
  const res = PL.calc(S, inp(29, [["neon-tetra", 8], ["pygmy-cory", 6]])), win = {}; res.water.forEach((x) => { if (x.r) win[x.k] = x.r; });
  const pl = PL.plants(window.PlantData, res);
  assert.ok(pl.length === 6, "six ideas");
  for (const p of pl) {
    assert.strictEqual(p.difficulty, "easy"); assert.notStrictEqual(p.co2, "needed"); assert.notStrictEqual(p.light, "high");
    for (const k of ["t", "ph"]) if (Array.isArray(p[k])) assert.ok(p[k][0] <= win[k][0] && p[k][1] >= win[k][1], `${p.n} ${k}`);
  }
  assert.ok(new Set(pl.map((p) => p.type)).size >= 4, "a mix of types");
  assert.deepStrictEqual(PL.plants(null, res), []);
}
console.log("test1371 ok: crowding on the whole list, Good Additions, plant ideas");
