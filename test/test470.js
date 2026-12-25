// Check Before You Buy (test470): SpeciesData.fit on Stephen's real tanks (test/fit-tanks.js): a Betta with fin nippers,
// a large cichlid in a 10 gal, Exodons with anything, both directions of every tankmate rule, the group size with the
// ones already there, water type and the shared water window, "About" from unc, and nothing changed in what it was given.
const assert = require("assert");
const S = require("./species-load.js")();
const T = require("./fit-tanks.js");
const J = JSON.stringify;
const fit = (t, sp, count) => S.fit(t, t.rows, { sp, count });
const kinds = (r, lv) => r.items.filter((x) => x.lv === lv).map((x) => x.kind + (x.dir ? ":" + x.dir : ""));
const item = (r, kind, dir) => r.items.find((x) => x.kind === kind && (!dir || x.dir === dir));
const names = (x) => x.mates.map((m) => m.name);

// Exodon is in the guide (Stephen keeps them), and his row name matches it
assert.ok(S.byId("exodon"), "Exodon in the guide");
assert.strictEqual(S.match("Exodon Juveniles").id, "exodon");
assert.strictEqual(S.match("Bucktooth Tetra").id, "exodon");

// an unknown species: nothing to say
assert.strictEqual(S.fit(T.sorority, T.sorority.rows, { sp: "nope", count: 2 }), null);
assert.strictEqual(S.fit(T.sorority, T.sorority.rows, null), null);

