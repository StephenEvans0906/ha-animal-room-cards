// Reptile app care guide data (apps/reptile/www/rguide-data.js): at least 120 species covering the groups the US hobby
// keeps most, every required field present and in range (US units: °F, inches, days, % of body weight), Title Case names,
// unique ids and names, prey % only on snakes, no medical / "tick" wording, and Stephen's own species present.
const assert = require("assert");
const D = require("../apps/reptile/www/rguide-data.js");
assert.ok(Array.isArray(D) && D.length >= 120, `at least 120 species (${D.length})`);
const G = ["Snake", "Lizard", "Gecko", "Chameleon", "Turtle", "Tortoise", "Frog", "Salamander", "Caecilian"];
const ids = new Set(), names = new Set();
const pair = (r, lo, hi, what) => { assert.ok(Array.isArray(r) && r.length === 2 && r.every(Number.isFinite) && r[0] <= r[1] && r[0] >= lo && r[1] <= hi, what + " " + JSON.stringify(r)); };
for (const e of D) {
  const w = e.id;
  assert.ok(/^[a-z0-9]+(-[a-z0-9]+)*$/.test(e.id), w); assert.ok(!ids.has(e.id), "dup id " + w); ids.add(e.id);
  assert.ok(!names.has(e.n.toLowerCase()), "dup name " + e.n); names.add(e.n.toLowerCase());
  assert.ok(G.includes(e.g), w + " group");
  assert.ok(e.n.split(/[\s]+/).every((x) => /^[A-Z0-9'"(]/.test(x)), "Title Case " + e.n);
  assert.ok(e.sci && /^[A-Z][a-z]+ [a-z]/.test(e.sci), w + " sci");
  pair(e.day, 45, 115, w + " day"); pair(e.night, 40, 100, w + " night");
  if (e.bask !== null) pair(e.bask, 60, 175, w + " bask");
  if (e.rh !== null) { pair(e.rh, 10, 100, w + " rh"); pair(e.rhN, 10, 100, w + " rhN"); } else assert.ok(e.water, w + " no humidity only for fully aquatic animals");
  if (e.water) pair(e.water, 45, 95, w + " water");
  pair(e.len, 0.5, 400, w + " len"); assert.ok(["total", "svl", "shell"].includes(e.lenU), w);
  pair(e.life, 1, 150, w + " life");
  for (const s of ["baby", "juv", "adult"]) pair(e.feed[s], 1, 60, w + " feed " + s);
  if (e.g === "Snake" && e.prey) { pair(e.prey.grow, 1, 30, w); pair(e.prey.adult, 1, 30, w); } else if (e.g !== "Snake") assert.strictEqual(e.prey, null, w + " prey % is for snakes");
  assert.ok(["Required", "Recommended", "Optional", "Not Needed"].includes(e.uvb), w + " uvb");
  assert.ok(["Beginner", "Intermediate", "Advanced"].includes(e.lvl), w + " lvl");
  for (const k of ["diet", "encl", "temp", "note", "hab"]) assert.ok(typeof e[k] === "string" && e[k], w + " " + k);
  assert.ok(/^[A-Z]/.test(e.temp) && /^[A-Z]/.test(e.note), w + " sentence case");
  assert.ok(Array.isArray(e.syn) && Array.isArray(e.unc), w);
  const t = JSON.stringify(e);
  assert.ok(!/\btick/i.test(t), w + " no tick wording");
  assert.ok(!/\b(mg|dose|dosing|antibiotic|treat(ment)?|cure|diagnos)/i.test(e.note + " " + e.temp), w + " no medical claims");
  assert.ok(!/°C|\bcm\b|\bkg\b/.test(t), w + " US units");
}
const count = (g) => D.filter((e) => e.g === g).length;
assert.ok(count("Snake") >= 40 && count("Gecko") + count("Lizard") + count("Chameleon") >= 40 && count("Turtle") + count("Tortoise") >= 15 && count("Frog") + count("Salamander") + count("Caecilian") >= 25, "every group covered");
for (const id of ["ball-python", "jungle-carpet-python", "green-tree-python", "california-kingsnake", "corn-snake", "veiled-chameleon", "giant-day-gecko", "crested-gecko", "kuhls-flying-gecko", "rough-green-snake", "black-legged-dart-frog", "blue-poison-dart-frog", "whites-tree-frog", "pacman-frog", "chubby-frog", "leopard-gecko", "bearded-dragon", "axolotl", "tiger-salamander", "tomato-frog", "oriental-fire-bellied-toad", "western-hognose-snake", "panther-chameleon", "jacksons-chameleon", "sulcata-tortoise", "red-eared-slider"]) assert.ok(ids.has(id), "has " + id);
// the veiled chameleon: arid days, humid nights
const v = D.find((e) => e.id === "veiled-chameleon"); assert.ok(v.rh[1] < v.rhN[0], "veiled: drier by day than by night");
console.log(`test1020 ok (${D.length} species)`);
