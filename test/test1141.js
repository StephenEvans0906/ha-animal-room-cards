// test1141: species guide v2 doesn't swing Will It Fit? for existing tanks (docs/launch/species-guide-v2.md, "Will It Fit? Before
// And After"). The same checks as the old guide gave (test/fixtures/species-v1-fit.json, made with the v1 data by
// species-fit-probe.js) on Stephen's tanks and the 100-tank big room: names typed there link to the same species (or a color line
// of the same species), and every result that changed, by verdict or by more than 20% in crowding, is one explained below.
const assert = require("assert");
const S = require("./species-load.js")();
const probe = require("./species-fit-probe.js");
const old = require("./fixtures/species-v1-fit.json");
const now = probe(S);
// names: a different id only for a color line split out of the same species (the Neocaridina lines got their own entries)
const moved = Object.entries(old.match).filter(([q, id]) => now.match[q] !== id);
for (const [q, id] of moved) {
  const a = S.byId(id), b = now.match[q] && S.byId(now.match[q]);
  assert.ok(b && a.sci === b.sci, `${q}: was ${id}, now ${now.match[q]} (only a line of the same species may take it)`);
}
assert.ok(moved.length <= 10, `few names move (${moved.length})`);
// the added species whose results may change, and why (each a corrected value in the guide)
const EXPLAIN = {
  "german-blue-ram": "low temperature 78→80 °F (Seriously Fish 81-86, Aquarium Co-Op 84-86): no shared temperature with fish that top out at 79 °F",
  "white-cloud-mountain-minnow": "Endler's low temperature 72→75 °F (Seriously Fish 75-86): Endlers and White Clouds (60-72 °F) share no temperature",
  "angelfish": "Bronze Cory (and its albino) 2.5→3 in (Seriously Fish, FishBase): the 40 gal Cory Tank is fuller",
  "axolotl": "Bronze Cory 2.5→3 in: the Cory Tank is fuller (the axolotl was already a conflict there)",
  "bristlenose-pleco": "Bronze Cory 2.5→3 in: 20 gal tanks with Albino Corys now show crowding (already too small for a Bristlenose)",
  "tiger-barb": "Bronze Cory 2.5→3 in: 20 gal tanks with Albino Corys now show crowding (already too small for Tiger Barbs)",
  // guide v2.1 tankmate fixes (test1166): kept with their own kind only, and kinds that fight
  "electric-blue-crayfish": "solo: big crayfish are kept with their own kind only (they catch fish at night): a conflict in the Bichir and Axolotl tanks",
  "dwarf-gourami": "clash: male bettas and dwarf gouramis fight (both labyrinth fish): a conflict in the Betta Sorority",
  "fancy-goldfish": "Bronze Cory 2.5→3 in and Fancy Goldfish high temperature 74→72 °F (Aquarium Co-Op): crowding and a range note in 20 gal tanks (already a conflict)",
};
const changed = [], unexplained = [];
for (const [k, o] of Object.entries(old.fit)) {
  const n = now.fit[k], sp = k.split("|")[1];
  assert.ok(n, `${k}: still checked`);
  const swing = o.crowd && n.crowd ? Math.abs(n.crowd - o.crowd) / o.crowd > 0.2 : !!(o.crowd || n.crowd);
  if (o.v === n.v && !swing) continue;
  changed.push(k);
  if (!EXPLAIN[sp]) unexplained.push(`${k}: ${o.v} → ${n.v}, crowding ${o.crowd} → ${n.crowd} (${o.kinds} → ${n.kinds})`);
}
assert.deepStrictEqual(unexplained, [], "unexplained Will It Fit? changes:\n" + unexplained.join("\n"));
assert.ok(changed.length / Object.keys(old.fit).length < 0.02, `under 2% of results change (${changed.length} of ${Object.keys(old.fit).length})`);
// Stephen's own tanks: no verdict changes except the ram in the sorority (a warmer-water fish that doesn't fit there) and the
// v2.1 tankmate fixes (a big crayfish with the bichir or the axolotl, goldfish with the axolotl, tiger barbs
// with the crayfish, a dwarf gourami with the bettas)
const mine = changed.filter((k) => ["sorority", "crayfish", "guppy", "bichir", "axolotl", "murder"].includes(k.split("|")[0]));
assert.deepStrictEqual(mine.sort(), ["axolotl|electric-blue-crayfish", "axolotl|fancy-goldfish", "bichir|electric-blue-crayfish", "crayfish|tiger-barb", "sorority|dwarf-gourami", "sorority|german-blue-ram"], "Stephen's tanks: " + mine.join(", "));
console.log(`test1141 ok (${changed.length} of ${Object.keys(old.fit).length} Will It Fit? results changed, all explained)`);