// nothing given is changed
const before = J(T);
{
  // Tiger Barbs into the Betta Sorority: the barbs nip the bettas' long fins (it → them), push the small fish around
  const r = fit(T.sorority, "tiger-barb", 8);
  assert.strictEqual(r.verdict, "bad");
  assert.deepStrictEqual(names(item(r, "nip", "it")), ["Female Bettas"], "names the long-finned tankmate");
  assert.deepStrictEqual(names(item(r, "pushy", "it")), ["Ember Tetras", "Pygmy Corydoras"], "small peaceful fish named");
  assert.strictEqual(item(r, "school").lv, "good", "8 meets their 8+");
  assert.strictEqual(item(r, "size").lv, "good", "40 gal fits");
  assert.deepStrictEqual(r.win.t.r, [76, 79], "temperature window shared with all six (the bettas want 76+): " + J(r.win.t));
  assert.ok(!r.win.t.outside, "the sorority's target 72-80 overlaps it");
}
{
  // a Betta into a tank with fin nippers: the other direction
  const tank = { gal: 20, w: "fresh", targets: {}, rows: [{ name: "Tiger Barbs", count: 6, sp: "tiger-barb" }, { name: "Neons", count: 10, sp: "neon-tetra" }] };
  const r = fit(tank, "betta", 1);
  assert.deepStrictEqual(kinds(r, "bad"), ["nip:them"], "the barbs nip the betta: " + J(kinds(r, "bad")));
  assert.deepStrictEqual(names(item(r, "nip", "them")), ["Tiger Barbs"]);
}
{
  // a large cichlid in a 10 gal
  const r = fit({ gal: 10, w: "fresh", targets: {}, rows: [] }, "oscar", 1);
  const z = item(r, "size");
  assert.strictEqual(z.lv, "bad", "far too small is a conflict");
  assert.strictEqual(z.need, S.byId("oscar").tank); assert.strictEqual(z.gal, 10); assert.strictEqual(z.sz, S.byId("oscar").sz);
  // just under the guide's minimum is only worth knowing
  const r2 = fit({ gal: 50, w: "fresh", targets: {}, rows: [] }, "jack-dempsey", 1);
  assert.strictEqual(item(r2, "size").lv, "know", "50 of 55 gal: worth knowing");
  // a big cichlid with small fish: it can swallow them (both directions)
  const r3 = fit({ gal: 125, w: "fresh", targets: {}, rows: [{ name: "Guppies", count: 10, sp: "guppy" }] }, "oscar", 1);
  assert.ok(item(r3, "aggr", "it") && names(item(r3, "aggr", "it"))[0] === "Guppies", "bullies the guppies");
  assert.ok(item(r3, "mouth", "it"), "can swallow the guppies: " + J(kinds(r3, "bad")));
  const r4 = fit({ gal: 125, w: "fresh", targets: {}, rows: [{ name: "Big Oscar", count: 1, sp: "oscar" }] }, "guppy", 6);
  assert.ok(item(r4, "mouth", "them") && item(r4, "aggr", "them"), "the oscar there would eat a guppy bought for it: " + J(kinds(r4, "bad")));
}
{
  // Exodons with anything
  const neon = fit(T.murder, "neon-tetra", 10);
  assert.deepStrictEqual(kinds(neon, "bad").sort(), ["aggr:them", "pred:them"], "Exodons bully and eat neons: " + J(kinds(neon, "bad")));
  assert.deepStrictEqual(names(item(neon, "pred", "them")), ["Exodon Juveniles"]);
  const shrimp = fit(T.murder, "neocaridina-shrimp", 20);
  assert.ok(item(shrimp, "pred", "them"), "and eat shrimp");
  const betta = fit(T.murder, "betta", 1);
  assert.ok(item(betta, "nip", "them"), "and nip a betta's fins");
  assert.ok(!item(betta, "pushy", "them"), "no second line about the same Exodons once there's a conflict");
  // Exodons into the Sorority: aggressive, fin nipper and predator at once, every victim named
  const ex = fit(T.sorority, "exodon", 10);
  assert.ok(item(ex, "aggr", "it") && item(ex, "nip", "it") && item(ex, "pred", "it"), J(kinds(ex, "bad")));
  assert.deepStrictEqual(names(item(ex, "nip", "it")), ["Female Bettas"]);
  assert.ok(names(item(ex, "pred", "it")).includes("Amano Shrimp"), "eats the amanos");
  assert.strictEqual(item(ex, "size").lv, "bad", "40 gal is under 80% of their 55");
  assert.strictEqual(!!item(ex, "size").about, S.byId("exodon").unc.includes("tank"), "About on the smallest tank only where the guide is less sure (guide v2: Exodon checked)");
  // more Exodons into the Murder Bowl: only the Feeder Guppies are at risk; their 23 count toward the group
  const more = fit(T.murder, "exodon", 5);
  assert.strictEqual(item(more, "school").total, 28); assert.strictEqual(item(more, "school").have, 23); assert.strictEqual(item(more, "school").lv, "good");
  assert.ok(item(more, "mouth", "it") || item(more, "pred", "it") || item(more, "aggr", "it"), "the feeder guppies are named: " + J(kinds(more, "bad")));
}
{
  // the group: short, and how many is not decided yet
  const r = fit(T.cory, "cardinal-tetra", 4);
  const g = item(r, "school"); assert.strictEqual(g.lv, "know"); assert.strictEqual(g.short, 2); assert.strictEqual(g.total, 4);
  const r2 = fit(T.cory, "cardinal-tetra", null);
  assert.strictEqual(item(r2, "school").total, null, "count not decided: asked");
  assert.strictEqual(fit(T.cory, "cardinal-tetra", "0").count, null, "0 is not a count");
  assert.strictEqual(fit(T.cory, "cardinal-tetra", "6.4").count, 6, "rounded");
}
{
  // water: a saltwater fish in freshwater tanks (by its tankmates, then by the tank's own preset)
  const r = fit(T.guppy, "ocellaris-clownfish", 2);
  assert.ok(item(r, "water") && item(r, "water").lv === "bad", "salt with fresh is a conflict");
  assert.strictEqual(item(r, "water").mates.length, 3, "every freshwater tankmate named");
  const r2 = fit({ gal: 40, w: "salt", targets: {}, rows: [] }, "neon-tetra", 6);
  assert.strictEqual(item(r2, "water").lv, "bad"); assert.strictEqual(item(r2, "water").tank, "salt");
  const r3 = fit({ gal: 40, w: "fresh", targets: {}, rows: [] }, "mono", 6);
  assert.strictEqual(item(r3, "water").lv, "know", "brackish in fresh: worth knowing");
  assert.strictEqual(item(fit({ gal: 40, w: "salt", targets: {}, rows: [] }, "ocellaris-clownfish", 2), "water").lv, "good");
}
{
  // ranges: neons into the axolotl's cool tank: no shared temperature (and the axolotl may eat them)
  const r = fit(T.axolotl, "neon-tetra", 6);
  const rg = item(r, "range"); assert.ok(rg && rg.k === "t", "no temperature overlap: " + J(kinds(r, "bad")));
  assert.deepStrictEqual(names(rg), ["Axolotl"]); assert.strictEqual(r.win.t.r, null);
  assert.ok(item(r, "pred", "them"), "the axolotl eats small fish");
  // an empty tank whose target is outside what it wants
  const r2 = fit({ gal: 40, w: "", targets: { t: [60, 66] }, rows: [] }, "neon-tetra", 6);
  const tg = item(r2, "target"); assert.ok(tg && tg.k === "t" && tg.lv === "know", J(kinds(r2, "know")));
  // a target inside: a good window line
  const r3 = fit({ gal: 40, w: "", targets: { t: [74, 78] }, rows: [] }, "neon-tetra", 6);
  assert.ok(item(r3, "window") && item(r3, "window").targets, "targets inside");
  assert.strictEqual(r3.verdict, "good", "an empty, warm enough 40 for 6 neons: " + J(r3.items.map((x) => x.lv + x.kind)));
  // KH is uncertain for neons: the window says About
  assert.ok(r3.win.kh.about && !r3.win.t.about, "about from unc");
}
{
  // rows without a species link aren't checked, and it says so; rows at 0 are gone
  const tank = { gal: 30, w: "", targets: {}, rows: [{ name: "Mystery Fish", count: 2 }, { name: "Neons", count: 0, sp: "neon-tetra" }, { name: "", count: 3, sp: "guppy" }] };
  const r = fit(tank, "angelfish", 2);
  assert.deepStrictEqual(names(item(r, "unlinked")), ["Mystery Fish"]);
  assert.strictEqual(r.mates, 0, "the emptied Neons row and a nameless row don't count");
  // no size known: worth knowing
  assert.strictEqual(item(fit({ gal: null, targets: {}, rows: [] }, "betta", 1), "nosize").lv, "know");
}
{
  // ranking every tank for neons: tanks without conflicts first; the Murder Bowl and Axolotl last
  const ranked = S.fitRank(Object.entries(T).filter(([, t]) => typeof t === "object").map(([key, t]) => ({ key, ...t })), { sp: "neon-tetra", count: 10 });
  assert.strictEqual(ranked.length, 7);
  const at = (k) => ranked.findIndex((x) => x.key === k);
  const order = ranked.map((x) => x.key + ":" + x.res.verdict).join(" ");
  assert.deepStrictEqual(ranked.slice(0, 3).map((x) => x.res.verdict), ["good", "good", "good"], "the three calm tanks first: " + order);
  assert.ok(at("murder") >= 3 && at("axolotl") >= 3 && at("bichir") >= 3 && at("crayfish") >= 3, "predator tanks after them: " + order);
  assert.strictEqual(at("sorority"), 0, "the 40 gal sorority (room to spare, no predator of neons) first: " + order);
  for (let i = 1; i < ranked.length; i++) assert.ok(ranked[i - 1].res.score <= ranked[i].res.score, "sorted by score");
  assert.deepStrictEqual(S.fitRank(null, { sp: "neon-tetra" }), []);
  assert.deepStrictEqual(S.fitRank([{ key: "a", name: "A", rows: [] }], { sp: "nope" }), [], "unknown species: no ranking");
}
{
  // review fixes: a saltwater fish where nothing tells the tank's water is not "good"; a freshwater tank says so
  const empty = (w) => ({ gal: 40, w, targets: {}, rows: [] });
  assert.strictEqual(item(fit(empty(""), "ocellaris-clownfish", 2), "water").lv, "know", "unknown water, salt fish: worth knowing");
  assert.ok(item(fit(empty(""), "ocellaris-clownfish", 2), "water").unknown);
  assert.strictEqual(item(fit(empty("fresh"), "ocellaris-clownfish", 2), "water").lv, "bad", "freshwater tank: conflict");
  assert.strictEqual(item(fit(empty(""), "neon-tetra", 6), "water").lv, "good", "a freshwater fish needs no preset");
  // a second betta with one already there: worth knowing, with the guide's note
  const one = fit({ gal: 20, w: "fresh", targets: {}, rows: [{ name: "Betta", count: 1, sp: "betta" }] }, "betta", 1);
  const hv = item(one, "have"); assert.strictEqual(hv.lv, "know"); assert.ok(hv.note, "the guide's note goes with it");
  assert.strictEqual(item(fit({ gal: 20, w: "fresh", targets: {}, rows: [{ name: "Otos", count: 2, sp: "otocinclus" }] }, "kuhli-loach", 3), "have"), undefined);
  // a group already met: good even before a count is typed
  const ok = fit({ gal: 20, w: "fresh", targets: {}, rows: [{ name: "Neons", count: 20, sp: "neon-tetra" }] }, "neon-tetra", null);
  assert.strictEqual(item(ok, "school").lv, "good"); assert.strictEqual(item(ok, "school").total, 20);
  // a wide target only overlaps: not "inside"
  const wide = fit({ gal: 40, w: "", targets: { t: [60, 90] }, rows: [] }, "neon-tetra", 6);
  assert.ok(!wide.win.t.inside && !wide.win.t.outside, "partly outside"); assert.strictEqual(item(wide, "window").inside, false);
  const snug = fit({ gal: 40, w: "", targets: { t: [74, 78] }, rows: [] }, "neon-tetra", 6);
  assert.ok(snug.win.t.inside && item(snug, "window").inside);
}
assert.strictEqual(J(T), before, "the tanks given were not changed");
console.log("test470 ok");
