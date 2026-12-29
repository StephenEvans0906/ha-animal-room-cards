// Species guide data (app/www/species-data.js): every entry complete and sane, no duplicate ids or names.
const assert = require("assert");
const S = require("./species-load.js")();
const L = S.list;
assert.ok(L.length >= 250, `at least 250 species (${L.length})`);
const GROUPS = ["Fish", "Shrimp", "Snail", "Crayfish", "Crab", "Amphibian", "Invert", "Coral"];
const TEMPS = ["peaceful", "semi-aggressive", "aggressive"], CARE = ["Easy", "Moderate", "Hard"];
const KEYS = ["id", "n", "sci", "g", "w", "syn", "t", "ph", "gh", "kh", "sg", "sz", "tank", "temp", "school", "diet", "care", "nip", "lf", "pred", "tiny", "note", "unc"];
const ids = new Set(), names = new Map();
const nm = (s) => S.norm(s);
for (const s of L) {
  const at = `${s.id}: `;
  for (const k of KEYS) assert.ok(k in s, at + `has ${k}`);
  assert.ok(/^[a-z0-9]+(-[a-z0-9]+)*$/.test(s.id), at + "id is kebab-case");
  assert.ok(!ids.has(s.id), at + "id unique"); ids.add(s.id);
  assert.ok(s.n && s.n === s.n.trim() && /^[A-Z0-9]/.test(s.n), at + "name in Title Case");
  assert.ok(s.n.split(/\s+/).every((w) => /^[A-Z0-9(]/.test(w) || /^(and|of)$/.test(w)), at + "every word capitalized: " + s.n);
  assert.ok(typeof s.sci === "string" && s.sci.length > 3, at + "scientific name");
  assert.ok(GROUPS.includes(s.g), at + "group " + s.g);
  assert.ok(["fresh", "brackish", "salt"].includes(s.w), at + "water " + s.w);
  assert.ok(TEMPS.includes(s.temp), at + "temperament " + s.temp);
  assert.ok(CARE.includes(s.care), at + "care " + s.care);
  assert.ok(typeof s.diet === "string" && s.diet, at + "diet");
  ["nip", "lf", "pred", "tiny"].forEach((k) => assert.strictEqual(typeof s[k], "boolean", at + k + " is true/false"));
  assert.ok(Array.isArray(s.syn) && s.syn.every((x) => typeof x === "string" && x.trim() === x && x), at + "synonyms are strings");
  assert.ok(Array.isArray(s.unc) && s.unc.every((k) => KEYS.includes(k)), at + "unc names real fields");
  assert.ok(typeof s.note === "string" && s.note.length > 10 && s.note.length <= 120, at + "one-line note");
  const R = (k, lo, hi) => { const r = s[k]; assert.ok(Array.isArray(r) && r.length === 2 && r.every((v) => typeof v === "number" && isFinite(v)), at + k + " is a range"); assert.ok(r[0] <= r[1], at + k + " low ≤ high"); assert.ok(r[0] >= lo && r[1] <= hi, at + `${k} ${r} within ${lo}-${hi}`); };
  R("t", 39, 95); // °F (a °C value would be far lower)
  assert.ok(s.t[1] - s.t[0] <= 30, at + "temperature range not absurdly wide");
  R("ph", 4.0, 9.5);
  if (s.w === "salt") { assert.strictEqual(s.gh, null, at + "no GH for saltwater"); assert.strictEqual(s.kh, null, at + "no KH for saltwater"); R("sg", 1.015, 1.03); }
  else { R("gh", 0, 35); R("kh", 0, 30); }
  if (s.w === "fresh") assert.strictEqual(s.sg, null, at + "no salinity for freshwater");
  if (s.w === "brackish") R("sg", 1.0, 1.03);
  assert.ok(typeof s.sz === "number" && s.sz > 0 && s.sz <= 120, at + "adult size in inches");
  assert.ok(typeof s.tank === "number" && s.tank >= 0.5 && s.tank <= 5000, at + "tank in gallons");
  assert.ok(Number.isInteger(s.school) && s.school >= 0 && s.school <= 30, at + "school minimum");
  for (const x of [s.n, ...s.syn]) {
    const k = nm(x);
    assert.ok(k, at + "name has letters: " + x);
    assert.ok(!names.has(k) || names.get(k) === s.id, at + `"${x}" is also a name of ${names.get(k)}`);
    names.set(k, s.id);
  }
  assert.ok(!s.syn.some((x) => nm(x) === nm(s.n)), at + "no synonym repeats the main name");
}
// the groups the job asked for are all there
const has = (id) => assert.ok(S.byId(id), `has ${id}`);
["neon-tetra", "cardinal-tetra", "harlequin-rasbora", "guppy", "molly", "platy", "bronze-cory", "bristlenose-pleco", "betta", "dwarf-gourami", "angelfish", "discus", "oscar", "yellow-lab", "comet-goldfish", "fancy-goldfish", "kuhli-loach", "zebra-danio", "tiger-barb", "neocaridina-shrimp", "amano-shrimp", "crystal-red-shrimp", "mystery-snail", "nerite-snail", "axolotl", "african-dwarf-frog", "ocellaris-clownfish"].forEach(has);
const by = (g) => L.filter((s) => s.g === g).length;
assert.ok(by("Fish") > 150 && by("Shrimp") >= 5 && by("Snail") >= 5 && by("Crayfish") >= 2 && by("Amphibian") >= 2, "every kind of animal");
assert.ok(L.filter((s) => s.w === "salt").length >= 30, "a set of saltwater species");
// classic facts the warnings rely on
assert.ok(S.byId("tiger-barb").nip && S.byId("betta").lf && S.byId("angelfish").pred && S.byId("neon-tetra").tiny, "tiger barb nips, betta long-finned, angelfish eat neons");
assert.ok(S.byId("discus").t[0] >= 80 && S.byId("axolotl").t[1] <= 70, "discus warm, axolotl cool");
assert.ok(S.byId("neocaridina-shrimp").syn.includes("Red Cherry") && S.byId("blue-dream-shrimp") && S.byId("blue-dream-shrimp").sci === S.byId("neocaridina-shrimp").sci, "red grades are synonyms; the main Neocaridina color lines have their own entries (guide v2)");
// the data file stays a sensible size: under 3.5 MB (1,000+ species with sources; more coming from the regional sweeps). It
// is never loaded at start: the app fetches it on first use (SpeciesData.need, test5200) and the dashboard as its own
// chunk (build/lazy.js, test890-899)
assert.ok(require("fs").statSync(require("path").join(__dirname, "../app/www/species-data.js")).size < 3500000, "data file under 3.5 MB");
require("./test338.js"); // the 2026-12-24 coverage additions (run from here: test/run.js lists test330)
console.log(`test330 ok (${L.length} species)`);
