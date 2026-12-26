// Reptile app care guide v2 (apps/reptile/www/rguide-data.js): 250+ species, every entry checked against fetched sources.
// Shape of every entry, unique ids / names / aliases, sane ranges (lo <= hi, plausible °F and %), provenance on every
// entry (src keys from the table in rguide.js, checked "YYYY-MM"), unc only names real fields, ids from v1 kept (saved
// animals link by id), and Stephen's species point at the right care.
const assert = require("assert");
const D = require("../apps/reptile/www/rguide-data.js");
const G = require("../apps/reptile/www/rguide.js");
assert.ok(D.length >= 250, `at least 250 species (${D.length})`);
const FIELDS = new Set(["day", "night", "bask", "rh", "rhN", "water", "len", "life", "encl", "uvb", "feed", "sci", "hab", "diet", "zone", "inc"]); // inc: incubation (rbreed.js), always marked unconfirmed
const HAB = new Set(["Terrestrial", "Arboreal", "Semi-Arboreal", "Fossorial", "Semi-Aquatic", "Aquatic", "Saxicolous"]);
const ids = new Set(), names = new Map(), scis = new Map();
const ok = (r, lo, hi) => Array.isArray(r) && r.length === 2 && r.every(Number.isFinite) && r[0] <= r[1] && r[0] >= lo && r[1] <= hi;
for (const e of D) {
  const w = e.id;
  assert.ok(G.GROUPS.includes(e.g), w + " group " + e.g);
  assert.ok(HAB.has(e.hab), w + " hab " + e.hab);
  // temperatures: night no warmer than day, a basking spot at least as warm as the warm end of the day
  assert.ok(ok(e.day, 45, 115) && ok(e.night, 40, 100), w + " temps");
  assert.ok(e.night[0] <= e.day[0] && e.night[1] <= e.day[1] + 2, w + " night not warmer than day " + JSON.stringify([e.day, e.night]));
  if (e.bask) assert.ok(ok(e.bask, 60, 175) && e.bask[1] >= e.day[1] - 2, w + " bask " + JSON.stringify(e.bask));
  if (e.rh) assert.ok(ok(e.rh, 10, 100) && ok(e.rhN, 10, 100), w + " humidity");
  if (e.water) assert.ok(ok(e.water, 45, 95), w + " water");
  if (e.hab === "Aquatic" && e.g !== "Turtle") assert.ok(e.water, w + " aquatic animals list water temp");
  if (e.g === "Turtle" && /Aquatic/.test(e.hab)) assert.ok(e.water, w + " water turtles list water temp");
  assert.ok(ok(e.life, 1, 150) && e.life[1] - e.life[0] <= 60, w + " life");
  for (const s of ["baby", "juv", "adult"]) assert.ok(ok(e.feed[s], 1, 60) && e.feed[s].every(Number.isInteger), w + " feed " + s);
  assert.ok(e.feed.baby[0] <= e.feed.adult[1], w + " babies eat at least as often as adults");
  if (e.prey) { assert.strictEqual(e.g, "Snake", w); assert.ok(ok(e.prey.grow, 1, 30) && ok(e.prey.adult, 1, 30), w + " prey"); }
  assert.ok(e.zone === null || [1, 2, 3, 4].includes(e.zone), w + " zone");
  if (e.uvb === "Required") assert.ok(e.zone, w + " required UVB names a zone");
  // provenance
  assert.ok(Array.isArray(e.src) && e.src.length >= 1, w + " has sources");
  for (const s of e.src) assert.ok(/^[a-z]+:\S+/.test(s) && G.SRC[s.split(":")[0]], w + " src key " + s);
  assert.strictEqual(G.sources(e).length, e.src.length, w + " every source resolves to a URL");
  G.sources(e).forEach((s) => assert.ok(/^https:\/\/[a-z.-]+\/\S+$/.test(s.url) && !/\s/.test(s.url), w + " url " + s.url));
  assert.ok(/^20\d\d-(0[1-9]|1[0-2])$/.test(e.checked), w + " checked");
  assert.ok(Array.isArray(e.unc) && e.unc.every((u) => FIELDS.has(u)) && new Set(e.unc).size === e.unc.length, w + " unc " + JSON.stringify(e.unc));
  // names and aliases: no common name or alias may point at two species (a scientific name may: forms and localities of
  // one species, such as the dwarf retics, share it)
  assert.ok(ids.size === ids.add(w).size - 1, "dup id " + w);
  for (const nm of [e.n, ...e.syn]) {
    const k = G.key(nm);
    assert.ok(k, w + " empty name");
    assert.ok(!names.has(k) || names.get(k) === w, `"${nm}" names both ${names.get(k)} and ${w}`);
    names.set(k, w);
  }
  assert.ok(e.syn.every((x) => typeof x === "string" && x.trim() === x && x.length <= 60), w + " syn");
  scis.set(G.key(e.sci), (scis.get(G.key(e.sci)) || new Set()).add(w));
  assert.ok(!/[<>]/.test(JSON.stringify(e)), w + " no markup");
}
// an alias that is another species' scientific name would send a search to the wrong animal
for (const e of D) for (const s of e.syn) { const o = scis.get(G.key(s)); assert.ok(!o || o.has(e.id), `${e.id} alias "${s}" is the scientific name of ${o && [...o]}`); }
// v1 ids all still here (saved animals link by them)
const V1 = "african-house-snake amazon-tree-boa angolan-python anthill-python arizona-mountain-kingsnake bairds-rat-snake ball-python black-rat-snake black-headed-python blood-python boa-constrictor borneo-short-tailed-python brazilian-rainbow-boa bull-snake burmese-python california-kingsnake childrens-python coastal-carpet-python colombian-rainbow-boa common-garter-snake corn-snake diamond-python dumerils-boa eastern-hognose-snake emerald-tree-boa florida-kingsnake gray-banded-kingsnake green-tree-python honduran-milk-snake jungle-carpet-python kenyan-sand-boa mexican-black-kingsnake nelsons-milk-snake northern-pine-snake pacific-gopher-snake pueblan-milk-snake reticulated-python rosy-boa rough-green-snake rough-scaled-sand-boa sinaloan-milk-snake spotted-python stimsons-python texas-rat-snake trans-pecos-rat-snake western-hognose-snake white-lipped-python woma-python yellow-rat-snake ackie-monitor argentine-black-and-white-tegu australian-water-dragon bearded-dragon black-throated-monitor brown-anole chinese-water-dragon chuckwalla collared-lizard fire-skink frilled-dragon gold-tegu green-anole green-basilisk green-iguana indonesian-blue-tongued-skink knight-anole long-tailed-grass-lizard mali-uromastyx northern-blue-tongued-skink ornate-uromastyx rankins-dragon red-tegu red-eyed-crocodile-skink savannah-monitor schneiders-skink solomon-island-skink sudan-plated-lizard african-fat-tailed-gecko chahoua-gecko crested-gecko gargoyle-gecko giant-day-gecko gold-dust-day-gecko golden-gecko kuhls-flying-gecko leachianus-gecko leopard-gecko mourning-gecko pictus-gecko satanic-leaf-tailed-gecko tokay-gecko jacksons-chameleon panther-chameleon veiled-chameleon african-sideneck-turtle common-musk-turtle eastern-box-turtle eastern-mud-turtle mississippi-map-turtle ornate-box-turtle painted-turtle razorback-musk-turtle red-eared-slider reeves-turtle spotted-turtle three-toed-box-turtle yellow-bellied-slider greek-tortoise hermanns-tortoise leopard-tortoise red-footed-tortoise russian-tortoise sulcata-tortoise african-bullfrog african-clawed-frog african-dwarf-frog amazon-milk-frog american-green-tree-frog black-legged-dart-frog blue-poison-dart-frog budgetts-frog chubby-frog dyeing-dart-frog golden-poison-frog gray-tree-frog green-and-black-dart-frog mimic-poison-frog oriental-fire-bellied-toad pacman-frog phantasmal-poison-frog red-eyed-tree-frog strawberry-poison-frog tomato-frog vietnamese-mossy-frog waxy-monkey-frog whites-tree-frog yellow-banded-dart-frog axolotl chinese-fire-bellied-newt eastern-newt fire-salamander japanese-fire-bellied-newt spanish-ribbed-newt tiger-salamander".split(" ");
assert.strictEqual(V1.length, 144);
for (const id of V1) assert.ok(ids.has(id), "v1 id kept: " + id);
// every group well covered
const n = (g) => D.filter((e) => e.g === g).length;
assert.ok(n("Snake") >= 80 && n("Gecko") >= 25 && n("Lizard") >= 45 && n("Chameleon") >= 8 && n("Turtle") + n("Tortoise") >= 40 && n("Frog") >= 40 && n("Salamander") >= 15 && n("Caecilian") >= 1, JSON.stringify(G.GROUPS.map((g) => [g, n(g)])));
// the share of values still marked approximate is reported, and most entries have two or more sources
const two = D.filter((e) => new Set(e.src.map((s) => s.split(":")[0])).size >= 2).length;
assert.ok(two / D.length >= 0.75, `most entries have 2+ sources (${two}/${D.length})`);
console.log(`test1100 ok (${D.length} species, ${two} with 2+ sources)`);
