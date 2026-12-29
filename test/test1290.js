// Species & Plant Guide (test1290): SpeciesData.mates(id) — good and bad tankmates worked out from the guide's own fields
// through fit() (and so warnings()), both directions. A neon tetra goes with other small peaceful freshwater fish and is
// eaten by angelfish and oscars; a betta's long fins meet fin-nippers; marine and freshwater are never good together;
// top 8 each, deterministic, one sentence-case reason each, cached per species, fast over all of them.
const assert = require("assert");
const path = require("path");
global.window = global;
require(path.join(__dirname, "../app/www/species-data.js"));
require(path.join(__dirname, "../app/www/species.js"));
const S = window.SpeciesData;
const by = S.byId;
const SMALL = new Set(["The", "To", "Your", "Is", "And", "Or", "Of", "A", "An", "In", "On", "For", "With", "May", "Are", "Can", "Both", "Ranges", "Overlap", "Well", "Easy", "Care"]);
const sentence = (why) => {
  assert.ok(why && /^[A-Z]/.test(why), `starts with a capital: ${why}`);
  const caps = why.split(/\s+/).slice(1).map((x) => x.replace(/[^A-Za-z]/g, "")).filter((x) => SMALL.has(x));
  assert.ok(caps.length === 0, `sentence case: "${why}" (${caps})`);
  assert.ok(!/°|\d+–\d+/.test(why), `no temperatures in the reason (the card shows them in its unit): ${why}`);
};

// neon tetra
const neon = S.mates("neon-tetra");
assert.strictEqual(neon.good.length, 8, "8 good");
assert.strictEqual(neon.bad.length, 8, "8 bad");
for (const x of neon.good) {
  const o = by(x.id);
  assert.strictEqual(o.w, "fresh", `${o.n}: freshwater`);
  assert.ok(o.temp === "peaceful" || o.temp === "semi-aggressive", `${o.n}: peaceful-ish`);
  assert.ok(!o.pred && o.temp !== "aggressive", `${o.n}: not a predator or aggressive`);
  assert.ok(+o.sz <= 6, `${o.n}: small (${o.sz} in)`);
  assert.ok(x.win && x.win.t && x.win.t[1] - x.win.t[0] >= 3, `${o.n}: a wide shared temperature`);
  sentence(x.why);
}
assert.ok(neon.good.some((x) => by(x.id).temp === "peaceful" && /Both peaceful/.test(x.why)), "same temperament said");
for (const x of neon.bad) sentence(x.why);
const ang = neon.bad.find((x) => x.id === "angelfish");
assert.ok(ang, "angelfish is in the top 8 bad tankmates for neon tetras: " + neon.bad.map((x) => x.id));
assert.ok(["pred", "mouth"].includes(ang.kind) && /Angelfish may eat Neon Tetras|swallow/.test(ang.why), ang.why);
const all = S.mates("neon-tetra", { limit: 999 });
const osc = all.bad.find((x) => x.id === "oscar");
assert.ok(osc && ["pred", "mouth", "aggr"].includes(osc.kind) && /Oscars/.test(osc.why), "oscar is bad for neon tetras: " + JSON.stringify(osc));
assert.ok(!all.good.some((x) => x.id === "oscar" || x.id === "angelfish"), "never good");
assert.ok(all.good.every((x) => by(x.id).w === "fresh"), "no marine or brackish in a freshwater fish's good list");
assert.ok(!all.good.some((x) => all.bad.some((y) => y.id === x.id)), "no species in both lists");
// the same water first among the bad ones (the ones people would consider)
const firstOther = all.bad.findIndex((x) => (by(x.id).w || "fresh") !== "fresh"), lastSame = all.bad.map((x) => by(x.id).w || "fresh").lastIndexOf("fresh");
assert.ok(firstOther > lastSame, "same water before other water");
assert.ok(all.bad.some((x) => x.kind === "water" && by(x.id).w === "salt" && /Neon Tetras need freshwater; .* need saltwater/.test(x.why)), "salt with fresh named");
// within the same water, a conflict where the ranges still meet (one people would consider) before a no-shared-range one
const fr = all.bad.filter((x) => (by(x.id).w || "fresh") === "fresh"), firstRange = fr.findIndex((x) => x.kind === "range");
assert.ok(firstRange > 0 && fr.slice(0, firstRange).every((x) => x.sev > 60), "predators, bullies and nippers first");

