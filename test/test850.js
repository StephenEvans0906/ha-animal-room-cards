// Competitor gap 1 (test850, docs/launch/competitor-gaps.md): Will It Fit? counts every fish together, not one at a time.
// A rival's 1-star review: it said seven Oscars fit a 75 gal because one Oscar does. Crowding: the largest guide tank
// among the fish plus a share per extra fish that grows with its adult length squared. Too many is a conflict, a heavy
// load is worth knowing, an ordinary community tank says nothing; a tank that is already full and gets a few small fish
// is worth knowing (not a conflict for them); shrimp and snails don't count; a tank too small for even one only adds
// the line when a big enough tank would still be crowded. Stephen's real tanks keep their verdicts (tests 470-473).
const assert = require("assert");
const S = require("./species-load.js")();
const T = require("./fit-tanks.js");
const { boot, rec, tick, txt } = require("./species-boot.js");
const tank = (gal, rows = []) => ({ gal, w: "fresh", targets: {}, rows });
const row = (sp, count) => ({ name: `${S.byId(sp).n}s`, count, sp });
const cr = (t, sp, n) => { const r = S.fit(t, t.rows, { sp, count: n }); return { r, c: r.items.find((x) => x.kind === "crowd") }; };
(async () => {
  // the review's case, and the counts around it
  { const { r, c } = cr(tank(75), "oscar", 7); assert.strictEqual(c.lv, "bad"); assert.strictEqual(r.verdict, "bad"); assert.ok(c.need >= 150 && c.total === 7 && c.others === 0, JSON.stringify(c)); }
  { const { r, c } = cr(tank(75), "oscar", 1); assert.ok(!c, "one Oscar in 75 gal: no crowding line"); assert.strictEqual(r.verdict, "good"); }
  { const { c } = cr(tank(75), "oscar", 2); assert.strictEqual(c.lv, "know", "a pair in 75 gal: worth knowing"); }
  { const { c } = cr(tank(10), "neon-tetra", 30); assert.strictEqual(c.lv, "bad", "30 Neons in 10 gal"); }
  { const { c } = cr(tank(10), "neon-tetra", 8); assert.ok(!c, "8 Neons in 10 gal is fine"); }
  { const { c } = cr(tank(40), "fancy-goldfish", 10); assert.strictEqual(c.lv, "bad", "10 Fancy Goldfish in 40 gal"); }
  { const { c } = cr(tank(40), "fancy-goldfish", 2); assert.ok(!c); }
  // an ordinary community tank: nothing
  { const { c } = cr(tank(55, [row("angelfish", 2), row("rummy-nose-tetra", 15), row("bronze-cory", 6)]), "bristlenose-pleco", 1); assert.ok(!c, "55 gal community"); }
  { const { c } = cr(tank(20, [row("neon-tetra", 8), row("pygmy-cory", 6)]), "harlequin-rasbora", 8); assert.ok(!c, "20 gal nano community"); }
  // tankmates count, and the ones already there of the same kind
  { const { c } = cr(tank(40, [row("fancy-goldfish", 8)]), "fancy-goldfish", 2); assert.strictEqual(c.lv, "bad"); assert.strictEqual(c.total, 10, "8 there + 2 new"); }
  { const { c } = cr(tank(40, [row("angelfish", 4), row("bristlenose-pleco", 2)]), "pearl-gourami", 3); assert.ok(c && c.others === 6, JSON.stringify(c)); }
  // an uncounted tankmate counts as one, and the line says About
  { const { c } = cr(tank(30, [{ name: "Fancy Goldfish", count: null, sp: "fancy-goldfish" }]), "fancy-goldfish", 4); assert.ok(c && c.about, JSON.stringify(c)); }
  // shrimp and snails don't count, and a shrimp colony is never "crowded"
  { const shrimp = S.list.find((x) => x.g === "Shrimp" && +x.sz > 0); if (shrimp) { const { c } = cr(tank(10), shrimp.id, 200); assert.ok(!c, "200 shrimp in 10 gal: colonies live dense"); } }
  // too small for even one: the size line says it; crowding only when a big enough tank would still be crowded
  { const { r, c } = cr(tank(40), "oscar", 1); assert.ok(!c && r.items.some((x) => x.kind === "size" && x.lv === "bad")); }
  { const { c } = cr(tank(40), "oscar", 7); assert.strictEqual(c && c.lv, "bad"); }
  // already full: a few small fish more is worth knowing, not a conflict
  { const { c } = cr(T.murder, "ember-tetra", 6); assert.ok(c && c.lv === "know" && c.already, JSON.stringify(c)); }
  { const { c } = cr(T.murder, "oscar", 2); assert.ok(c && c.lv === "bad" && !c.already, "two Oscars more is a real addition"); }
  // Stephen's calmer tanks: a group of six Neons adds no crowding line
  for (const k of ["sorority", "guppy", "cory"]) assert.ok(!cr(T[k], "neon-tetra", 6).c, `${k}: no crowding for 6 Neons`);
  // nothing given is changed
  const before = JSON.stringify(T); cr(T.guppy, "oscar", 7); assert.strictEqual(JSON.stringify(T), before);

  // the card: Will It Fit? words it, sentence case, US units
  const h = await boot({ tanks: [rec("Big Tank", { id: "big", name: "Big Tank", group: "Fish", wcDays: 7, volume: 75, volumeUnit: "gal", livestock: [] })] });
  await h.open("Big Tank");
  h.card._fitOpen(h.card._state.open, { sp: "oscar", count: 7 }); await tick();
  const bad = h.qa(".fitgrp.fit-bad .fitln").map(txt);
  assert.ok(bad.some((l) => /^Too many fish for this tank: 7 Oscars suit \d+\+ gal; it is 75 gal\.$/.test(l)), JSON.stringify(bad));
  assert.ok(txt(h.q(".fitv")).includes("Conflict"), "the verdict is a conflict");
  h.card._fitOpen(h.card._state.fit.tank, { sp: "oscar", count: 2 }); await tick();
  const know = h.qa(".fitgrp.fit-know .fitln").map(txt);
  assert.ok(know.some((l) => /^A heavy load: 2 Oscars suit 90\+ gal; it is 75 gal\. Plan on strong filtration and more water changes\.$/.test(l)), JSON.stringify(know));
  h.card._fitOpen(h.card._state.fit.tank, { sp: "oscar", count: 1 }); await tick();
  assert.ok(!h.qa(".fitln").map(txt).some((l) => /crowd|heavy load|Too many/i.test(l)), "one Oscar: no line");
  console.log("test850 ok: Will It Fit? counts every fish together (7 Oscars in 75 gal is too many; a normal community tank is fine)");
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
