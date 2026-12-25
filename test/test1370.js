// Stocking Planner (test1370): the rules on a whole list at once (app/www/planner.js, ARC.PLANNER.calc). The shared water
// window is the overlap of every species' range (SpeciesData.overlap), or No Overlap naming the outliers; group sizes from
// the guide ("Needs 6+"); conflicts both ways, the same whichever order species are added; values the guide is less
// sure of say About; the plan's water against each species; adult size against the tank's length; a tank's own stock
// counts as already in.
const assert = require("assert");
const path = require("path");
global.window = global;
global.localStorage = { m: {}, getItem(k) { return k in this.m ? this.m[k] : null; }, setItem(k, v) { this.m[k] = String(v); } };
for (const f of ["species-data.js", "species.js", "plant-data.js", "plants.js", "planner.js"]) require(path.join(__dirname, "../app/www", f));
const S = window.SpeciesData, PL = window.ARC.PLANNER;
const inp = (gal, rows, extra = {}) => ({ gal, w: "fresh", base: [], rows: rows.map(([sp, count]) => ({ sp, count })), ...extra });

// overlap math: the window is the intersection of every range, per value
{
  const ids = ["neon-tetra", "pygmy-cory", "harlequin-rasbora"], r = PL.calc(S, inp(20, ids.map((id) => [id, 8])));
  for (const x of r.water) {
    const rs = ids.map((id) => S.byId(id)[x.k]).filter((v) => Array.isArray(v) && v[0] != null);
    const lo = Math.max(...rs.map((v) => v[0])), hi = Math.min(...rs.map((v) => v[1]));
    assert.ok(x.r, `${x.k}: they share a window`);
    assert.ok(Math.abs(x.r[0] - lo) < 0.01 && Math.abs(x.r[1] - hi) < 0.01, `${x.k}: ${x.r} = [${lo}, ${hi}]`);
    assert.strictEqual(x.n, rs.length);
  }
  assert.strictEqual(r.water.find((x) => x.k === "kh").about, ids.some((id) => (S.byId(id).unc || []).includes("kh")), "About when the guide is less sure");
  assert.ok(r.water.find((x) => x.k === "kh").about, "neon tetra's KH is approximate in the guide");
}
// No Overlap names the outlier: discus want warmer water than neon tetras and bronze corydoras share
{
  const r = PL.calc(S, inp(75, [["discus", 5], ["neon-tetra", 10], ["bronze-cory", 6]])), t = r.water.find((x) => x.k === "t");
  assert.strictEqual(t.r, null, "no shared temperature");
  assert.deepStrictEqual(t.outliers.map((s) => s.id), ["discus"], "discus is the outlier");
  assert.ok(r.conflicts.some((x) => x.kind === "nowater" && x.keys.includes("t")), "a conflict");
  assert.strictEqual(r.verdict, "bad");
}
// group sizes
{
  const r = PL.calc(S, inp(20, [["neon-tetra", 3], ["pygmy-cory", 8]]));
  const n = r.groups.find((g) => g.s.id === "neon-tetra"), p = r.groups.find((g) => g.s.id === "pygmy-cory");
  assert.ok(n && !n.ok && n.need === S.byId("neon-tetra").school && n.total === 3, JSON.stringify(n && { ...n, s: 0 }));
  assert.ok(p && p.ok, "8 pygmy corydoras is enough");
  assert.ok(r.know.some((x) => x.kind === "school" && x.s.id === "neon-tetra"), "worth knowing");
  // a tank's own stock counts toward the group
  const r2 = PL.calc(S, inp(20, [["neon-tetra", 3]], { base: [{ name: "Neon Tetras", count: 4, sp: "neon-tetra" }] }));
  assert.ok(r2.groups.find((g) => g.s.id === "neon-tetra").ok, "4 already in + 3 planned = 7");
  assert.strictEqual(r2.species[0].have, 4); assert.strictEqual(r2.species[0].plan, 3);
}
// conflicts both ways, whichever order
{
  const key = (r) => r.conflicts.concat(r.know).filter((x) => ["pred", "mouth", "aggr", "nip", "rivals", "pushy"].includes(x.kind)).map((x) => `${x.kind}:${x.a.map((s) => s.id)}>${x.b.map((s) => s.id).sort()}`).sort();
  const a = PL.calc(S, inp(55, [["neon-tetra", 10], ["angelfish", 2]])), b = PL.calc(S, inp(55, [["angelfish", 2], ["neon-tetra", 10]]));
  assert.deepStrictEqual(key(a), key(b), "same conflicts in either order");
  assert.ok(a.conflicts.some((x) => ["pred", "mouth"].includes(x.kind) && x.a[0].id === "angelfish" && x.b.some((s) => s.id === "neon-tetra")), "angelfish may eat neon tetras: " + key(a));
  const c = PL.calc(S, inp(29, [["betta", 1], ["tiger-barb", 6]])), d = PL.calc(S, inp(29, [["tiger-barb", 6], ["betta", 1]]));
  assert.deepStrictEqual(key(c), key(d));
  assert.ok(c.conflicts.some((x) => x.kind === "nip" && x.a[0].id === "tiger-barb" && x.b[0].id === "betta"), "tiger barbs nip a betta: " + key(c));
  // a peaceful list: no conflicts
  const e = PL.calc(S, inp(29, [["neon-tetra", 10], ["pygmy-cory", 8]]));
  assert.deepStrictEqual(e.conflicts, []);
}
// water type
{
  const r = PL.calc(S, inp(40, [["ocellaris-clownfish", 2], ["neon-tetra", 8]], { w: "fresh" }));
  const w = r.conflicts.find((x) => x.kind === "wtype");
  assert.ok(w && w.lv === "bad" && w.a.map((s) => s.id).join() === "ocellaris-clownfish", "a clownfish in a freshwater plan");
}
// size and length
{
  const r = PL.calc(S, inp(40, [["oscar", 1]], { len: 36 }));
  assert.ok(r.sizes.some((x) => x.s.id === "oscar" && x.need === S.byId("oscar").tank), "too small for an oscar");
  const l = r.lengths.find((x) => x.s.id === "oscar");
  assert.ok(l && l.need === Math.ceil(4 * S.byId("oscar").sz) && l.len === 36, JSON.stringify(l && { ...l, s: 0 }));
  assert.ok(!PL.calc(S, inp(40, [["oscar", 1]], { len: 60 })).lengths.length, "long enough");
  assert.ok(!PL.calc(S, inp(40, [["oscar", 1]])).lengths.length, "no length given: nothing said");
}
// unknown species are left out; an empty plan is empty
{
  const r = PL.calc(S, inp(20, [["not-a-fish", 3]]));
  assert.ok(r.empty && r.verdict === "good" && !r.conflicts.length);
  assert.deepStrictEqual(PL.goodAdds(S, inp(20, [])), []);
}
// galOf: gallons from L × W × H in
assert.strictEqual(PL.galOf({ gal: null, dims: { l: 30, w: 12, h: 18 } }), Math.round(30 * 12 * 18 / 231 * 10) / 10);
assert.strictEqual(PL.galOf({ gal: 29, dims: { l: 30, w: 12, h: 18 } }), 29, "gallons typed win");
assert.strictEqual(PL.galOf({ gal: null, dims: { l: 30, w: 12, h: null } }), null);
console.log("test1370 ok: Stocking Planner rules (shared water, groups, conflicts both ways, water type, size and length)");