// betta: long fins and fin-nippers
const betta = S.mates("betta", { limit: 999 });
const tb = betta.bad.find((x) => x.id === "tiger-barb");
assert.ok(tb && tb.kind === "nip" && tb.why === "Tiger Barbs nip fins; Bettas have long fins", "tiger barbs nip a betta's fins: " + JSON.stringify(tb));
assert.ok(!betta.good.some((x) => by(x.id).nip), "no fin-nipper is good for a betta");
assert.ok(!S.mates("betta").good.some((x) => by(x.id).pred && +by("betta").sz * 2 <= +by(x.id).sz), "no predator twice a betta's size");
// rasboras small enough for a betta to eat
assert.ok(betta.bad.some((x) => x.id === "neocaridina-shrimp" && x.why === "Bettas may eat Cherry Shrimp"), "a betta may eat cherry shrimp");

// marine: never freshwater
const clown = S.mates("ocellaris-clownfish", { limit: 999 });
assert.ok(clown.good.length >= 8 && clown.good.every((x) => by(x.id).w === "salt"), "a clownfish's good list is all saltwater");
assert.ok(clown.bad.some((x) => x.id === "neon-tetra" && x.kind === "water"), "neon tetra is bad for a clownfish: water");
// invertebrates: a predator or bully is never "good" with shrimp
const shr = S.mates("neocaridina-shrimp", { limit: 999 });
assert.ok(!shr.good.some((x) => by(x.id).pred || by(x.id).temp === "aggressive"), "no predator or aggressive species good with cherry shrimp");
assert.ok(shr.bad.some((x) => x.id === "betta"), "betta bad with cherry shrimp");

// at most two of one kind among the top 8 (others are left)
const kinds = (xs) => { const m = {}; xs.forEach((x) => { const k = by(x.id).n.split(" ").pop(); m[k] = (m[k] || 0) + 1; }); return m; };
for (const id of ["neon-tetra", "betta", "ocellaris-clownfish"]) { const m = S.mates(id); for (const [k, n] of Object.entries(kinds(m.good))) assert.ok(n <= 2, `${id}: ${n} ${k} in good`); }

// deterministic and cached; unknown species
assert.deepStrictEqual(S.mates("neon-tetra"), neon, "same answer twice");
assert.strictEqual(S.mates("nope-not-a-fish"), null);
assert.strictEqual(S.mates(""), null);
assert.strictEqual(S.mates("neon-tetra", { limit: 3 }).good.length, 3, "limit");
// fast: every species once (cold), then cached
let t0 = Date.now();
for (const s of S.list) S.mates(s.id);
const cold = Date.now() - t0;
t0 = Date.now(); for (const s of S.list) S.mates(s.id); const warm = Date.now() - t0;
// (one care card works out one species against the whole guide; the guide grew to ~2500, so the budget is per species)
assert.ok(cold / S.list.length < 50, `each species under 50 ms (${(cold / S.list.length).toFixed(1)} ms average, ${cold} ms for ${S.list.length})`);
assert.ok(warm < 1500, `cached (${warm} ms)`);
// every species: nothing marine good with freshwater, every reason worded
for (const s of S.list) {
  const m = S.mates(s.id);
  for (const x of m.good) { assert.strictEqual(by(x.id).w || "fresh", s.w || "fresh", `${s.id} good ${x.id}: same water`); assert.ok(x.why, "worded"); }
  for (const x of m.bad) assert.ok(x.why && x.why.length > 10, `${s.id} bad ${x.id}: worded`);
}
console.log(`test1290 ok (cold ${cold} ms, warm ${warm} ms)`);
